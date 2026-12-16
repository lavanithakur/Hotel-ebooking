import { Link } from 'react-router-dom';

export default function TermsPage() {
  return (
    <div className="container">
      <article className="card legal-container">
        <h1>Terms and Conditions</h1>
        <p>Effective Date: December 16, 2026</p>

        <h2>1. Direct Reservations and Pricing Transparency</h2>
        <p>
          All room rates displayed on StayEase include an itemized breakdown of the nightly base
          rate, any active promotional discount, and applicable occupancy taxes prior to booking
          confirmation. No additional hidden service fees are added at checkout.
        </p>

        <h2>2. Availability and Conflict Prevention</h2>
        <p>
          Reservations are confirmed against real-time room inventory. Overlapping bookings for the
          same room inventory are automatically rejected to prevent double bookings.
        </p>

        <h2>3. Stay Modifications and Cancellations</h2>
        <ul>
          <li>
            Confirmed reservations may be modified directly from the My Bookings page, subject to
            live room availability and recalculated pricing for the updated dates or room type.
          </li>
          <li>
            Confirmed reservations may be cancelled directly prior to stay completion, immediately
            releasing reserved room inventory back into availability.
          </li>
        </ul>

        <h2>4. Verified Guest Reviews</h2>
        <p>
          To ensure authentic property feedback, reviews may only be submitted by guests whose
          reservation for that property has reached completed status.
        </p>

        <h2>5. Property Administration</h2>
        <p>
          Authorized property administrators are responsible for keeping room inventory counts,
          nightly pricing, facility lists, and promotional offer terms accurate. For details on how
          we protect account data, please read our{' '}
          <Link to="/privacy-policy" style={{ color: 'var(--accent)', textDecoration: 'underline' }}>
            Privacy Policy
          </Link>
          .
        </p>
      </article>
    </div>
  );
}
