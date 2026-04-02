const express = require('express');
const router  = express.Router();
const crypto  = require('crypto');
const { body, validationResult } = require('express-validator');
const pool    = require('../db');
const dashboardAuth = require('../middleware/dashboardAuth');

router.use(dashboardAuth);

// ── POST /api/sites  — create a new site ─────────────────────────────────────
router.post('/', [
  body('name').trim().notEmpty(),
  body('domain').trim().notEmpty(),
], async (req, res) => {
  const errs = validationResult(req);
  if (!errs.isEmpty()) return res.status(400).json({ success: false, errors: errs.array() });

  const { name, domain } = req.body;
  const api_key = crypto.randomBytes(32).toString('hex');

  try {
    const { rows } = await pool.query(
      `INSERT INTO sites (user_id, name, domain, api_key)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, domain, api_key, is_active, created_at`,
      [req.user.userId, name, domain, api_key]
    );
    const site = rows[0];

    res.status(201).json({
      success: true,
      data: {
        ...site,
        snippet: buildSnippet(site.api_key, req),
      },
    });
  } catch (err) {
    console.error('POST /api/sites error:', err);
    res.status(500).json({ success: false, error: 'Failed to create site' });
  }
});

// ── GET /api/sites  — list user's sites ──────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, name, domain, api_key, is_active, created_at FROM sites WHERE user_id = $1 ORDER BY created_at DESC',
      [req.user.userId]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('GET /api/sites error:', err);
    res.status(500).json({ success: false, error: 'Failed to list sites' });
  }
});

// ── GET /api/sites/:siteId ───────────────────────────────────────────────────
router.get('/:siteId', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, name, domain, api_key, is_active, created_at FROM sites WHERE id = $1 AND user_id = $2',
      [req.params.siteId, req.user.userId]
    );
    if (!rows.length) return res.status(404).json({ success: false, error: 'Site not found' });

    const site = rows[0];
    res.json({
      success: true,
      data: { ...site, snippet: buildSnippet(site.api_key, req) },
    });
  } catch (err) {
    console.error('GET /api/sites/:id error:', err);
    res.status(500).json({ success: false, error: 'Failed to get site' });
  }
});

// ── POST /api/sites/:siteId/rotate-key ───────────────────────────────────────
router.post('/:siteId/rotate-key', async (req, res) => {
  const newKey = crypto.randomBytes(32).toString('hex');
  try {
    const { rows } = await pool.query(
      `UPDATE sites SET api_key = $1 WHERE id = $2 AND user_id = $3
       RETURNING id, name, domain, api_key, is_active`,
      [newKey, req.params.siteId, req.user.userId]
    );
    if (!rows.length) return res.status(404).json({ success: false, error: 'Site not found' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    console.error('POST /api/sites/:id/rotate-key error:', err);
    res.status(500).json({ success: false, error: 'Failed to rotate key' });
  }
});

// ── DELETE /api/sites/:siteId ────────────────────────────────────────────────
router.delete('/:siteId', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'DELETE FROM sites WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.siteId, req.user.userId]
    );
    if (!rows.length) return res.status(404).json({ success: false, error: 'Site not found' });
    res.json({ success: true });
  } catch (err) {
    console.error('DELETE /api/sites/:id error:', err);
    res.status(500).json({ success: false, error: 'Failed to delete site' });
  }
});

function buildSnippet(apiKey, req) {
  const host = process.env.NEXTRACK_PUBLIC_URL || `${req.protocol}://${req.get('host')}`;
  return `<script>\n(function(w,d,s,o,f,js,fjs){\n  w['NexTrack']=o;w[o]=w[o]||function(){(w[o].q=w[o].q||[]).push(arguments)};\n  js=d.createElement(s);fjs=d.getElementsByTagName(s)[0];\n  js.async=1;js.src=f;fjs.parentNode.insertBefore(js,fjs);\n})(window,document,'script','nxt','${host}/sdk/sdk.js');\nnxt('init', '${apiKey}');\n</script>`;
}

module.exports = router;
