// Tiny shared table renderer. Keeps every list-page consistent without
// reaching for a UI library.

const fmtN = new Intl.NumberFormat('en-IN');

function formatCell(v, col) {
  if (v == null) return '—';
  if (col.format === 'date') return new Date(v).toLocaleDateString();
  if (col.format === 'datetime') return new Date(v).toLocaleString();
  if (col.format === 'number')  return fmtN.format(Number(v));
  return String(v);
}

export default function DataTable({ columns, rows, rowKey = 'srno', empty = 'No rows', actions }) {
  if (!rows?.length) return <div className="card">{empty}</div>;
  return (
    <div style={{ overflowX: 'auto' }}>
      <table>
        <thead>
          <tr>
            {columns.map(c => <th key={c.key}>{c.label}</th>)}
            {actions && <th>Actions</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r[rowKey]}>
              {columns.map(c => (
                <td key={c.key}>
                  {c.render ? c.render(r) : formatCell(r[c.key], c)}
                </td>
              ))}
              {actions && <td>{actions(r)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
