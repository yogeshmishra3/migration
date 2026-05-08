import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import DataTable from '../components/DataTable.jsx';

export default function AddProductDeliveryPage() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({
    product_code: '', product_name: '',
    prod_cost: '', prod_quntity: 1,
    deliverydate: new Date().toISOString().slice(0, 10),
    delivery_status: 'PENDING', Memb_code: '',
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  async function refresh() {
    const r = await api.get('/raw/productdelivery', { params: { limit: 50 } });
    setItems(r.data.rows);
  }
  useEffect(() => { refresh().catch(() => {}); }, []);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      await api.post('/raw/productdelivery', form);
      setForm({ ...form, product_code: '', product_name: '', prod_cost: '', Memb_code: '' });
      setMsg({ type: 'ok', text: 'Delivery added.' });
      await refresh();
    } catch (e) {
      setMsg({ type: 'err', text: e.response?.data?.error?.message || 'Add failed.' });
    } finally { setBusy(false); }
  }

  return (
    <div>
      <h2 style={{ marginTop: 0 }}>Add Product Delivery</h2>
      <form onSubmit={submit} className="card" style={{ maxWidth: 720, marginBottom: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div><label style={{ color: 'var(--muted)', fontSize: 12 }}>Product Code</label>
            <input value={form.product_code} onChange={e => setForm({ ...form, product_code: e.target.value })} required /></div>
          <div><label style={{ color: 'var(--muted)', fontSize: 12 }}>Product Name</label>
            <input value={form.product_name} onChange={e => setForm({ ...form, product_name: e.target.value })} required /></div>
          <div><label style={{ color: 'var(--muted)', fontSize: 12 }}>Cost</label>
            <input type="number" step="0.01" value={form.prod_cost} onChange={e => setForm({ ...form, prod_cost: e.target.value })} required /></div>
          <div><label style={{ color: 'var(--muted)', fontSize: 12 }}>Quantity</label>
            <input type="number" value={form.prod_quntity} onChange={e => setForm({ ...form, prod_quntity: e.target.value })} required /></div>
          <div><label style={{ color: 'var(--muted)', fontSize: 12 }}>Delivery Date</label>
            <input type="date" value={form.deliverydate} onChange={e => setForm({ ...form, deliverydate: e.target.value })} required /></div>
          <div><label style={{ color: 'var(--muted)', fontSize: 12 }}>Member Code</label>
            <input type="number" value={form.Memb_code} onChange={e => setForm({ ...form, Memb_code: e.target.value })} required /></div>
          <div><label style={{ color: 'var(--muted)', fontSize: 12 }}>Status</label>
            <select value={form.delivery_status} onChange={e => setForm({ ...form, delivery_status: e.target.value })}>
              <option>PENDING</option><option>DISPATCHED</option><option>DELIVERED</option>
            </select></div>
        </div>
        <button style={{ marginTop: 14 }} disabled={busy}>{busy ? 'Saving…' : 'Add Delivery'}</button>
        {msg && <div style={{ marginTop: 12, color: msg.type === 'ok' ? 'var(--ok)' : 'var(--danger)' }}>{msg.text}</div>}
      </form>

      <h3 style={{ marginBottom: 8 }}>Existing Deliveries</h3>
      <DataTable
        columns={[
          { key: 'srno', label: '#' },
          { key: 'product_code', label: 'Code' },
          { key: 'product_name', label: 'Name' },
          { key: 'prod_cost', label: 'Cost', format: 'number' },
          { key: 'prod_quntity', label: 'Qty', format: 'number' },
          { key: 'deliverydate', label: 'Delivery Date', format: 'date' },
          { key: 'delivery_status', label: 'Status' },
          { key: 'Memb_code', label: 'Member' },
        ]}
        rows={items}
        rowKey="srno"
        empty="No deliveries yet."
      />
    </div>
  );
}
