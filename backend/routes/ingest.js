const express  = require('express');
const router   = express.Router();
const UAParser = require('ua-parser-js');
const pool     = require('../db');
const sdkAuth  = require('../middleware/sdkAuth');

router.use(sdkAuth);

// ── Helpers ──────────────────────────────────────────────────────────────────
function parseUA(uaString) {
  const ua = new UAParser(uaString);
  const device  = ua.getDevice();
  const browser = ua.getBrowser();
  const os      = ua.getOS();
  let deviceType = 'desktop';
  if (device.type === 'mobile')  deviceType = 'mobile';
  if (device.type === 'tablet')  deviceType = 'tablet';
  return {
    device:  deviceType,
    browser: browser.name  || 'Unknown',
    os:      os.name       || 'Unknown',
  };
}

function getIP(req) {
  const forwarded = req.headers['x-forwarded-for'];
  return forwarded ? forwarded.split(',')[0].trim() : req.ip;
}

// ── POST /ingest/session ─────────────────────────────────────────────────────
router.post('/session', async (req, res) => {
  try {
    const { visitor_id, session_id, referrer, landing_page, user_agent } = req.body;
    if (!visitor_id || !session_id) {
      return res.status(400).json({ success: false, error: 'visitor_id and session_id required' });
    }

    const ip   = getIP(req);
    const info = parseUA(user_agent || '');

    // Upsert visitor row
    const visitorResult = await pool.query(`
      INSERT INTO visitors (site_id, visitor_id, device, browser, os, last_ip)
      VALUES ($1, $2, $3, $4, $5, $6::inet)
      ON CONFLICT (site_id, visitor_id) DO UPDATE SET
        last_seen_at = NOW(),
        device       = EXCLUDED.device,
        browser      = EXCLUDED.browser,
        os           = EXCLUDED.os,
        last_ip      = EXCLUDED.last_ip
      RETURNING (xmax = 0) AS is_new_visitor
    `, [req.site.id, visitor_id, info.device, info.browser, info.os, ip || null]);

    const isReturnVisitor = !visitorResult.rows[0].is_new_visitor;

    // Upsert session (heartbeats hit the ON CONFLICT path)
    const { rows } = await pool.query(`
      INSERT INTO sessions (id, site_id, visitor_id, is_return_visitor, device, browser, os, ip, referrer, landing_page)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8::inet, $9, $10)
      ON CONFLICT (id) DO UPDATE SET
        ended_at    = NOW(),
        duration_ms = EXTRACT(EPOCH FROM (NOW() - sessions.started_at)) * 1000
      RETURNING id, (xmax = 0) AS is_new_session
    `, [
      session_id, req.site.id, visitor_id, isReturnVisitor,
      info.device, info.browser, info.os,
      ip || null, referrer || null, landing_page || null,
    ]);

    // Bump visitor total_sessions only for genuinely new sessions (not heartbeats)
    // First session already counted by the default value of 1 in the INSERT
    if (rows[0].is_new_session && isReturnVisitor) {
      await pool.query(
        'UPDATE visitors SET total_sessions = total_sessions + 1, is_return = TRUE WHERE site_id = $1 AND visitor_id = $2',
        [req.site.id, visitor_id]
      );
    }

    res.json({ success: true, session_id: rows[0].id });
  } catch (err) {
    console.error('POST /ingest/session error:', err);
    res.status(500).json({ success: false, error: 'Failed to create session' });
  }
});

