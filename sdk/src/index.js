(function () {
  'use strict';

  // ── Config ────────────────────────────────────────────────────────────────
  var SESSION_TTL   = 120000;   // 2 min idle → new session
  var FLUSH_MS      = 5000;     // flush event queue every 5s
  var MAX_BATCH     = 20;       // max events per flush
  var HEARTBEAT_MS  = 30000;    // session heartbeat every 30s

  // ── State ─────────────────────────────────────────────────────────────────
  var endpoint      = '';
  var apiKey        = '';
  var visitorId     = '';
  var sessionId     = '';
  var sessionStart  = 0;
  var pageEnteredAt = 0;
  var queue         = [];
  var initialised   = false;

  // ── UUID helper ───────────────────────────────────────────────────────────
  function uuid() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = (Math.random() * 16) | 0;
      return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    });
  }

  // ── Visitor ID (persistent, survives sessions) ────────────────────────────
  function getVisitorId() {
    var KEY = '_nxt_vid';
    var vid = null;
    try { vid = localStorage.getItem(KEY); } catch (e) {}
    if (!vid) {
      vid = 'ntv_' + uuid();
      try { localStorage.setItem(KEY, vid); } catch (e) {}
    }
    return vid;
  }

  // ── Session (30 min TTL) ──────────────────────────────────────────────────
  function getSession() {
    var KEY = '_nxt_session';
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) {}
    if (raw) {
      try {
        var data = JSON.parse(raw);
        if (Date.now() - data.lastActivity < SESSION_TTL) {
          data.lastActivity = Date.now();
          localStorage.setItem(KEY, JSON.stringify(data));
          return data.sessionId;
        }
      } catch (e) {}
    }
    // New session
    var sid = uuid();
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
    var KEY = '_nxt_session';
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var data = JSON.parse(raw);
        data.lastActivity = Date.now();
        localStorage.setItem(KEY, JSON.stringify(data));
      }
    } catch (e) {}
  }

  // ── Transport ─────────────────────────────────────────────────────────────
  function send(path, body) {
    var url = endpoint + path;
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
    body.api_key    = apiKey;  // sendBeacon can't set headers
    try {
      var blob = new Blob([JSON.stringify(body)], { type: 'application/json' });
      navigator.sendBeacon(endpoint + path, blob);
    } catch (e) {}
  }

  // ── Event queue ───────────────────────────────────────────────────────────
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
    var batch = queue.splice(0, MAX_BATCH);
    send('/ingest/event-batch', { events: batch });
  }

  // ── Auto page tracking ────────────────────────────────────────────────────
  function trackPageView() {
    pageEnteredAt = Date.now();
    enqueue('page_view', { url: location.href, title: document.title, referrer: document.referrer });
  }

  function trackPageLeave() {
    if (pageEnteredAt) {
      enqueue('page_leave', { url: location.href, duration_ms: Date.now() - pageEnteredAt });
    }
  }

  // Hook SPA navigation
  function hookHistory() {
    var origPush    = history.pushState;
    var origReplace = history.replaceState;

    history.pushState = function () {
      trackPageLeave();
      origPush.apply(this, arguments);
      trackPageView();
    };
    history.replaceState = function () {
      trackPageLeave();
      origReplace.apply(this, arguments);
      trackPageView();
    };
    window.addEventListener('popstate', function () {
      trackPageLeave();
      trackPageView();
    });
  }

  // ── Public SDK methods ────────────────────────────────────────────────────
  var SDK = {
    init: function (key) {
      if (initialised) return;
      initialised = true;
      apiKey = key;

      // Derive endpoint from the script src URL
      try {
        var scripts = document.getElementsByTagName('script');
        for (var i = 0; i < scripts.length; i++) {
          if (scripts[i].src && scripts[i].src.indexOf('/sdk/sdk.js') > -1) {
            endpoint = new URL(scripts[i].src).origin;
            break;
          }
        }
      } catch (e) {}

      visitorId    = getVisitorId();
      sessionId    = getSession();
      sessionStart = Date.now();

      // Register session on server
      send('/ingest/session', {
        referrer:     document.referrer,
        landing_page: location.href,
        user_agent:   navigator.userAgent,
      });

      trackPageView();
      hookHistory();

      // Flush queue on interval
      setInterval(flush, FLUSH_MS);

      // Heartbeat
      setInterval(function () {
        touchSession();
        send('/ingest/session', {
          referrer:     document.referrer,
          landing_page: location.href,
          user_agent:   navigator.userAgent,
        });
      }, HEARTBEAT_MS);

      // On unload
      window.addEventListener('beforeunload', function () {
        trackPageLeave();
        var duration = Date.now() - sessionStart;
        enqueue('session_end', { duration_ms: duration });
        sendBeacon('/ingest/event-batch-beacon', { events: queue.splice(0) });
      });
    },

    track: function (eventName, properties) {
      enqueue(eventName, properties);
    },

    identify: function (userId, traits) {
      send('/ingest/identify', {
        user_id: userId || null,
        email:   (traits && traits.email) || null,
      });
    },

    trackProductView: function (product) {
      pageEnteredAt = Date.now();
      enqueue('product_view_start', {
        product_id:    product.id,
        product_name:  product.name,
        product_price: product.price,
        url:           product.url || location.href,
      });
    },

    trackProductViewEnd: function (product) {
      var dur = pageEnteredAt ? Date.now() - pageEnteredAt : 0;
      enqueue('product_view_end', {
        product_id:      product.id,
        product_name:    product.name,
        product_price:   product.price,
        view_duration_ms: dur,
        url:             product.url || location.href,
      });
    },

    trackAddToCart: function (product, quantity) {
      enqueue('add_to_cart', {
        product_id:    product.id,
        product_name:  product.name,
        product_price: product.price,
        quantity:       quantity || 1,
      });
    },

    trackOrder: function (order) {
      enqueue('order_placed', {
        order_id:   order.order_id,
        total:      order.total,
        currency:   order.currency || 'USD',
        item_count: order.items ? order.items.length : 0,
        items:      order.items || [],
      });
    },
  };

  // ── Drain the async snippet queue ─────────────────────────────────────────
  var globalName = window['NexTrack'] || 'nxt';
  var stubFn     = window[globalName];
  var q          = (stubFn && stubFn.q) ? stubFn.q : [];

  // Replace stub with real SDK
  window[globalName] = function () {
    var args   = Array.prototype.slice.call(arguments);
    var method = args.shift();
    if (SDK[method]) SDK[method].apply(null, args);
  };
  window.nxt = window[globalName];

  // Process queued calls
  for (var i = 0; i < q.length; i++) {
    window[globalName].apply(null, q[i]);
  }
})();
