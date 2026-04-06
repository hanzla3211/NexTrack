import { useAuth } from '../AuthContext';

export default function Account() {
  const { user } = useAuth();

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="section-title">My Account</h1>
          <p className="section-sub" style={{ marginBottom: 0 }}>Manage your profile and account preferences.</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem' }}>
        {/* Profile Info */}
        <div className="card">
          <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text)', marginBottom: '1.25rem' }}>Profile Information</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
            <div style={{
              width: 64, height: 64, borderRadius: '50%', background: 'var(--accent)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: '#fff', fontSize: '1.2rem', fontWeight: 700, flexShrink: 0,
            }}>
              {user?.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'U'}
            </div>
            <div>
              <p style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)' }}>{user?.name}</p>
              <p style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>{user?.email}</p>
              <span className="badge badge-green" style={{ marginTop: '0.35rem' }}>Active</span>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input className="form-input" type="text" defaultValue={user?.name || ''} readOnly />
          </div>
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input className="form-input" type="email" defaultValue={user?.email || ''} readOnly />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Role</label>
            <input className="form-input" type="text" defaultValue="Administrator" readOnly />
          </div>
        </div>

        {/* Security */}
        <div className="card">
          <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text)', marginBottom: '1.25rem' }}>Security</h3>

          <div style={{ padding: '1rem', background: 'var(--bg3)', borderRadius: 8, marginBottom: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <p style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text)' }}>Password</p>
                <p style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Last changed 30 days ago</p>
              </div>
              <button className="btn btn-ghost btn-sm">Change</button>
            </div>
          </div>

          <div style={{ padding: '1rem', background: 'var(--bg3)', borderRadius: 8, marginBottom: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <p style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text)' }}>Two-Factor Authentication</p>
                <p style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Add an extra layer of security</p>
              </div>
              <span className="badge badge-yellow">Disabled</span>
            </div>
          </div>

          <div style={{ padding: '1rem', background: 'var(--bg3)', borderRadius: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <p style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text)' }}>Active Sessions</p>
                <p style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>1 device currently signed in</p>
              </div>
              <button className="btn btn-ghost btn-sm">Manage</button>
            </div>
          </div>
        </div>
      </div>

      {/* Danger zone */}
      <div className="card" style={{ marginTop: '1.5rem', borderColor: 'rgba(220,38,38,0.3)' }}>
        <h3 style={{ fontSize: '1rem', fontWeight: 600, color: '#DC2626', marginBottom: '0.5rem' }}>Danger Zone</h3>
        <p style={{ fontSize: '0.82rem', color: 'var(--muted)', marginBottom: '1rem' }}>
          Permanently delete your account and all associated data. This action cannot be undone.
        </p>
        <button className="btn btn-danger btn-sm">Delete Account</button>
      </div>

      {/* Footer */}
      <div className="footer">
        <div className="footer-links">
          <a href="#">Privacy Policy</a>
          <a href="#">Terms of Service</a>
        </div>
        <div className="footer-status">
          <span className="footer-status-dot" />
          Account secured
        </div>
      </div>
    </>
  );
}
