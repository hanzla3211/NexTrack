import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';

import { useAutoRefresh } from '../hooks/useAutoRefresh';
import { useTheme } from '../ThemeContext';
import {
  AreaChart, Area, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

const COLORS = ['#1652F0', '#0EA5E9', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#14B8A6'];
const METRIC_TABS = [
  { key: 'sessions',   label: 'Sessions' },
  { key: 'page_views', label: 'Page Views' },
  { key: 'orders',     label: 'Orders' },
  { key: 'revenue',    label: 'Revenue' },
];
const METRIC_COLORS = { sessions: '#1652F0', page_views: '#0EA5E9', orders: '#F59E0B', revenue: '#10B981' };

function formatDate(d, granularity = 'day') {
  const date = new Date(d);
  if (granularity === 'hour') {
    let hours = date.getHours();
    const ampm = hours >= 12 ? 'pm' : 'am';
    hours = hours % 12 || 12;
    return `${hours}${ampm}`;
  }
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getTooltipStyle(theme) {
  return {
    background: theme === 'dark' ? '#1A2035' : '#fff',
    border: `1px solid ${theme === 'dark' ? '#334155' : '#E5E7EB'}`,
    borderRadius: 8,
    fontSize: '0.8rem',
    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.08)',
    color: theme === 'dark' ? '#F1F5F9' : '#1a1f36',
  };
}

function StatCard({ icon, iconClass, label, value, trend, trendUp }) {
  return (
    <div className="stat-card">
      <div className="stat-card-header">
        <div className={`stat-icon ${iconClass}`}>{icon}</div>
        {trend !== undefined && (
          <span className={`stat-trend ${trendUp ? 'stat-trend-up' : 'stat-trend-down'}`}>
            {trendUp ? '↑' : '↓'} {trend}
          </span>
        )}
      </div>
      <p className="stat-label">{label}</p>
      <p className="stat-value">{value}</p>
    </div>
  );
}

function MiniPie({ data, title }) {
  const { theme } = useTheme();
  const tooltipStyle = getTooltipStyle(theme);
  const total = data.reduce((s, d) => s + d.value, 0);
  if (!total) return null;
  return (
    <div className="card" style={{ flex: '1 1 0', minWidth: 220 }}>
      <p style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text)', marginBottom: '0.75rem' }}>{title}</p>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <ResponsiveContainer width={110} height={110}>
          <PieChart>
            <Pie data={data} dataKey="value" innerRadius={28} outerRadius={50} paddingAngle={2} stroke="none">
              {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Pie>
            <Tooltip contentStyle={tooltipStyle} />
          </PieChart>
        </ResponsiveContainer>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
          {data.map((d, i) => (
            <div key={d.name} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.78rem' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: COLORS[i % COLORS.length], flexShrink: 0 }} />
              <span style={{ color: 'var(--text2)', flex: 1 }}>{d.name}</span>
              <span style={{ fontWeight: 600, color: 'var(--text)' }}>{total ? Math.round((d.value / total) * 100) : 0}%</span>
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
    <div className="card" style={{ flex: '1 1 0', minWidth: 300 }}>
      <p style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text)', marginBottom: '0.75rem' }}>{title}</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {rows.map((r, i) => (
          <div key={i} style={{ position: 'relative' }}>
            <div style={{
              position: 'absolute', top: 0, left: 0, bottom: 0,
              width: `${(r[valueKey] / max) * 100}%`,
              background: 'var(--bg3)', borderRadius: 6,
            }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 10px', position: 'relative', zIndex: 1 }}>
              <span style={{ fontSize: '0.82rem', color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, marginRight: 8 }}>
                {r[labelKey]}
              </span>
              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--accent)', whiteSpace: 'nowrap' }}>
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
  const { theme } = useTheme();
  const tooltipStyle = getTooltipStyle(theme);
  const [siteId, setSiteId]     = useState('');
  const [sites, setSites]       = useState([]);
  const [stats, setStats]       = useState(null);
  const [chart, setChart]       = useState([]);
  const [metric, setMetric]     = useState('sessions');
  const [breakdown, setBreakdown] = useState(null);
  const [loading, setLoading]   = useState(true);

  const [activity, setActivity]     = useState([]);
  const [, setTick]                 = useState(0);

  const [timeFilter, setTimeFilter] = useState('7d');
  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    function handleClick(e) {
      if (filterRef.current && !filterRef.current.contains(e.target)) setFilterOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const getFromDate = (filter) => {
    const now = new Date();
    if (filter === '24h') now.setHours(now.getHours() - 24);
    if (filter === '7d') now.setDate(now.getDate() - 7);
    if (filter === '30d') now.setDate(now.getDate() - 30);
    return now.toISOString();
  };

  useEffect(() => {
    api.sites.list().then(r => {
      setSites(r.data);
      if (r.data.length) setSiteId(r.data[0].id);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  useAutoRefresh(() => {
    const from = getFromDate(timeFilter);
    api.stats.overview({ site_id: siteId, from }).then(r => setStats(r.data)).catch(() => {});
    api.stats.breakdown({ site_id: siteId, from }).then(r => setBreakdown(r.data)).catch(() => {});
  }, 10000, [siteId, timeFilter]);

  useAutoRefresh(() => {
    const from = getFromDate(timeFilter);
    const granularity = timeFilter === '24h' ? 'hour' : 'day';
    api.stats.timeseries({ site_id: siteId, metric, from, granularity })
      .then(r => setChart(r.data.map(d => ({ ...d, date: formatDate(d.date, granularity) }))))
      .catch(() => {});
  }, 10000, [siteId, metric, timeFilter]);

  // Fetch recent activity
  useAutoRefresh(() => {
    api.stats.activity({ site_id: siteId, limit: 20 })
      .then(r => setActivity(r.data))
      .catch(() => {});
  }, 10000, [siteId]);

  // Tick every 30s to update relative timestamps
  useEffect(() => {
    const interval = setInterval(() => setTick(t => t + 1), 30000);
    return () => clearInterval(interval);
  }, []);

  if (loading) return <div style={{ padding: '3rem' }}><div className="skeleton" style={{ height: 200 }} /></div>;

  if (!sites.length) {
    return (
      <div style={{ textAlign: 'center', paddingTop: '5rem' }}>
        <div style={{ width: 64, height: 64, borderRadius: 16, background: '#EEF2FF', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.25rem' }}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#1652F0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 3v18h18" /><path d="m19 9-5 5-4-4-3 3" />
          </svg>
        </div>
        <h2 className="section-title" style={{ marginBottom: '0.5rem' }}>No sites yet</h2>
        <p className="section-sub">Go to Settings to register your first site and get your tracking snippet.</p>
      </div>
    );
  }

  return (
    <>
      {/* Page header */}
      <div className="page-header">
        <div>
          <h1 className="section-title">Store Overview</h1>
          <p className="section-sub" style={{ marginBottom: 0 }}>
            Real-time performance metrics for {sites.find(s => s.id === siteId)?.name || 'your site'}.
          </p>
        </div>
        <div className="page-header-actions">
          {sites.length > 1 && (
            <select className="select-styled" value={siteId} onChange={e => setSiteId(e.target.value)}>
              {sites.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          )}
          <div className="filter-dropdown-wrap" ref={filterRef} style={{ position: 'relative' }}>
            <button className="select-styled" style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', paddingRight: '12px' }} onClick={() => setFilterOpen(!filterOpen)}>
              {timeFilter === '24h' ? '24 Hours' : timeFilter === '7d' ? '7 Days' : '30 Days'}
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ transition: 'transform 0.2s', transform: filterOpen ? 'rotate(180deg)' : 'none' }}>
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            {filterOpen && (
              <div className="filter-dropdown" style={{
                position: 'absolute', top: 'calc(100% + 8px)',
                background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: '8px',
                minWidth: '140px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', zIndex: 10,
                animation: 'dropdownIn 0.15s ease', overflow: 'hidden'
              }}>
                {[{v:'24h', l:'24 Hours'}, {v:'7d', l:'7 Days'}, {v:'30d', l:'30 Days'}].map(opt => (
                  <button
                    key={opt.v}
                    className="filter-dropdown-item"
                    style={{
                      width: '100%', textAlign: 'left', background: timeFilter === opt.v ? 'var(--bg3)' : 'transparent',
                      border: 'none', padding: '10px 14px', fontSize: '0.85rem', fontWeight: 500,
                      color: timeFilter === opt.v ? 'var(--text)' : 'var(--text2)',
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      cursor: 'pointer', transition: 'all 0.15s ease',
                      borderBottom: opt.v !== '30d' ? '1px solid var(--border)' : 'none'
                    }}
                    onClick={() => { setTimeFilter(opt.v); setFilterOpen(false); }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg3)'; e.currentTarget.style.color = 'var(--text)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = timeFilter === opt.v ? 'var(--bg3)' : 'transparent'; e.currentTarget.style.color = timeFilter === opt.v ? 'var(--text)' : 'var(--text2)'; }}
                  >
                    <span>{opt.l}</span>
                    {timeFilter === opt.v && (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 6L9 17l-5-5"/></svg>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Stats cards */}
      {stats && (
        <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
          <StatCard
            icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" /><path d="M3 6h18" /><path d="M16 10a4 4 0 0 1-8 0" /></svg>}
            iconClass="stat-icon-blue"
            label="Total Orders"
            value={stats.total_orders.toLocaleString()}
            trend="+12.5%"
            trendUp={true}
          />
          <StatCard
            icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg>}
            iconClass="stat-icon-purple"
            label="Conversion Rate"
            value={`${stats.conversion_rate}%`}
            trend="+2.1%"
            trendUp={true}
          />
          <StatCard
            icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" /></svg>}
            iconClass="stat-icon-teal"
            label="Active Sessions"
            value={(stats.active_sessions ?? 0).toLocaleString()}
            trend="-0.4%"
            trendUp={false}
          />
          <StatCard
            icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 3v18h18" /><path d="m19 9-5 5-4-4-3 3" /></svg>}
            iconClass="stat-icon-orange"
            label="Avg. Order Value"
            value={`$${stats.avg_order_value.toFixed(2)}`}
            trend="+8.3%"
            trendUp={true}
          />
        </div>
      )}

      {/* Chart + Activity */}
      <div className="chart-activity-grid">
        {/* Time series chart */}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div>
              <p style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text)' }}>Order Trends</p>
              <p style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>Daily volume comparison over the last 30 days</p>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {METRIC_TABS.map(t => (
                <button
                  key={t.key}
                  onClick={() => setMetric(t.key)}
                  style={{
                    padding: '4px 12px', borderRadius: 6, fontSize: '0.75rem', fontWeight: 500,
                    border: '1px solid var(--border)', cursor: 'pointer', transition: 'all 0.15s',
                    background: metric === t.key ? 'var(--text)' : 'var(--bg2)',
                    color: metric === t.key ? 'var(--bg)' : 'var(--text2)',
                    borderColor: metric === t.key ? 'var(--text)' : 'var(--border)',
                  }}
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
                  <stop offset="0%" stopColor={METRIC_COLORS[metric]} stopOpacity={0.15} />
                  <stop offset="100%" stopColor={METRIC_COLORS[metric]} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1E293B' : '#E5E7EB'} vertical={false} />
              <XAxis dataKey="date" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v) => metric === 'revenue' ? `$${v.toLocaleString()}` : v.toLocaleString()} />
              <Area type="monotone" dataKey="value" stroke={METRIC_COLORS[metric]} strokeWidth={2} fill="url(#chartGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Recent Activity */}
        <div className="card" style={{ maxHeight: 420, overflowY: 'auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <p style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text)' }}>Recent Activity</p>
            <button
              onClick={() => navigate('/events')}
              style={{ fontSize: '0.78rem', color: 'var(--accent)', fontWeight: 500, background: 'none', border: 'none', cursor: 'pointer' }}
            >View All</button>
          </div>
          {activity.length === 0 && (
            <p style={{ fontSize: '0.82rem', color: 'var(--muted)', textAlign: 'center', padding: '2rem 0' }}>No recent activity yet.</p>
          )}
          {activity.map((item, i) => {
            let icon, iconClass, text, link;

            if (item.type === 'new_visitor') {
              iconClass = 'activity-icon-green';
              icon = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><line x1="19" y1="8" x2="19" y2="14" /><line x1="22" y1="11" x2="16" y2="11" /></svg>;
              const source = item.referrer && item.referrer !== 'Direct' ? ` via ${new URL(item.referrer).hostname.replace('www.', '')}` : '';
              text = <><strong>New visitor</strong> landed on the store{source}.</>;
              link = `/sessions/${item.id}`;
            } else if (item.type === 'return_visitor') {
              iconClass = 'activity-icon-blue';
              icon = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /></svg>;
              text = <><strong>Returning visitor</strong> is back browsing. <span style={{ color: 'var(--muted)' }}>({item.visit_count} visits)</span></>;
              link = `/sessions/${item.id}`;
            } else if (item.type === 'order_placed') {
              iconClass = 'activity-icon-purple';
              icon = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" /><path d="M3 6h18" /><path d="M16 10a4 4 0 0 1-8 0" /></svg>;
              text = <>Order {item.order_id_ext ? <span style={{ color: 'var(--muted)' }}>{item.order_id_ext.toLowerCase()}</span> : ''} <strong>placed</strong> by visitor for <strong style={{ color: 'var(--green)' }}>${item.total_amount.toFixed(2)}</strong>.</>;
              link = '/orders';
            } else if (item.type === 'cart_abandoned') {
              iconClass = 'activity-icon-red';
              icon = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="8" cy="21" r="1" /><circle cx="19" cy="21" r="1" /><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" /><line x1="22" y1="2" x2="13" y2="11" /><line x1="13" y1="2" x2="22" y2="11" /></svg>;
              text = <><strong>Cart abandoned</strong> visitor left without checkout{item.cart_value > 0 ? <> (<strong style={{ color: 'var(--red, #EF4444)' }}>${item.cart_value.toFixed(2)}</strong>)</> : ''}.</>;
              link = `/sessions/${item.id}`;
            }

            return (
              <div
                key={`${item.type}-${item.id}-${i}`}
                className="activity-item"
                onClick={() => link && navigate(link)}
                style={{ cursor: link ? 'pointer' : 'default' }}
              >
                <div className={`activity-icon ${iconClass}`}>{icon}</div>
                <div className="activity-content">
                  <p className="activity-text">{text}</p>
                  <p className="activity-time">{timeAgo(item.ts)}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Pie charts + Insights */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.25rem', marginBottom: '1.25rem' }}>
        {breakdown && (
          <>
            <MiniPie data={breakdown.visitors} title="Traffic Sources" />
            <div className="card">
              <p style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text)', marginBottom: '0.75rem' }}>Insights</p>
              <div className="insight-item">
                <span className="insight-dot" style={{ background: 'var(--green)' }} />
                <span>Conversion rate is <strong>higher</strong> on weekends. Consider launching your next campaign on a Saturday.</span>
              </div>
              <div className="insight-item">
                <span className="insight-dot" style={{ background: 'var(--accent2)' }} />
                <span>Mobile sessions have increased by <strong>20%</strong> this week. Ensure your checkout flow is optimized for touch.</span>
              </div>
            </div>
            {/* Promo card */}
            <div className="promo-card">
              <p style={{ fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '0.1em', color: 'rgba(255,255,255,0.6)', marginBottom: '0.75rem' }}>Intelligence Engine</p>
              <h4>AI-driven predictive analytics now available.</h4>
              <p>Unlock deeper insights with our new intelligence features.</p>
              <button className="promo-btn">Explore Now</button>
            </div>
          </>
        )}
      </div>

      {/* Top pages + Top referrers */}
      {breakdown && (
        <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap' }}>
          <RankTable title="Top Pages" rows={breakdown.pages} labelKey="page" valueKey="views" valueLabel="views" />
          <RankTable title="Top Referrers" rows={breakdown.referrers} labelKey="source" valueKey="visits" valueLabel="visits" />
        </div>
      )}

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
