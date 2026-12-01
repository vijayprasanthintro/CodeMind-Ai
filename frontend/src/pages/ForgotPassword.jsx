import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Mail, Send } from 'lucide-react';
import AuthLayout from '../components/layout/AuthLayout';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import CopyButton from '../components/ui/CopyButton';
import { Reveal, Stagger } from '../motion/MotionSystem';
import { authService } from '../services/authService';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { getErrorMessage } from '../utils/format';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  useDocumentTitle('Forgot password');

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await authService.forgotPassword(email.trim());
      setResult(data);
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not create a reset link'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter the email on your account and we will create a reset link."
      footer={
        <span>
          Remembered it? <Link to="/login">Back to sign in</Link>
        </span>
      }
    >
      {result ? (
        <Reveal className="auth-result aurora-auth-result">
          <div className="inline-alert success">
            <Send size={15} />
            <span>{result.message}</span>
          </div>

          {result.resetToken ? (
            <div className="dev-reset aurora-dev-reset">
              <div className="dev-reset-head">
                <strong>Development reset link</strong>
                <CopyButton value={result.resetUrl} label="Copy link" />
              </div>
              <p>
                Email delivery is not configured in this environment, so the API returned the reset token directly.
              </p>
              <code className="dev-reset-code">{result.resetToken}</code>
              <Link to={`/reset-password?token=${encodeURIComponent(result.resetToken)}`} className="btn btn-primary btn-sm">
                Open reset page
                <ArrowRight size={15} />
              </Link>
            </div>
          ) : null}

          <Button variant="secondary" fullWidth onClick={() => setResult(null)}>
            Use a different email
          </Button>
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
            label="Email"
            type="email"
            icon={Mail}
            autoComplete="email"
            required
            placeholder="you@company.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />

          <Button type="submit" size="lg" fullWidth loading={loading} iconRight={ArrowRight}>
            Create reset link
          </Button>
        </Stagger>
      )}
    </AuthLayout>
  );
}
