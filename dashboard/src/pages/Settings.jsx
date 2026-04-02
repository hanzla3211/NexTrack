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
      <h1 className="section-title">Settings</h1>
      <p className="section-sub">Manage your sites and tracking snippets</p>

      {/* Create site form */}
      <div className="card" style={{ marginBottom: '2rem', maxWidth: 500 }}>
        <p style={{ fontWeight: 600, fontSize: '0.9rem', marginBottom: '1rem' }}>Add New Site</p>
        <form onSubmit={handleCreate}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Site Name</label>
              <input className="form-input" placeholder="My Store" required
                value={newSite.name} onChange={e => setNewSite(s => ({ ...s, name: e.target.value }))} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Domain</label>
              <input className="form-input" placeholder="shop.example.com" required
                value={newSite.domain} onChange={e => setNewSite(s => ({ ...s, domain: e.target.value }))} />
            </div>
          </div>
          {error && <p className="error-msg">{error}</p>}
          <button type="submit" className="btn btn-primary btn-sm" style={{ marginTop: '1rem' }} disabled={creating}>
            {creating ? 'Creating...' : 'Create Site'}
          </button>
        </form>
      </div>

      {/* Sites list */}
      {loading ? (
        <div className="skeleton" style={{ height: 100 }} />
      ) : sites.length === 0 ? (
        <p style={{ color: 'var(--muted)' }}>No sites registered yet. Create one above.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {sites.map(site => (
            <div key={site.id} className="card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div>
                  <p style={{ fontWeight: 600, fontSize: '0.95rem' }}>{site.name}</p>
                  <p style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>{site.domain}</p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span className={`badge ${site.is_active ? 'badge-green' : 'badge-red'}`}>
                    {site.is_active ? 'Active' : 'Inactive'}
                  </span>
                  <button className="btn btn-danger btn-sm" onClick={() => handleDelete(site.id, site.name)}>Delete Site</button>
                </div>
              </div>

              {/* API Key */}
              <div style={{ marginBottom: '1rem' }}>
                <p className="stat-label">API Key</p>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: 4 }}>
                  <code style={{ fontSize: '0.78rem', color: 'var(--accent2)', flex: 1, wordBreak: 'break-all' }}>
                    {showKey[site.id] ? site.api_key : site.api_key.slice(0, 8) + '•'.repeat(32) + site.api_key.slice(-8)}
                  </code>
                  <button className="btn btn-ghost btn-sm" onClick={() => setShowKey(s => ({ ...s, [site.id]: !s[site.id] }))}>
                    {showKey[site.id] ? 'Hide' : 'Show'}
                  </button>
                  <button className="btn btn-ghost btn-sm" onClick={() => navigator.clipboard.writeText(site.api_key)}>Copy</button>
                  <button className="btn btn-danger btn-sm" onClick={() => handleRotate(site.id)}>Rotate</button>
                </div>
              </div>

              {/* Snippet */}
              <div>
                <p className="stat-label" style={{ marginBottom: 6 }}>Install Snippet</p>
                <div className="code-block">{`<script>
(function(w,d,s,o,f,js,fjs){
  w['NexTrack']=o;w[o]=w[o]||function(){(w[o].q=w[o].q||[]).push(arguments)};
  js=d.createElement(s);fjs=d.getElementsByTagName(s)[0];
  js.async=1;js.src=f;fjs.parentNode.insertBefore(js,fjs);
})(window,document,'script','nxt','${window.location.protocol}//${window.location.hostname}:5000/sdk/sdk.js');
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
      )}
    </>
  );
}
