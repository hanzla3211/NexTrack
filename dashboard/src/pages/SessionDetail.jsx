import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../api';

function fmt(ms) {
  if (!ms) return '-';
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m ${s % 60}s`;
}

const EVENT_COLORS = {
  page_view:          '#6C63FF',
  page_leave:         '#6B6D7E',
  product_view_start: '#00D2FF',
  product_view_end:   '#00D2FF',
  add_to_cart:        '#84FAB0',
  remove_from_cart:   '#FF9A9E',
  order_placed:       '#FFD166',
  session_end:        '#6B6D7E',
};

export default function SessionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.sessions.get(id)
      .then(r => setData(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div style={{ padding: '3rem' }}><div className="skeleton" style={{ height: 300 }} /></div>;
  if (!data) return <p style={{ color: 'var(--muted)', padding: '3rem' }}>Session not found.</p>;

  const { session, events } = data;

  return (
    <>
      <button onClick={() => navigate(-1)} className="btn btn-ghost btn-sm" style={{ marginBottom: '1.25rem' }}>
        &larr; Back to Sessions
      </button>

      {/* Session info */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <h2 className="section-title" style={{ marginBottom: '1rem' }}>Session Details</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '1rem' }}>
          <div><p className="stat-label">Visitor</p><p style={{ fontSize: '0.82rem', fontFamily: 'monospace' }}>{session.visitor_id?.slice(0, 16)}...</p></div>
          <div><p className="stat-label">Email</p><p style={{ fontSize: '0.82rem' }}>{session.user_email || '-'}</p></div>
          <div><p className="stat-label">Visitor Type</p><p style={{ fontSize: '0.82rem' }}><span className={`badge ${session.is_return_visitor ? 'badge-green' : 'badge-blue'}`}>{session.is_return_visitor ? 'Return Visitor' : 'New Visitor'}</span></p></div>
          <div><p className="stat-label">Started</p><p style={{ fontSize: '0.82rem' }}>{new Date(session.started_at).toLocaleString()}</p></div>
          <div><p className="stat-label">Duration</p><p style={{ fontSize: '0.82rem' }}>{fmt(session.duration_ms)}</p></div>
          <div><p className="stat-label">Pages</p><p style={{ fontSize: '0.82rem' }}>{session.page_count}</p></div>
          <div><p className="stat-label">Device</p><p style={{ fontSize: '0.82rem' }}>{session.device} / {session.browser} / {session.os}</p></div>
          <div><p className="stat-label">Location</p><p style={{ fontSize: '0.82rem' }}>{session.country || '-'}{session.city ? `, ${session.city}` : ''}</p></div>
          <div><p className="stat-label">Landing Page</p><p style={{ fontSize: '0.78rem', wordBreak: 'break-all' }}>{session.landing_page || '-'}</p></div>
        </div>
      </div>

      {/* Event timeline */}
      <div className="card">
        <h2 className="section-title" style={{ marginBottom: '1rem' }}>Event Timeline ({events.length})</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
          {events.map((e, i) => (
            <div key={e.id} style={{
              display: 'flex', gap: '1rem', padding: '0.75rem 0',
              borderBottom: i < events.length - 1 ? '1px solid var(--border)' : 'none',
            }}>
              {/* Dot */}
              <div style={{
                width: 10, height: 10, borderRadius: '50%', flexShrink: 0, marginTop: 5,
                background: EVENT_COLORS[e.event_name] || 'var(--muted)',
              }} />
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: 2 }}>
                  <span className="badge badge-blue">{e.event_name}</span>
                  <span style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>{new Date(e.timestamp).toLocaleTimeString()}</span>
                </div>
                {e.page_url && <p style={{ fontSize: '0.75rem', color: 'var(--muted)', wordBreak: 'break-all' }}>{e.page_url}</p>}
                {e.properties && Object.keys(e.properties).length > 0 && (
                  <div style={{ marginTop: 4, fontSize: '0.75rem', color: 'var(--text2)' }}>
                    {Object.entries(e.properties).map(([k, v]) => (
                      <span key={k} style={{ marginRight: '1rem' }}>
                        <span style={{ color: 'var(--muted)' }}>{k}:</span> {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
          {events.length === 0 && (
            <p style={{ color: 'var(--muted)', fontSize: '0.85rem', padding: '1rem 0' }}>No events recorded for this session.</p>
          )}
        </div>
      </div>
    </>
  );
}
