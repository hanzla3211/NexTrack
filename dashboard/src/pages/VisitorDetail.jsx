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
      <button onClick={() => navigate(-1)} className="btn btn-ghost btn-sm" style={{ marginBottom: '1.25rem' }}>
        &larr; Back to Visitors
      </button>

      {/* Visitor info */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <h2 className="section-title" style={{ marginBottom: '1rem' }}>Visitor Profile</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '1rem' }}>
          <div><p className="stat-label">Visitor ID</p><p style={{ fontSize: '0.78rem', fontFamily: 'monospace', wordBreak: 'break-all' }}>{visitor.visitor_id}</p></div>
          <div><p className="stat-label">Email</p><p style={{ fontSize: '0.82rem' }}>{visitor.user_email || '-'}</p></div>
          <div><p className="stat-label">User ID</p><p style={{ fontSize: '0.82rem' }}>{visitor.user_id_ext || '-'}</p></div>
          <div><p className="stat-label">Visitor Type</p><p style={{ fontSize: '0.82rem' }}><span className={`badge ${visitor.is_return ? 'badge-green' : 'badge-blue'}`}>{visitor.is_return ? 'Return Visitor' : 'New Visitor'}</span></p></div>
          <div><p className="stat-label">First Seen</p><p style={{ fontSize: '0.82rem' }}>{new Date(visitor.first_seen_at).toLocaleString()}</p></div>
          <div><p className="stat-label">Last Seen</p><p style={{ fontSize: '0.82rem' }}>{new Date(visitor.last_seen_at).toLocaleString()}</p></div>
          <div><p className="stat-label">Device</p><p style={{ fontSize: '0.82rem' }}>{visitor.device} / {visitor.browser} / {visitor.os}</p></div>
          <div><p className="stat-label">Location</p><p style={{ fontSize: '0.82rem' }}>{visitor.country || '-'}{visitor.city ? `, ${visitor.city}` : ''}</p></div>
        </div>
      </div>

      {/* Stats summary */}
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', marginBottom: '1.5rem' }}>
        <div className="stat-card"><p className="stat-label">Sessions</p><p className="stat-value">{visitor.total_sessions}</p></div>
        <div className="stat-card"><p className="stat-label">Page Views</p><p className="stat-value">{visitor.total_page_views}</p></div>
        <div className="stat-card"><p className="stat-label">Orders</p><p className="stat-value">{visitor.total_orders}</p></div>
        <div className="stat-card"><p className="stat-label">Revenue</p><p className="stat-value">${parseFloat(visitor.total_revenue || 0).toFixed(2)}</p></div>
      </div>

      {/* Sessions list */}
      <div className="card" style={{ marginBottom: '1.5rem', overflow: 'auto' }}>
        <h2 className="section-title" style={{ marginBottom: '1rem' }}>Sessions ({sessions.length})</h2>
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
                <td style={{ fontSize: '0.78rem' }}>{new Date(s.started_at).toLocaleString()}</td>
                <td>{fmt(s.duration_ms)}</td>
                <td>{s.page_count}</td>
                <td><span className={`badge ${s.is_return_visitor ? 'badge-green' : 'badge-blue'}`}>{s.is_return_visitor ? 'Return' : 'New'}</span></td>
                <td>{s.device} / {s.browser}</td>
                <td style={{ fontSize: '0.75rem', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.landing_page || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Orders list */}
      {orders.length > 0 && (
        <div className="card" style={{ overflow: 'auto' }}>
          <h2 className="section-title" style={{ marginBottom: '1rem' }}>Orders ({orders.length})</h2>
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
                  <td style={{ fontWeight: 500 }}>{o.order_id_ext || '-'}</td>
                  <td style={{ color: '#84FAB0', fontWeight: 500 }}>${parseFloat(o.total_amount || 0).toFixed(2)}</td>
                  <td>{o.item_count}</td>
                  <td>{fmt(o.time_to_purchase_ms)}</td>
                  <td style={{ fontSize: '0.78rem' }}>{new Date(o.placed_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
