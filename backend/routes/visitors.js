const express = require('express');
const router  = express.Router();
const pool    = require('../db');
const dashboardAuth = require('../middleware/dashboardAuth');

router.use(dashboardAuth);

// ── GET /api/visitors ───────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const { site_id, page = 1, limit = 50 } = req.query;
    if (!site_id) return res.status(400).json({ success: false, error: 'site_id required' });

    const siteCheck = await pool.query('SELECT id FROM sites WHERE id = $1 AND user_id = $2', [site_id, req.user.userId]);
    if (!siteCheck.rows.length) return res.status(403).json({ success: false, error: 'Access denied' });

    const countResult = await pool.query('SELECT COUNT(*) FROM visitors WHERE site_id = $1', [site_id]);
    const total = parseInt(countResult.rows[0].count);

    const offset = (parseInt(page) - 1) * parseInt(limit);
    const { rows } = await pool.query(`
      SELECT id, visitor_id, user_email, user_id_ext, first_seen_at, last_seen_at,
             total_sessions, total_page_views, is_return, total_orders, total_revenue,
             device, browser, os, country, city
      FROM visitors WHERE site_id = $1
      ORDER BY last_seen_at DESC
      LIMIT $2 OFFSET $3
    `, [site_id, parseInt(limit), offset]);

    res.json({
      success: true,
      data: rows,
      pagination: { page: parseInt(page), limit: parseInt(limit), total },
    });
  } catch (err) {
    console.error('GET /api/visitors error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch visitors' });
  }
});

// ── GET /api/visitors/:id ───────────────────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const { rows: vRows } = await pool.query(`
      SELECT v.* FROM visitors v
      JOIN sites s ON v.site_id = s.id
      WHERE v.id = $1 AND s.user_id = $2
    `, [id, req.user.userId]);

    if (!vRows.length) return res.status(404).json({ success: false, error: 'Visitor not found' });

    const visitor = vRows[0];

    // Get their sessions
    const { rows: sessions } = await pool.query(`
      SELECT id, started_at, ended_at, duration_ms, page_count, device, browser,
             is_return_visitor, landing_page
      FROM sessions WHERE site_id = $1 AND visitor_id = $2
      ORDER BY started_at DESC LIMIT 20
    `, [visitor.site_id, visitor.visitor_id]);

    // Get their orders
    const { rows: orders } = await pool.query(`
      SELECT order_id_ext, total_amount, currency, item_count, time_to_purchase_ms, placed_at
      FROM tracked_orders WHERE site_id = $1 AND visitor_id = $2
      ORDER BY placed_at DESC LIMIT 20
    `, [visitor.site_id, visitor.visitor_id]);

    res.json({ success: true, data: { visitor, sessions, orders } });
  } catch (err) {
    console.error('GET /api/visitors/:id error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch visitor' });
  }
});

module.exports = router;
