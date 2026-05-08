import { useParams } from 'react-router-dom';

const PRETTY = {
  'change-admin': 'Change Admin User & Password',
  'add-news': 'Add News',
  'add-product-delivery': 'Add Product Delivery',
  'add-fs-fund': 'Add Family Shopping Fund',
  'debit-fs-fund': 'Debit Family Shopping Fund',
  'pin-delete': 'Pin Delete From Pin Box',
  'product-delivery-report': 'Product Delivery Report',
  'fs-fund-report': 'Family Shopping Fund Report',
  'contact-report': 'Contact Report',
  'complaint-resolve': 'Complaint Resolve',
  'complaint-received': 'Complaint Received',
  'royalty-income': 'Royalty Income',
  'bonanza-income': 'Bonanza Income',
  'fs-fund': 'F.S Fund',
  'realtime-income': 'Real Time Income',
  'fs-realtime-income': 'F.S Real Time Income',
  'investment-report': 'Investment Report (BY EPIN)',
  'terms': 'Terms & Conditions',
  'contract': 'Contract',
  'receipt': 'Receipt',
  'invoice': 'Invoice',
  'registration-form': 'Registration Form',
  'ppt': 'PPT',
  'brochure': 'Brochure',
};

export default function ComingSoonPage() {
  const { slug } = useParams();
  const title = PRETTY[slug] || slug?.replace(/-/g, ' ');
  return (
    <div className="card" style={{ maxWidth: 720 }}>
      <h2 style={{ margin: '0 0 12px' }}>{title}</h2>
      <p style={{ color: 'var(--muted)', margin: 0 }}>
        Migration in progress. This screen exists in the legacy ASP admin and is on the migration roadmap, but hasn’t been ported to the new stack yet.
        The underlying data is already live in MariaDB — only the UI/handler is pending.
      </p>
    </div>
  );
}
