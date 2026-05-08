import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';

const FIELDS = [
  ['roi',            'ROI %',                  'string'],
  ['BTC_FLAG',       'BTC withdrawals enabled (Y/N)', 'string'],
  ['WITH_FLAG',      'Withdrawals enabled (Y/N)',     'string'],
  ['Capping',        'Capping multiplier',     'number'],
  ['Referral_perc',  'Referral %',             'number'],
  ['Binary_perc',    'Binary %',               'number'],
  ['Quick_dep_bonus','Quick deposit bonus %',  'number'],
  ['Quick_dep_hours','Quick deposit hours',    'number'],
  ['Royalty1',       'Royalty 1',              'number'],
  ['Royalty2',       'Royalty 2',              'number'],
  ['Royalty3',       'Royalty 3',              'number'],
  ['Royalty4',       'Royalty 4',              'number'],
  ['Royalty5',       'Royalty 5',              'number'],
  ['Royalty6',       'Royalty 6',              'number'],
  ['COINRATE',       'Coin buy rate',          'number'],
  ['sellcoinrate',   'Coin sell rate',         'number'],
  ['TDSPAN',         'TDS (with PAN) %',       'number'],
  ['TDSWOPAN',       'TDS (without PAN) %',    'number'],
  ['ProcessingChrg', 'Processing charge %',    'number'],
];

export default function SettingsPage() {
  const qc = useQueryClient();
  const settings = useQuery({
    queryKey: ['settings'],
    queryFn: () => api.get('/settings').then(r => r.data),
  });
  const [draft, setDraft] = useState({});
  const [savedAt, setSavedAt] = useState(null);

  useEffect(() => {
    if (settings.data) setDraft(settings.data);
  }, [settings.data]);

  const save = useMutation({
    mutationFn: (patch) => api.put('/settings', patch).then(r => r.data),
    onSuccess: (data) => {
      qc.setQueryData(['settings'], data);
      setSavedAt(new Date().toLocaleTimeString());
    },
  });

  if (settings.isLoading) return <div>Loading settings…</div>;
  if (settings.error)     return <div className="card">Failed to load settings.</div>;

  function onChange(k, v) { setDraft(d => ({ ...d, [k]: v })); }

  function onSubmit(e) {
    e.preventDefault();
    const patch = {};
    for (const [k, , type] of FIELDS) {
      const v = draft[k];
      if (v === '' || v == null) continue;
      patch[k] = type === 'number' ? Number(v) : String(v);
    }
    save.mutate(patch);
  }

  return (
    <form className="card" onSubmit={onSubmit}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
        {FIELDS.map(([k, label, type]) => (
          <label key={k}>
            <div style={{ color: 'var(--muted)', marginBottom: 4 }}>{label}</div>
            <input
              type={type === 'number' ? 'number' : 'text'}
              step="any"
              value={draft[k] ?? ''}
              onChange={(e) => onChange(k, e.target.value)}
            />
          </label>
        ))}
      </div>
      <div style={{ marginTop: 18, display: 'flex', alignItems: 'center', gap: 12 }}>
        <button type="submit" disabled={save.isPending}>
          {save.isPending ? 'Saving…' : 'Save'}
        </button>
        {savedAt && <span style={{ color: 'var(--ok)' }}>Saved at {savedAt}</span>}
        {save.error && (
          <span style={{ color: 'var(--danger)' }}>
            {save.error.response?.data?.error?.message || 'Save failed'}
          </span>
        )}
      </div>
    </form>
  );
}
