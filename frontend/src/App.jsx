import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import LoginPage         from './pages/LoginPage.jsx';
import DashboardPage     from './pages/DashboardPage.jsx';
import MembersPage       from './pages/MembersPage.jsx';
import KycPage           from './pages/KycPage.jsx';
import FundRequestsPage  from './pages/FundRequestsPage.jsx';
import WithdrawalsPage   from './pages/WithdrawalsPage.jsx';
import BankDetailsPage   from './pages/BankDetailsPage.jsx';
import IncomePage        from './pages/IncomePage.jsx';
import PinsPage          from './pages/PinsPage.jsx';
import ProductsPage      from './pages/ProductsPage.jsx';
import DonationsPage     from './pages/DonationsPage.jsx';
import WalletsPage       from './pages/WalletsPage.jsx';
import SettingsPage      from './pages/SettingsPage.jsx';
import ChangeAdminPasswordPage from './pages/ChangeAdminPasswordPage.jsx';
import AddNewsPage       from './pages/AddNewsPage.jsx';
import AddProductDeliveryPage  from './pages/AddProductDeliveryPage.jsx';
import RawTablePage      from './pages/RawTablePage.jsx';
import StaticContentPage from './pages/StaticContentPage.jsx';
import AdminLayout       from './layouts/AdminLayout.jsx';
import ProtectedRoute    from './routes/ProtectedRoute.jsx';

function StaticDoc() { const { slug } = useParams(); return <StaticContentPage slug={slug} />; }

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute><AdminLayout /></ProtectedRoute>}>
        <Route index                 element={<DashboardPage />} />
        <Route path="members"        element={<MembersPage />} />
        <Route path="kyc"            element={<KycPage />} />
        <Route path="fund-requests"  element={<FundRequestsPage />} />
        <Route path="withdrawals"    element={<WithdrawalsPage />} />
        <Route path="bank"           element={<BankDetailsPage />} />
        <Route path="income"         element={<IncomePage />} />
        <Route path="pins"           element={<PinsPage />} />
        <Route path="products"       element={<ProductsPage />} />
        <Route path="donations"      element={<DonationsPage />} />
        <Route path="wallets"        element={<WalletsPage />} />
        <Route path="settings"       element={<SettingsPage />} />

        {/* Real pages for legacy menu items */}
        <Route path="admin/change-password"      element={<ChangeAdminPasswordPage />} />
        <Route path="admin/news"                 element={<AddNewsPage />} />
        <Route path="admin/product-delivery"     element={<AddProductDeliveryPage />} />
        <Route path="reports/contact"            element={<RawTablePage title="Contact Report" table="contactdtl" rowKey="contact_id" subtitle="All inbound contact entries from the public site." />} />
        <Route path="reports/complaint-received" element={<RawTablePage title="Complaint Received" table="contactdtl" rowKey="contact_id" filter="complaint" subtitle="Filtered to cont_type='complaint'." />} />
        <Route path="reports/complaint-resolve"  element={<RawTablePage title="Complaint Resolve" table="contactdtl" rowKey="contact_id" subtitle="Mark each complaint resolved by updating its flag column." />} />
        <Route path="reports/product-delivery"   element={<RawTablePage title="Product Delivery Report" table="productdelivery" subtitle="All product dispatches recorded against members." />} />
        <Route path="reports/pin-delete"         element={<RawTablePage title="Pin Delete From Pin Box" table="deletepinbox" rowKey="SRNO" subtitle="Audit trail of PINs removed from member boxes." />} />
        <Route path="reports/fs-fund"            element={<RawTablePage title="Family Shopping Fund" table="donationdtl" subtitle="FS-Fund movements (donations table)." />} />
        <Route path="reports/fs-fund-debit"      element={<RawTablePage title="Debit Family Shopping Fund" table="wallet_req" rowKey="sr_no" subtitle="Wallet debit requests (legacy FS Fund debits)." />} />
        <Route path="reports/fs-fund-report"     element={<RawTablePage title="Family Shopping Fund Report" table="closingdtl" subtitle="Daily/period FS-Fund closing balances." />} />
        <Route path="reports/popup"              element={<RawTablePage title="Popups & Alerts" table="popup" subtitle="On-site popup messages." />} />

        {/* Static promotion documents */}
        <Route path="docs/:slug"                 element={<StaticDoc />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
