import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../api';

function fmt(ms) {
  if (!ms) return '-';
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m ${s % 60}s`;
}

export default function VisitorDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.visitors.get(id)
      .then(r => setData(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div style={{ padding: '3rem' }}><div className="skeleton" style={{ height: 300 }} /></div>;
  if (!data) return <p style={{ color: 'var(--muted)', padding: '3rem' }}>Visitor not found.</p>;

  const { visitor, sessions, orders } = data;

  return (
    <>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
        <button
          onClick={() => navigate(-1)}
          style={{
            width: 36, height: 36, borderRadius: 8, border: '1px solid var(--border)',
            background: 'var(--bg2)', display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', color: 'var(--text2)',
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
        <div>
          <h1 className="section-title" style={{ fontSize: '1.25rem' }}>Visitor Profile</h1>
          <p style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>{visitor.user_email || visitor.visitor_id}</p>
        </div>
      </div>

      {/* Visitor info */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1.25rem' }}>
          <div>
            <p className="form-label">Visitor ID</p>
            <p style={{ fontSize: '0.82rem', fontFamily: 'monospace', wordBreak: 'break-all', color: 'var(--text)' }}>{visitor.visitor_id}</p>
          </div>
          <div>
            <p className="form-label">Email</p>
            <p style={{ fontSize: '0.85rem', color: 'var(--text)', fontWeight: 500 }}>{visitor.user_email || '-'}</p>
          </div>
          <div>
            <p className="form-label">User ID</p>
            <p style={{ fontSize: '0.85rem', color: 'var(--text)' }}>{visitor.user_id_ext || '-'}</p>
          </div>
          <div>
            <p className="form-label">Visitor Type</p>
            <span className={`badge ${visitor.is_return ? 'badge-green' : 'badge-blue'}`}>
              {visitor.is_return ? 'Return Visitor' : 'New Visitor'}
            </span>
          </div>
          <div>
            <p className="form-label">First Seen</p>
            <p style={{ fontSize: '0.85rem', color: 'var(--text)' }}>{new Date(visitor.first_seen_at).toLocaleString()}</p>
          </div>
          <div>
            <p className="form-label">Last Seen</p>
            <p style={{ fontSize: '0.85rem', color: 'var(--text)' }}>{new Date(visitor.last_seen_at).toLocaleString()}</p>
          </div>
          <div>
            <p className="form-label">Device</p>
            <p style={{ fontSize: '0.85rem', color: 'var(--text)' }}>{visitor.device} / {visitor.browser} / {visitor.os}</p>
          </div>
          <div>
            <p className="form-label">Location</p>
            <p style={{ fontSize: '0.85rem', color: 'var(--text)' }}>{visitor.country || '-'}{visitor.city ? `, ${visitor.city}` : ''}</p>
          </div>
        </div>
      </div>

      {/* Stats summary */}
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        <div className="stat-card">
          <div className="stat-icon stat-icon-blue" style={{ marginBottom: '0.5rem' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></svg>
          </div>
          <p className="stat-label">Sessions</p>
          <p className="stat-value">{visitor.total_sessions}</p>
        </div>
        <div className="stat-card">
          <div className="stat-icon stat-icon-purple" style={{ marginBottom: '0.5rem' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="18" height="18" x="3" y="3" rx="2" /><path d="M7 7h10" /><path d="M7 12h10" /><path d="M7 17h10" /></svg>
          </div>
          <p className="stat-label">Page Views</p>
          <p className="stat-value">{visitor.total_page_views}</p>
        </div>
        <div className="stat-card">
          <div className="stat-icon stat-icon-teal" style={{ marginBottom: '0.5rem' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" /><path d="M3 6h18" /></svg>
          </div>
          <p className="stat-label">Orders</p>
          <p className="stat-value">{visitor.total_orders}</p>
        </div>
        <div className="stat-card">
          <div className="stat-icon stat-icon-orange" style={{ marginBottom: '0.5rem' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg>
          </div>
          <p className="stat-label">Revenue</p>
          <p className="stat-value" style={{ color: 'var(--green)' }}>${parseFloat(visitor.total_revenue || 0).toFixed(2)}</p>
        </div>
      </div>

      {/* Sessions list */}
      <div className="card" style={{ marginBottom: '1.5rem', overflow: 'auto', padding: 0 }}>
        <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border)' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text)' }}>Sessions ({sessions.length})</h2>
        </div>
        <table className="data-table">
          <thead>
            <tr>
              <th>Started</th>
              <th>Duration</th>
              <th>Pages</th>
              <th>Type</th>
              <th>Device</th>
              <th>Landing Page</th>
            </tr>
          </thead>
          <tbody>
            {sessions.length === 0 ? (
              <tr><td colSpan={6} style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--muted)' }}>No sessions</td></tr>
            ) : sessions.map(s => (
              <tr key={s.id} onClick={() => navigate(`/sessions/${s.id}`)} style={{ cursor: 'pointer' }}>
                <td style={{ fontSize: '0.82rem', color: 'var(--text)' }}>{new Date(s.started_at).toLocaleString()}</td>
                <td style={{ fontWeight: 500 }}>{fmt(s.duration_ms)}</td>
                <td>{s.page_count}</td>
                <td><span className={`badge ${s.is_return_visitor ? 'badge-green' : 'badge-blue'}`}>{s.is_return_visitor ? 'Return' : 'New'}</span></td>
                <td style={{ color: 'var(--text2)' }}>{s.device} / {s.browser}</td>
                <td style={{ fontSize: '0.78rem', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--muted)' }}>{s.landing_page || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Orders list */}
      {orders.length > 0 && (
        <div className="card" style={{ overflow: 'auto', padding: 0 }}>
          <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border)' }}>
            <h2 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text)' }}>Orders ({orders.length})</h2>
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Total</th>
                <th>Items</th>
                <th>Time to Purchase</th>
                <th>Placed At</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o, i) => (
                <tr key={i}>
                  <td style={{ fontWeight: 600, color: 'var(--text)' }}>{o.order_id_ext || '-'}</td>
                  <td style={{ color: 'var(--green)', fontWeight: 600 }}>${parseFloat(o.total_amount || 0).toFixed(2)}</td>
                  <td>{o.item_count}</td>
                  <td>{fmt(o.time_to_purchase_ms)}</td>
                  <td style={{ fontSize: '0.82rem', color: 'var(--text2)' }}>{new Date(o.placed_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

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
