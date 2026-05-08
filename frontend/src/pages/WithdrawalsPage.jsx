import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';
import DataTable from '../components/DataTable.jsx';

export default function WithdrawalsPage() {
  const [status, setStatus] = useState('pending');
  const [q, setQ] = useState('');
  const qc = useQueryClient();

  const list = useQuery({
    queryKey: ['withdrawals', status, q],
    queryFn: () => api.get('/withdrawals', {
      params: { status, q: q || undefined, limit: 200 },
    }).then(r => r.data),
  });

  const accept = useMutation({
    mutationFn: ({ srno, paidAmount, remark, transHash }) =>
      api.post(`/withdrawals/${srno}/accept`, { paidAmount, remark, transHash }).then(r => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['withdrawals'] }),
  });
  const reject = useMutation({
    mutationFn: ({ srno, remark }) =>
      api.post(`/withdrawals/${srno}/reject`, { remark }).then(r => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['withdrawals'] }),
  });

  const cols = [
    { key: 'srno',         label: 'SRNO' },
    { key: 'tdate',        label: 'Date', format: 'date' },
    { key: 'username',     label: 'Username' },
    { key: 'memb_name',    label: 'Name' },
    { key: 'amount',       label: 'Requested', format: 'number' },
    { key: 'amountx',      label: 'Paid',      format: 'number' },
    { key: 'payableamt',   label: 'Payable',   format: 'number' },
    { key: 'TDS',          label: 'TDS',       format: 'number' },
    { key: 'withdtype',    label: 'Type' },
    { key: 'bnk_ac_no',    label: 'A/c #' },
    { key: 'bnk_bk_ifsc',  label: 'IFSC' },
    { key: 'flag',         label: 'Status' },
  ];

  return (
    <>
      <div className="card" style={{ marginBottom: 16, display: 'flex', gap: 12 }}>
        <select value={status} onChange={(e) => setStatus(e.target.value)} style={{ width: 160 }}>
          <option value="pending">Pending</option>
          <option value="accepted">Accepted</option>
          <option value="rejected">Rejected</option>
        </select>
        <input
          placeholder="Search username, name…"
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
          empty="No withdrawals in this view."
          actions={status === 'pending' ? (r) => (
            <>
              <button
                style={{ marginRight: 6 }}
                onClick={() => {
                  const paidStr = prompt(`Paid amount (default ${r.amount}):`, String(r.amount ?? ''));
                  if (paidStr === null) return;
                  const transHash = prompt('Transaction hash / reference (optional):') || undefined;
                  const remark = prompt('Remark (optional):') || undefined;
                  accept.mutate({
                    srno: r.srno,
                    paidAmount: paidStr ? Number(paidStr) : undefined,
                    remark, transHash,
                  });
                }}
                disabled={accept.isPending}
              >Accept</button>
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
