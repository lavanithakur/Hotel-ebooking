import { Link } from 'react-router-dom';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-meta">
          StayEase Hospitality Ltd. &copy; {currentYear}. Direct room reservations with transparent pricing.
        </div>
        <nav className="footer-links" aria-label="Legal and Policies">
          <Link to="/privacy-policy">Privacy Policy</Link>
          <Link to="/terms">Terms and Conditions</Link>
        </nav>
      </div>
    </footer>
  );
}
