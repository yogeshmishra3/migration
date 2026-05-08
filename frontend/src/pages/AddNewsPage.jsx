import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import DataTable from '../components/DataTable.jsx';

export default function AddNewsPage() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ sub: '', heading: '', msg: '', type: 'news', status: 'A' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  async function refresh() {
    const r = await api.get('/raw/news', { params: { limit: 50 } });
    setItems(r.data.rows);
  }
  useEffect(() => { refresh().catch(() => {}); }, []);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      await api.post('/raw/news', form);
      setForm({ sub: '', heading: '', msg: '', type: 'news', status: 'A' });
      setMsg({ type: 'ok', text: 'News added.' });
      await refresh();
    } catch (e) {
      setMsg({ type: 'err', text: e.response?.data?.error?.message || 'Add failed.' });
    } finally { setBusy(false); }
  }

  return (
    <div>
      <h2 style={{ marginTop: 0 }}>Add News</h2>
      <form onSubmit={submit} className="card" style={{ maxWidth: 720, marginBottom: 16 }}>
        <label style={{ color: 'var(--muted)', fontSize: 12 }}>Subject</label>
        <input value={form.sub} onChange={e => setForm({ ...form, sub: e.target.value })} style={{ marginBottom: 10 }} required />
        <label style={{ color: 'var(--muted)', fontSize: 12 }}>Heading</label>
        <input value={form.heading} onChange={e => setForm({ ...form, heading: e.target.value })} style={{ marginBottom: 10 }} required />
        <label style={{ color: 'var(--muted)', fontSize: 12 }}>Message</label>
        <textarea rows={4} value={form.msg} onChange={e => setForm({ ...form, msg: e.target.value })} style={{ marginBottom: 10 }} required />
        <div style={{ display: 'flex', gap: 8 }}>
          <div style={{ flex: 1 }}>
            <label style={{ color: 'var(--muted)', fontSize: 12 }}>Type</label>
            <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
              <option value="news">News</option>
              <option value="popup">Popup</option>
              <option value="alert">Alert</option>
            </select>
          </div>
          <div style={{ flex: 1 }}>
            <label style={{ color: 'var(--muted)', fontSize: 12 }}>Status</label>
            <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
              <option value="A">Active</option>
              <option value="I">Inactive</option>
            </select>
          </div>
        </div>
        <button style={{ marginTop: 14 }} disabled={busy}>{busy ? 'Saving…' : 'Add News'}</button>
        {msg && (
          <div style={{ marginTop: 12, color: msg.type === 'ok' ? 'var(--ok)' : 'var(--danger)' }}>{msg.text}</div>
        )}
      </form>

      <h3 style={{ marginBottom: 8 }}>Existing News</h3>
      <DataTable
        columns={[
          { key: 'srno', label: '#' },
          { key: 'sub', label: 'Subject' },
          { key: 'heading', label: 'Heading' },
          { key: 'type', label: 'Type' },
          { key: 'status', label: 'Status' },
          { key: 'ttime', label: 'Added', format: 'datetime' },
        ]}
        rows={items}
        rowKey="srno"
        empty="No news yet."
      />
    </div>
  );
}
