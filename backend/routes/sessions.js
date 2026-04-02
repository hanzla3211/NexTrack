const express = require('express');
const router  = express.Router();
const pool    = require('../db');
const dashboardAuth = require('../middleware/dashboardAuth');

router.use(dashboardAuth);

// ── GET /api/sessions ────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const { site_id, from, to, page = 1, limit = 50 } = req.query;
    if (!site_id) return res.status(400).json({ success: false, error: 'site_id required' });

    // Verify site belongs to user
    const siteCheck = await pool.query('SELECT id FROM sites WHERE id = $1 AND user_id = $2', [site_id, req.user.userId]);
    if (!siteCheck.rows.length) return res.status(403).json({ success: false, error: 'Access denied' });

    let query = `
      SELECT id, visitor_id, user_email, user_id_ext, started_at, ended_at, duration_ms,
             is_return_visitor, page_count, device, browser, os, country, city, referrer, landing_page
      FROM sessions WHERE site_id = $1
    `;
    const params = [site_id];
    let idx = 2;

    if (from) {
      query += ` AND started_at >= $${idx}`;
      params.push(from);
      idx++;
    }
    if (to) {
      query += ` AND started_at <= $${idx}`;
      params.push(to);
      idx++;
    }

    query += ' ORDER BY started_at DESC';

    // Count
    const countResult = await pool.query(
      `SELECT COUNT(*) FROM sessions WHERE site_id = $1${from ? ` AND started_at >= '${from}'` : ''}${to ? ` AND started_at <= '${to}'` : ''}`,
      [site_id]
    );
    const total = parseInt(countResult.rows[0].count);

    const offset = (parseInt(page) - 1) * parseInt(limit);
    query += ` LIMIT $${idx} OFFSET $${idx + 1}`;
    params.push(parseInt(limit), offset);

    const { rows } = await pool.query(query, params);

    res.json({
      success: true,
      data: rows,
      pagination: { page: parseInt(page), limit: parseInt(limit), total },
    });
  } catch (err) {
    console.error('GET /api/sessions error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch sessions' });
  }
});

// ── GET /api/sessions/:id ────────────────────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Session with ownership check
    const { rows: sRows } = await pool.query(`
      SELECT s.* FROM sessions s
      JOIN sites st ON s.site_id = st.id
      WHERE s.id = $1 AND st.user_id = $2
    `, [id, req.user.userId]);

    if (!sRows.length) return res.status(404).json({ success: false, error: 'Session not found' });

    // All events for this session
    const { rows: eRows } = await pool.query(
      'SELECT id, event_name, properties, page_url, page_title, timestamp FROM events WHERE session_id = $1 ORDER BY timestamp ASC',
      [id]
    );

    res.json({ success: true, data: { session: sRows[0], events: eRows } });
  } catch (err) {
    console.error('GET /api/sessions/:id error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch session' });
  }
});

module.exports = router;
