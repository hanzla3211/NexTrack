import { useState, useEffect } from 'react';
import { api } from '../api';
import { useAutoRefresh } from '../hooks/useAutoRefresh';

const EVENT_TYPES = ['', 'page_view', 'page_leave', 'product_view_start', 'product_view_end', 'add_to_cart', 'order_placed', 'session_end'];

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

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 className="section-title">Events</h1>
          <p className="section-sub" style={{ marginBottom: 0 }}>All tracked events from your site</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <select className="form-input" style={{ width: 'auto' }} value={filter} onChange={e => { setFilter(e.target.value); setPage(1); }}>
            <option value="">All events</option>
            {EVENT_TYPES.filter(Boolean).map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          {sites.length > 1 && (
            <select className="form-input" style={{ width: 'auto' }} value={siteId} onChange={e => { setSiteId(e.target.value); setPage(1); }}>
              {sites.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          )}
        </div>
      </div>

      <div className="card" style={{ overflow: 'auto' }}>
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
              <tr><td colSpan={5} style={{ textAlign: 'center', padding: '2rem' }}>Loading...</td></tr>
            ) : events.length === 0 ? (
              <tr><td colSpan={5} style={{ textAlign: 'center', padding: '2rem', color: 'var(--muted)' }}>No events found</td></tr>
            ) : events.map(e => (
              <tr key={e.id}>
                <td style={{ fontSize: '0.78rem', whiteSpace: 'nowrap' }}>{new Date(e.timestamp).toLocaleString()}</td>
                <td><span className="badge badge-blue">{e.event_name}</span></td>
                <td style={{ fontFamily: 'monospace', fontSize: '0.72rem' }}>{e.visitor_id?.slice(0, 12)}...</td>
                <td style={{ fontSize: '0.75rem', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.page_url || '-'}</td>
                <td style={{ fontSize: '0.72rem', maxWidth: 250, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--accent2)' }}>
                  {e.properties && Object.keys(e.properties).length > 0 ? JSON.stringify(e.properties) : '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', marginTop: '1.5rem' }}>
        <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Prev</button>
        <span style={{ fontSize: '0.8rem', color: 'var(--muted)', lineHeight: '32px' }}>Page {page}</span>
        <button className="btn btn-ghost btn-sm" disabled={events.length < 50} onClick={() => setPage(p => p + 1)}>Next</button>
      </div>
    </>
  );
}
