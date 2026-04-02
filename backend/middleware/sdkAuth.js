const pool = require('../db');

// Simple in-memory cache: api_key → { site row, expiresAt }
const cache = new Map();
const CACHE_TTL = 60_000; // 60 seconds

async function sdkAuth(req, res, next) {
  const apiKey = req.headers['x-api-key'] || req.body?.api_key;
  if (!apiKey) return res.status(401).json({ success: false, error: 'Missing API key' });

  // Check cache first
  const cached = cache.get(apiKey);
  if (cached && cached.expiresAt > Date.now()) {
    if (!cached.site.is_active) return res.status(403).json({ success: false, error: 'Site is deactivated' });
    req.site = cached.site;
    return next();
  }

  try {
    const { rows } = await pool.query(
      'SELECT id, user_id, name, domain, is_active FROM sites WHERE api_key = $1',
      [apiKey]
    );
    if (!rows.length) return res.status(401).json({ success: false, error: 'Invalid API key' });

    const site = rows[0];
    cache.set(apiKey, { site, expiresAt: Date.now() + CACHE_TTL });

    if (!site.is_active) return res.status(403).json({ success: false, error: 'Site is deactivated' });

    req.site = site;
    next();
  } catch (err) {
    console.error('sdkAuth error:', err);
    res.status(500).json({ success: false, error: 'Auth check failed' });
  }
}

module.exports = sdkAuth;
