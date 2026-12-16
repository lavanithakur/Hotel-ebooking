import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('customer');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const createdUser = await register(name, email, password, role);
      navigate(createdUser.role === 'admin' ? '/admin' : '/');
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to create account');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container">
      <div className="card card-body auth-wrapper">
        <h1 style={{ marginTop: 0, marginBottom: '6px', fontSize: '24px' }}>Create Account</h1>
        <p style={{ marginTop: 0, color: 'var(--text-secondary)', fontSize: '14px' }}>
          Register on StayEase as a customer to book stays or as an administrator to manage properties.
        </p>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="field-group">
            <span className="field-label">Account Type</span>
            <div className="role-options" role="radiogroup" aria-label="Account Type">
              <button
                type="button"
                role="radio"
                aria-checked={role === 'customer'}
                className={`role-option-card ${role === 'customer' ? 'selected' : ''}`}
                onClick={() => setRole('customer')}
              >
                <span className="role-option-title">Customer</span>
                <span className="role-option-desc">Search, book, and manage stays</span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={role === 'admin'}
                className={`role-option-card ${role === 'admin' ? 'selected' : ''}`}
                onClick={() => setRole('admin')}
              >
                <span className="role-option-title">Admin</span>
                <span className="role-option-desc">Manage properties and bookings</span>
              </button>
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="reg-name">
              Full Name
            </label>
            <input
              id="reg-name"
              type="text"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="reg-email">
              Email Address
            </label>
            <input
              id="reg-email"
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="reg-password">
              Password (minimum 6 characters)
            </label>
            <input
              id="reg-password"
              type="password"
              minLength={6}
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
            {submitting
              ? 'Creating Account...'
              : role === 'admin'
                ? 'Create Admin Account'
                : 'Create Customer Account'}
          </button>
        </form>

        <p style={{ marginBottom: 0, marginTop: '18px', fontSize: '14px', color: 'var(--text-secondary)' }}>
          Already registered?{' '}
          <Link to="/login" style={{ color: 'var(--accent)', fontWeight: 500 }}>
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
