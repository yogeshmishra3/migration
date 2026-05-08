import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';
import DataTable from '../components/DataTable.jsx';

const fmt = new Intl.NumberFormat('en-IN');

export default function WalletsPage() {
  const [memberCode, setMemberCode] = useState('');
  const [wallet, setWallet] = useState('fund');
  const [amount, setAmount] = useState('');
  const [remark, setRemark] = useState('');
  const qc = useQueryClient();

  const balance = useQuery({
    queryKey: ['wallet-balance', memberCode],
    queryFn: () => api.get(`/wallets/balance/${memberCode}`).then(r => r.data),
    enabled: !!memberCode,
  });

  const ledger = useQuery({
    queryKey: ['wallet-ledger', wallet, memberCode],
    queryFn: () => api.get('/wallets/ledger', {
      params: { wallet, memberCode, limit: 100 },
    }).then(r => r.data),
    enabled: !!memberCode,
  });

  const credit = useMutation({
    mutationFn: () => api.post('/wallets/credit', {
      wallet, memberCode: Number(memberCode), amount: Number(amount), remark: remark || undefined,
    }).then(r => r.data),
    onSuccess: () => { setAmount(''); setRemark(''); qc.invalidateQueries({ queryKey: ['wallet-balance'] }); qc.invalidateQueries({ queryKey: ['wallet-ledger'] }); },
  });
  const debit = useMutation({
    mutationFn: () => api.post('/wallets/debit', {
      wallet, memberCode: Number(memberCode), amount: Number(amount), remark: remark || undefined,
    }).then(r => r.data),
    onSuccess: () => { setAmount(''); setRemark(''); qc.invalidateQueries({ queryKey: ['wallet-balance'] }); qc.invalidateQueries({ queryKey: ['wallet-ledger'] }); },
  });

  const ledgerCols = [
    { key: 'SRNO',       label: 'SRNO' },
    { key: 'tdate',      label: 'Date',   format: 'date' },
    { key: 'trans_type', label: 'Type' },
    { key: 'dr',         label: 'DR',     format: 'number' },
    { key: 'cr',         label: 'CR',     format: 'number' },
    { key: 'remark',     label: 'Remark' },
    { key: 'flag',       label: 'Flag' },
  ];

  return (
    <>
      <div className="card" style={{ marginBottom: 16, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <label>
          <div style={{ color: 'var(--muted)' }}>Member code</div>
          <input
            value={memberCode}
            onChange={(e) => setMemberCode(e.target.value.replace(/\D/g, ''))}
            style={{ width: 200 }}
          />
        </label>
        <label>
          <div style={{ color: 'var(--muted)' }}>Wallet</div>
          <select value={wallet} onChange={(e) => setWallet(e.target.value)} style={{ width: 160 }}>
            <option value="fund">Fund</option>
            <option value="income">Income</option>
            <option value="work">Work / Repurchase</option>
          </select>
        </label>
        <label>
          <div style={{ color: 'var(--muted)' }}>Amount</div>
          <input type="number" step="any" value={amount} onChange={(e) => setAmount(e.target.value)} style={{ width: 160 }} />
        </label>
        <label style={{ flex: 1, minWidth: 200 }}>
          <div style={{ color: 'var(--muted)' }}>Remark</div>
          <input value={remark} onChange={(e) => setRemark(e.target.value)} />
        </label>
        <button onClick={() => credit.mutate()} disabled={!memberCode || !amount || credit.isPending}>Credit</button>
        <button className="ghost" onClick={() => debit.mutate()} disabled={!memberCode || !amount || debit.isPending}>Debit</button>
      </div>

      {memberCode && balance.data && (
        <div className="cards" style={{ marginBottom: 16 }}>
          {Object.entries(balance.data).map(([k, v]) => (
            <div key={k} className="card metric">
              <div className="label">{k.toUpperCase()} balance</div>
              <div className="value">{fmt.format(v.balance)}</div>
              <div style={{ color: 'var(--muted)', fontSize: 12 }}>
                CR {fmt.format(v.credit)} − DR {fmt.format(v.debit)}
              </div>
            </div>
          ))}
        </div>
      )}

      {(credit.error || debit.error) && (
        <div className="card" style={{ color: 'var(--danger)', marginBottom: 16 }}>
          {credit.error?.response?.data?.error?.message || debit.error?.response?.data?.error?.message}
        </div>
      )}

      {memberCode && ledger.data && (
        <DataTable columns={ledgerCols} rows={ledger.data} rowKey="SRNO" empty="No transactions for this wallet." />
      )}
    </>
  );
}
