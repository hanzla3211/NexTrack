import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { useTheme } from '../ThemeContext';
import { api } from '../api';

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

export default function TopBar() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [siteId, setSiteId] = useState('');
  const [, setTick] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const dropdownRef = useRef(null);
  const notifRef = useRef(null);
  const searchRef = useRef(null);
  const searchTimer = useRef(null);

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClick(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setDropdownOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  // Fetch site ID then activity
  useEffect(() => {
    api.sites.list().then(r => {
      if (r.data.length) setSiteId(r.data[0].id);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!siteId) return;
    const fetch = () => api.stats.activity({ site_id: siteId, limit: 10 }).then(r => setNotifications(r.data)).catch(() => {});
    fetch();
    const interval = setInterval(fetch, 15000);
    return () => clearInterval(interval);
  }, [siteId]);

  // Tick every 30s for relative timestamps
  useEffect(() => {
    const interval = setInterval(() => setTick(t => t + 1), 30000);
    return () => clearInterval(interval);
  }, []);

  const handleSearch = (value) => {
    setSearchQuery(value);
    clearTimeout(searchTimer.current);
    if (value.trim().length < 2) {
      setSearchResults(null);
      setSearchOpen(false);
      return;
    }
    searchTimer.current = setTimeout(() => {
      if (!siteId) return;
      api.stats.search({ site_id: siteId, q: value.trim() })
        .then(r => { setSearchResults(r.data); setSearchOpen(true); })
        .catch(() => {});
    }, 300);
  };

  const handleNav = (path) => {
    setDropdownOpen(false);
    navigate(path);
  };

  const handleLogout = () => {
    setDropdownOpen(false);
    logout();
  };

  const initials = user?.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'U';

  return (
    <div className="topbar">
      <div className="topbar-left" style={{ display: 'flex', alignItems: 'center' }}>
        <div ref={searchRef} style={{ position: 'relative', width: '100%', maxWidth: '450px' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)', zIndex: 1 }}>
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="text"
            placeholder="Search sessions, visitors, events..."
            className="form-input"
            value={searchQuery}
            onChange={e => handleSearch(e.target.value)}
            onFocus={() => { if (searchResults) setSearchOpen(true); }}
            style={{ paddingLeft: '36px', background: 'var(--bg2)', borderRadius: '8px', border: '1px solid var(--border)' }}
          />
          {searchOpen && searchResults && (
            <div style={{
              position: 'absolute', top: 'calc(100% + 6px)', left: 0, right: 0,
              background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 10,
              boxShadow: '0 8px 24px rgba(0,0,0,0.2)', zIndex: 100, maxHeight: 380, overflowY: 'auto',
              backdropFilter: 'none',
            }}>
              {searchResults.sessions.length === 0 && searchResults.visitors.length === 0 && searchResults.events.length === 0 && (
                <p style={{ padding: '1.25rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--muted)' }}>No results found.</p>
              )}

              {searchResults.sessions.length > 0 && (
                <>
                  <p style={{ padding: '8px 14px 4px', fontSize: '0.7rem', fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Sessions</p>
                  {searchResults.sessions.map(s => (
                    <div key={s.id} onClick={() => { navigate(`/sessions/${s.id}`); setSearchOpen(false); setSearchQuery(''); }}
                      style={{ padding: '8px 14px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10, transition: 'background 0.15s' }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--bg3)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" /></svg>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ fontSize: '0.82rem', color: 'var(--text)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {s.visitor_id?.slice(0, 12)} — {s.device || 'unknown'}
                        </p>
                        <p style={{ fontSize: '0.7rem', color: 'var(--muted)', margin: 0 }}>{s.country || 'Unknown'}{s.city ? `, ${s.city}` : ''}</p>
                      </div>
                    </div>
                  ))}
                </>
              )}

              {searchResults.visitors.length > 0 && (
                <>
                  <p style={{ padding: '8px 14px 4px', fontSize: '0.7rem', fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em', borderTop: searchResults.sessions.length ? '1px solid var(--border)' : 'none' }}>Visitors</p>
                  {searchResults.visitors.map(v => (
                    <div key={v.id} onClick={() => { navigate(`/visitors/${v.id}`); setSearchOpen(false); setSearchQuery(''); }}
                      style={{ padding: '8px 14px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10, transition: 'background 0.15s' }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--bg3)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--green)" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /></svg>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ fontSize: '0.82rem', color: 'var(--text)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {v.user_email || v.visitor_id?.slice(0, 16)}
                        </p>
                        <p style={{ fontSize: '0.7rem', color: 'var(--muted)', margin: 0 }}>{v.total_sessions} sessions · {v.total_orders} orders</p>
                      </div>
                    </div>
                  ))}
                </>
              )}

              {searchResults.events.length > 0 && (
                <>
                  <p style={{ padding: '8px 14px 4px', fontSize: '0.7rem', fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em', borderTop: (searchResults.sessions.length || searchResults.visitors.length) ? '1px solid var(--border)' : 'none' }}>Events</p>
                  {searchResults.events.map(e => (
                    <div key={e.id} onClick={() => { navigate(e.session_id ? `/sessions/${e.session_id}` : '/events'); setSearchOpen(false); setSearchQuery(''); }}
                      style={{ padding: '8px 14px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10, transition: 'background 0.15s' }}
                      onMouseEnter={ev => ev.currentTarget.style.background = 'var(--bg3)'}
                      onMouseLeave={ev => ev.currentTarget.style.background = 'transparent'}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" strokeWidth="2"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" /></svg>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ fontSize: '0.82rem', color: 'var(--text)', margin: 0 }}>{e.event_name}</p>
                        <p style={{ fontSize: '0.7rem', color: 'var(--muted)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.page_title || e.page_url || e.visitor_id?.slice(0, 16)}</p>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="topbar-right">
        {/* Theme toggle */}
        <button className="topbar-icon-btn" onClick={toggleTheme} title={theme === 'dark' ? 'Light mode' : 'Dark mode'} style={{ border: 'none', background: 'transparent' }}>
          {theme === 'dark' ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2" /><path d="M12 20v2" />
              <path d="m4.93 4.93 1.41 1.41" /><path d="m17.66 17.66 1.41 1.41" />
              <path d="M2 12h2" /><path d="M20 12h2" />
              <path d="m6.34 17.66-1.41 1.41" /><path d="m19.07 4.93-1.41 1.41" />
            </svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          )}
        </button>

        {/* Notifications */}
        <div className="topbar-dropdown-wrap" ref={notifRef}>
          <button className="topbar-icon-btn" onClick={() => { setNotifOpen(!notifOpen); setDropdownOpen(false); }} title="Notifications" style={{ border: 'none', background: 'transparent' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
              <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
            </svg>
            {notifications.length > 0 && <span className="topbar-notif-dot" style={{ background: '#06b6d4', width: 8, height: 8 }} />}
          </button>
          {notifOpen && (
            <div className="topbar-dropdown topbar-notif-dropdown">
              <div className="topbar-dropdown-header">
                <span style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text)' }}>Notifications</span>
                <span style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>{notifications.length} recent</span>
              </div>
              {notifications.length === 0 && (
                <p style={{ fontSize: '0.82rem', color: 'var(--muted)', textAlign: 'center', padding: '1.5rem 0' }}>No notifications yet.</p>
              )}
              {notifications.slice(0, 6).map((item, i) => {
                let icon, iconBg, iconColor, text, link;

                if (item.type === 'new_visitor') {
                  iconBg = 'rgba(16,185,129,0.12)'; iconColor = 'var(--green)';
                  icon = <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><line x1="19" y1="8" x2="19" y2="14" /><line x1="22" y1="11" x2="16" y2="11" /></svg>;
                  text = 'New visitor landed on store';
                  link = `/sessions/${item.id}`;
                } else if (item.type === 'return_visitor') {
                  iconBg = 'rgba(59,130,246,0.12)'; iconColor = 'var(--accent)';
                  icon = <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /></svg>;
                  text = `Returning visitor (${item.visit_count} visits)`;
                  link = `/sessions/${item.id}`;
                } else if (item.type === 'order_placed') {
                  iconBg = 'rgba(139,92,246,0.12)'; iconColor = '#8B5CF6';
                  icon = <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" /><path d="M3 6h18" /></svg>;
                  text = `Order placed for $${item.total_amount.toFixed(2)}`;
                  link = '/orders';
                } else if (item.type === 'cart_abandoned') {
                  iconBg = 'rgba(239,68,68,0.12)'; iconColor = '#EF4444';
                  icon = <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="8" cy="21" r="1" /><circle cx="19" cy="21" r="1" /><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" /></svg>;
                  text = `Cart abandoned${item.cart_value > 0 ? ` ($${item.cart_value.toFixed(2)})` : ''}`;
                  link = `/sessions/${item.id}`;
                }

                return (
                  <div
                    key={`${item.type}-${item.id}-${i}`}
                    className="topbar-notif-item"
                    onClick={() => { if (link) { navigate(link); setNotifOpen(false); } }}
                    style={{ cursor: link ? 'pointer' : 'default' }}
                  >
                    <div className="topbar-notif-icon" style={{ background: iconBg, color: iconColor }}>{icon}</div>
                    <div>
                      <p style={{ fontSize: '0.82rem', color: 'var(--text)' }}>{text}</p>
                      <p style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>{timeAgo(item.ts)}</p>
                    </div>
                  </div>
                );
              })}
              <div className="topbar-dropdown-footer" onClick={() => { setNotifOpen(false); navigate('/events'); }}>
                View all notifications
              </div>
            </div>
          )}
        </div>

        {/* Settings Gear */}
        <button className="topbar-icon-btn" onClick={() => handleNav('/settings')} title="Settings" style={{ border: 'none', background: 'transparent' }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        </button>

        {/* Profile */}
        <div className="topbar-dropdown-wrap" ref={dropdownRef}>
          <button className="topbar-profile-btn" onClick={() => { setDropdownOpen(!dropdownOpen); setNotifOpen(false); }} style={{ padding: '0.4rem', border: 'none', background: 'transparent' }}>
            <div className="topbar-avatar" style={{ borderRadius: '4px', width: 28, height: 28 }}>
              {/* If user profile image exists we would render it here, otherwise initial */}
              {initials}
            </div>
            <div className="topbar-user-info" style={{ marginLeft: '4px' }}>
              <span className="topbar-user-name" style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>ADMIN</span>
            </div>
          </button>
          {dropdownOpen && (
            <div className="topbar-dropdown">
              <div className="topbar-dropdown-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <div className="topbar-avatar" style={{ width: 36, height: 36, fontSize: '0.75rem' }}>{initials}</div>
                  <div>
                    <p style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text)' }}>{user?.name}</p>
                    <p style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>{user?.email}</p>
                  </div>
                </div>
              </div>
              <div className="topbar-dropdown-divider" />
              <button className="topbar-dropdown-item" onClick={() => handleNav('/account')}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
                </svg>
                My Account
              </button>
              <button className="topbar-dropdown-item" onClick={() => handleNav('/settings')}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
                Settings
              </button>
              <div className="topbar-dropdown-divider" />
              <button className="topbar-dropdown-item topbar-dropdown-danger" onClick={handleLogout}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
