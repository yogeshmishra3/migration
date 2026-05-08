import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client.js';
import DataTable from '../components/DataTable.jsx';

const fmt = new Intl.NumberFormat('en-IN');

export default function IncomePage() {
  const [type, setType] = useState('direct');
  const [memberCode, setMemberCode] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const types = useQuery({
    queryKey: ['income', 'types'],
    queryFn: () => api.get('/income/types').then(r => r.data),
    staleTime: Infinity,
  });

  const list = useQuery({
    queryKey: ['income', type, memberCode, dateFrom, dateTo],
    queryFn: () => api.get('/income', {
      params: {
        type,
        memberCode: memberCode || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        limit: 200,
      },
    }).then(r => r.data),
    enabled: !!type,
  });

  const cols = [
    { key: 'SRNO',       label: 'SRNO' },
    { key: 'TDATE',      label: 'Date',     format: 'date' },
    { key: 'username',   label: 'Username' },
    { key: 'memb_name',  label: 'Name' },
    { key: 'TRANS_TYPE', label: 'Type' },
    { key: 'DR',         label: 'DR (income)', format: 'number' },
    { key: 'CR',         label: 'CR',          format: 'number' },
    { key: 'REMARK',     label: 'Remark' },
    { key: 'flag',       label: 'Flag' },
  ];

  return (
    <>
      <div className="card" style={{ marginBottom: 16, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <select value={type} onChange={(e) => setType(e.target.value)} style={{ width: 220 }}>
          {types.data?.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
        <input
          placeholder="Member code (optional)"
          value={memberCode}
          onChange={(e) => setMemberCode(e.target.value.replace(/\D/g, ''))}
          style={{ width: 200 }}
        />
        <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} style={{ width: 160 }} />
        <input type="date" value={dateTo}   onChange={(e) => setDateTo(e.target.value)}   style={{ width: 160 }} />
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
              <div className="label">Sum DR</div>
              <div className="value">{fmt.format(list.data.sum)}</div>
            </div>
          </div>
          <DataTable columns={cols} rows={list.data.rows} rowKey="SRNO" empty="No transactions for this filter." />
        </>
      )}
    </>
  );
}
