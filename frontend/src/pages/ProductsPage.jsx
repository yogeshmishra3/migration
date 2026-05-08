import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';
import DataTable from '../components/DataTable.jsx';

const empty = { prod_code: '', product: '', prod_cost: 0, bv: 0, active: 'Y', TYPEX: '', COMMPER: 0 };

export default function ProductsPage() {
  const qc = useQueryClient();
  const [draft, setDraft] = useState(empty);
  const [editingCode, setEditingCode] = useState(null);

  const list = useQuery({
    queryKey: ['products'],
    queryFn: () => api.get('/products').then(r => r.data),
  });

  const save = useMutation({
    mutationFn: (body) =>
      editingCode
        ? api.put(`/products/${editingCode}`, body).then(r => r.data)
        : api.post('/products', body).then(r => r.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['products'] }); reset(); },
  });

  const remove = useMutation({
    mutationFn: (prodCode) => api.delete(`/products/${prodCode}`).then(r => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] }),
  });

  function reset() { setDraft(empty); setEditingCode(null); }

  function onEdit(p) {
    setDraft({
      prod_code: p.prod_code, product: p.product ?? '',
      prod_cost: p.prod_cost ?? 0, bv: p.bv ?? 0,
      active: p.active ?? 'Y', TYPEX: p.TYPEX ?? '',
      COMMPER: p.COMMPER ?? 0,
    });
    setEditingCode(p.prod_code);
  }

  function onSubmit(e) {
    e.preventDefault();
    const body = {
      product: draft.product, prod_cost: Number(draft.prod_cost),
      bv: Number(draft.bv), active: draft.active, TYPEX: draft.TYPEX,
      COMMPER: Number(draft.COMMPER),
    };
    if (!editingCode) body.prod_code = draft.prod_code;
    save.mutate(body);
  }

  const cols = [
    { key: 'prod_code', label: 'Code' },
    { key: 'product',   label: 'Product' },
    { key: 'prod_cost', label: 'Cost', format: 'number' },
    { key: 'bv',        label: 'BV',   format: 'number' },
    { key: 'active',    label: 'Active' },
    { key: 'TYPEX',     label: 'Type' },
    { key: 'COMMPER',   label: 'Comm %', format: 'number' },
  ];

  return (
    <>
      <form className="card" style={{ marginBottom: 16 }} onSubmit={onSubmit}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 12 }}>
          <label>
            <div style={{ color: 'var(--muted)' }}>Code</div>
            <input
              value={draft.prod_code}
              onChange={(e) => setDraft({ ...draft, prod_code: e.target.value })}
              disabled={!!editingCode}
              required
            />
          </label>
          <label>
            <div style={{ color: 'var(--muted)' }}>Name</div>
            <input value={draft.product} onChange={(e) => setDraft({ ...draft, product: e.target.value })} required />
          </label>
          <label>
            <div style={{ color: 'var(--muted)' }}>Cost</div>
            <input type="number" step="any" value={draft.prod_cost} onChange={(e) => setDraft({ ...draft, prod_cost: e.target.value })} />
          </label>
          <label>
            <div style={{ color: 'var(--muted)' }}>BV</div>
            <input type="number" step="any" value={draft.bv} onChange={(e) => setDraft({ ...draft, bv: e.target.value })} />
          </label>
          <label>
            <div style={{ color: 'var(--muted)' }}>Active</div>
            <select value={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.value })}>
              <option value="Y">Y</option>
              <option value="N">N</option>
            </select>
          </label>
          <label>
            <div style={{ color: 'var(--muted)' }}>Type</div>
            <input value={draft.TYPEX} onChange={(e) => setDraft({ ...draft, TYPEX: e.target.value })} />
          </label>
          <label>
            <div style={{ color: 'var(--muted)' }}>Comm %</div>
            <input type="number" step="any" value={draft.COMMPER} onChange={(e) => setDraft({ ...draft, COMMPER: e.target.value })} />
          </label>
        </div>
        <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
          <button type="submit" disabled={save.isPending}>
            {editingCode ? 'Update' : 'Create'} product
          </button>
          {editingCode && <button type="button" className="ghost" onClick={reset}>Cancel</button>}
        </div>
      </form>

      {list.isLoading && <div>Loading…</div>}
      {list.error && <div className="card">Failed to load.</div>}
      {list.data && (
        <DataTable
          columns={cols}
          rows={list.data}
          rowKey="prod_code"
          empty="No products yet."
          actions={(r) => (
            <>
              <button style={{ marginRight: 6 }} onClick={() => onEdit(r)}>Edit</button>
              <button
                className="ghost"
                onClick={() => { if (confirm(`Delete product ${r.prod_code}?`)) remove.mutate(r.prod_code); }}
                disabled={remove.isPending}
              >Delete</button>
            </>
          )}
        />
      )}
    </>
  );
}
