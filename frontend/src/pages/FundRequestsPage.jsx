import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';
import DataTable from '../components/DataTable.jsx';

export default function FundRequestsPage() {
  const [status, setStatus] = useState('pending');
  const [currency, setCurrency] = useState('');
  const [q, setQ] = useState('');
  const qc = useQueryClient();

  const list = useQuery({
    queryKey: ['fund-requests', status, currency, q],
    queryFn: () => api.get('/fund-requests', {
      params: { status, currency: currency || undefined, q: q || undefined, limit: 200 },
    }).then(r => r.data),
  });

  const confirm = useMutation({
    mutationFn: ({ srno, remark }) => api.post(`/fund-requests/${srno}/confirm`, { remark }).then(r => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['fund-requests'] }),
  });
  const reject = useMutation({
    mutationFn: ({ srno, remark }) => api.post(`/fund-requests/${srno}/reject`, { remark }).then(r => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['fund-requests'] }),
  });

  const cols = [
    { key: 'srno',           label: 'SRNO' },
    { key: 'tdate',          label: 'Date',     format: 'date' },
    { key: 'username',       label: 'Username' },
    { key: 'memb_name',      label: 'Name' },
    { key: 'Amount',         label: 'Amount',   format: 'number' },
    { key: 'payment_method', label: 'Method' },
    { key: 'UTR',            label: 'UTR' },
    { key: 'flagstatus',     label: 'Status' },
  ];

  return (
    <>
      <div className="card" style={{ marginBottom: 16, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <select value={status} onChange={(e) => setStatus(e.target.value)} style={{ width: 160 }}>
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="rejected">Rejected</option>
        </select>
        <select value={currency} onChange={(e) => setCurrency(e.target.value)} style={{ width: 160 }}>
          <option value="">All methods</option>
          <option value="UPI">UPI</option>
          <option value="BANK">Bank</option>
          <option value="USDT">USDT</option>
          <option value="TRX">TRX</option>
          <option value="BTC">BTC</option>
        </select>
        <input
          placeholder="Search username, name, UTR…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          style={{ flex: 1 }}
        />
      </div>

      {list.isLoading && <div>Loading…</div>}
      {list.error && <div className="card">Failed to load.</div>}
      {list.data && (
        <DataTable
          columns={cols}
          rows={list.data.rows}
          empty="No fund requests in this view."
          actions={status === 'pending' ? (r) => (
            <>
              <button
                style={{ marginRight: 6 }}
                onClick={() => confirm.mutate({ srno: r.srno, remark: 'OK' })}
                disabled={confirm.isPending}
              >Confirm</button>
              <button
                className="ghost"
                onClick={() => {
                  const remark = prompt('Reject reason:') || '';
                  if (remark) reject.mutate({ srno: r.srno, remark });
                }}
                disabled={reject.isPending}
              >Reject</button>
            </>
          ) : null}
        />
      )}
    </>
  );
}
