import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Check, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import AuthLayout from '../components/layout/AuthLayout';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import OAuthButton from '../components/ui/OAuthButton';
import { Reveal, Stagger } from '../motion/MotionSystem';
import { useAuth } from '../context/AuthContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { authService } from '../services/authService';
import { getErrorMessage } from '../utils/format';

export default function Login() {
  const { login, refresh, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useDocumentTitle('Sign in');

  const redirectTo = location.state?.from || '/dashboard';

  useEffect(() => {
    if (isAuthenticated) navigate(redirectTo, { replace: true });
  }, [isAuthenticated, navigate, redirectTo]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('reset') === '1' || location.state?.reset) {
      setNotice('Password updated. Sign in with your new password.');
    }

    const authState = params.get('auth');
    if (authState === 'success') {
      const provider = params.get('provider') || 'provider';
      setNotice(`Signed in with ${provider === 'github' ? 'GitHub' : 'Google'}.`);
      if (typeof refresh === 'function') {
        refresh(true)
          .then((data) => {
            if (data?.user) navigate(redirectTo, { replace: true });
          })
          .catch(() => setError('The provider session could not be restored. Please try again.'));
      }
    } else if (authState === 'error') {
      setError(params.get('message') || 'Social sign-in was cancelled or could not be completed.');
    }
  }, [location.search, location.state, navigate, redirectTo, refresh]);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      await login(form.email.trim(), form.password, { rememberMe });
      navigate(redirectTo, { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not sign in'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to your CodeMind AI workspace."
      footer={
        <span>
          New to CodeMind AI? <Link to="/register">Create an account</Link>
        </span>
      }
    >
      {notice ? (
        <Reveal className="aurora-auth-notice">
          <div className="inline-alert success">
            <Check size={15} />
            <span>{notice}</span>
          </div>
        </Reveal>
      ) : null}

      <Reveal className="oauth-stack aurora-oauth-stack" delay={0.04}>
        <OAuthButton provider="google" href={authService.oauthUrl('google')} />
        <OAuthButton provider="github" href={authService.oauthUrl('github')} />
      </Reveal>

      <Reveal className="auth-divider aurora-auth-divider" delay={0.08} aria-hidden="true">
        <span>or continue with email</span>
      </Reveal>

      <Stagger as="form" className="auth-form aurora-auth-form" gap={0.06} onSubmit={submit}>
        {error ? (
          <div className="inline-alert danger" role="alert">
            <AlertTriangle size={15} />
            <span>{error}</span>
          </div>
        ) : null}

        <Input
          label="Email"
          type="email"
          icon={Mail}
          autoComplete="email"
          required
          placeholder="you@company.com"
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
            <span>Remember me</span>
          </label>
          <Link to="/forgot-password" className="auth-link">
            Forgot password?
          </Link>
        </div>

        <Button type="submit" size="lg" fullWidth loading={loading} iconRight={ArrowRight}>
          Sign in
        </Button>
      </Stagger>
    </AuthLayout>
  );
}
