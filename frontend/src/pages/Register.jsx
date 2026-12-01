import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import AuthLayout from '../components/layout/AuthLayout';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import OAuthButton from '../components/ui/OAuthButton';
import { Reveal, Stagger } from '../motion/MotionSystem';
import { useAuth } from '../context/AuthContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { authService } from '../services/authService';
import { getErrorMessage } from '../utils/format';

function passwordStrength(password) {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  if (score <= 2) return { label: 'Weak', tone: 'danger', score: 30 };
  if (score === 3) return { label: 'Fair', tone: 'warning', score: 60 };
  if (score === 4) return { label: 'Good', tone: 'accent', score: 80 };
  return { label: 'Strong', tone: 'success', score: 100 };
}

export default function Register() {
  const { register, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useDocumentTitle('Create account');

  useEffect(() => {
    if (isAuthenticated) navigate('/dashboard', { replace: true });
  }, [isAuthenticated, navigate]);

  const strength = passwordStrength(form.password);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setFieldErrors({});

    if (form.password !== form.confirm) {
      setFieldErrors({ confirm: 'Passwords do not match' });
      return;
    }
    if (form.password.length < 8) {
      setFieldErrors({ password: 'Use at least 8 characters' });
      return;
    }
    if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
      setFieldErrors({ password: 'Include at least one letter and one number' });
      return;
    }

    setLoading(true);
    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password
      });
      navigate('/dashboard', { replace: true });
    } catch (requestError) {
      const details = requestError?.response?.data?.error?.details;
      if (Array.isArray(details) && details.length) {
        setFieldErrors(
          details.reduce((acc, detail) => {
            if (detail.field) acc[detail.field] = detail.message;
            return acc;
          }, {})
        );
      }
      setError(getErrorMessage(requestError, 'Could not create your account'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start indexing repositories and asking grounded questions."
      footer={
        <span>
          Already have an account? <Link to="/login">Sign in</Link>
        </span>
      }
    >
      <Reveal className="oauth-stack aurora-oauth-stack" delay={0.04}>
        <OAuthButton provider="google" href={authService.oauthUrl('google')} label="Sign up with Google" />
        <OAuthButton provider="github" href={authService.oauthUrl('github')} label="Sign up with GitHub" />
      </Reveal>

      <Reveal className="auth-divider aurora-auth-divider" delay={0.08} aria-hidden="true">
        <span>or create an account with email</span>
      </Reveal>

      <Stagger as="form" className="auth-form aurora-auth-form" gap={0.06} onSubmit={submit}>
        {error ? (
          <div className="inline-alert danger" role="alert">
            <AlertTriangle size={15} />
            <span>{error}</span>
          </div>
        ) : null}

        <Input
          label="Full name"
          icon={User}
          autoComplete="name"
          required
          minLength={2}
          maxLength={80}
          placeholder="Ada Lovelace"
          value={form.name}
          error={fieldErrors.name}
          onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
        />

        <Input
          label="Email"
          type="email"
          icon={Mail}
          autoComplete="email"
          required
          placeholder="you@company.com"
          value={form.email}
          error={fieldErrors.email}
          onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
        />

        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          icon={Lock}
          autoComplete="new-password"
          required
          placeholder="At least 8 characters"
          value={form.password}
          error={fieldErrors.password}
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

        {form.password ? (
          <div className="password-meter aurora-password-meter">
            <div className="password-meter-bar">
              <span className={`tone-${strength.tone}`} style={{ width: `${strength.score}%` }} />
            </div>
            <span className={`password-meter-label tone-${strength.tone}`}>{strength.label} password</span>
          </div>
        ) : null}

        <Input
          label="Confirm password"
          type={showConfirm ? 'text' : 'password'}
          icon={Lock}
          autoComplete="new-password"
          required
          placeholder="Repeat your password"
          value={form.confirm}
          error={fieldErrors.confirm}
          onChange={(event) => setForm((current) => ({ ...current, confirm: event.target.value }))}
          rightElement={
            <button
              type="button"
              className="field-reveal"
              onClick={() => setShowConfirm((value) => !value)}
              aria-label={showConfirm ? 'Hide confirmation' : 'Show confirmation'}
            >
              {showConfirm ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          }
        />

        <Button type="submit" size="lg" fullWidth loading={loading} iconRight={ArrowRight}>
          Create account
        </Button>

        <p className="auth-legal aurora-auth-legal">
          By creating an account you agree to keep your uploaded repositories lawful and to use AI features
          responsibly.
        </p>
      </Stagger>
    </AuthLayout>
  );
}
