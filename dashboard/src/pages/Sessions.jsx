import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAutoRefresh } from '../hooks/useAutoRefresh';

function fmt(ms) {
  if (!ms) return '-';
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

const INTENSITY_COLORS = ['intensity-blue', 'intensity-green', 'intensity-teal', 'intensity-blue'];

function DeviceIcon({ device }) {
  if (device === 'mobile') return (
    <div className="device-icon">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect width="14" height="20" x="5" y="2" rx="2" ry="2" /><path d="M12 18h.01" />
      </svg>
    </div>
  );
  if (device === 'tablet') return (
    <div className="device-icon">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect width="16" height="20" x="4" y="2" rx="2" ry="2" /><line x1="12" x2="12.01" y1="18" y2="18" />
      </svg>
    </div>
  );
  return (
    <div className="device-icon">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect width="20" height="14" x="2" y="3" rx="2" /><line x1="8" x2="16" y1="21" y2="21" /><line x1="12" x2="12" y1="17" y2="21" />
      </svg>
    </div>
  );
}

export default function Sessions() {
  const [siteId, setSiteId]     = useState('');
  const [sites, setSites]       = useState([]);
  const [sessions, setSessions] = useState([]);
  const [page, setPage]         = useState(1);
  const [total, setTotal]       = useState(0);
  const [loading, setLoading]   = useState(true);
  const [activeCount, setActiveCount] = useState(0);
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
    api.stats.overview({ site_id: siteId })
      .then(r => setActiveCount(r.data.active_sessions ?? 0))
      .catch(() => {});
  }, 10000, [siteId, page]);

  const timeSince = (dateStr) => {
    const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
    if (seconds < 60)    return 'just now';
    if (seconds < 3600)  return `${Math.floor(seconds / 60)} mins ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)} hours ago`;
    return `${Math.floor(seconds / 86400)} days ago`;
  };

  return (
    <>
      {/* Page header */}
      <div className="page-header">
        <div>
          <div className="live-badge" style={{ marginBottom: '0.75rem' }}>
            <span className="live-dot" />
            Live Session Monitoring
          </div>
          <h1 className="section-title">Visitor Sessions</h1>
          <p className="section-sub" style={{ marginBottom: 0 }}>
            Real-time analytical view of unique user paths, interaction density, and session longevity.
          </p>
        </div>
        <div className="page-header-actions">
          {sites.length > 1 && (
            <select className="select-styled" value={siteId} onChange={e => { setSiteId(e.target.value); setPage(1); }}>
              {sites.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          )}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {activeCount > 0 ? (
              <>
                <div style={{ display: 'flex' }}>
                  {['#3B82F6', '#8B5CF6', '#14B8A6'].slice(0, Math.min(3, activeCount)).map((c, i) => (
                    <div key={i} style={{
                      width: 28, height: 28, borderRadius: '50%', background: c, border: '2px solid var(--bg)',
                      marginLeft: i > 0 ? -8 : 0, position: 'relative', zIndex: 3 - i,
                    }} />
                  ))}
                  {activeCount > 3 && (
                    <div style={{
                      width: 28, height: 28, borderRadius: '50%', background: 'var(--bg3)', border: '2px solid var(--bg)',
                      marginLeft: -8, display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '0.6rem', fontWeight: 600, color: 'var(--text2)',
                    }}>+{activeCount - 3}</div>
                  )}
                </div>
                <span style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>{activeCount} active now</span>
              </>
            ) : (
              <span style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>No active users</span>
            )}
          </div>
        </div>
      </div>

      {/* Sessions table */}
      <div className="card" style={{ overflow: 'auto', padding: 0 }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Session ID</th>
              <th>Device</th>
              <th>Location</th>
              <th>Duration</th>
              <th>Intensity</th>
              <th style={{ width: 60 }}></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} style={{ textAlign: 'center', padding: '2.5rem' }}>
                <div className="skeleton" style={{ height: 20, width: 120, margin: '0 auto' }} />
              </td></tr>
            ) : sessions.length === 0 ? (
              <tr><td colSpan={6} style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--muted)' }}>No sessions yet</td></tr>
            ) : sessions.map((s, i) => (
              <tr key={s.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/sessions/${s.id}`)}>
                <td>
                  <div>
                    <span style={{ fontWeight: 600, color: 'var(--text)' }}>#{s.visitor_id?.slice(0, 8).toUpperCase()}</span>
                    <p style={{ fontSize: '0.72rem', color: 'var(--muted)', margin: 0 }}>Started {timeSince(s.started_at)}</p>
                  </div>
                </td>
                <td>
                  <DeviceIcon device={s.device?.toLowerCase()} />
                </td>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" />
                    </svg>
                    <div>
                      <span style={{ fontWeight: 500, color: 'var(--text)' }}>{s.country || 'Unknown'}{s.city ? `, ${s.city}` : ''}</span>
                    </div>
                  </div>
                </td>
                <td style={{ fontWeight: 500, color: 'var(--text)' }}>{fmt(s.duration_ms)}</td>
                <td>
                  <div className="intensity-bar">
                    <div
                      className={`intensity-fill ${INTENSITY_COLORS[i % INTENSITY_COLORS.length]}`}
                      style={{ width: `${Math.min(100, Math.max(15, (s.page_count || 1) * 15))}%` }}
                    />
                  </div>
                </td>
                <td>
                  <button
                    style={{
                      width: 32, height: 32, borderRadius: 8, border: '1px solid var(--border)',
                      background: 'var(--bg2)', color: 'var(--text2)', display: 'flex',
                      alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                      transition: 'all 0.2s ease',
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg3)'; e.currentTarget.style.color = 'var(--text)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'var(--bg2)'; e.currentTarget.style.color = 'var(--text2)'; }}
                    onClick={(e) => { e.stopPropagation(); navigate(`/sessions/${s.id}`); }}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" />
                    </svg>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Pagination */}
        {total > 0 && (
          <div style={{ padding: '0.85rem 1rem', borderTop: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
              Showing {Math.min(sessions.length, 30)} of {total.toLocaleString()} sessions
            </span>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</button>
              <button className="btn btn-dark btn-sm" disabled={page * 30 >= total} onClick={() => setPage(p => p + 1)}>Next</button>
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="footer">
        <div>
          <p className="footer-brand">NexTrack</p>
          <p className="footer-copy">&copy; {new Date().getFullYear()} NexTrack Inc. All rights reserved.</p>
        </div>
        <div className="footer-links">
          <a href="#">Privacy Policy</a>
          <a href="#">Terms of Service</a>
          <a href="#">Contact</a>
          <a href="#">API Status</a>
        </div>
      </div>
    </>
  );
}
