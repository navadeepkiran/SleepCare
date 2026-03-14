import { useNavigate } from 'react-router-dom';

const PrivacyPolicy = () => {
  const navigate = useNavigate();

  const sectionStyle = { marginBottom: '2rem' };
  const h2Style = { color: '#00bfa5', fontSize: '1.15rem', fontWeight: 600, marginBottom: '0.6rem' };
  const ulStyle = { paddingLeft: '1.5rem', marginTop: '0.5rem', lineHeight: '1.9' };

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: '#0d1117',
        color: '#c9d1d9',
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        padding: '3rem 1.5rem',
        display: 'flex',
        justifyContent: 'center',
      }}
    >
      <div style={{ maxWidth: '820px', width: '100%' }}>
        <button
          onClick={() => navigate(-1)}
          style={{
            background: 'none',
            border: 'none',
            color: '#8b949e',
            cursor: 'pointer',
            fontSize: '0.9rem',
            marginBottom: '2rem',
          }}
        >
          ← Back
        </button>

        <h1 style={{ color: '#e6edf3', fontSize: '2rem', fontWeight: 700, marginBottom: '0.4rem' }}>
          Privacy Policy
        </h1>
        <p style={{ color: '#8b949e', fontSize: '0.9rem', marginBottom: '0.5rem' }}>
          <strong style={{ color: '#c9d1d9' }}>SleepAlfa</strong>
        </p>
        <p style={{ color: '#8b949e', fontSize: '0.9rem', marginBottom: '2.5rem' }}>
          Last updated:{' '}
          {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
        </p>

        <p style={{ lineHeight: '1.8', marginBottom: '2rem' }}>
          We at <strong>SleepAlfa</strong> are committed to protecting your privacy and ensuring the
          security of your personal data. This Privacy Policy explains how we collect, use, disclose,
          and safeguard your information when you visit our website, use our services, or engage with
          our payment gateway.
        </p>

        <div style={sectionStyle}>
          <h2 style={h2Style}>1. Information We Collect</h2>
          <ul style={ulStyle}>
            <li>
              <strong>Personal Identification Information:</strong> Name, email address, phone number,
              postal address, date of birth, gender.
            </li>
            <li>
              <strong>Payment Information:</strong> Credit/debit card details, UPI ID, bank account
              information, billing address.
            </li>
            <li>
              <strong>Health Information:</strong> Sleep data, medical history, consultation records
              (collected with explicit consent).
            </li>
            <li>
              <strong>Usage Data:</strong> IP address, browser type, pages visited, time spent on
              pages, device information.
            </li>
          </ul>
        </div>

        <div style={sectionStyle}>
          <h2 style={h2Style}>2. How We Use Your Information</h2>
          <ul style={ulStyle}>
            <li>To provide and manage our services, including processing payments.</li>
            <li>To communicate with you regarding your account, transactions, and support.</li>
            <li>To comply with legal and regulatory requirements.</li>
            <li>To provide personalized services through and by our coaches.</li>
            <li>
              To assign specialist(s), schedule appointments and execute our sleep-care procedures.
            </li>
            <li>To improve our services and customize your experience.</li>
            <li>To send promotional materials only with your consent.</li>
          </ul>
        </div>

        <div style={sectionStyle}>
          <h2 style={h2Style}>3. Data Sharing and Disclosure</h2>
          <ul style={ulStyle}>
            <li>We do not sell or rent your personal information to third parties.</li>
            <li>
              We may share data with trusted service providers (e.g., payment processors, IT
              services) under strict confidentiality agreements.
            </li>
            <li>
              We may disclose information to comply with legal obligations or protect our rights.
            </li>
          </ul>
        </div>

        <div style={sectionStyle}>
          <h2 style={h2Style}>4. Data Security</h2>
          <ul style={ulStyle}>
            <li>
              We implement appropriate technical and organizational measures to protect your data
              from unauthorized access, alteration, or destruction.
            </li>
            <li>
              Payment information is processed through secure, PCI DSS-compliant gateways.
            </li>
          </ul>
        </div>

        <div style={sectionStyle}>
          <h2 style={h2Style}>5. Data Retention</h2>
          <p style={{ lineHeight: '1.8' }}>
            We retain your personal data only as long as necessary to fulfill the purposes outlined
            in this policy or as required by law.
          </p>
        </div>

        <div style={sectionStyle}>
          <h2 style={h2Style}>6. Your Rights</h2>
          <ul style={ulStyle}>
            <li>You have the right to access, correct, or delete your personal data.</li>
            <li>You may withdraw consent where processing is based on consent.</li>
            <li>You can object to or restrict certain processing activities.</li>
            <li>
              To exercise these rights, email us at{' '}
              <a href="mailto:support@sleepalfa.com" style={{ color: '#00bfa5' }}>
                support@sleepalfa.com
              </a>
              .
            </li>
          </ul>
        </div>

        <div style={sectionStyle}>
          <h2 style={h2Style}>7. Cookies and Tracking Technologies</h2>
          <ul style={ulStyle}>
            <li>We use cookies to enhance your browsing experience and analyze site traffic.</li>
            <li>You may manage or disable cookies through your browser settings.</li>
          </ul>
        </div>

        <div style={sectionStyle}>
          <h2 style={h2Style}>8. Third-Party Services</h2>
          <p style={{ lineHeight: '1.8' }}>
            Our website may contain links to third-party sites. We are not responsible for their
            privacy practices or content.
          </p>
        </div>

        <div style={sectionStyle}>
          <h2 style={h2Style}>9. Changes to This Privacy Policy</h2>
          <p style={{ lineHeight: '1.8' }}>
            We may update this Privacy Policy periodically. Updates will be posted on this page
            with an updated effective date.
          </p>
        </div>

        <div style={sectionStyle}>
          <h2 style={h2Style}>10. Contact Us</h2>
          <p style={{ lineHeight: '1.8' }}>
            For questions or concerns about this Privacy Policy, please contact us at{' '}
            <a href="mailto:support@sleepalfa.com" style={{ color: '#00bfa5' }}>
              support@sleepalfa.com
            </a>
            .
          </p>
        </div>
      </div>
    </div>
  );
};

export default PrivacyPolicy;
