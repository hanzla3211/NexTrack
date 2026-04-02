import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAutoRefresh } from '../hooks/useAutoRefresh';

function fmt(ms) {
  if (!ms) return '-';
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m ${s % 60}s`;
}

export default function Sessions() {
  const [siteId, setSiteId]     = useState('');
  const [sites, setSites]       = useState([]);
  const [sessions, setSessions] = useState([]);
  const [page, setPage]         = useState(1);
  const [total, setTotal]       = useState(0);
  const [loading, setLoading]   = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    api.sites.list().then(r => {
      setSites(r.data);
      if (r.data.length) setSiteId(r.data[0].id);
    }).catch(() => {});
  }, []);

  useAutoRefresh(() => {
    setLoading(true);
    api.sessions.list({ site_id: siteId, page, limit: 30 })
      .then(r => { setSessions(r.data); setTotal(r.pagination?.total || 0); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, 10000, [siteId, page]);

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 className="section-title">Sessions</h1>
          <p className="section-sub" style={{ marginBottom: 0 }}>{total} total sessions</p>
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
              <th>Started</th>
              <th>Duration</th>
              <th>Pages</th>
              <th>Device</th>
              <th>Type</th>
              <th>Browser</th>
              <th>Country</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={9} style={{ textAlign: 'center', padding: '2rem' }}>Loading...</td></tr>
            ) : sessions.length === 0 ? (
              <tr><td colSpan={9} style={{ textAlign: 'center', padding: '2rem', color: 'var(--muted)' }}>No sessions yet</td></tr>
            ) : sessions.map(s => (
              <tr key={s.id} onClick={() => navigate(`/sessions/${s.id}`)} style={{ cursor: 'pointer' }}>
                <td style={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{s.visitor_id?.slice(0, 12)}...</td>
                <td>{s.user_email || <span style={{ color: 'var(--muted)' }}>-</span>}</td>
                <td>{new Date(s.started_at).toLocaleString()}</td>
                <td>{fmt(s.duration_ms)}</td>
                <td>{s.page_count}</td>
                <td><span className={`badge ${s.is_return_visitor ? 'badge-green' : 'badge-blue'}`}>{s.is_return_visitor ? 'Return' : 'New'}</span></td>
                <td><span className="badge badge-blue">{s.device || '-'}</span></td>
                <td>{s.browser || '-'}</td>
                <td>{s.country || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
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