// ── POST /ingest/event ───────────────────────────────────────────────────────
router.post('/event', async (req, res) => {
  try {
    const { visitor_id, session_id, event_name, properties, page_url, page_title, timestamp } = req.body;
    if (!visitor_id || !event_name) {
      return res.status(400).json({ success: false, error: 'visitor_id and event_name required' });
    }

    const ts = timestamp || new Date().toISOString();

    // Insert the event
    await pool.query(`
      INSERT INTO events (site_id, session_id, visitor_id, event_name, properties, page_url, page_title, timestamp)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    `, [req.site.id, session_id || null, visitor_id, event_name,
        properties ? JSON.stringify(properties) : '{}', page_url || null, page_title || null, ts]);

    // Side effects based on event type
    if (event_name === 'page_view' && session_id) {
      await pool.query('UPDATE sessions SET page_count = page_count + 1 WHERE id = $1', [session_id]);
      await pool.query(
        'UPDATE visitors SET total_page_views = total_page_views + 1 WHERE site_id = $1 AND visitor_id = $2',
        [req.site.id, visitor_id]
      );
    }

    if (event_name === 'session_end' && session_id) {
      const durationMs = properties?.duration_ms || null;
      await pool.query(
        'UPDATE sessions SET ended_at = NOW(), duration_ms = $1 WHERE id = $2',
        [durationMs, session_id]
      );
    }

    if (event_name === 'order_placed' && properties) {
      // Compute time-to-purchase from session start
      let timeToPurchase = null;
      if (session_id) {
        const { rows: sRows } = await pool.query('SELECT started_at FROM sessions WHERE id = $1', [session_id]);
        if (sRows.length) {
          timeToPurchase = new Date(ts).getTime() - new Date(sRows[0].started_at).getTime();
        }
      }

      await pool.query(`
        INSERT INTO tracked_orders (site_id, session_id, visitor_id, order_id_ext, total_amount, currency, item_count, items, time_to_purchase_ms, placed_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      `, [
        req.site.id, session_id || null, visitor_id,
        properties.order_id || null,
        properties.total || null,
        properties.currency || 'USD',
        properties.item_count || properties.items?.length || 0,
        JSON.stringify(properties.items || []),
        timeToPurchase,
        ts,
      ]);

      // Bump visitor order stats
      await pool.query(
        'UPDATE visitors SET total_orders = total_orders + 1, total_revenue = total_revenue + $1 WHERE site_id = $2 AND visitor_id = $3',
        [properties.total || 0, req.site.id, visitor_id]
      );
    }

    if (event_name === 'product_view_end' && properties) {
      await pool.query(`
        INSERT INTO product_views (site_id, session_id, visitor_id, product_id_ext, product_name, product_price, view_duration_ms, page_url, viewed_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      `, [
        req.site.id, session_id || null, visitor_id,
        properties.product_id || null,
        properties.product_name || null,
        properties.product_price || null,
        properties.view_duration_ms || null,
        page_url || null,
        ts,
      ]);
    }

    res.json({ success: true });
  } catch (err) {
    console.error('POST /ingest/event error:', err);
    res.status(500).json({ success: false, error: 'Failed to log event' });
  }
});

