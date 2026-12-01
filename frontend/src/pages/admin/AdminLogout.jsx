import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { LoaderCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export default function AdminLogout() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const started = useRef(false);

  useDocumentTitle('Signing out');

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    logout().finally(() => navigate('/admin/login', { replace: true }));
  }, [logout, navigate]);

  return (
    <div className="admin-logout">
      <LoaderCircle size={22} className="spin" aria-hidden="true" />
      <p>Signing out of the admin console…</p>
    </div>
  );
}
