import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';

// Sidebar mirrors legacy adminmenu.asp but de-duplicated:
// each unique screen appears once. Legacy "Pending / Confirm / Rejected"
// fan-outs collapse to a single Withdrawals entry whose page has its own filter.

const SECTIONS = [
  {
    title: 'Admin',
    color: '#5cb6e6',
    items: [
      { to: '/members',                     label: 'Members' },
      { to: '/bank',                        label: 'Member Bank Details' },
      { to: '/products',                    label: 'Products' },
      { to: '/admin/product-delivery',      label: 'Product Delivery' },
      { to: '/admin/news',                  label: 'News' },
      { to: '/admin/change-password',       label: 'Change Password' },
    ],
  },
  {
    title: 'Wallet & Withdrawal',
    color: '#f0c14b',
    items: [
      { to: '/withdrawals',                 label: 'Withdrawals' },
      { to: '/fund-requests',               label: 'Fund Requests' },
      { to: '/wallets',                     label: 'Wallets' },
      { to: '/pins',                        label: 'PIN Management' },
      { to: '/reports/pin-delete',          label: 'PIN Delete Log' },
      { to: '/reports/product-delivery',    label: 'Product Delivery Report' },
      { to: '/reports/fs-fund',             label: 'Family Shopping Fund' },
      { to: '/reports/fs-fund-debit',       label: 'FS Fund Debit Requests' },
      { to: '/reports/fs-fund-report',      label: 'FS Fund Closing' },
    ],
  },
  {
    title: 'Income & Feedback',
    color: '#e6478e',
    items: [
      { to: '/income',                      label: 'Income Reports' },
      { to: '/donations',                   label: 'Donations / Investments' },
      { to: '/kyc',                         label: 'KYC' },
      { to: '/reports/contact',             label: 'Contact / Complaints' },
    ],
  },
  {
    title: 'Promotion',
    color: '#9bc24f',
    items: [
      { to: '/docs/terms',                  label: 'Terms & Conditions' },
      { to: '/docs/contract',               label: 'Contract' },
      { to: '/docs/receipt',                label: 'Receipt' },
      { to: '/docs/invoice',                label: 'Invoice' },
      { to: '/docs/registration-form',      label: 'Registration Form' },
      { to: '/docs/ppt',                    label: 'PPT' },
      { to: '/docs/brochure',               label: 'Brochure' },
    ],
  },
];

const CORE = [
  { to: '/',          label: 'Dashboard' },
  { to: '/settings',  label: 'Settings' },
];

// Resolve current path → friendly title.
function pageTitleFor(pathname) {
  const allItems = [...CORE, ...SECTIONS.flatMap(s => s.items)];
  const exact = allItems.find(i => {
    const ip = i.to.split('?')[0];
    return ip === pathname;
  });
  if (exact) return exact.label;
  if (pathname.startsWith('/docs/')) return 'Document';
  if (pathname.startsWith('/reports/')) return 'Report';
  if (pathname.startsWith('/admin/')) return 'Admin';
  return 'Admin Console';
}

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const title = pageTitleFor(location.pathname);

  return (
    <div className="layout">
      <aside className="sidebar">
        <h1>Reallife Admin</h1>
        <nav className="sidenav">
          <div className="sec">
            <div className="sec-title" style={{ background: '#1f3864', color: '#fff' }}>Core</div>
            {CORE.map(n => (
              <NavLink key={n.label} to={n.to} end={n.to === '/'}>{n.label}</NavLink>
            ))}
          </div>
          {SECTIONS.map(s => (
            <div className="sec" key={s.title}>
              <div className="sec-title" style={{ background: s.color }}>{s.title}</div>
              {s.items.map(it => (
                <NavLink key={it.label} to={it.to}>{it.label}</NavLink>
              ))}
            </div>
          ))}
        </nav>
      </aside>
      <main className="main">
        <div className="topbar">
          <h2>{title}</h2>
          <div>
            <span style={{ marginRight: 12, color: 'var(--muted)' }}>{user?.username}</span>
            <button className="ghost" onClick={async () => { await logout(); navigate('/login'); }}>
              Logout
            </button>
          </div>
        </div>
        <Outlet />
      </main>
    </div>
  );
}
