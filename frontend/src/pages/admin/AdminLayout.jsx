import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  FolderGit2,
  History,
  LayoutDashboard,
  Palette,
  Settings,
  ShieldCheck,
  Users
} from 'lucide-react';
import AnimatedBackdrop from '../../components/AnimatedBackdrop';
import { useAuth } from '../../context/AuthContext';
import Badge from '../../components/ui/Badge';

const LINKS = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'User management', icon: Users },
  { to: '/admin/projects', label: 'Project management', icon: FolderGit2 },
  { to: '/admin/analysis', label: 'Analysis history', icon: History },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/admin/activity', label: 'Activity & audit', icon: Activity },
  { to: '/admin/design', label: 'Design Studio', icon: Palette },
  { to: '/admin/settings', label: 'Settings', icon: Settings }
];

export default function AdminLayout() {
  const { user } = useAuth();

  return (
    <div className="page admin-page animated-surface cm-stagger">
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
