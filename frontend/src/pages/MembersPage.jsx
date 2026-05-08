import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';

const STATUS_LABEL = { G: 'Active', R: 'Pending', B: 'Blocked', U: 'Unblocked' };
const STATUS_BADGE = { G: 'ok', R: 'warn', B: 'danger', U: 'ok' };

export default function MembersPage() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const qc = useQueryClient();

  const list = useQuery({
    queryKey: ['members', q, status],
    queryFn: () =>
      api.get('/members', { params: { q: q || undefined, status: status || undefined, limit: 100 } })
        .then((r) => r.data),
  });

  const block = useMutation({
    mutationFn: ({ membCode, blocked }) =>
      api.post(`/members/${membCode}/block`, { blocked }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['members'] }),
  });

  return (
    <>
      <div className="card" style={{ marginBottom: 16, display: 'flex', gap: 12 }}>
        <input
          placeholder="Search username, name, email, mobile…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select value={status} onChange={(e) => setStatus(e.target.value)} style={{ width: 200 }}>
          <option value="">All statuses</option>
          <option value="G">Active (G)</option>
          <option value="R">Pending (R)</option>
        </select>
      </div>

      {list.isLoading && <div>Loading members…</div>}
      {list.error && <div className="card">Failed to load members.</div>}

      {list.data && (
        <>
          <div style={{ marginBottom: 8, color: 'var(--muted)' }}>
            Showing {list.data.rows.length} of {list.data.total}
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Code</th><th>Username</th><th>Name</th><th>Email</th>
                  <th>Mobile</th><th>Country</th><th>Status</th><th>Block</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {list.data.rows.map((m) => (
                  <tr key={m.memb_code}>
                    <td>{m.memb_code}</td>
                    <td>{m.username}</td>
                    <td>{m.Memb_Name}</td>
                    <td>{m.EMail}</td>
                    <td>{m.Mobile_No}</td>
                    <td>{m.M_COUNTRY}</td>
                    <td>
                      <span className={`badge ${STATUS_BADGE[m.authrised] || ''}`}>
                        {STATUS_LABEL[m.authrised] || m.authrised || '—'}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${m.FLAG === 'B' ? 'danger' : 'ok'}`}>
                        {m.FLAG === 'B' ? 'Blocked' : 'Active'}
                      </span>
                    </td>
                    <td>
                      <button
                        className="ghost"
                        disabled={block.isPending}
                        onClick={() => block.mutate({
                          membCode: m.memb_code,
                          blocked: m.FLAG !== 'B',
                        })}
                      >
                        {m.FLAG === 'B' ? 'Unblock' : 'Block'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
