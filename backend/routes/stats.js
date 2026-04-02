const express = require('express');
const router  = express.Router();
const pool    = require('../db');
const dashboardAuth = require('../middleware/dashboardAuth');

router.use(dashboardAuth);

// Helper: verify site ownership
async function verifySite(siteId, userId) {
  const { rows } = await pool.query('SELECT id FROM sites WHERE id = $1 AND user_id = $2', [siteId, userId]);
  return rows.length > 0;
}

// ── GET /api/stats/overview ──────────────────────────────────────────────────
router.get('/overview', async (req, res) => {
  try {
    const { site_id, from, to } = req.query;
    if (!site_id) return res.status(400).json({ success: false, error: 'site_id required' });
    if (!(await verifySite(site_id, req.user.userId))) return res.status(403).json({ success: false, error: 'Access denied' });

    let dateFilter = '';
    const params = [site_id];
    if (from) { params.push(from); dateFilter += ` AND started_at >= $${params.length}`; }
    if (to)   { params.push(to);   dateFilter += ` AND started_at <= $${params.length}`; }

    // Sessions stats
    const sessionsQ = await pool.query(`
      SELECT
        COUNT(*)                              AS total_sessions,
        COUNT(DISTINCT visitor_id)            AS unique_visitors,
        COALESCE(AVG(duration_ms), 0)         AS avg_session_duration,
        COALESCE(AVG(page_count), 0)          AS avg_pages_per_session
      FROM sessions WHERE site_id = $1 ${dateFilter}
    `, params);

    // Page views
    const evParams = [site_id];
    let evDateFilter = '';
    if (from) { evParams.push(from); evDateFilter += ` AND timestamp >= $${evParams.length}`; }
    if (to)   { evParams.push(to);   evDateFilter += ` AND timestamp <= $${evParams.length}`; }

    const pvQ = await pool.query(`
      SELECT COUNT(*) AS total_page_views
      FROM events WHERE site_id = $1 AND event_name = 'page_view' ${evDateFilter}
    `, evParams);

    // Orders
    const ordParams = [site_id];
    let ordDateFilter = '';
    if (from) { ordParams.push(from); ordDateFilter += ` AND placed_at >= $${ordParams.length}`; }
    if (to)   { ordParams.push(to);   ordDateFilter += ` AND placed_at <= $${ordParams.length}`; }

    const ordQ = await pool.query(`
      SELECT
        COUNT(*)                                AS total_orders,
        COALESCE(SUM(total_amount), 0)          AS total_revenue,
        COALESCE(AVG(total_amount), 0)          AS avg_order_value,
        COALESCE(AVG(time_to_purchase_ms), 0)   AS avg_time_to_purchase
      FROM tracked_orders WHERE site_id = $1 ${ordDateFilter}
    `, ordParams);

    const s = sessionsQ.rows[0];
    const o = ordQ.rows[0];
    const totalSessions = parseInt(s.total_sessions) || 0;
    const totalOrders   = parseInt(o.total_orders) || 0;

    res.json({
      success: true,
      data: {
        total_sessions:        totalSessions,
        unique_visitors:       parseInt(s.unique_visitors) || 0,
        total_page_views:      parseInt(pvQ.rows[0].total_page_views) || 0,
        total_orders:          totalOrders,
        total_revenue:         parseFloat(o.total_revenue) || 0,
        avg_order_value:       parseFloat(o.avg_order_value) || 0,
        avg_session_duration:  Math.round(parseFloat(s.avg_session_duration) || 0),
        avg_pages_per_session: parseFloat(parseFloat(s.avg_pages_per_session).toFixed(1)) || 0,
        conversion_rate:       totalSessions > 0 ? parseFloat(((totalOrders / totalSessions) * 100).toFixed(2)) : 0,
        avg_time_to_purchase:  Math.round(parseFloat(o.avg_time_to_purchase) || 0),
      },
    });
  } catch (err) {
    console.error('GET /api/stats/overview error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch stats' });
  }
});

// ── GET /api/stats/products ──────────────────────────────────────────────────
router.get('/products', async (req, res) => {
  try {
    const { site_id, from, to } = req.query;
    if (!site_id) return res.status(400).json({ success: false, error: 'site_id required' });
    if (!(await verifySite(site_id, req.user.userId))) return res.status(403).json({ success: false, error: 'Access denied' });

    const params = [site_id];
    let dateFilter = '';
    if (from) { params.push(from); dateFilter += ` AND viewed_at >= $${params.length}`; }
    if (to)   { params.push(to);   dateFilter += ` AND viewed_at <= $${params.length}`; }

    const { rows } = await pool.query(`
      SELECT product_name, product_id_ext, product_price,
             COUNT(*)                AS views,
             COALESCE(AVG(view_duration_ms), 0) AS avg_duration_ms
      FROM product_views
      WHERE site_id = $1 ${dateFilter}
      GROUP BY product_name, product_id_ext, product_price
      ORDER BY views DESC
      LIMIT 50
    `, params);

    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('GET /api/stats/products error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch product stats' });
  }
});

// ── GET /api/stats/orders ────────────────────────────────────────────────────
router.get('/orders', async (req, res) => {
  try {
    const { site_id, from, to, page = 1, limit = 50 } = req.query;
    if (!site_id) return res.status(400).json({ success: false, error: 'site_id required' });
    if (!(await verifySite(site_id, req.user.userId))) return res.status(403).json({ success: false, error: 'Access denied' });

    const params = [site_id];
    let dateFilter = '';
    if (from) { params.push(from); dateFilter += ` AND placed_at >= $${params.length}`; }
    if (to)   { params.push(to);   dateFilter += ` AND placed_at <= $${params.length}`; }

    const offset = (parseInt(page) - 1) * parseInt(limit);
    const idx = params.length + 1;
    params.push(parseInt(limit), offset);

    const { rows } = await pool.query(`
      SELECT id, visitor_id, order_id_ext, total_amount, currency, item_count, items,
             time_to_purchase_ms, placed_at
      FROM tracked_orders
      WHERE site_id = $1 ${dateFilter}
      ORDER BY placed_at DESC
      LIMIT $${idx} OFFSET $${idx + 1}
    `, params);

    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('GET /api/stats/orders error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch orders' });
  }
});

