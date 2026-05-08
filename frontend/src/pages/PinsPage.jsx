import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';
import DataTable from '../components/DataTable.jsx';

const TABS = [
  { key: 'available', label: 'Available pins',  endpoint: '/pins/available' },
  { key: 'issued',    label: 'Issued pins',     endpoint: '/pins/issued' },
  { key: 'requests',  label: 'PIN requests',    endpoint: '/pins/requests' },
];

export default function PinsPage() {
  const [tab, setTab] = useState('available');
  const [verified, setVerified] = useState('pending');
  const qc = useQueryClient();
  const cur = TABS.find(t => t.key === tab);

  const list = useQuery({
    queryKey: ['pins', tab, verified],
    queryFn: () => api.get(cur.endpoint, {
      params: tab === 'requests' ? { verified, limit: 200 } : { limit: 200 },
    }).then(r => r.data),
  });

  const approve = useMutation({
    mutationFn: (srno) => api.post(`/pins/requests/${srno}/approve`).then(r => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['pins'] }),
  });
  const reject = useMutation({
    mutationFn: (srno) => api.post(`/pins/requests/${srno}/reject`).then(r => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['pins'] }),
  });

  const baseCols = [
    { key: 'SRNO',         label: 'SRNO' },
    { key: 'PINNO',        label: 'PIN' },
    { key: 'MEMB_CODE',    label: 'Member' },
    { key: 'product_name', label: 'Product' },
    { key: 'amount',       label: 'Amount', format: 'number' },
    { key: 'tdate',        label: 'Date',   format: 'date' },
  ];
  const requestCols = [
    { key: 'SRNO',         label: 'SRNO' },
    { key: 'MEMB_CODE',    label: 'Member' },
    { key: 'PINNOS',       label: 'PINs requested' },
    { key: 'product_name', label: 'Product' },
    { key: 'amount',       label: 'Amount', format: 'number' },
    { key: 'paymentby',    label: 'Payment by' },
    { key: 'tdate',        label: 'Date',   format: 'date' },
    { key: 'P_VARIFY',     label: 'Status' },
  ];

  return (
    <>
      <div className="card" style={{ marginBottom: 16, display: 'flex', gap: 8 }}>
        {TABS.map(t => (
          <button
            key={t.key}
            className={t.key === tab ? '' : 'ghost'}
            onClick={() => setTab(t.key)}
          >{t.label}</button>
        ))}
        {tab === 'requests' && (
          <select value={verified} onChange={(e) => setVerified(e.target.value)} style={{ marginLeft: 'auto', width: 200 }}>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        )}
      </div>

      {list.isLoading && <div>Loading…</div>}
      {list.error && <div className="card">Failed to load.</div>}
      {list.data && (
        <DataTable
          columns={tab === 'requests' ? requestCols : baseCols}
          rows={list.data.rows}
          rowKey="SRNO"
          empty="No rows."
          actions={tab === 'requests' && verified === 'pending' ? (r) => (
            <>
              <button style={{ marginRight: 6 }} onClick={() => approve.mutate(r.SRNO)} disabled={approve.isPending}>Approve</button>
              <button className="ghost" onClick={() => reject.mutate(r.SRNO)} disabled={reject.isPending}>Reject</button>
            </>
          ) : null}
        />
      )}
    </>
  );
}
