import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client.js';
import DataTable from '../components/DataTable.jsx';

const fmt = new Intl.NumberFormat('en-IN');

export default function DonationsPage() {
  const [status, setStatus] = useState('');
  const [memberCode, setMemberCode] = useState('');

  const list = useQuery({
    queryKey: ['donations', status, memberCode],
    queryFn: () => api.get('/donations', {
      params: {
        status: status || undefined,
        memberCode: memberCode || undefined,
        limit: 200,
      },
    }).then(r => r.data),
  });

  const cols = [
    { key: 'SRNO',          label: 'SRNO' },
    { key: 'tdate',         label: 'Date',   format: 'date' },
    { key: 'username',      label: 'Username' },
    { key: 'memb_name',     label: 'Name' },
    { key: 'amount',        label: 'Amount', format: 'number' },
    { key: 'paidamount',    label: 'Paid',   format: 'number' },
    { key: 'plan_type',     label: 'Plan' },
    { key: 'INV_TYPE',      label: 'Inv type' },
    { key: 'flag',          label: 'Flag' },
    { key: 'FLAGSTATUS',    label: 'Status' },
  ];

  return (
    <>
      <div className="card" style={{ marginBottom: 16, display: 'flex', gap: 12 }}>
        <select value={status} onChange={(e) => setStatus(e.target.value)} style={{ width: 160 }}>
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="pending">Pending</option>
          <option value="closed">Closed</option>
          <option value="rejected">Rejected</option>
        </select>
        <input
          placeholder="Member code (optional)"
          value={memberCode}
          onChange={(e) => setMemberCode(e.target.value.replace(/\D/g, ''))}
          style={{ width: 200 }}
        />
      </div>

      {list.isLoading && <div>Loading…</div>}
      {list.error && <div className="card">Failed to load.</div>}
      {list.data && (
        <>
          <div className="cards" style={{ marginBottom: 16 }}>
            <div className="card metric">
              <div className="label">Rows</div>
              <div className="value">{fmt.format(list.data.total)}</div>
            </div>
            <div className="card metric">
              <div className="label">Sum amount</div>
              <div className="value">{fmt.format(list.data.sum)}</div>
            </div>
          </div>
          <DataTable columns={cols} rows={list.data.rows} rowKey="SRNO" empty="No donations match." />
        </>
      )}
    </>
  );
}
