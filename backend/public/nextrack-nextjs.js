/**
 * NexTrack SDK — Next.js / React integration
 *
 * Usage (App Router):
 *   // app/layout.js
 *   import { NexTrackProvider } from '@/lib/nextrack';
 *   export default function RootLayout({ children }) {
 *     return (
 *       <html><body>
 *         <NexTrackProvider apiKey="YOUR_API_KEY" endpoint="http://YOUR_SERVER:5000">
 *           {children}
 *         </NexTrackProvider>
 *       </body></html>
 *     );
 *   }
 *
 * Usage (Pages Router):
 *   // pages/_app.js
 *   import { NexTrackProvider } from '@/lib/nextrack';
 *   export default function App({ Component, pageProps }) {
 *     return (
 *       <NexTrackProvider apiKey="YOUR_API_KEY" endpoint="http://YOUR_SERVER:5000">
 *         <Component {...pageProps} />
 *       </NexTrackProvider>
 *     );
 *   }
 *
 * Manual tracking:
 *   import { nextrack } from '@/lib/nextrack';
 *   nextrack.track('button_click', { label: 'Buy now' });
 *   nextrack.identify('user-123', { email: 'a@b.com' });
 *   nextrack.trackProductView({ id: 'p1', name: 'Shoes', price: 59.99 });
 *   nextrack.trackProductViewEnd({ id: 'p1', name: 'Shoes', price: 59.99 });
 *   nextrack.trackAddToCart({ id: 'p1', name: 'Shoes', price: 59.99 }, 2);
 *   nextrack.trackOrder({ order_id: 'o1', total: 119.98, items: [...] });
 */

'use client';

import { useEffect, useRef, createContext, useContext } from 'react';

// ── Config ────────────────────────────────────────────────────────────────────
const SESSION_TTL  = 120000;  // 2 min idle → new session
const FLUSH_MS     = 5000;    // flush event queue every 5 s
const MAX_BATCH    = 20;      // max events per flush
const HEARTBEAT_MS = 30000;   // session heartbeat every 30 s

// ── Internal state ────────────────────────────────────────────────────────────
let endpoint      = '';
let apiKey        = '';
let visitorId     = '';
let sessionId     = '';
let sessionStart  = 0;
let pageEnteredAt = 0;
let queue         = [];
let initialised   = false;
let flushTimer    = null;
let heartbeatTimer = null;

// ── UUID helper ───────────────────────────────────────────────────────────────
function uuid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    var r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

// ── Visitor ID (persistent, survives sessions) ─────────────────────────────
function getVisitorId() {
  const KEY = '_nxt_vid';
  let vid = null;
  try { vid = localStorage.getItem(KEY); } catch (e) {}
  if (!vid) {
    vid = 'ntv_' + uuid();
    try { localStorage.setItem(KEY, vid); } catch (e) {}
  }
  return vid;
}

// ── Session (TTL-based, with activity tracking) ────────────────────────────
function getSession() {
  const KEY = '_nxt_session';
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) {}
  if (raw) {
    try {
      const data = JSON.parse(raw);
      if (Date.now() - data.lastActivity < SESSION_TTL) {
        data.lastActivity = Date.now();
        localStorage.setItem(KEY, JSON.stringify(data));
        return data.sessionId;
      }
    } catch (e) {}
  }
  const sid = uuid();
  try {
    localStorage.setItem(KEY, JSON.stringify({
      sessionId: sid,
      startedAt: Date.now(),
      lastActivity: Date.now(),
    }));
  } catch (e) {}
  return sid;
}

function touchSession() {
  const KEY = '_nxt_session';
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const data = JSON.parse(raw);
      data.lastActivity = Date.now();
      localStorage.setItem(KEY, JSON.stringify(data));
    }
  } catch (e) {}
}

// ── Transport ─────────────────────────────────────────────────────────────────
function send(path, body) {
  const url = endpoint + path;
  body.visitor_id = visitorId;
  body.session_id = sessionId;
  try {
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey },
      body: JSON.stringify(body),
      keepalive: true,
    }).catch(function () {});
  } catch (e) {}
}

function sendBeacon(path, body) {
  body.visitor_id = visitorId;
  body.session_id = sessionId;
  body.api_key    = apiKey;
  try {
    const blob = new Blob([JSON.stringify(body)], { type: 'application/json' });
    navigator.sendBeacon(endpoint + path, blob);
  } catch (e) {}
}

// ── Event queue ───────────────────────────────────────────────────────────────
function enqueue(eventName, properties) {
  queue.push({
    event_name: eventName,
    properties: properties || {},
    page_url:   location.href,
    page_title: document.title,
    timestamp:  new Date().toISOString(),
  });
  if (queue.length >= MAX_BATCH) flush();
}

function flush() {
  if (!queue.length) return;
  const batch = queue.splice(0, MAX_BATCH);
  send('/ingest/event-batch', { events: batch });
}

// ── Page tracking ─────────────────────────────────────────────────────────────
function trackPageView() {
  pageEnteredAt = Date.now();
  enqueue('page_view', {
    url:      location.href,
    title:    document.title,
    referrer: document.referrer,
  });
}

function trackPageLeave() {
  if (pageEnteredAt) {
    enqueue('page_leave', {
      url:         location.href,
      duration_ms: Date.now() - pageEnteredAt,
    });
  }
}

