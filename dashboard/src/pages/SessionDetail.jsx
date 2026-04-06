import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../api';

function fmt(ms) {
  if (!ms) return '-';
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}m ${sec}s`;
}

const EVENT_COLORS = {
  page_view:          '#1652F0',
  page_leave:         '#94A3B8',
  product_view_start: '#0EA5E9',
  product_view_end:   '#0EA5E9',
  add_to_cart:        '#10B981',
  remove_from_cart:   '#F59E0B',
  order_placed:       '#10B981',
  session_end:        '#94A3B8',
};

const EVENT_LABELS = {
  page_view: 'Page View',
  page_leave: 'Page Leave',
  product_view_start: 'Product View',
  product_view_end: 'Product View End',
  add_to_cart: 'Added to Cart',
  remove_from_cart: 'Removed from Cart',
  order_placed: 'Checkout Started',
  session_end: 'Session Ended',
};

export default function SessionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('pages');

  useEffect(() => {
    api.sessions.get(id)
      .then(r => setData(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div style={{ padding: '3rem' }}><div className="skeleton" style={{ height: 300 }} /></div>;
  if (!data) return <p style={{ color: 'var(--muted)', padding: '3rem' }}>Session not found.</p>;

  const { session, events } = data;

  // Aggregate page views and time spent
  const sortedEvents = [...events].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  const pageStatsMap = {};
  let currentUrl = null;
  let currentStartTime = null;

  sortedEvents.forEach((e) => {
    if (e.page_url && !pageStatsMap[e.page_url]) {
      pageStatsMap[e.page_url] = { url: e.page_url, views: 0, timeSpentMs: 0 };
    }

    if (e.event_name === 'page_view') {
      if (currentUrl && currentStartTime && pageStatsMap[currentUrl]) {
        pageStatsMap[currentUrl].timeSpentMs += (new Date(e.timestamp) - currentStartTime);
      }
      currentUrl = e.page_url || null;
      currentStartTime = new Date(e.timestamp);
      if (currentUrl) pageStatsMap[currentUrl].views += 1;
    } else if (e.event_name === 'page_leave') {
      if (currentUrl && currentStartTime && e.page_url === currentUrl) {
        pageStatsMap[currentUrl].timeSpentMs += (new Date(e.timestamp) - currentStartTime);
        currentStartTime = null; 
      }
    } else if (e.event_name === 'session_end') {
       if (currentUrl && currentStartTime && pageStatsMap[currentUrl]) {
        pageStatsMap[currentUrl].timeSpentMs += (new Date(e.timestamp) - currentStartTime);
        currentStartTime = null;
      }     
    }
  });

  const topPages = Object.values(pageStatsMap).sort((a,b) => b.timeSpentMs - a.timeSpentMs).slice(0, 6);
  const maxTime = Math.max(...topPages.map(p => p.timeSpentMs), 1000);

  const orderEvent = events.find(e => e.event_name === 'order_placed');
  const orderProps = orderEvent ? orderEvent.properties : null;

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
        <div style={{ flex: 1 }}>
          <h1 className="section-title" style={{ fontSize: '1.25rem' }}>
            Session #{session.visitor_id?.slice(0, 8).toUpperCase()}
          </h1>
          <p style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
            ACTIVE {fmt(session.duration_ms)} AGO &bull; {session.country?.toUpperCase() || 'UNKNOWN'}{session.city ? `, ${session.city.toUpperCase()}` : ''}
          </p>
        </div>
        <button className="btn btn-ghost">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" /><polyline points="16 6 12 2 8 6" /><line x1="12" y1="2" x2="12" y2="15" />
          </svg>
          Share Report
        </button>
      </div>

      {/* Info cards */}
      <div className="info-grid">
        <div className="info-card">
          <p className="info-card-label">Visitor Identity</p>
          <p className="info-card-value" style={{ fontSize: '1rem', fontFamily: 'monospace' }}>{session.visitor_id?.slice(0, 14)}</p>
          <p className="info-card-sub">
            <span className={`badge ${session.is_return_visitor ? 'badge-green' : 'badge-blue'}`}>
              {session.is_return_visitor ? 'Return' : 'New'}
            </span>
          </p>
        </div>
        <div className="info-card">
          <p className="info-card-label">Tech Stack</p>
          <p className="info-card-value" style={{ fontSize: '1rem' }}>{session.browser || '-'}</p>
          <p className="info-card-sub">{session.os || '-'} &bull; {session.device || '-'}</p>
        </div>
        <div className="info-card">
          <p className="info-card-label">Session Duration</p>
          <p className="info-card-value" style={{ color: 'var(--accent2)' }}>{fmt(session.duration_ms)}</p>
          <p className="info-card-sub">Average: {session.page_count} pages</p>
        </div>
        <div className="info-card">
          <p className="info-card-label">Total Actions</p>
          <p className="info-card-value">
            {events.length} Events
            {events.length > 10 && (
              <span className="badge badge-green" style={{ marginLeft: 8, fontSize: '0.6rem', verticalAlign: 'middle' }}>INSIGHT</span>
            )}
          </p>
          <p className="info-card-sub">{events.filter(e => e.event_name === 'add_to_cart' || e.event_name === 'order_placed').length} High intent markers</p>
        </div>
      </div>

      {/* Session replay placeholder + Event timeline */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: '1.25rem' }}>
        {/* Session Highlights */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', height: 500 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text)' }}>Session Info</h3>
            <div style={{ display: 'flex', background: 'var(--bg3)', borderRadius: 8, padding: 4, border: '1px solid var(--border)' }}>
              <button 
                onClick={() => setActiveTab('pages')} 
                style={{ padding: '4px 12px', borderRadius: 6, border: 'none', background: activeTab === 'pages' ? 'var(--text)' : 'transparent', color: activeTab === 'pages' ? 'var(--bg)' : 'var(--text2)', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}
              >Top Pages</button>
              <button 
                onClick={() => setActiveTab('order')} 
                style={{ padding: '4px 12px', borderRadius: 6, border: 'none', background: activeTab === 'order' ? 'var(--text)' : 'transparent', color: activeTab === 'order' ? 'var(--bg)' : 'var(--text2)', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}
              >Order Details</button>
            </div>
          </div>
          
          {activeTab === 'pages' ? (
            <>
              <p style={{ fontSize: '0.82rem', color: 'var(--muted)', marginBottom: '1.5rem', flexShrink: 0 }}>Top pages by time spent during this session.</p>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflowY: 'auto', border: '1px solid var(--border)', borderRadius: '12px' }}>
                {topPages.length > 0 ? topPages.map((p, i) => {
                  const displayUrl = p.url.replace(/^https?:\/\/[^/]+/, '') || '/';
                  return (
                    <div key={p.url} style={{ 
                      display: 'flex', flexDirection: 'column', gap: '0.75rem', 
                      padding: '1rem', background: i % 2 === 0 ? 'transparent' : 'var(--bg3)',
                      borderBottom: i < topPages.length - 1 ? '1px solid var(--border)' : 'none'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', maxWidth: '65%' }}>
                           <div style={{ 
                             width: 26, height: 26, borderRadius: '50%', background: 'var(--bg2)', 
                             border: '1px solid var(--border)', display: 'flex', alignItems: 'center', 
                             justifyContent: 'center', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text)', flexShrink: 0 
                           }}>
                             {i + 1}
                           </div>
                           <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                             <span style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={p.url}>
                               {displayUrl === '/' ? 'Homepage' : displayUrl}
                             </span>
                           </div>
                        </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <span className="badge badge-blue" style={{ fontSize: '0.65rem', padding: '3px 8px' }}>
                        {p.views} Views
                      </span>
                      <span style={{ color: 'var(--text)', fontSize: '0.85rem', fontWeight: 600 }}>
                        {fmt(p.timeSpentMs)}
                      </span>
                    </div>
                  </div>
                  <div style={{ height: 6, background: 'var(--bg2)', borderRadius: 3, overflow: 'hidden', border: '1px solid var(--border2)' }}>
                    <div style={{ 
                      height: '100%', 
                      width: `${Math.min(100, (p.timeSpentMs / maxTime) * 100)}%`, 
                      background: 'linear-gradient(90deg, var(--accent) 0%, #0EA5E9 100%)', 
                      borderRadius: 3,
                      transition: 'width 1s cubic-bezier(0.4, 0, 0.2, 1)'
                    }} />
                  </div>
                </div>
              );
            }) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1, padding: '2rem' }}>
                <p style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>Not enough data to calculate highlights.</p>
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          <p style={{ fontSize: '0.82rem', color: 'var(--muted)', marginBottom: '1.5rem', flexShrink: 0 }}>Purchase details linked to this session.</p>
          {orderProps ? (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '1.25rem', border: '1px solid var(--accent)', borderRadius: '12px', background: 'var(--bg3)', boxShadow: '0 4px 20px rgba(22, 82, 240, 0.05)', overflowY: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.5rem', paddingBottom: '1rem', borderBottom: '1px solid var(--border)' }}>
                 <div>
                   <p style={{ color: 'var(--muted)', fontSize: '0.7rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Order ID</p>
                   <p style={{ color: 'var(--text)', fontSize: '0.95rem', fontWeight: 700, fontFamily: 'monospace', marginTop: 4 }}>{orderProps.order_id}</p>
                 </div>
                 <div style={{ textAlign: 'right' }}>
                   <p style={{ color: 'var(--muted)', fontSize: '0.7rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Total Amount</p>
                   <p style={{ color: 'var(--green)', fontSize: '1.25rem', fontWeight: 800, marginTop: 4 }}>{orderProps.total?.toLocaleString()} {orderProps.currency}</p>
                 </div>
              </div>
              <div style={{ flex: 1, overflowY: 'auto' }}>
                 <p style={{ color: 'var(--text)', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.75rem' }}>Items Purchased ({orderProps.item_count})</p>
                 <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                   {orderProps.items && orderProps.items.map((item, idx) => (
                      <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.75rem', background: 'var(--bg2)', borderRadius: 8, border: '1px solid var(--border)' }}>
                         <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                            <div style={{ background: 'var(--bg)', border: '1px solid var(--border2)', color: 'var(--text2)', borderRadius: 6, width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 600 }}>
                              {item.qty || item.quantity || 1}x
                            </div>
                            <span style={{ color: 'var(--text)', fontSize: '0.85rem', fontWeight: 500 }}>{item.name || item.product_name || `Unknown Product (SKU: ${item.sku})`}</span>
                         </div>
                         <span style={{ color: 'var(--text2)', fontSize: '0.85rem', fontWeight: 600, marginTop: 4 }}>{item.price || item.product_price} {orderProps.currency}</span>
                      </div>
                   ))}
                 </div>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, padding: '3rem', border: '1px dashed var(--border)', borderRadius: '12px', background: 'var(--bg2)' }}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="2" style={{ marginBottom: '1rem' }}>
                <circle cx="9" cy="21" r="1" />
                <circle cx="20" cy="21" r="1" />
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
              </svg>
              <p style={{ color: 'var(--text)', fontSize: '0.95rem', fontWeight: 600 }}>No Order Placed</p>
              <p style={{ color: 'var(--muted)', fontSize: '0.8rem', textAlign: 'center', marginTop: '0.35rem', maxWidth: 220 }}>This visitor did not complete a purchase during this session.</p>
            </div>
          )}
        </>
      )}
    </div>

        {/* Event Timeline */}
        <div className="card" style={{ maxHeight: 500, overflowY: 'auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text)' }}>Event Timeline</h3>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z" />
            </svg>
          </div>
          {events.length === 0 ? (
            <p style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>No events recorded for this session.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {events.map((e, i) => {
                const color = EVENT_COLORS[e.event_name] || '#94A3B8';
                const label = EVENT_LABELS[e.event_name] || e.event_name;
                const isError = e.event_name === 'page_leave' && e.properties?.error;
                const isHighIntent = e.event_name === 'add_to_cart' || e.event_name === 'order_placed';
                return (
                  <div key={e.id} className="timeline-item">
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0 }}>
                      <div className="timeline-dot" style={{
                        background: isError ? '#EF4444' : color,
                        boxShadow: isHighIntent ? `0 0 0 3px ${color}33` : 'none',
                      }} />
                      {i < events.length - 1 && (
                        <div style={{ width: 2, flex: 1, background: 'var(--border)', minHeight: 20 }} />
                      )}
                    </div>
                    <div className="timeline-content" style={{ flex: 1 }}>
                      <p className="timeline-title" style={{ color: isError ? '#EF4444' : 'var(--text)' }}>
                        {isError ? 'API Error' : label}
                      </p>
                      <p className="timeline-desc">
                        {e.page_url ? e.page_url : ''}
                        {e.properties && Object.keys(e.properties).length > 0 && !e.page_url && (
                          <span>{Object.entries(e.properties).map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(', ')}</span>
                        )}
                      </p>
                    </div>
                    <span className="timeline-time">{new Date(e.timestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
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
