import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAutoRefresh } from '../hooks/useAutoRefresh';

export default function Visitors() {
  const [siteId, setSiteId]       = useState('');
  const [sites, setSites]         = useState([]);
  const [visitors, setVisitors]   = useState([]);
  const [page, setPage]           = useState(1);
  const [total, setTotal]         = useState(0);
  const [loading, setLoading]     = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    api.sites.list().then(r => {
      setSites(r.data);
      if (r.data.length) setSiteId(r.data[0].id);
    }).catch(() => {});
  }, []);

  useAutoRefresh(() => {
    setLoading(true);
    api.visitors.list({ site_id: siteId, page, limit: 30 })
      .then(r => { setVisitors(r.data); setTotal(r.pagination?.total || 0); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, 10000, [siteId, page]);

  function timeSince(dateStr) {
    const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
    if (seconds < 60)    return 'just now';
    if (seconds < 3600)  return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    return `${Math.floor(seconds / 86400)}d ago`;
  }

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 className="section-title">Visitors</h1>
          <p className="section-sub" style={{ marginBottom: 0 }}>{total} unique visitors</p>
        </div>
        {sites.length > 1 && (
          <select className="form-input" style={{ width: 'auto' }} value={siteId} onChange={e => { setSiteId(e.target.value); setPage(1); }}>
            {sites.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        )}
      </div>

      <div className="card" style={{ overflow: 'auto' }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Visitor</th>
              <th>Email</th>
              <th>Type</th>
              <th>Sessions</th>
              <th>Page Views</th>
              <th>Orders</th>
              <th>Revenue</th>
              <th>First Seen</th>
              <th>Last Seen</th>
              <th>Device</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={10} style={{ textAlign: 'center', padding: '2rem' }}>Loading...</td></tr>
            ) : visitors.length === 0 ? (
              <tr><td colSpan={10} style={{ textAlign: 'center', padding: '2rem', color: 'var(--muted)' }}>No visitors yet</td></tr>
            ) : visitors.map(v => (
              <tr key={v.id} onClick={() => navigate(`/visitors/${v.id}`)} style={{ cursor: 'pointer' }}>
                <td style={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{v.visitor_id?.slice(0, 16)}...</td>
                <td>{v.user_email || <span style={{ color: 'var(--muted)' }}>Anonymous</span>}</td>
                <td><span className={`badge ${v.is_return ? 'badge-green' : 'badge-blue'}`}>{v.is_return ? 'Return' : 'New'}</span></td>
                <td>{v.total_sessions}</td>
                <td>{v.total_page_views}</td>
                <td>{v.total_orders}</td>
                <td style={{ color: '#84FAB0', fontWeight: 500 }}>${parseFloat(v.total_revenue || 0).toFixed(2)}</td>
                <td style={{ fontSize: '0.78rem' }}>{new Date(v.first_seen_at).toLocaleDateString()}</td>
                <td style={{ fontSize: '0.78rem' }}>{timeSince(v.last_seen_at)}</td>
                <td><span className="badge badge-blue">{v.device || '-'}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {total > 30 && (
        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', marginTop: '1.5rem' }}>
          <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Prev</button>
          <span style={{ fontSize: '0.8rem', color: 'var(--muted)', lineHeight: '32px' }}>Page {page}</span>
          <button className="btn btn-ghost btn-sm" disabled={page * 30 >= total} onClick={() => setPage(p => p + 1)}>Next</button>
        </div>
      )}
    </>
  );
}