// ── POST /ingest/event-batch ─────────────────────────────────────────────────
// Accepts an array of events in one request (used by SDK queue flush)
router.post('/event-batch', async (req, res) => {
  try {
    const { visitor_id, session_id, events } = req.body;
    if (!visitor_id || !events?.length) {
      return res.status(400).json({ success: false, error: 'visitor_id and events[] required' });
    }

    for (const evt of events) {
      // Re-use the single-event logic by calling the handler internally
      const ts = evt.timestamp || new Date().toISOString();
      await pool.query(`
        INSERT INTO events (site_id, session_id, visitor_id, event_name, properties, page_url, page_title, timestamp)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `, [req.site.id, session_id || null, visitor_id, evt.event_name,
          evt.properties ? JSON.stringify(evt.properties) : '{}',
          evt.page_url || null, evt.page_title || null, ts]);

      // Side effects
      if (evt.event_name === 'page_view' && session_id) {
        await pool.query('UPDATE sessions SET page_count = page_count + 1 WHERE id = $1', [session_id]);
        await pool.query(
          'UPDATE visitors SET total_page_views = total_page_views + 1 WHERE site_id = $1 AND visitor_id = $2',
          [req.site.id, visitor_id]
        );
      }
      if (evt.event_name === 'session_end' && session_id) {
        await pool.query(
          'UPDATE sessions SET ended_at = NOW(), duration_ms = $1 WHERE id = $2',
          [evt.properties?.duration_ms || null, session_id]
        );
      }
      if (evt.event_name === 'order_placed' && evt.properties) {
        let timeToPurchase = null;
        if (session_id) {
          const { rows: sRows } = await pool.query('SELECT started_at FROM sessions WHERE id = $1', [session_id]);
          if (sRows.length) timeToPurchase = new Date(ts).getTime() - new Date(sRows[0].started_at).getTime();
        }
        await pool.query(`
          INSERT INTO tracked_orders (site_id, session_id, visitor_id, order_id_ext, total_amount, currency, item_count, items, time_to_purchase_ms, placed_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        `, [req.site.id, session_id || null, visitor_id,
            evt.properties.order_id || null, evt.properties.total || null,
            evt.properties.currency || 'USD',
            evt.properties.item_count || evt.properties.items?.length || 0,
            JSON.stringify(evt.properties.items || []), timeToPurchase, ts]);
        await pool.query(
          'UPDATE visitors SET total_orders = total_orders + 1, total_revenue = total_revenue + $1 WHERE site_id = $2 AND visitor_id = $3',
          [evt.properties.total || 0, req.site.id, visitor_id]
        );
      }
      if (evt.event_name === 'product_view_end' && evt.properties) {
        await pool.query(`
          INSERT INTO product_views (site_id, session_id, visitor_id, product_id_ext, product_name, product_price, view_duration_ms, page_url, viewed_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        `, [req.site.id, session_id || null, visitor_id,
            evt.properties.product_id || null, evt.properties.product_name || null,
            evt.properties.product_price || null, evt.properties.view_duration_ms || null,
            evt.page_url || null, ts]);
      }
    }

    res.json({ success: true });
  } catch (err) {
    console.error('POST /ingest/event-batch error:', err);
    res.status(500).json({ success: false, error: 'Failed to log events' });
  }
});

// ── POST /ingest/event-batch-beacon ──────────────────────────────────────────
// Same as event-batch but api_key comes from body (sendBeacon can't set headers)
router.post('/event-batch-beacon', async (req, res) => {
  // sdkAuth already handles body api_key, so same logic
  try {
    const { visitor_id, session_id, events } = req.body;
    if (!visitor_id || !events?.length) return res.json({ success: true }); // graceful

    for (const evt of events) {
      const ts = evt.timestamp || new Date().toISOString();
      await pool.query(`
        INSERT INTO events (site_id, session_id, visitor_id, event_name, properties, page_url, page_title, timestamp)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `, [req.site.id, session_id || null, visitor_id, evt.event_name,
          evt.properties ? JSON.stringify(evt.properties) : '{}',
          evt.page_url || null, evt.page_title || null, ts]);

      if (evt.event_name === 'session_end' && session_id) {
        await pool.query(
          'UPDATE sessions SET ended_at = NOW(), duration_ms = $1 WHERE id = $2',
          [evt.properties?.duration_ms || null, session_id]
        );
      }
    }
    res.json({ success: true });
  } catch (err) {
    console.error('POST /ingest/event-batch-beacon error:', err);
    res.json({ success: true }); // never fail beacon
  }
});

// ── POST /ingest/identify ────────────────────────────────────────────────────
router.post('/identify', async (req, res) => {
  try {
    const { visitor_id, session_id, user_id, email } = req.body;
    if (!session_id) return res.status(400).json({ success: false, error: 'session_id required' });

    await pool.query(
      'UPDATE sessions SET user_email = $1, user_id_ext = $2 WHERE id = $3 AND site_id = $4',
      [email || null, user_id || null, session_id, req.site.id]
    );

    // Also update the visitors table with identity
    if (visitor_id) {
      await pool.query(
        'UPDATE visitors SET user_email = $1, user_id_ext = $2 WHERE site_id = $3 AND visitor_id = $4',
        [email || null, user_id || null, req.site.id, visitor_id]
      );
    }

    res.json({ success: true });
  } catch (err) {
    console.error('POST /ingest/identify error:', err);
    res.status(500).json({ success: false, error: 'Failed to identify user' });
  }
});

module.exports = router;
