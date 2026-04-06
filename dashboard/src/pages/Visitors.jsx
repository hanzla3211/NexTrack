import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAutoRefresh } from '../hooks/useAutoRefresh';

const AVATAR_COLORS = ['avatar-blue', 'avatar-purple', 'avatar-teal', 'avatar-orange', 'avatar-pink'];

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
      <div className="page-header">
        <div>
          <h1 className="section-title">Visitors</h1>
          <p className="section-sub" style={{ marginBottom: 0 }}>{total.toLocaleString()} unique visitors tracked</p>
        </div>
        <div className="page-header-actions">
          {sites.length > 1 && (
            <select className="select-styled" value={siteId} onChange={e => { setSiteId(e.target.value); setPage(1); }}>
              {sites.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          )}
        </div>
      </div>

      <div className="card" style={{ overflow: 'auto', padding: 0 }}>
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
              <tr><td colSpan={10} style={{ textAlign: 'center', padding: '2.5rem' }}>
                <div className="skeleton" style={{ height: 20, width: 120, margin: '0 auto' }} />
              </td></tr>
            ) : visitors.length === 0 ? (
              <tr><td colSpan={10} style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--muted)' }}>No visitors yet</td></tr>
            ) : visitors.map((v, i) => (
              <tr key={v.id} onClick={() => navigate(`/visitors/${v.id}`)} style={{ cursor: 'pointer' }}>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <div className={`avatar ${AVATAR_COLORS[i % AVATAR_COLORS.length]}`}>
                      {v.user_email ? v.user_email.charAt(0).toUpperCase() : v.visitor_id?.charAt(0).toUpperCase()}
                    </div>
                    <span style={{ fontFamily: 'monospace', fontSize: '0.75rem', color: 'var(--text2)' }}>{v.visitor_id?.slice(0, 12)}...</span>
                  </div>
                </td>
                <td style={{ color: v.user_email ? 'var(--text)' : 'var(--muted)', fontWeight: v.user_email ? 500 : 400 }}>
                  {v.user_email || 'Anonymous'}
                </td>
                <td><span className={`badge ${v.is_return ? 'badge-green' : 'badge-blue'}`}>{v.is_return ? 'Return' : 'New'}</span></td>
                <td style={{ fontWeight: 500, color: 'var(--text)' }}>{v.total_sessions}</td>
                <td>{v.total_page_views}</td>
                <td>{v.total_orders}</td>
                <td style={{ color: 'var(--green)', fontWeight: 600 }}>${parseFloat(v.total_revenue || 0).toFixed(2)}</td>
                <td style={{ fontSize: '0.82rem', color: 'var(--text2)' }}>{new Date(v.first_seen_at).toLocaleDateString()}</td>
                <td style={{ fontSize: '0.82rem', color: 'var(--text2)' }}>{timeSince(v.last_seen_at)}</td>
                <td><span className="badge badge-gray">{v.device || '-'}</span></td>
              </tr>
            ))}
          </tbody>
        </table>

        {total > 30 && (
          <div style={{ padding: '0.85rem 1rem', borderTop: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
              Page {page} of {Math.ceil(total / 30)}
            </span>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</button>
              <button className="btn btn-dark btn-sm" disabled={page * 30 >= total} onClick={() => setPage(p => p + 1)}>Next</button>
            </div>
          </div>
        )}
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
