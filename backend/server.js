require('dotenv').config();
const fs      = require('fs');
const https   = require('https');
const path    = require('path');
const express = require('express');
const cors    = require('cors');
const pool    = require('./db');

const authRouter     = require('./routes/auth');
const sitesRouter    = require('./routes/sites');
const ingestRouter   = require('./routes/ingest');
const sessionsRouter = require('./routes/sessions');
const eventsRouter   = require('./routes/events');
const statsRouter    = require('./routes/stats');
const visitorsRouter = require('./routes/visitors');

const app  = express();
const PORT = process.env.PORT || 5000;

// ─── CORS ────────────────────────────────────────────────────────────────────
// SDK ingest: any origin can POST events
const sdkCors = cors({
  origin: '*',
  methods: ['POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'x-api-key'],
  maxAge: 86400,
});

// Dashboard: restricted origins
const dashboardOrigins = (process.env.DASHBOARD_ORIGINS || 'http://localhost:3001')
  .split(',').map(o => o.trim());
const dashCors = cors({
  origin: (origin, cb) => {
    if (!origin || dashboardOrigins.includes(origin)) return cb(null, true);
    cb(new Error(`CORS blocked: ${origin}`));
  },
  credentials: true,
});

// ─── Body parsers ────────────────────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ─── Request logger (dev) ────────────────────────────────────────────────────
if (process.env.NODE_ENV !== 'production') {
  app.use((req, _res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
    next();
  });
}

// ─── Serve SDK as static file ────────────────────────────────────────────────
app.use('/sdk', cors({ origin: '*' }), express.static(path.join(__dirname, 'public')));

// ─── Health ──────────────────────────────────────────────────────────────────
app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', db: 'connected', timestamp: new Date().toISOString() });
  } catch {
    res.status(503).json({ status: 'error', db: 'disconnected' });
  }
});

// ─── Routes ──────────────────────────────────────────────────────────────────
// Public auth (dashboard sign-up / login)
app.use('/auth', dashCors, authRouter);

// SDK ingest — open CORS, api-key auth
app.use('/ingest', sdkCors, ingestRouter);

// Dashboard API — restricted CORS, JWT auth
app.use('/api/sites',    dashCors, sitesRouter);
app.use('/api/sessions', dashCors, sessionsRouter);
app.use('/api/events',   dashCors, eventsRouter);
app.use('/api/stats',    dashCors, statsRouter);
app.use('/api/visitors', dashCors, visitorsRouter);

// ─── 404 ─────────────────────────────────────────────────────────────────────
app.use((_req, res) => res.status(404).json({ success: false, error: 'Route not found' }));

// ─── Global error handler ────────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ success: false, error: 'Internal server error' });
});

// ─── Start ───────────────────────────────────────────────────────────────────
const certDir = path.join(__dirname, 'certificates');
const hasCerts = fs.existsSync(path.join(certDir, 'localhost+2.pem'))
  && fs.existsSync(path.join(certDir, 'localhost+2-key.pem'));

if (hasCerts) {
  const httpsOptions = {
    cert: fs.readFileSync(path.join(certDir, 'localhost+2.pem')),
    key:  fs.readFileSync(path.join(certDir, 'localhost+2-key.pem')),
  };
  https.createServer(httpsOptions, app).listen(PORT, () => {
    console.log(`\n🔒 NexTrack API running on https://localhost:${PORT}`);
    console.log(`   Health:    https://localhost:${PORT}/health`);
    console.log(`   SDK:       https://localhost:${PORT}/sdk/sdk.js`);
    console.log(`   Env:       ${process.env.NODE_ENV || 'development'}\n`);
  });
} else {
  app.listen(PORT, () => {
    console.log(`\n🔎 NexTrack API running on http://localhost:${PORT}`);
    console.log(`   Health:    http://localhost:${PORT}/health`);
    console.log(`   SDK:       http://localhost:${PORT}/sdk/sdk.js`);
    console.log(`   Env:       ${process.env.NODE_ENV || 'development'}\n`);
  });
}