// ── GET /api/stats/timeseries ────────────────────────────────────────────────
router.get('/timeseries', async (req, res) => {
  try {
    const { site_id, metric = 'sessions', from, to, granularity = 'day' } = req.query;
    if (!site_id) return res.status(400).json({ success: false, error: 'site_id required' });
    if (!(await verifySite(site_id, req.user.userId))) return res.status(403).json({ success: false, error: 'Access denied' });

    const trunc = granularity === 'hour' ? 'hour' : 'day';
    const params = [site_id];
    let dateFilter = '';

    const queryMap = {
      sessions: {
        table: 'sessions', col: 'started_at', agg: 'COUNT(*)',
      },
      page_views: {
        table: 'events', col: 'timestamp', agg: 'COUNT(*)',
        extra: "AND event_name = 'page_view'",
      },
      orders: {
        table: 'tracked_orders', col: 'placed_at', agg: 'COUNT(*)',
      },
      revenue: {
        table: 'tracked_orders', col: 'placed_at', agg: 'COALESCE(SUM(total_amount), 0)',
      },
    };

    const m = queryMap[metric] || queryMap.sessions;

    if (from) { params.push(from); dateFilter += ` AND ${m.col} >= $${params.length}`; }
    if (to)   { params.push(to);   dateFilter += ` AND ${m.col} <= $${params.length}`; }

    const { rows } = await pool.query(`
      SELECT date_trunc('${trunc}', ${m.col}) AS date, ${m.agg} AS value
      FROM ${m.table}
      WHERE site_id = $1 ${m.extra || ''} ${dateFilter}
      GROUP BY date
      ORDER BY date ASC
    `, params);

    res.json({ success: true, data: rows.map(r => ({ date: r.date, value: parseFloat(r.value) })) });
  } catch (err) {
    console.error('GET /api/stats/timeseries error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch timeseries' });
  }
});

// ── GET /api/stats/breakdown ─────────────────────────────────────────────────
router.get('/breakdown', async (req, res) => {
  try {
    const { site_id, from, to } = req.query;
    if (!site_id) return res.status(400).json({ success: false, error: 'site_id required' });
    if (!(await verifySite(site_id, req.user.userId))) return res.status(403).json({ success: false, error: 'Access denied' });

    const params = [site_id];
    let dateFilter = '';
    if (from) { params.push(from); dateFilter += ` AND started_at >= $${params.length}`; }
    if (to)   { params.push(to);   dateFilter += ` AND started_at <= $${params.length}`; }

    // Device breakdown
    const devQ = await pool.query(`
      SELECT COALESCE(device, 'unknown') AS name, COUNT(*) AS value
      FROM sessions WHERE site_id = $1 ${dateFilter}
      GROUP BY device ORDER BY value DESC
    `, params);

    // Browser breakdown
    const brQ = await pool.query(`
      SELECT COALESCE(browser, 'Unknown') AS name, COUNT(*) AS value
      FROM sessions WHERE site_id = $1 ${dateFilter}
      GROUP BY browser ORDER BY value DESC LIMIT 8
    `, params);

    // New vs Return visitors
    const vrQ = await pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE is_return_visitor = true) AS return_visitors,
        COUNT(*) FILTER (WHERE is_return_visitor = false) AS new_visitors
      FROM sessions WHERE site_id = $1 ${dateFilter}
    `, params);

    // Top pages
    const evParams = [site_id];
    let evDateFilter = '';
    if (from) { evParams.push(from); evDateFilter += ` AND timestamp >= $${evParams.length}`; }
    if (to)   { evParams.push(to);   evDateFilter += ` AND timestamp <= $${evParams.length}`; }

    const pgQ = await pool.query(`
      SELECT properties->>'url' AS page, COUNT(*) AS views
      FROM events WHERE site_id = $1 AND event_name = 'page_view' ${evDateFilter}
      GROUP BY properties->>'url' ORDER BY views DESC LIMIT 10
    `, evParams);

    // Top referrers
    const refQ = await pool.query(`
      SELECT COALESCE(NULLIF(referrer, ''), 'Direct') AS source, COUNT(*) AS visits
      FROM sessions WHERE site_id = $1 ${dateFilter}
      GROUP BY source ORDER BY visits DESC LIMIT 10
    `, params);

    const vr = vrQ.rows[0];
    res.json({
      success: true,
      data: {
        devices:   devQ.rows.map(r => ({ name: r.name, value: parseInt(r.value) })),
        browsers:  brQ.rows.map(r => ({ name: r.name, value: parseInt(r.value) })),
        visitors:  [
          { name: 'New', value: parseInt(vr.new_visitors) || 0 },
          { name: 'Return', value: parseInt(vr.return_visitors) || 0 },
        ],
        pages:     pgQ.rows.map(r => ({ page: r.page, views: parseInt(r.views) })),
        referrers: refQ.rows.map(r => ({ source: r.source, visits: parseInt(r.visits) })),
      },
    });
  } catch (err) {
    console.error('GET /api/stats/breakdown error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch breakdown' });
  }
});

module.exports = router;
