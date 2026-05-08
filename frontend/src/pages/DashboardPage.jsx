import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client.js';

const fmt = new Intl.NumberFormat('en-IN');

function Metric({ label, value }) {
  return (
    <div className="card metric">
      <div className="label">{label}</div>
      <div className="value">{typeof value === 'number' ? fmt.format(value) : value}</div>
    </div>
  );
}

export default function DashboardPage() {
  const overview = useQuery({
    queryKey: ['dashboard', 'overview'],
    queryFn: () => api.get('/dashboard/overview').then((r) => r.data),
  });
  const recent = useQuery({
    queryKey: ['dashboard', 'recent'],
    queryFn: () => api.get('/dashboard/recent-transactions?limit=15').then((r) => r.data),
  });

  if (overview.isLoading) return <div>Loading dashboard…</div>;
  if (overview.error) return <div className="card">Failed to load dashboard.</div>;

  const o = overview.data;

  return (
    <>
      <h3 style={{ marginTop: 0 }}>Members</h3>
      <div className="cards">
        <Metric label="Total members" value={o.members.total} />
        <Metric label="Active (G)" value={o.members.active} />
        <Metric label="Pending (R)" value={o.members.pending} />
      </div>

      <h3>Income</h3>
      <div className="cards">
        <Metric label="Direct" value={o.income.direct} />
        <Metric label="Indirect" value={o.income.indirect} />
        <Metric label="Extra direct" value={o.income.extraDirect} />
        <Metric label="Extra indirect" value={o.income.extraIndirect} />
        <Metric label="Direct bonus" value={o.income.directBonus} />
        <Metric label="Indirect bonus" value={o.income.indirectBonus} />
        <Metric label="Extra direct bonus" value={o.income.extraDirectBonus} />
        <Metric label="Extra indirect bonus" value={o.income.extraIndirectBonus} />
      </div>

      <h3>Donations &amp; Commissions</h3>
      <div className="cards">
        <Metric label="Total donations" value={o.donations.total} />
        <Metric label="Commission paid / pending" value={o.commission.totalPaidOrPending} />
      </div>

      <h3>Recent transactions</h3>
      <div style={{ overflowX: 'auto' }}>
        <table>
          <thead>
            <tr>
              <th>SRNO</th><th>Member</th><th>Date</th><th>Type</th>
              <th>DR</th><th>CR</th><th>Remark</th><th>Flag</th>
            </tr>
          </thead>
          <tbody>
            {recent.data?.map((t) => (
              <tr key={t.SRNO}>
                <td>{t.SRNO}</td>
                <td>{t.MEMB_CODE}</td>
                <td>{t.TDATE ? new Date(t.TDATE).toLocaleDateString() : '—'}</td>
                <td>{t.TRANS_TYPE}</td>
                <td>{fmt.format(t.DR ?? 0)}</td>
                <td>{fmt.format(t.CR ?? 0)}</td>
                <td>{t.REMARK}</td>
                <td>
                  <span className={`badge ${t.flag === 'Y' ? 'ok' : t.flag === 'R' ? 'danger' : 'warn'}`}>
                    {t.flag || '—'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
