import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';
import DataTable from '../components/DataTable.jsx';

const blank = {
  ac_name: '', ac_no: '', bk_name: '', bk_branch: '', bk_ifsc: '',
  debit_card_no: '', btc_ac: '', eth_ac: '', trx_ac: '', ac_type: '', FLAG: '',
};

export default function BankDetailsPage() {
  const [memberCode, setMemberCode] = useState('');
  const [draft, setDraft] = useState(blank);
  const [editingId, setEditingId] = useState(null);
  const qc = useQueryClient();

  const list = useQuery({
    queryKey: ['bank', memberCode],
    queryFn: () => api.get(`/bank/by-member/${memberCode}`).then(r => r.data),
    enabled: !!memberCode,
  });

  const save = useMutation({
    mutationFn: () =>
      editingId
        ? api.put(`/bank/${editingId}`, cleanedDraft()).then(r => r.data)
        : api.post(`/bank/by-member/${memberCode}`, cleanedDraft()).then(r => r.data),
    onSuccess: () => { reset(); qc.invalidateQueries({ queryKey: ['bank'] }); },
  });

  const remove = useMutation({
    mutationFn: (srno) => api.delete(`/bank/${srno}`).then(r => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bank'] }),
  });

  function cleanedDraft() {
    return Object.fromEntries(
      Object.entries(draft).filter(([, v]) => v !== '' && v != null),
    );
  }
  function reset() { setDraft(blank); setEditingId(null); }
  function onEdit(b) {
    setEditingId(b.srno);
    setDraft({ ...blank, ...Object.fromEntries(Object.entries(b).filter(([k]) => k in blank)) });
  }

  const cols = [
    { key: 'srno',          label: 'SRNO' },
    { key: 'ac_name',       label: 'A/c name' },
    { key: 'ac_no',         label: 'A/c #' },
    { key: 'bk_name',       label: 'Bank' },
    { key: 'bk_branch',     label: 'Branch' },
    { key: 'bk_ifsc',       label: 'IFSC' },
    { key: 'btc_ac',        label: 'BTC' },
    { key: 'trx_ac',        label: 'TRX' },
    { key: 'eth_ac',        label: 'ETH' },
    { key: 'FLAG',          label: 'Flag' },
  ];

  return (
    <>
      <div className="card" style={{ marginBottom: 16, display: 'flex', gap: 12, alignItems: 'flex-end' }}>
        <label>
          <div style={{ color: 'var(--muted)' }}>Member code</div>
          <input
            value={memberCode}
            onChange={(e) => { setMemberCode(e.target.value.replace(/\D/g, '')); reset(); }}
            style={{ width: 200 }}
          />
        </label>
      </div>

      {memberCode && list.isLoading && <div>Loading…</div>}
      {list.error && <div className="card">Failed to load.</div>}
      {memberCode && list.data && (
        <>
          <DataTable
            columns={cols}
            rows={list.data}
            empty="No bank records for this member."
            actions={(r) => (
              <>
                <button style={{ marginRight: 6 }} onClick={() => onEdit(r)}>Edit</button>
                <button
                  className="ghost"
                  onClick={() => { if (confirm('Delete this bank record?')) remove.mutate(r.srno); }}
                  disabled={remove.isPending}
                >Delete</button>
              </>
            )}
          />

          <form
            className="card"
            style={{ marginTop: 16 }}
            onSubmit={(e) => { e.preventDefault(); save.mutate(); }}
          >
            <h3 style={{ margin: '0 0 12px' }}>{editingId ? `Edit #${editingId}` : 'Add bank record'}</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
              {Object.keys(blank).map(k => (
                <label key={k}>
                  <div style={{ color: 'var(--muted)' }}>{k}</div>
                  <input value={draft[k] ?? ''} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} />
                </label>
              ))}
            </div>
            <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
              <button type="submit" disabled={save.isPending}>{editingId ? 'Update' : 'Create'}</button>
              {editingId && <button type="button" className="ghost" onClick={reset}>Cancel edit</button>}
            </div>
          </form>
        </>
      )}
    </>
  );
}
