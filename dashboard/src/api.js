async function request(path, options = {}) {
  const token = localStorage.getItem('_nxt_token');
  const res = await fetch(path, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    ...options,
  });
  const data = await res.json();
  if (res.status === 401) {
    localStorage.removeItem('_nxt_token');
    window.location.href = '/login';
    throw new Error('Unauthorized');
  }
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

function qs(params) {
  const clean = {};
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') clean[k] = v;
  }
  return new URLSearchParams(clean).toString();
}

export const api = {
  auth: {
    register: (payload) => request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
    login:    (payload) => request('/auth/login',    { method: 'POST', body: JSON.stringify(payload) }),
  },
  sites: {
    list:      ()        => request('/api/sites'),
    create:    (payload) => request('/api/sites', { method: 'POST', body: JSON.stringify(payload) }),
    get:       (id)      => request(`/api/sites/${id}`),
    rotateKey: (id)      => request(`/api/sites/${id}/rotate-key`, { method: 'POST' }),
    delete:    (id)      => request(`/api/sites/${id}`, { method: 'DELETE' }),
  },
  sessions: {
    list: (params) => request(`/api/sessions?${qs(params)}`),
    get:  (id)     => request(`/api/sessions/${id}`),
  },
  visitors: {
    list: (params) => request(`/api/visitors?${qs(params)}`),
    get:  (id)     => request(`/api/visitors/${id}`),
  },
  events: {
    list: (params) => request(`/api/events?${qs(params)}`),
  },
  stats: {
    overview:   (params) => request(`/api/stats/overview?${qs(params)}`),
    products:   (params) => request(`/api/stats/products?${qs(params)}`),
    orders:     (params) => request(`/api/stats/orders?${qs(params)}`),
    timeseries: (params) => request(`/api/stats/timeseries?${qs(params)}`),
    breakdown:  (params) => request(`/api/stats/breakdown?${qs(params)}`),
    activity:   (params) => request(`/api/stats/activity?${qs(params)}`),
    search:     (params) => request(`/api/stats/search?${qs(params)}`),
  },
};
