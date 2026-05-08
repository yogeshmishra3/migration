import { useState } from 'react';
import { api } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';

export default function ChangeAdminPasswordPage() {
  const { user } = useAuth();
  const [pw1, setPw1] = useState('');
  const [pw2, setPw2] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setMsg(null);
    if (pw1.length < 8) { setMsg({ type: 'err', text: 'Password must be at least 8 characters.' }); return; }
    if (pw1 !== pw2)    { setMsg({ type: 'err', text: 'Passwords do not match.' }); return; }
    setBusy(true);
    try {
      await api.post('/raw/admin-password', { newPassword: pw1 });
      setMsg({ type: 'ok', text: 'Password updated. Use the new password on next login.' });
      setPw1(''); setPw2('');
    } catch (e) {
      setMsg({ type: 'err', text: e.response?.data?.error?.message || 'Update failed.' });
    } finally { setBusy(false); }
  }

  return (
    <div>
      <h2 style={{ marginTop: 0 }}>Change Admin User & Password</h2>
      <form onSubmit={submit} className="card" style={{ maxWidth: 480 }}>
        <label style={{ color: 'var(--muted)', fontSize: 12 }}>Username</label>
        <input value={user?.username || ''} disabled style={{ marginBottom: 12 }} />
        <label style={{ color: 'var(--muted)', fontSize: 12 }}>New Password</label>
        <input type="password" value={pw1} onChange={e => setPw1(e.target.value)} style={{ marginBottom: 12 }} />
        <label style={{ color: 'var(--muted)', fontSize: 12 }}>Confirm Password</label>
        <input type="password" value={pw2} onChange={e => setPw2(e.target.value)} style={{ marginBottom: 12 }} />
        <button disabled={busy}>{busy ? 'Updating…' : 'Update Password'}</button>
        {msg && (
          <div style={{ marginTop: 12, color: msg.type === 'ok' ? 'var(--ok)' : 'var(--danger)' }}>
            {msg.text}
          </div>
        )}
      </form>
    </div>
  );
}
