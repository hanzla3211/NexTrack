import { useState, useEffect } from 'react';
import { api } from '../api';
import { useAutoRefresh } from '../hooks/useAutoRefresh';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell,
} from 'recharts';

const COLORS = ['#6C63FF', '#00D2FF', '#84FAB0', '#FFD166', '#FF6B6B', '#A78BFA', '#F472B6', '#34D399'];
const tooltipStyle = { background: '#141620', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: '0.8rem' };

function fmt(ms) {
  if (!ms) return '-';
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m ${s % 60}s`;
}

function formatDate(d) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function Orders() {
  const [siteId, setSiteId]       = useState('');
  const [sites, setSites]         = useState([]);
  const [orders, setOrders]       = useState([]);
  const [overview, setOverview]   = useState(null);
  const [products, setProducts]   = useState([]);
  const [revenueChart, setRevenueChart] = useState([]);
  const [loading, setLoading]     = useState(true);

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

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 className="section-title">Orders</h1>
          <p className="section-sub" style={{ marginBottom: 0 }}>Tracked order placements</p>
        </div>
        {sites.length > 1 && (
          <select className="form-input" style={{ width: 'auto' }} value={siteId} onChange={e => setSiteId(e.target.value)}>
            {sites.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        )}
      </div>

      {/* Summary cards */}
      {overview && (
        <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))' }}>
          <div className="stat-card"><p className="stat-label">Total Revenue</p><p className="stat-value">${overview.total_revenue.toLocaleString()}</p></div>
          <div className="stat-card"><p className="stat-label">Total Orders</p><p className="stat-value">{overview.total_orders}</p></div>
          <div className="stat-card"><p className="stat-label">Avg Order Value</p><p className="stat-value">${overview.avg_order_value.toFixed(2)}</p></div>
          <div className="stat-card"><p className="stat-label">Avg Time to Purchase</p><p className="stat-value">{fmt(overview.avg_time_to_purchase)}</p></div>
        </div>
      )}

      {/* Revenue chart + Top products */}
      <div style={{ display: 'flex', gap: '1.25rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        {/* Revenue over time */}
        {revenueChart.length > 0 && (
          <div className="card" style={{ padding: '1.25rem', flex: '2 1 400px', minWidth: 0 }}>
            <p style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.75rem' }}>Revenue over time</p>
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={revenueChart}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#84FAB0" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#84FAB0" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="date" stroke="#6B6D7E" fontSize={11} />
                <YAxis stroke="#6B6D7E" fontSize={11} tickFormatter={v => `$${v}`} />
                <Tooltip contentStyle={tooltipStyle} formatter={v => `$${v.toLocaleString()}`} />
                <Area type="monotone" dataKey="value" stroke="#84FAB0" strokeWidth={2} fill="url(#revGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Top products bar chart */}
        {products.length > 0 && (
          <div className="card" style={{ padding: '1.25rem', flex: '1 1 300px', minWidth: 0 }}>
            <p style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.75rem' }}>Top Products (by views)</p>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={products} layout="vertical" margin={{ left: 10, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" horizontal={false} />
                <XAxis type="number" stroke="#6B6D7E" fontSize={11} />
                <YAxis
                  type="category" dataKey="product_name" stroke="#6B6D7E" fontSize={11} width={100}
                  tickFormatter={v => v?.length > 14 ? v.slice(0, 14) + '...' : v}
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

      {/* Orders table */}
      <div className="card" style={{ overflow: 'auto' }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Order ID</th>
              <th>Total</th>
              <th>Items</th>
              <th>Visitor</th>
              <th>Time to Purchase</th>
              <th>Placed At</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} style={{ textAlign: 'center', padding: '2rem' }}>Loading...</td></tr>
            ) : orders.length === 0 ? (
              <tr><td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: 'var(--muted)' }}>No orders tracked yet</td></tr>
            ) : orders.map(o => (
              <tr key={o.id}>
                <td style={{ fontWeight: 500 }}>{o.order_id_ext || '-'}</td>
                <td style={{ color: '#84FAB0', fontWeight: 500 }}>${parseFloat(o.total_amount || 0).toFixed(2)}</td>
                <td>{o.item_count}</td>
                <td style={{ fontFamily: 'monospace', fontSize: '0.72rem' }}>{o.visitor_id?.slice(0, 12)}...</td>
                <td>{fmt(o.time_to_purchase_ms)}</td>
                <td style={{ fontSize: '0.78rem' }}>{new Date(o.placed_at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
