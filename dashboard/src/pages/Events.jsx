import { useState, useEffect } from 'react';
import { api } from '../api';
import { useAutoRefresh } from '../hooks/useAutoRefresh';

const TABS = [
  { label: 'ALL EVENTS', value: '' },
  { label: 'PAGE VIEWS', value: 'page_view' },
  { label: 'ADD TO CART', value: 'add_to_cart' },
  { label: 'PURCHASE', value: 'order_placed' },
  { label: 'SESSION END', value: 'session_end' },
];

const EVENT_TYPES = ['', 'page_view', 'page_leave', 'product_view_start', 'product_view_end', 'add_to_cart', 'order_placed', 'session_end'];

const EVENT_BADGE_MAP = {
  page_view: 'badge-blue',
  page_leave: 'badge-gray',
  product_view_start: 'badge-blue',
  product_view_end: 'badge-gray',
  add_to_cart: 'badge-green',
  remove_from_cart: 'badge-yellow',
  order_placed: 'badge-green',
  session_end: 'badge-gray',
};

export default function Events() {
  const [siteId, setSiteId]       = useState('');
  const [sites, setSites]         = useState([]);
  const [events, setEvents]       = useState([]);
  const [filter, setFilter]       = useState('');
  const [page, setPage]           = useState(1);
  const [loading, setLoading]     = useState(true);

  useEffect(() => {
    api.sites.list().then(r => {
      setSites(r.data);
      if (r.data.length) setSiteId(r.data[0].id);
    }).catch(() => {});
  }, []);

  useAutoRefresh(() => {
    setLoading(true);
    api.events.list({ site_id: siteId, event_name: filter || undefined, page, limit: 50 })
      .then(r => setEvents(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, 10000, [siteId, filter, page]);

  // Check if properties exists and have values
  const renderProperties = (props) => {
    if (!props || Object.keys(props).length === 0) return <span style={{ color: 'var(--muted)' }}>-</span>;
    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
        {Object.entries(props).map(([k, v]) => (
          <span key={k} style={{ 
            background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: '4px', 
            padding: '2px 6px', fontSize: '0.7rem', color: 'var(--text2)', 
            maxWidth: '150px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' 
          }}>
            <strong style={{ color: 'var(--text)' }}>{k}:</strong> {String(v)}
          </span>
        ))}
      </div>
    );
  };

  return (
    <>
      <div className="page-header" style={{ alignItems: 'flex-start' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '0.5rem' }}>
            <h1 className="section-title" style={{ marginBottom: 0 }}>Event Stream</h1>
            <span style={{ 
              background: 'rgba(20, 184, 166, 0.15)', color: '#14B8A6', 
              display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, 
              padding: '4px 10px', borderRadius: '20px', fontSize: '0.75rem', letterSpacing: '0.05em' 
            }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#14B8A6', animation: 'dropdownIn 1.5s infinite alternate' }} />
              LIVE
            </span>
          </div>
          <p className="section-sub" style={{ marginBottom: 0 }}>Real-time observational telemetry across global nodes.</p>
        </div>
        <div className="page-header-actions" style={{ gap: '12px' }}>
          {sites.length > 1 && (
            <select className="select-styled" value={siteId} onChange={e => { setSiteId(e.target.value); setPage(1); }}>
              {sites.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          )}
          <button className="btn btn-ghost" style={{ fontSize: '0.8rem', padding: '0.5rem 1rem' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>
            PAUSE STREAM
          </button>
          <button className="btn btn-primary" style={{ fontSize: '0.8rem', padding: '0.5rem 1rem' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
            EXPORT REPORT
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '20px', marginBottom: '1.25rem', borderBottom: '1px solid var(--border)' }}>
        {TABS.map(t => (
          <button
            key={t.value}
            onClick={() => { setFilter(t.value); setPage(1); }}
            style={{
              background: 'none', border: 'none', color: filter === t.value ? 'var(--accent)' : 'var(--text2)',
              fontWeight: 600, fontSize: '0.8rem', padding: '10px 0', cursor: 'pointer',
              borderBottom: filter === t.value ? '2px solid var(--accent)' : '2px solid transparent',
              transition: 'all 0.2s', letterSpacing: '0.05em'
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="card" style={{ overflow: 'auto', padding: 0 }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Event</th>
              <th>Visitor</th>
              <th>Page URL</th>
              <th>Properties</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} style={{ textAlign: 'center', padding: '2.5rem' }}>
                <div className="skeleton" style={{ height: 20, width: 120, margin: '0 auto' }} />
              </td></tr>
            ) : events.length === 0 ? (
              <tr><td colSpan={5} style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--muted)' }}>No events found</td></tr>
            ) : events.map(e => (
              <tr key={e.id}>
                <td style={{ fontSize: '0.82rem', whiteSpace: 'nowrap', color: 'var(--text)' }}>{new Date(e.timestamp).toLocaleString()}</td>
                <td><span className={`badge ${EVENT_BADGE_MAP[e.event_name] || 'badge-blue'}`}>{e.event_name?.replace(/_/g, ' ')}</span></td>
                <td style={{ fontFamily: 'monospace', fontSize: '0.75rem', color: 'var(--text2)' }}>{e.visitor_id?.slice(0, 12)}...</td>
                <td style={{ fontSize: '0.78rem', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text2)' }}>{e.page_url || '-'}</td>
                <td style={{ minWidth: 250 }}>
                  {renderProperties(e.properties)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="pagination">
        <button className="page-btn" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>&lt;</button>
        <button className="page-btn active">{page}</button>
        {events.length >= 50 && <button className="page-btn" onClick={() => setPage(p => p + 1)}>{page + 1}</button>}
        <button className="page-btn" disabled={events.length < 50} onClick={() => setPage(p => p + 1)}>&gt;</button>
      </div>

      <div className="footer">
        <p className="footer-copy">&copy; {new Date().getFullYear()} NexTrack Inc. All rights reserved.</p>
        <div className="footer-links">
          <a href="#">Privacy Policy</a>
          <a href="#">Terms of Service</a>
          <a href="#">API Status</a>
        </div>
      </div>
    </>
  );
}
