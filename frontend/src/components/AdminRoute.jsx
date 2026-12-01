import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/authService';
import { PageLoader } from './ui/Skeleton';

/**
 * Protects the admin layout with both the hydrated session and a live,
 * admin-only backend check. The role is read from MongoDB by /auth/me and
 * /admin/session, never trusted from client state alone.
 */
export default function AdminRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [verification, setVerification] = useState({ status: 'idle' });
  const userId = user?._id || user?.id;
  const from = `${location.pathname}${location.search}`;

  useEffect(() => {
    if (loading || !user || user.role !== 'admin') {
      setVerification({ status: 'idle' });
      return undefined;
    }

    let active = true;
    setVerification({ status: 'checking' });

    authService
      .adminSession()
      .then((data) => {
        if (!active) return;
        setVerification({
          status: data?.user?.role === 'admin' ? 'verified' : 'denied'
        });
      })
      .catch(() => {
        if (active) setVerification({ status: 'denied' });
      });

    return () => {
      active = false;
    };
  }, [loading, userId, user?.role]);

  if (loading) {
    return (
      <div className="auth-boot">
        <PageLoader label="Verifying administrator access" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/admin/login" replace state={{ from }} />;
  }

  if (user.role !== 'admin' || verification.status === 'denied') {
    return <Navigate to="/unauthorized" replace state={{ from }} />;
  }

  if (verification.status !== 'verified') {
    return (
      <div className="auth-boot">
        <PageLoader label="Verifying administrator access" />
      </div>
    );
  }

  return children;
}
