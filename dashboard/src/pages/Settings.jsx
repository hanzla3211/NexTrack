import { useState, useEffect } from 'react';
import { api } from '../api';

export default function Settings() {
  const [sites, setSites]         = useState([]);
  const [showKey, setShowKey]     = useState({});
  const [newSite, setNewSite]     = useState({ name: '', domain: '' });
  const [creating, setCreating]   = useState(false);
  const [error, setError]         = useState('');
  const [loading, setLoading]     = useState(true);

  const loadSites = () => {
    api.sites.list().then(r => setSites(r.data)).catch(() => {}).finally(() => setLoading(false));
  };

  useEffect(loadSites, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setCreating(true);
    try {
      await api.sites.create(newSite);
      setNewSite({ name: '', domain: '' });
      loadSites();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleRotate = async (siteId) => {
    if (!confirm('Rotate API key? The old key will stop working immediately.')) return;
    try {
      await api.sites.rotateKey(siteId);
      loadSites();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDelete = async (siteId, siteName) => {
    if (!confirm(`Delete "${siteName}"? All tracked data for this site will be permanently lost. This cannot be undone.`)) return;
    try {
      await api.sites.delete(siteId);
      loadSites();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="section-title">Developer Resources</h1>
          <p className="section-sub" style={{ marginBottom: 0 }}>Manage your integration endpoints and secure tracking credentials.</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '2rem', alignItems: 'start' }}>
        {/* Left column: API Access + Sites */}
        <div>
          {/* Create site form */}
          <div className="card" style={{ marginBottom: '1.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
              <div>
                <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text)' }}>API Access</h3>
                <p style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>Authentication keys for server-side requests.</p>
              </div>
              <button className="btn btn-primary btn-sm" onClick={() => document.getElementById('create-form').showModal?.() || document.getElementById('new-site-name').focus()}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                Generate New Key
              </button>
            </div>

            {/* New site inline form */}
            <form onSubmit={handleCreate} style={{
              display: 'flex', gap: '0.75rem', alignItems: 'flex-end', marginBottom: '1.5rem',
              padding: '1rem', background: 'var(--bg3)', borderRadius: 8,
            }}>
              <div className="form-group" style={{ marginBottom: 0, flex: 1 }}>
                <label className="form-label">Site Name</label>
                <input id="new-site-name" className="form-input" placeholder="My Store" required
                  value={newSite.name} onChange={e => setNewSite(s => ({ ...s, name: e.target.value }))} />
              </div>
              <div className="form-group" style={{ marginBottom: 0, flex: 1 }}>
                <label className="form-label">Domain</label>
                <input className="form-input" placeholder="shop.example.com" required
                  value={newSite.domain} onChange={e => setNewSite(s => ({ ...s, domain: e.target.value }))} />
              </div>
              <button type="submit" className="btn btn-primary btn-sm" disabled={creating} style={{ whiteSpace: 'nowrap' }}>
                {creating ? 'Creating...' : 'Create Site'}
              </button>
            </form>
            {error && <p className="error-msg" style={{ marginBottom: '1rem' }}>{error}</p>}

            {/* Sites list */}
            {loading ? (
              <div className="skeleton" style={{ height: 80 }} />
            ) : sites.length === 0 ? (
              <p style={{ color: 'var(--muted)', textAlign: 'center', padding: '2rem 0' }}>No sites registered yet. Create one above.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {sites.map((site, i) => (
                  <div key={site.id} style={{
                    display: 'flex', alignItems: 'center', gap: '1rem', padding: '1rem',
                    background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10,
                  }}>
                    <div style={{
                      width: 40, height: 40, borderRadius: 10,
                      background: i === 0 ? 'var(--text)' : 'var(--bg3)',
                      color: i === 0 ? '#fff' : 'var(--text2)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                    }}>
                      {i === 0 ? (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" /><path d="M2 12h20" /></svg>
                      ) : (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="18" height="18" x="3" y="3" rx="2" /><path d="M7 7h10" /><path d="M7 12h10" /></svg>
                      )}
                    </div>
                    <div style={{ flex: 1 }}>
                      <p style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text)' }}>{site.name}</p>
                      <p style={{ fontSize: '0.75rem', color: 'var(--muted)', fontFamily: 'monospace' }}>
                        {showKey[site.id] ? site.api_key : site.api_key.slice(0, 8) + '\u2022'.repeat(16) + site.api_key.slice(-4)}
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => navigator.clipboard.writeText(site.api_key)}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="14" height="14" x="8" y="8" rx="2" /><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" /></svg>
                        Copy
                      </button>
                      <button className="btn btn-danger btn-sm" onClick={() => handleRotate(site.id)}>
                        Revoke
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Site details (expanded) */}
          {sites.map(site => (
            <div key={site.id} className="card" style={{ marginBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                <div>
                  <p style={{ fontWeight: 600, color: 'var(--text)' }}>{site.name}</p>
                  <p style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>{site.domain}</p>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <span className={`badge ${site.is_active ? 'badge-green' : 'badge-red'}`}>
                    {site.is_active ? 'Active' : 'Inactive'}
                  </span>
                  <button className="btn btn-danger btn-sm" onClick={() => handleDelete(site.id, site.name)}>Delete</button>
                </div>
              </div>

              <div>
                <p className="form-label" style={{ marginBottom: 6 }}>Install Snippet</p>
                <div className="code-block">{`<script>
(function(w,d,s,o,f,js,fjs){
  w['NexTrack']=o;w[o]=w[o]||function(){
    (w[o].q=w[o].q||[]).push(arguments)};
  js=d.createElement(s);
  fjs=d.getElementsByTagName(s)[0];
  js.async=1;js.src=f;
  fjs.parentNode.insertBefore(js,fjs);
})(window,document,'script','nxt',
  '${window.location.protocol}//${window.location.hostname}:5000/sdk/sdk.js');
nxt('init', '${site.api_key}');
</script>`}</div>
                <button
                  className="btn btn-ghost btn-sm"
                  style={{ marginTop: '0.5rem' }}
                  onClick={() => navigator.clipboard.writeText(`<script>\n(function(w,d,s,o,f,js,fjs){\n  w['NexTrack']=o;w[o]=w[o]||function(){(w[o].q=w[o].q||[]).push(arguments)};\n  js=d.createElement(s);fjs=d.getElementsByTagName(s)[0];\n  js.async=1;js.src=f;fjs.parentNode.insertBefore(js,fjs);\n})(window,document,'script','nxt','${window.location.protocol}//${window.location.hostname}:5000/sdk/sdk.js');\nnxt('init', '${site.api_key}');\n</script>`)}
                >
                  Copy Snippet
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Right column: Tracking Implementation + Info */}
        <div>
          <div className="card" style={{ marginBottom: '1.25rem' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text)', marginBottom: '0.5rem' }}>Tracking Implementation</h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--muted)', marginBottom: '1rem' }}>
              Paste this snippet into the &lt;head&gt; of your website to begin collecting telemetry.
            </p>
            <div className="code-block" style={{ fontSize: '0.72rem' }}>{`<script>
  (function(a,i,m,e){
    a.AI = a.AI || [];
    a.AI.push(['init',
      'NXT-${sites[0]?.api_key?.slice(0, 6) || 'XXXXX'}']);
    e = i.createElement('script');
    e.src = '/sdk/sdk.js';
    e.async = 1;
    m = i.getElementsByTagName('script')[0];
    m.parentNode.insertBefore(e,m);
  })(window, document);
</script>`}</div>
          </div>

          <div className="card" style={{ marginBottom: '1.25rem' }}>
            <button className="btn btn-ghost" style={{ width: '100%', justifyContent: 'flex-start', gap: '0.75rem' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              Download SDK Documentation
            </button>
          </div>

          {/* Data Integrity card */}
          <div className="highlight-card">
            <span className="badge badge-green" style={{ marginBottom: '0.75rem' }}>INSIGHT CHIP</span>
            <h4 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '0.5rem' }}>99.9% Data Integrity Guarantee</h4>
            <p style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.7)', lineHeight: 1.6 }}>
              Our globally distributed edge network ensures zero-loss event tracking even during peak simulation loads.
            </p>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="footer">
        <div className="footer-links">
          <a href="#">Developer Portal</a>
          <a href="#">Security Policy</a>
          <a href="#">API Status</a>
        </div>
        <div className="footer-status">
          <span className="footer-status-dot" />
          SOC2 Type II Compliant
        </div>
      </div>
    </>
  );
}
