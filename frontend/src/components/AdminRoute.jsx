import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PageLoader } from './ui/Skeleton';
import EmptyState from './ui/EmptyState';

export default function AdminRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoader label="Verifying administrator access" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role !== 'admin') {
    return (
      <div className="page">
        <EmptyState
          icon={ShieldAlert}
          title="Administrator access required"
          description="This workspace is restricted to authorized administrators. Ask an administrator to update your role if you need access."
        />
      </div>
    );
  }
  return children;
}
