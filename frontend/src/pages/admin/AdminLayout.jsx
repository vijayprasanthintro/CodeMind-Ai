import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { Activity, LayoutDashboard, Palette, ShieldCheck, Users } from 'lucide-react';
import AnimatedBackdrop from '../../components/AnimatedBackdrop';
import { useAuth } from '../../context/AuthContext';
import Badge from '../../components/ui/Badge';

const LINKS = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'User management', icon: Users },
  { to: '/admin/activity', label: 'Activity monitoring', icon: Activity },
  { to: '/admin/design', label: 'Design management', icon: Palette }
];

export default function AdminLayout() {
  const { user } = useAuth();

  return (
    <div className="page admin-page animated-surface">
      <AnimatedBackdrop variant="compact" />
      <header className="admin-hero">
        <div>
          <span className="eyebrow">Administration</span>
          <h1>Platform control center</h1>
          <p>Manage accounts, monitor activity and control the global design system.</p>
        </div>
        <Badge tone="success">
          <ShieldCheck size={13} /> Admin session · {user?.name || user?.email}
        </Badge>
      </header>

      <nav className="admin-nav" aria-label="Admin sections">
        {LINKS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`}
          >
            <Icon size={16} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <Outlet />
    </div>
  );
}