// ── Core init ─────────────────────────────────────────────────────────────────
function initSDK(key, ep) {
  if (initialised) return;
  if (typeof window === 'undefined') return; // SSR guard
  initialised  = true;
  apiKey       = key;
  endpoint     = ep.replace(/\/+$/, ''); // strip trailing slashes

  visitorId    = getVisitorId();
  sessionId    = getSession();
  sessionStart = Date.now();

  // Register session on the server
  send('/ingest/session', {
    referrer:     document.referrer,
    landing_page: location.href,
    user_agent:   navigator.userAgent,
  });

  // Initial page view
  trackPageView();

  // Flush queue on interval
  flushTimer = setInterval(flush, FLUSH_MS);

  // Session heartbeat
  heartbeatTimer = setInterval(function () {
    touchSession();
    send('/ingest/session', {
      referrer:     document.referrer,
      landing_page: location.href,
      user_agent:   navigator.userAgent,
    });
  }, HEARTBEAT_MS);

  // On unload — final flush via beacon
  window.addEventListener('beforeunload', handleBeforeUnload);
}

function handleBeforeUnload() {
  trackPageLeave();
  const duration = Date.now() - sessionStart;
  enqueue('session_end', { duration_ms: duration });
  sendBeacon('/ingest/event-batch-beacon', { events: queue.splice(0) });
}

// ── Public SDK object (can be imported and used anywhere) ─────────────────────
export const nextrack = {
  /** Manually initialise (called automatically by NexTrackProvider) */
  init: initSDK,

  /** Track a custom event */
  track(eventName, properties) {
    enqueue(eventName, properties);
  },

  /** Identify the current user */
  identify(userId, traits) {
    send('/ingest/identify', {
      user_id: userId || null,
      email:   (traits && traits.email) || null,
    });
  },

  /** Track product view start */
  trackProductView(product) {
    pageEnteredAt = Date.now();
    enqueue('product_view_start', {
      product_id:    product.id,
      product_name:  product.name,
      product_price: product.price,
      url:           product.url || location.href,
    });
  },

  /** Track product view end (captures duration) */
  trackProductViewEnd(product) {
    const dur = pageEnteredAt ? Date.now() - pageEnteredAt : 0;
    enqueue('product_view_end', {
      product_id:       product.id,
      product_name:     product.name,
      product_price:    product.price,
      view_duration_ms: dur,
      url:              product.url || location.href,
    });
  },

  /** Track add-to-cart */
  trackAddToCart(product, quantity) {
    enqueue('add_to_cart', {
      product_id:    product.id,
      product_name:  product.name,
      product_price: product.price,
      quantity:      quantity || 1,
    });
  },

  /** Track order placed */
  trackOrder(order) {
    enqueue('order_placed', {
      order_id:   order.order_id,
      total:      order.total,
      currency:   order.currency || 'USD',
      item_count: order.items ? order.items.length : 0,
      items:      order.items || [],
    });
  },
};

// ── React Context ─────────────────────────────────────────────────────────────
const NexTrackContext = createContext(nextrack);

/**
 * Hook to access the NexTrack SDK from any component.
 * @returns {typeof nextrack}
 */
export function useNexTrack() {
  return useContext(NexTrackContext);
}

// ── Route-change listener (works with App Router & Pages Router) ─────────────
function NexTrackRouteListener() {
  const currentPath = useRef(typeof window !== 'undefined' ? location.href : '');

  useEffect(() => {
    // --- Next.js App Router: intercept pushState / replaceState / popstate ---
    const origPush    = history.pushState;
    const origReplace = history.replaceState;

    function onRouteChange() {
      const newPath = location.href;
      if (newPath !== currentPath.current) {
        trackPageLeave();
        currentPath.current = newPath;
        // Small delay so document.title has updated
        setTimeout(trackPageView, 0);
      }
    }

    history.pushState = function () {
      origPush.apply(this, arguments);
      onRouteChange();
    };

    history.replaceState = function () {
      origReplace.apply(this, arguments);
      onRouteChange();
    };

    window.addEventListener('popstate', onRouteChange);

    return () => {
      // Cleanup on unmount
      history.pushState    = origPush;
      history.replaceState = origReplace;
      window.removeEventListener('popstate', onRouteChange);
    };
  }, []);

  return null; // renders nothing
}

// ── Provider Component ────────────────────────────────────────────────────────
/**
 * Wrap your app with <NexTrackProvider> to auto-initialise tracking.
 *
 * @param {Object} props
 * @param {string} props.apiKey   - Your site API key from the NexTrack dashboard
 * @param {string} props.endpoint - Your NexTrack server URL (e.g. http://172.15.88.152:5000)
 * @param {React.ReactNode} props.children
 */
export function NexTrackProvider({ apiKey: key, endpoint: ep, children }) {
  useEffect(() => {
    initSDK(key, ep);

    return () => {
      // Cleanup timers if component unmounts (e.g. HMR)
      if (flushTimer)     clearInterval(flushTimer);
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      initialised = false;
    };
  }, [key, ep]);

  return (
    <NexTrackContext.Provider value={nextrack}>
      <NexTrackRouteListener />
      {children}
    </NexTrackContext.Provider>
  );
}
