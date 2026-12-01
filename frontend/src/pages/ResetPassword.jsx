import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Eye, EyeOff, Lock } from 'lucide-react';
import AuthLayout from '../components/layout/AuthLayout';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import { Reveal, Stagger } from '../motion/MotionSystem';
import { authService } from '../services/authService';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { getErrorMessage } from '../utils/format';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useDocumentTitle('Choose a new password');

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (form.password !== form.confirm) {
      setError('Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      await authService.resetPassword({ token, password: form.password });
      navigate('/login', { replace: true, state: { reset: true } });
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not reset your password'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="Your reset token expires one hour after it was created."
      footer={
        <span>
          Need a new link? <Link to="/forgot-password">Request another reset</Link>
        </span>
      }
    >
      {!token ? (
        <Reveal className="auth-result aurora-auth-result">
          <div className="inline-alert danger">
            <AlertTriangle size={15} />
            <span>This reset link is missing its token. Request a new password reset email.</span>
          </div>
          <Link to="/forgot-password" className="btn btn-primary btn-sm">
            Request reset link
          </Link>
        </Reveal>
      ) : (
        <Stagger as="form" className="auth-form aurora-auth-form" gap={0.06} onSubmit={submit}>
          {error ? (
            <div className="inline-alert danger" role="alert">
              <AlertTriangle size={15} />
              <span>{error}</span>
            </div>
          ) : null}

          <Input
            label="New password"
            type={showPassword ? 'text' : 'password'}
            icon={Lock}
            autoComplete="new-password"
            required
            minLength={8}
            placeholder="At least 8 characters"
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

          <Input
            label="Confirm new password"
            type={showConfirm ? 'text' : 'password'}
            icon={Lock}
            autoComplete="new-password"
            required
            placeholder="Repeat your password"
            value={form.confirm}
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
            Update password
          </Button>
        </Stagger>
      )}
    </AuthLayout>
  );
}
