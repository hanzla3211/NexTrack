import { useState, useEffect } from 'react';
import { api } from '../api';
import { useAutoRefresh } from '../hooks/useAutoRefresh';
import {
  AreaChart, Area, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';

const COLORS = ['#6C63FF', '#00D2FF', '#84FAB0', '#FFD166', '#FF6B6B', '#A78BFA', '#F472B6', '#34D399'];
const METRIC_TABS = [
  { key: 'sessions',   label: 'Sessions' },
  { key: 'page_views', label: 'Page Views' },
  { key: 'orders',     label: 'Orders' },
  { key: 'revenue',    label: 'Revenue' },
];
const METRIC_COLORS = { sessions: '#6C63FF', page_views: '#00D2FF', orders: '#FFD166', revenue: '#84FAB0' };

function fmt(ms) {
  if (!ms) return '0s';
  const s = Math.round(ms / 1000);
  if (s < 60)  return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}

function formatDate(d) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

const tooltipStyle = { background: '#141620', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: '0.8rem' };

function MiniPie({ data, title }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  if (!total) return null;
  return (
    <div className="card" style={{ padding: '1.25rem', flex: '1 1 0', minWidth: 220 }}>
      <p style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.75rem' }}>{title}</p>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <ResponsiveContainer width={120} height={120}>
          <PieChart>
            <Pie data={data} dataKey="value" innerRadius={30} outerRadius={55} paddingAngle={2} stroke="none">
              {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Pie>
            <Tooltip contentStyle={tooltipStyle} />
          </PieChart>
        </ResponsiveContainer>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1 }}>
          {data.map((d, i) => (
            <div key={d.name} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.75rem' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: COLORS[i % COLORS.length], flexShrink: 0 }} />
              <span style={{ color: 'var(--text2)', flex: 1 }}>{d.name}</span>
              <span style={{ fontWeight: 500 }}>{d.value}</span>
              <span style={{ color: 'var(--muted)', fontSize: '0.7rem' }}>({total ? Math.round((d.value / total) * 100) : 0}%)</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function RankTable({ title, rows, labelKey, valueKey, valueLabel }) {
  if (!rows?.length) return null;
  const max = Math.max(...rows.map(r => r[valueKey]));
  return (
    <div className="card" style={{ padding: '1.25rem', flex: '1 1 0', minWidth: 300 }}>
      <p style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.75rem' }}>{title}</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {rows.map((r, i) => (
          <div key={i} style={{ position: 'relative' }}>
            <div style={{
              position: 'absolute', top: 0, left: 0, bottom: 0,
              width: `${(r[valueKey] / max) * 100}%`,
              background: 'rgba(108, 99, 255, 0.08)', borderRadius: 6,
            }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 8px', position: 'relative', zIndex: 1 }}>
              <span style={{ fontSize: '0.78rem', color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, marginRight: 8 }}>
                {r[labelKey]}
              </span>
              <span style={{ fontSize: '0.78rem', fontWeight: 500, color: 'var(--accent2)', whiteSpace: 'nowrap' }}>
                {r[valueKey].toLocaleString()} {valueLabel}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Overview() {
  const [siteId, setSiteId]     = useState('');
  const [sites, setSites]       = useState([]);
  const [stats, setStats]       = useState(null);
  const [chart, setChart]       = useState([]);
  const [metric, setMetric]     = useState('sessions');
  const [breakdown, setBreakdown] = useState(null);
  const [loading, setLoading]   = useState(true);

  useEffect(() => {
    api.sites.list().then(r => {
      setSites(r.data);
      if (r.data.length) setSiteId(r.data[0].id);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  // Stats + breakdown
  useAutoRefresh(() => {
    api.stats.overview({ site_id: siteId }).then(r => setStats(r.data)).catch(() => {});
    api.stats.breakdown({ site_id: siteId }).then(r => setBreakdown(r.data)).catch(() => {});
  }, 10000, [siteId]);

  // Chart (re-fetch when metric changes too)
  useAutoRefresh(() => {
    api.stats.timeseries({ site_id: siteId, metric, granularity: 'day' })
      .then(r => setChart(r.data.map(d => ({ ...d, date: formatDate(d.date) }))))
      .catch(() => {});
  }, 10000, [siteId, metric]);

  if (loading) return <div style={{ padding: '3rem' }}><div className="skeleton" style={{ height: 200 }} /></div>;

  if (!sites.length) {
    return (
      <div style={{ textAlign: 'center', paddingTop: '5rem' }}>
        <p style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>📊</p>
        <h2 className="section-title">No sites yet</h2>
        <p className="section-sub">Go to Settings to register your first site and get your tracking snippet.</p>
      </div>
    );
  }

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 className="section-title">Overview</h1>
          <p className="section-sub" style={{ marginBottom: 0 }}>Real-time analytics for your site</p>
        </div>
        {sites.length > 1 && (
          <select className="form-input" style={{ width: 'auto' }} value={siteId} onChange={e => setSiteId(e.target.value)}>
            {sites.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        )}
      </div>

      {/* Stats cards */}
      {stats && (
        <div className="stats-grid">
          <div className="stat-card"><p className="stat-label">Sessions</p><p className="stat-value">{stats.total_sessions.toLocaleString()}</p></div>
          <div className="stat-card"><p className="stat-label">Unique Visitors</p><p className="stat-value">{stats.unique_visitors.toLocaleString()}</p></div>
          <div className="stat-card"><p className="stat-label">Page Views</p><p className="stat-value">{stats.total_page_views.toLocaleString()}</p></div>
          <div className="stat-card"><p className="stat-label">Orders</p><p className="stat-value">{stats.total_orders.toLocaleString()}</p></div>
          <div className="stat-card"><p className="stat-label">Revenue</p><p className="stat-value">${stats.total_revenue.toLocaleString()}</p></div>
          <div className="stat-card"><p className="stat-label">Conversion Rate</p><p className="stat-value">{stats.conversion_rate}%</p></div>
          <div className="stat-card"><p className="stat-label">Avg Session</p><p className="stat-value">{fmt(stats.avg_session_duration)}</p><p className="stat-sub">{stats.avg_pages_per_session} pages/session</p></div>
          <div className="stat-card"><p className="stat-label">Avg Order Value</p><p className="stat-value">${stats.avg_order_value.toFixed(2)}</p></div>
          <div className="stat-card"><p className="stat-label">Time to Purchase</p><p className="stat-value">{fmt(stats.avg_time_to_purchase)}</p></div>
        </div>
      )}

      {/* Time series chart with metric tabs */}
      <div className="card" style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <p style={{ fontSize: '0.85rem', fontWeight: 600 }}>
            {METRIC_TABS.find(t => t.key === metric)?.label} over time
          </p>
          <div style={{ display: 'flex', gap: 4 }}>
            {METRIC_TABS.map(t => (
              <button
                key={t.key}
                onClick={() => setMetric(t.key)}
                className={`btn btn-sm ${metric === t.key ? 'btn-primary' : 'btn-ghost'}`}
                style={{ fontSize: '0.72rem', padding: '4px 10px' }}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <ResponsiveContainer width="100%" height={280}>
          <AreaChart data={chart}>
            <defs>
              <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={METRIC_COLORS[metric]} stopOpacity={0.3} />
                <stop offset="100%" stopColor={METRIC_COLORS[metric]} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
            <XAxis dataKey="date" stroke="#6B6D7E" fontSize={11} />
            <YAxis stroke="#6B6D7E" fontSize={11} />
            <Tooltip contentStyle={tooltipStyle} formatter={(v) => metric === 'revenue' ? `$${v.toLocaleString()}` : v.toLocaleString()} />
            <Area type="monotone" dataKey="value" stroke={METRIC_COLORS[metric]} strokeWidth={2} fill="url(#chartGrad)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Pie charts row */}
      {breakdown && (
        <div style={{ display: 'flex', gap: '1.25rem', marginTop: '1.25rem', flexWrap: 'wrap' }}>
          <MiniPie data={breakdown.visitors} title="New vs Return Visitors" />
          <MiniPie data={breakdown.devices} title="Devices" />
          <MiniPie data={breakdown.browsers} title="Browsers" />
        </div>
      )}

      {/* Top pages + Top referrers */}
      {breakdown && (
        <div style={{ display: 'flex', gap: '1.25rem', marginTop: '1.25rem', flexWrap: 'wrap' }}>
          <RankTable title="Top Pages" rows={breakdown.pages} labelKey="page" valueKey="views" valueLabel="views" />
          <RankTable title="Top Referrers" rows={breakdown.referrers} labelKey="source" valueKey="visits" valueLabel="visits" />
        </div>
      )}
    </>
  );
}
