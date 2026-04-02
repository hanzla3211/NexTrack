import { NavLink } from 'react-router-dom';
import { useAuth } from '../AuthContext';

const NAV = [
  { to: '/',          label: 'Overview',  icon: '📊' },
  { to: '/visitors',  label: 'Visitors',  icon: '👥' },
  { to: '/sessions',  label: 'Sessions',  icon: '👤' },
  { to: '/events',    label: 'Events',    icon: '⚡' },
  { to: '/orders',    label: 'Orders',    icon: '🛒' },
  { to: '/settings',  label: 'Settings',  icon: '⚙️' },
];

export default function Sidebar() {
  const { user, logout } = useAuth();

  return (
    <aside style={{
      width: 220, background: 'var(--bg2)', borderRight: '1px solid var(--border)',
      display: 'flex', flexDirection: 'column', padding: '1.5rem 0', flexShrink: 0,
    }}>
      {/* Logo */}
      <div style={{ padding: '0 1.25rem 1.5rem', borderBottom: '1px solid var(--border)', marginBottom: '1rem' }}>
        <span style={{
          fontFamily: 'Syne, sans-serif', fontSize: '1.15rem', fontWeight: 800,
          background: 'linear-gradient(135deg, #6C63FF, #00D2FF)',
          WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
        }}>
          NexTrack
        </span>
        <p style={{ fontSize: '0.68rem', color: 'var(--muted)', marginTop: 2 }}>Analytics Dashboard</p>
      </div>

      {/* Nav links */}
      <nav style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2, padding: '0 0.75rem' }}>
        {NAV.map(n => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.to === '/'}
            style={({ isActive }) => ({
              display: 'flex', alignItems: 'center', gap: '0.6rem',
              padding: '0.6rem 0.75rem', borderRadius: 8, fontSize: '0.85rem', fontWeight: 500,
              color: isActive ? 'var(--text)' : 'var(--muted)',
              background: isActive ? 'rgba(108,99,255,0.1)' : 'transparent',
              transition: 'all 0.15s',
            })}
          >
            <span style={{ fontSize: '1rem' }}>{n.icon}</span>
            {n.label}
          </NavLink>
        ))}
      </nav>

      {/* User / logout */}
      <div style={{ padding: '1rem 1.25rem', borderTop: '1px solid var(--border)' }}>
        <p style={{ fontSize: '0.78rem', fontWeight: 500, marginBottom: 2 }}>{user?.name}</p>
        <p style={{ fontSize: '0.7rem', color: 'var(--muted)', marginBottom: '0.75rem' }}>{user?.email}</p>
        <button onClick={logout} className="btn btn-ghost btn-sm" style={{ width: '100%' }}>Log Out</button>
      </div>
    </aside>
  );
}
