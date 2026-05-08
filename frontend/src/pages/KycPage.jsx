import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';
import DataTable from '../components/DataTable.jsx';

const TYPES = ['', 'photo', 'adhar', 'pan', 'bank', 'other'];

export default function KycPage() {
  const [type, setType] = useState('');
  const qc = useQueryClient();

  const list = useQuery({
    queryKey: ['kyc', type],
    queryFn: () => api.get('/kyc', { params: { type: type || undefined, limit: 200 } }).then(r => r.data),
  });

  const approve = useMutation({
    mutationFn: ({ srno, remark }) => api.post(`/kyc/${srno}/approve`, { remark }).then(r => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['kyc'] }),
  });
  const reject = useMutation({
    mutationFn: ({ srno, remark }) => api.post(`/kyc/${srno}/reject`, { remark }).then(r => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['kyc'] }),
  });

  const cols = [
    { key: 'srno',      label: 'SRNO' },
    { key: 'kyctdate',  label: 'Date',     format: 'date' },
    { key: 'username',  label: 'Username' },
    { key: 'memb_name', label: 'Name' },
    { key: 'type',      label: 'Type' },
    { key: 'photo',     label: 'Document', render: (r) => r.photo || r.Adhar_card || r.pan_card || '—' },
  ];

  return (
    <>
      <div className="card" style={{ marginBottom: 16, display: 'flex', gap: 12, alignItems: 'center' }}>
        <label style={{ color: 'var(--muted)' }}>Document type:</label>
        <select value={type} onChange={(e) => setType(e.target.value)} style={{ width: 200 }}>
          {TYPES.map(t => <option key={t} value={t}>{t || 'All'}</option>)}
        </select>
        <span style={{ marginLeft: 'auto', color: 'var(--muted)' }}>
          {list.data ? `${list.data.rows.length} of ${list.data.total}` : ''}
        </span>
      </div>

      {list.isLoading && <div>Loading…</div>}
      {list.error && <div className="card">Failed to load.</div>}
      {list.data && (
        <DataTable
          columns={cols}
          rows={list.data.rows}
          empty="No pending KYC requests."
          actions={(r) => (
            <>
              <button
                style={{ marginRight: 6 }}
                onClick={() => approve.mutate({ srno: r.srno, remark: 'OK' })}
                disabled={approve.isPending}
              >Approve</button>
              <button
                className="ghost"
                onClick={() => {
                  const remark = prompt('Reject reason:') || '';
                  if (remark) reject.mutate({ srno: r.srno, remark });
                }}
                disabled={reject.isPending}
              >Reject</button>
            </>
          )}
        />
      )}
    </>
  );
}
