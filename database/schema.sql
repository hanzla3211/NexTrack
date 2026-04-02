\encoding UTF8
-- ============================================================
--  NexTrack — E-Commerce Analytics Service
--  PostgreSQL 14+
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- USERS  (dashboard accounts — the site owners)
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  name          VARCHAR(255) NOT NULL,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- SITES  (each registered site gets a unique API key)
-- ============================================================
CREATE TABLE IF NOT EXISTS sites (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       VARCHAR(255) NOT NULL,
  domain     VARCHAR(255) NOT NULL,
  api_key    VARCHAR(64)  NOT NULL UNIQUE,
  is_active  BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- VISITORS  (one row per unique visitor per site)
-- ============================================================
CREATE TABLE IF NOT EXISTS visitors (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  site_id         UUID NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  visitor_id      VARCHAR(64) NOT NULL,
  user_email      VARCHAR(255),
  user_id_ext     VARCHAR(255),
  first_seen_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  total_sessions  INTEGER DEFAULT 1,
  total_page_views INTEGER DEFAULT 0,
  is_return       BOOLEAN DEFAULT FALSE,
  total_orders    INTEGER DEFAULT 0,
  total_revenue   NUMERIC(12, 2) DEFAULT 0,
  device          VARCHAR(255),
  browser         VARCHAR(100),
  os              VARCHAR(100),
  country         VARCHAR(100),
  city            VARCHAR(100),
  last_ip         INET,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(site_id, visitor_id)
);

-- ============================================================
-- SESSIONS  (one row per visitor session, created by SDK)
-- ============================================================
CREATE TABLE IF NOT EXISTS sessions (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  site_id      UUID NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  visitor_id   VARCHAR(64) NOT NULL,
  user_email   VARCHAR(255),
  user_id_ext  VARCHAR(255),
  started_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at     TIMESTAMPTZ,
  duration_ms  INTEGER,
  page_count   INTEGER DEFAULT 0,
  device       VARCHAR(255),
  browser      VARCHAR(100),
  os           VARCHAR(100),
  country      VARCHAR(100),
  city         VARCHAR(100),
  is_return_visitor BOOLEAN DEFAULT FALSE,
  ip           INET,
  referrer     VARCHAR(2048),
  landing_page VARCHAR(2048),
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- EVENTS  (every tracked action — append-only log)
-- ============================================================
CREATE TABLE IF NOT EXISTS events (
  id          BIGSERIAL PRIMARY KEY,
  site_id     UUID NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  session_id  UUID REFERENCES sessions(id) ON DELETE SET NULL,
  visitor_id  VARCHAR(64) NOT NULL,
  event_name  VARCHAR(100) NOT NULL,
  properties  JSONB DEFAULT '{}',
  page_url    VARCHAR(2048),
  page_title  VARCHAR(512),
  timestamp   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- TRACKED ORDERS  (denormalized from order_placed events)
-- ============================================================
CREATE TABLE IF NOT EXISTS tracked_orders (
  id                  BIGSERIAL PRIMARY KEY,
  site_id             UUID NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  session_id          UUID REFERENCES sessions(id) ON DELETE SET NULL,
  visitor_id          VARCHAR(64) NOT NULL,
  order_id_ext        VARCHAR(255),
  total_amount        NUMERIC(12, 2),
  currency            VARCHAR(10) DEFAULT 'USD',
  item_count          INTEGER,
  items               JSONB DEFAULT '[]',
  time_to_purchase_ms INTEGER,
  placed_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at          TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- PRODUCT VIEWS  (denormalized from product_view_end events)
-- ============================================================
CREATE TABLE IF NOT EXISTS product_views (
  id               BIGSERIAL PRIMARY KEY,
  site_id          UUID NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  session_id       UUID REFERENCES sessions(id) ON DELETE SET NULL,
  visitor_id       VARCHAR(64) NOT NULL,
  product_id_ext   VARCHAR(255),
  product_name     VARCHAR(512),
  product_price    NUMERIC(12, 2),
  view_duration_ms INTEGER,
  page_url         VARCHAR(2048),
  viewed_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_sessions_site       ON sessions(site_id);
CREATE INDEX IF NOT EXISTS idx_sessions_visitor    ON sessions(visitor_id);
CREATE INDEX IF NOT EXISTS idx_sessions_started    ON sessions(started_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_site         ON events(site_id);
CREATE INDEX IF NOT EXISTS idx_events_session      ON events(session_id);
CREATE INDEX IF NOT EXISTS idx_events_name         ON events(event_name);
CREATE INDEX IF NOT EXISTS idx_events_timestamp    ON events(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_tracked_orders_site ON tracked_orders(site_id);
CREATE INDEX IF NOT EXISTS idx_product_views_site  ON product_views(site_id);
CREATE INDEX IF NOT EXISTS idx_sites_api_key       ON sites(api_key);
CREATE INDEX IF NOT EXISTS idx_visitors_site       ON visitors(site_id);
CREATE INDEX IF NOT EXISTS idx_visitors_visitor    ON visitors(site_id, visitor_id);

-- ============================================================
-- TRIGGERS
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_sites_updated BEFORE UPDATE ON sites
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_visitors_updated BEFORE UPDATE ON visitors
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
