import { useState, useEffect } from 'react';
import { api } from '../api';
import { useAutoRefresh } from '../hooks/useAutoRefresh';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell,
} from 'recharts';

const COLORS = ['#1652F0', '#0EA5E9', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#14B8A6'];
const AVATAR_COLORS = ['avatar-blue', 'avatar-purple', 'avatar-teal', 'avatar-orange', 'avatar-pink'];
const tooltipStyle = {
  background: '#fff', border: '1px solid #E5E7EB', borderRadius: 8,
  fontSize: '0.8rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.08)',
};

function formatDate(d) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function timeSince(dateStr) {
  const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (seconds < 60)    return 'just now';
  if (seconds < 3600)  return `${Math.floor(seconds / 60)} mins ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hours ago`;
  return `${Math.floor(seconds / 86400)} days ago`;
}

function getInitials(name) {
  if (!name) return '?';
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

function getStatus(order) {
  if (!order.total_amount || parseFloat(order.total_amount) === 0) return 'cancelled';
  if (order.time_to_purchase_ms && order.time_to_purchase_ms > 0) return 'success';
  return 'pending';
}

export default function Orders() {
  const [siteId, setSiteId]       = useState('');
  const [sites, setSites]         = useState([]);
  const [orders, setOrders]       = useState([]);
  const [overview, setOverview]   = useState(null);
  const [products, setProducts]   = useState([]);
  const [revenueChart, setRevenueChart] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    api.sites.list().then(r => {
      setSites(r.data);
      if (r.data.length) setSiteId(r.data[0].id);
    }).catch(() => {});
  }, []);

  useAutoRefresh(() => {
    setLoading(true);
    Promise.all([
      api.stats.orders({ site_id: siteId }),
      api.stats.overview({ site_id: siteId }),
      api.stats.products({ site_id: siteId }),
      api.stats.timeseries({ site_id: siteId, metric: 'revenue', granularity: 'day' }),
    ]).then(([ord, ov, prod, rev]) => {
      setOrders(ord.data);
      setOverview(ov.data);
      setProducts(prod.data.slice(0, 8));
      setRevenueChart(rev.data.map(d => ({ ...d, date: formatDate(d.date) })));
    }).catch(() => {}).finally(() => setLoading(false));
  }, 10000, [siteId]);

  const filteredOrders = statusFilter === 'all'
    ? orders
    : orders.filter(o => getStatus(o) === statusFilter);

  return (
    <>
      {/* Page header */}
      <div className="page-header">
        <div>
          <h1 className="section-title">Order Management</h1>
          <p className="section-sub" style={{ marginBottom: 0 }}>Real-time processing of incoming enterprise transactions</p>
        </div>
        <div className="page-header-actions">
          {sites.length > 1 && (
            <select className="select-styled" value={siteId} onChange={e => setSiteId(e.target.value)}>
              {sites.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          )}
          <button className="btn btn-ghost">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
            Export CSV
          </button>
          <button className="btn btn-dark">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
            Manual Entry
          </button>
        </div>
      </div>

      {/* Filter bar + Total Volume */}
      <div className="orders-filter-grid">
        <div className="filter-toolbar" style={{ marginBottom: 0 }}>
          <div className="filter-group">
            <span className="filter-label">Transaction Status</span>
            <div style={{ display: 'flex', gap: 4 }}>
              {['all', 'success', 'pending'].map(s => (
                <button
                  key={s}
                  className={`filter-btn ${statusFilter === s ? 'active' : ''}`}
                  onClick={() => setStatusFilter(s)}
                >
                  {s === 'all' ? 'All Status' : s.charAt(0).toUpperCase() + s.slice(1)}
                </button>
              ))}
            </div>
          </div>
          <div className="filter-group">
            <span className="filter-label">Date Window</span>
            <select className="select-styled">
              <option>Last 30 Days</option>
              <option>Last 7 Days</option>
              <option>Last 24 Hours</option>
            </select>
          </div>
          <div className="live-badge" style={{ marginLeft: 'auto' }}>
            <span className="live-dot" />
            Live Updates
          </div>
        </div>

        {overview && (
          <div className="highlight-card">
            <p className="highlight-label">Total Volume (24H)</p>
            <p className="highlight-value">${overview.total_revenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
            <div className="highlight-trend">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m19 9-5 5-4-4-3 3" /></svg>
              +12.4% vs. yesterday
            </div>
          </div>
        )}
      </div>

      {/* Orders table */}
      <div className="card" style={{ overflow: 'auto', padding: 0 }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Order ID</th>
              <th>Customer Name</th>
              <th>Status</th>
              <th>Order Value</th>
              <th>Time</th>
              <th style={{ width: 40 }}></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} style={{ textAlign: 'center', padding: '2.5rem' }}>
                <div className="skeleton" style={{ height: 20, width: 120, margin: '0 auto' }} />
              </td></tr>
            ) : filteredOrders.length === 0 ? (
              <tr><td colSpan={6} style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--muted)' }}>No orders tracked yet</td></tr>
            ) : filteredOrders.map((o, i) => {
              const status = getStatus(o);
              const orderId = o.order_id_ext || `ORD-${String(o.id).slice(0, 4)}`;
              const visitorName = o.visitor_id ? `Visitor ${o.visitor_id.slice(0, 6)}` : 'Unknown';
              return (
                <tr key={o.id}>
                  <td style={{ fontWeight: 600, color: 'var(--text)' }}>#{orderId}</td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <div className={`avatar ${AVATAR_COLORS[i % AVATAR_COLORS.length]}`}>
                        {getInitials(visitorName)}
                      </div>
                      <span style={{ fontWeight: 500, color: 'var(--text)' }}>{visitorName}</span>
                    </div>
                  </td>
                  <td>
                    <span className={`status-badge ${status === 'success' ? 'status-success' : status === 'pending' ? 'status-pending' : 'status-cancelled'}`}>
                      {status}
                    </span>
                  </td>
                  <td style={{ fontWeight: 600, color: 'var(--text)' }}>${parseFloat(o.total_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  <td style={{ color: 'var(--muted)', fontSize: '0.82rem' }}>{timeSince(o.placed_at)}</td>
                  <td>
                    <button style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted)', padding: 4 }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="12" cy="19" r="1.5" /></svg>
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {filteredOrders.length > 0 && (
          <div style={{ padding: '0.85rem 1rem', borderTop: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>Showing 1 to {filteredOrders.length} of {orders.length} transactions</span>
            <div className="pagination" style={{ margin: 0 }}>
              <button className="page-btn" disabled>&lt;</button>
              <button className="page-btn active">1</button>
              <button className="page-btn">2</button>
              <button className="page-btn">3</button>
              <span style={{ color: 'var(--muted)', fontSize: '0.82rem', padding: '0 4px' }}>...</span>
              <button className="page-btn">&gt;</button>
            </div>
          </div>
        )}
      </div>

      {/* Revenue chart + Top products */}
      <div style={{ display: 'flex', gap: '1.25rem', marginTop: '1.5rem', flexWrap: 'wrap' }}>
        {revenueChart.length > 0 && (
          <div className="card" style={{ flex: '2 1 400px', minWidth: 0 }}>
            <p style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text)', marginBottom: '0.75rem' }}>Revenue over time</p>
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={revenueChart}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10B981" stopOpacity={0.15} />
                    <stop offset="100%" stopColor="#10B981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                <XAxis dataKey="date" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#94A3B8" fontSize={11} tickFormatter={v => `$${v}`} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={v => `$${v.toLocaleString()}`} />
                <Area type="monotone" dataKey="value" stroke="#10B981" strokeWidth={2} fill="url(#revGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
        {products.length > 0 && (
          <div className="card" style={{ flex: '1 1 300px', minWidth: 0 }}>
            <p style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text)', marginBottom: '0.75rem' }}>Top Products (by views)</p>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={products} layout="vertical" margin={{ left: 10, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" horizontal={false} />
                <XAxis type="number" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis
                  type="category" dataKey="product_name" stroke="#94A3B8" fontSize={11} width={100}
                  tickFormatter={v => v?.length > 14 ? v.slice(0, 14) + '...' : v} tickLine={false}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="views" radius={[0, 4, 4, 0]}>
                  {products.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="footer">
        <div>
          <p className="footer-brand">NexTrack Inc.</p>
          <p className="footer-copy">&copy; {new Date().getFullYear()} NexTrack Inc. All rights reserved.</p>
        </div>
        <div className="footer-links">
          <a href="#">Privacy Policy</a>
          <a href="#">Terms of Service</a>
          <a href="#">Contact</a>
          <a href="#">API Status</a>
        </div>
        <div className="footer-status">
          <span className="footer-status-dot" />
          GLOBAL NODE STATUS: OPTIMAL
        </div>
      </div>
    </>
  );
}
