import React, { useState } from 'react';
import { Stethoscope, Mail, Lock, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const Login: React.FC = () => {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please enter your email and password.');
      return;
    }
    setLoading(true);
    setError(null);
    const { error: signInError } = await signIn(email, password);
    if (signInError) {
      if (signInError === 'Invalid login credentials') {
        setError('Incorrect email or password.');
        if (import.meta.env.DEV) {
          // Same API error when email is unconfirmed — confirm user in Supabase or run npm run bootstrap:admin
          console.warn(
            '[MediSync dev] If the account is new, confirm the email (Authentication → Users) or run npm run bootstrap:admin with SUPABASE_SERVICE_ROLE_KEY in .env.',
          );
        }
      } else {
        setError(signInError);
      }
    }
    setLoading(false);
  };

  return (
    <div className="login-page">
      <div className="login-left">
        <div className="login-brand">
          <div className="brand-icon">
            <Stethoscope size={36} />
          </div>
          <h1>MediSync</h1>
          <p>Integrated Clinic Management System</p>
        </div>
        <div className="login-features">
          <div className="feature-item">
            <span className="feature-dot" />
            Patient queue & visit management
          </div>
          <div className="feature-item">
            <span className="feature-dot" />
            Electronic prescriptions with allergy alerts
          </div>
          <div className="feature-item">
            <span className="feature-dot" />
            Pharmacy inventory with FEFO tracking
          </div>
          <div className="feature-item">
            <span className="feature-dot" />
            Lab orders & result management
          </div>
          <div className="feature-item">
            <span className="feature-dot" />
            Role-based access control
          </div>
        </div>
      </div>

      <div className="login-right">
        <div className="login-card">
          <div style={{ marginBottom: '2rem' }}>
            <h2 style={{ fontSize: '1.75rem', fontWeight: 700, marginBottom: '0.5rem' }}>
              Welcome back
            </h2>
            <p style={{ color: 'var(--text-muted)' }}>Sign in to your MediSync account</p>
          </div>

          {error && (
            <div className="alert alert-error" style={{ marginBottom: '1.5rem' }}>
              <AlertCircle size={18} />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <div className="input-icon-wrapper">
                <Mail size={18} className="input-icon" />
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="doctor@clinic.com"
                  className="input-with-icon"
                  autoComplete="email"
                  disabled={loading}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <div className="input-icon-wrapper">
                <Lock size={18} className="input-icon" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="input-with-icon input-with-icon-right"
                  autoComplete="current-password"
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="input-icon-right"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn-primary"
              disabled={loading}
              style={{
                width: '100%',
                padding: '0.875rem',
                fontSize: '1rem',
                fontWeight: 600,
                marginTop: '0.5rem',
                opacity: loading ? 0.7 : 1,
              }}
            >
              {loading ? (
                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                  <span className="spinner" /> Signing in...
                </span>
              ) : 'Sign In'}
            </button>
          </form>

          <p style={{ marginTop: '2rem', textAlign: 'center', fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
            Accounts are managed by your clinic administrator.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
