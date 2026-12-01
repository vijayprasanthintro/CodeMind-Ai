import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Cpu,
  FolderGit2,
  History,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Menu,
  Palette,
  ServerCog,
  Settings,
  ShieldCheck,
  Users,
  X
} from 'lucide-react';
import Logo from '../../components/Logo';
import Badge from '../../components/ui/Badge';
import { useAuth } from '../../context/AuthContext';
import { initials } from '../../utils/format';
import { motion, useReducedMotion } from '../../motion/MotionSystem';
import '../../styles/aurora-admin-extra.css';

const PRIMARY_LINKS = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'User management', icon: Users },
  { to: '/admin/repositories', label: 'Repository management', icon: FolderGit2 },
  { to: '/admin/ai-usage', label: 'AI usage', icon: Cpu },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/admin/activity', label: 'Activity logs', icon: Activity },
  { to: '/admin/system-health', label: 'System health', icon: ServerCog },
  { to: '/admin/settings', label: 'Admin settings', icon: Settings },
  { to: '/admin/security', label: 'Security', icon: LockKeyhole }
];

const SECONDARY_LINKS = [
  { to: '/admin/analysis', label: 'Analysis history', icon: History },
  { to: '/admin/design', label: 'Design studio', icon: Palette }
];

function AdminNavLinks({ onNavigate }) {
  const reduced = useReducedMotion();

  const renderLink = ({ to, label, icon: Icon, end }) => (
    <NavLink
      key={to}
      to={to}
      end={end}
      onClick={onNavigate}
      className={({ isActive }) => `admin-nav-link aurora-nav-link ${isActive ? 'is-active' : ''}`}
    >
      {({ isActive }) => (
        <>
          {isActive ? (
            <motion.span
              className="admin-nav-indicator"
              layoutId="admin-nav-active"
              aria-hidden="true"
              transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }}
            />
          ) : null}
          <Icon size={17} />
          <span>{label}</span>
        </>
      )}
    </NavLink>
  );

  return (
    <>
      <div className="sidebar-group">
        <span className="sidebar-section-label">Control center</span>
        <div className="sidebar-group-items">{PRIMARY_LINKS.map(renderLink)}</div>
      </div>
      <div className="sidebar-group">
        <span className="sidebar-section-label">Platform</span>
        <div className="sidebar-group-items">{SECONDARY_LINKS.map(renderLink)}</div>
      </div>
    </>
  );
}

export default function AdminLayout() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const close = () => setOpen(false);
  const signOut = () => navigate('/admin/logout');

  return (
    <div className="admin-shell">
      {open ? <div className="admin-sidebar-scrim" onClick={close} role="presentation" /> : null}

      <aside className={`admin-sidebar sidebar aurora-admin-sidebar ${open ? 'is-open' : ''}`}>
        <span className="aurora-sidebar-glow" aria-hidden="true" />
        <div className="sidebar-top">
          <NavLink to="/admin" className="sidebar-brand" onClick={close} aria-label="CodeMind administration home">
            <Logo size={30} />
            <span className="admin-brand-label">
              <strong>CodeMind</strong>
              <small>Administration</small>
            </span>
          </NavLink>
          <button type="button" className="icon-btn sidebar-close" onClick={close} aria-label="Close navigation">
            <X size={18} />
          </button>
        </div>

        <div className="admin-sidebar-context aurora-sidebar-context">
          <ShieldCheck size={16} />
          <div>
            <strong>Administrator</strong>
            <span>Backend-verified session</span>
          </div>
          <Badge tone="success" dot />
        </div>

        <nav className="sidebar-nav" aria-label="Administration navigation">
          <AdminNavLinks onNavigate={close} />
        </nav>

        <div className="sidebar-footer">
          <button type="button" className="admin-nav-link admin-logout-link" onClick={signOut}>
            <LogOut size={17} />
            <span>Logout</span>
          </button>

          <div className="sidebar-user">
            <span className="avatar">{initials(user?.name)}</span>
            <div className="sidebar-user-text">
              <strong>{user?.name || 'Administrator'}</strong>
              <span>{user?.email || ''}</span>
            </div>
            <button type="button" className="icon-btn" onClick={signOut} aria-label="Sign out" title="Sign out">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar aurora-topbar">
          <div className="admin-topbar-left">
            <button
              type="button"
              className="icon-btn topbar-menu"
              onClick={() => setOpen(true)}
              aria-label="Open administration navigation"
            >
              <Menu size={18} />
            </button>
            <div>
              <span className="eyebrow">Control center</span>
              <strong>CodeMind Administration</strong>
            </div>
          </div>
          <div className="admin-badge-row">
            <Badge tone="accent" dot>
              Admin access
            </Badge>
            <NavLink to="/dashboard" className="btn btn-ghost btn-sm">
              Workspace
              <ArrowUpRight size={15} />
            </NavLink>
          </div>
        </header>

        <main className="admin-main-content aurora-admin-content">
          <span className="aurora-admin-aura" aria-hidden="true" />
          <Outlet />
        </main>
      </div>
    </div>
  );
}
