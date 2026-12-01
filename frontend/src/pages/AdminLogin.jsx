import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Check, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import AuthLayout from '../components/layout/AuthLayout';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import { Stagger } from '../motion/MotionSystem';
import { useAuth } from '../context/AuthContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { getErrorMessage } from '../utils/format';

export default function AdminLogin() {
  const { adminLogin, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useDocumentTitle('Administrator sign in');

  const requested = location.state?.from;
  const redirectTo =
    typeof requested === 'string' && requested.startsWith('/admin') ? requested : '/admin';

  useEffect(() => {
    if (!isAuthenticated) return;
    if (user?.role === 'admin') navigate(redirectTo, { replace: true });
    else navigate('/unauthorized', { replace: true, state: { from: redirectTo } });
  }, [isAuthenticated, user?.role, navigate, redirectTo]);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      await adminLogin(form.email.trim(), form.password, { rememberMe });
      navigate(redirectTo, { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not sign in to the admin console'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Administrator sign in"
      subtitle="Use an administrator account to open the CodeMind AI control center."
      backTo="/login"
      footer={
        <span>
          Need a workspace account? <Link to="/login">User sign in</Link>
        </span>
      }
    >
      <Stagger as="form" className="auth-form aurora-auth-form" gap={0.06} onSubmit={submit}>
        {error ? (
          <div className="inline-alert danger" role="alert">
            <AlertTriangle size={15} />
            <span>{error}</span>
          </div>
        ) : null}

        <Input
          label="Administrator email"
          type="email"
          icon={Mail}
          autoComplete="email"
          required
          placeholder="admin@company.com"
          value={form.email}
          onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
        />

        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          icon={Lock}
          autoComplete="current-password"
          required
          placeholder="Your password"
          value={form.password}
          onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
          rightElement={
            <button
              type="button"
              className="field-reveal"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          }
        />

        <div className="auth-row remember-row aurora-auth-row">
          <label className="remember-check">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(event) => setRememberMe(event.target.checked)}
            />
            <span className="remember-mark" aria-hidden="true">
              <Check size={12} strokeWidth={3} />
            </span>
            <span>Keep me signed in</span>
          </label>
          <Link to="/forgot-password" className="auth-link">
            Forgot password?
          </Link>
        </div>

        <Button type="submit" size="lg" fullWidth loading={loading} iconRight={ArrowRight}>
          Sign in to admin console
        </Button>
      </Stagger>
    </AuthLayout>
  );
}
