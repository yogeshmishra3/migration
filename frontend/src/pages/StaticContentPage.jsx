import { useEffect, useState } from 'react';

// Renders a static legacy promotion-menu document (Terms, Contract, Receipt,
// Invoice, Registration Form, PPT, Brochure). Each page reads/writes a
// localStorage key so the admin can edit the content during demos without
// adding a docs table to the backend just for this.

const DEFAULTS = {
  terms: {
    title: 'Terms & Conditions',
    body: `1. The platform reserves the right to modify these terms at any time.
2. Members agree to abide by the binary plan, ROI, and capping rules as published.
3. Withdrawals are processed within 7 working days subject to KYC verification.
4. Any fraudulent activity will result in immediate account suspension.
5. Disputes are subject to Mumbai jurisdiction.`,
  },
  contract: {
    title: 'Member Contract',
    body: `By enrolling, the member confirms agreement to:
- Direct selling guidelines (DPIIT 2021).
- Income disclosure norms.
- KYC verification obligations under Indian PMLA Act.
- The compensation plan as published in the official Brochure.

Member signature and Sponsor signature are required for activation.`,
  },
  receipt: { title: 'Receipt', body: 'Receipt template — generated against any successful enrollment, fund-request, or product purchase. Includes member code, amount, GST breakup, and authorised signature.' },
  invoice: { title: 'Invoice', body: 'GST-compliant invoice template. Generated for product deliveries and commission payouts.' },
  'registration-form': {
    title: 'Member Registration Form',
    body: `Required fields:
- Sponsor Code (mandatory)
- Placement Code & Position (L/R)
- Full name, DOB, Gender
- Mobile + Email
- Address, City, State, PIN
- PAN, Aadhaar
- Bank details (account no., IFSC, branch)
- Nominee details
- Initial enrollment plan (Series 1–8)
- Payment receipt no.`,
  },
  ppt: { title: 'Business Presentation (PPT)', body: 'Official PowerPoint deck describing the compensation plan, founder vision, product portfolio, and rank structure. Replace this content with your latest deck.' },
  brochure: { title: 'Brochure', body: 'Marketing brochure — printable PDF with plan details, product images, and contact info.' },
};

export default function StaticContentPage({ slug }) {
  const key = `staticDoc:${slug}`;
  const def = DEFAULTS[slug] || { title: slug, body: '' };
  const [content, setContent] = useState(def.body);
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(key);
    setContent(stored ?? def.body);
    setEditing(false);
  }, [key, def.body]);

  function save() {
    localStorage.setItem(key, content);
    setEditing(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  }

  return (
    <div>
      <div className="topbar" style={{ marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>{def.title}</h2>
        <div>
          {!editing
            ? <button onClick={() => setEditing(true)}>Edit</button>
            : <>
                <button onClick={save} style={{ marginRight: 8 }}>Save</button>
                <button className="ghost" onClick={() => { setContent(localStorage.getItem(key) ?? def.body); setEditing(false); }}>Cancel</button>
              </>
          }
        </div>
      </div>
      <div className="card" style={{ maxWidth: 900 }}>
        {editing ? (
          <textarea rows={20} value={content} onChange={e => setContent(e.target.value)} style={{ fontFamily: 'inherit' }} />
        ) : (
          <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', margin: 0, fontSize: 14 }}>{content}</pre>
        )}
        {saved && <div style={{ marginTop: 12, color: 'var(--ok)' }}>Saved.</div>}
      </div>
    </div>
  );
}
