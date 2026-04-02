const express = require('express');
const router  = express.Router();
const pool    = require('../db');
const dashboardAuth = require('../middleware/dashboardAuth');

router.use(dashboardAuth);

// ── GET /api/events ──────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const { site_id, event_name, from, to, page = 1, limit = 100 } = req.query;
    if (!site_id) return res.status(400).json({ success: false, error: 'site_id required' });

    const siteCheck = await pool.query('SELECT id FROM sites WHERE id = $1 AND user_id = $2', [site_id, req.user.userId]);
    if (!siteCheck.rows.length) return res.status(403).json({ success: false, error: 'Access denied' });

    let query = 'SELECT id, session_id, visitor_id, event_name, properties, page_url, page_title, timestamp FROM events WHERE site_id = $1';
    const params = [site_id];
    let idx = 2;

    if (event_name) { query += ` AND event_name = $${idx}`; params.push(event_name); idx++; }
    if (from)       { query += ` AND timestamp >= $${idx}`; params.push(from); idx++; }
    if (to)         { query += ` AND timestamp <= $${idx}`; params.push(to); idx++; }

    query += ' ORDER BY timestamp DESC';
    const offset = (parseInt(page) - 1) * parseInt(limit);
    query += ` LIMIT $${idx} OFFSET $${idx + 1}`;
    params.push(parseInt(limit), offset);

    const { rows } = await pool.query(query, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('GET /api/events error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch events' });
  }
});

module.exports = router;
