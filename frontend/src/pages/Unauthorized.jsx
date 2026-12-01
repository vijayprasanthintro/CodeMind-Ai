import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import AuthLayout from '../components/layout/AuthLayout';
import EmptyState from '../components/ui/EmptyState';
import { Reveal } from '../motion/MotionSystem';
import { useAuth } from '../context/AuthContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export default function Unauthorized() {
  const { user } = useAuth();
  useDocumentTitle('Unauthorized');

  return (
    <AuthLayout
      title="Unauthorized"
      subtitle="That area is restricted to workspace administrators."
      backTo={user ? '/dashboard' : '/'}
      footer={
        <span>
          Need an administrator account? <Link to="/admin/login">Admin sign in</Link>
        </span>
      }
    >
      <Reveal delay={0.08}>
        <EmptyState
          className="aurora-auth-empty"
          icon={ShieldAlert}
          title="Administrator access required"
          description="Your current account does not have the admin role. Sign in with an administrator account or return to your workspace."
          action={
            <div>
              <Link to={user ? '/dashboard' : '/'} className="btn btn-primary btn-sm">
                {user ? 'Back to dashboard' : 'Back to home'}
              </Link>
            </div>
          }
        />
      </Reveal>
    </AuthLayout>
  );
}
