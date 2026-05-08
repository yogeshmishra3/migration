import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import DataTable from '../components/DataTable.jsx';

// Generic list page driven by /api/raw/:table. Used for legacy reports we
// haven't built bespoke pages for. Auto-derives columns from row keys.

export default function RawTablePage({ title, table, filter, rowKey = 'srno', subtitle }) {
  const [data, setData] = useState({ rows: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);

  useEffect(() => {
    setLoading(true);
    setErr(null);
    const params = { limit: 100 };
    if (filter) params.filter = filter;
    api.get(`/raw/${table}`, { params })
      .then(r => setData(r.data))
      .catch(e => setErr(e.response?.data?.error?.message || e.message))
      .finally(() => setLoading(false));
  }, [table, filter]);

  const columns = data.rows[0]
    ? Object.keys(data.rows[0]).map(k => ({
        key: k, label: k,
        format: /date|time/i.test(k) ? 'datetime'
              : /amount|cost|quntity|qty|cr|dr|points?/i.test(k) ? 'number' : undefined,
      }))
    : [];

  return (
    <div>
      <div className="topbar" style={{ marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>{title}</h2>
        <span style={{ color: 'var(--muted)' }}>
          {loading ? 'Loading…' : `${data.total} record${data.total === 1 ? '' : 's'}`}
        </span>
      </div>
      {subtitle && <p style={{ color: 'var(--muted)', marginTop: 0 }}>{subtitle}</p>}
      {err && <div className="card" style={{ color: 'var(--danger)' }}>Error: {err}</div>}
      {!loading && !err && (
        <DataTable
          columns={columns}
          rows={data.rows}
          rowKey={rowKey}
          empty="No records yet — table exists in the schema and accepts new entries."
        />
      )}
    </div>
  );
}
