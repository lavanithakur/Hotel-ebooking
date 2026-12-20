import { Link } from 'react-router-dom';

export default function PrivacyPolicyPage() {
  return (
    <div className="container">
      <article className="card legal-container">
        <h1>Privacy Policy</h1>
        <p>Effective Date: December 16, 2026</p>

        <h2>1. Information We Collect</h2>
        <p>
          StayEase Hospitality Ltd. collects only the information necessary to create your guest
          account, confirm hotel reservations, process stay modifications or cancellations, and
          publish verified post-stay reviews. This includes your full name, email address, hashed
          authentication credentials, reservation dates, guest counts, and optional room requests.
        </p>

        <h2>2. How We Use Reservation Data</h2>
        <ul>
          <li>Confirming direct room reservations and preventing overlapping room allocations.</li>
          <li>Recalculating itemized nightly rates, discounts, and applicable taxes when you modify a stay.</li>
          <li>Verifying stay completion before enabling guest review submissions.</li>
          <li>Providing property administrators with reservation status and revenue oversight.</li>
        </ul>

        <h2>3. Authentication and Data Security</h2>
        <p>
          Account passwords are never stored in plain text. All passwords are hashed using bcrypt
          prior to storage in PostgreSQL, and active sessions are verified via signed JSON Web Tokens
          (JWT). Administrative endpoints enforce role-based access control on the server.
        </p>

        <h2>4. Data Retention and Deletion</h2>
        <p>
          Reservation records are retained for accounting, legal compliance, and guest booking
          history. You may request export or deletion of personal account records by contacting
          privacy@stayease.com.
        </p>

        <h2>5. Contact</h2>
        <p>
          Questions regarding this Privacy Policy may be directed to StayEase Hospitality Ltd.
          at privacy@stayease.com or via our{' '}
          <Link to="/terms" style={{ color: 'var(--accent)', textDecoration: 'underline' }}>
            Terms and Conditions
          </Link>
          .
        </p>
      </article>
    </div>
  );
}
