import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronRight,
  LogOut,
  Menu,
  Moon,
  Palette,
  Plus,
  Search,
  Settings,
  Sun,
  Monitor,
  UserRound
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { activityService } from '../../services/activityService';
import { formatRelativeTime, initials } from '../../utils/format';

const LABELS = {
  dashboard: 'Dashboard',
  repositories: 'Repositories',
  conversations: 'Agents',
  analytics: 'Analytics',
  profile: 'Profile',
  settings: 'Settings',
  code: 'Code explorer',
  chat: 'AI Chat',
  architecture: 'Architecture',
  relationships: 'Dependencies',
  tests: 'Test generation',
  new: 'Add repository',
  activity: 'Activity',
  github: 'Deployments',
  admin: 'Admin'
};

function useCrumbs() {
  const { pathname } = useLocation();
  return pathname
    .split('/')
    .filter(Boolean)
    .map((segment, index, all) => {
      const isId = /^[a-f0-9]{24}$/i.test(segment);
      const label = isId ? 'Repository' : LABELS[segment] || segment;
      return { label, path: `/${all.slice(0, index + 1).join('/')}`, isId };
    });
}

export default function Topbar({ onMenu, onSearch }) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const crumbs = useCrumbs();
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const themeRef = useRef(null);
  const notificationRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    let active = true;
    const loadNotifications = async () => {
      try {
        const result = await activityService.list({ limit: 5 });
        if (active) setNotifications(result?.events || []);
      } catch (error) {
        if (active) setNotifications([]);
      }
    };
    loadNotifications();
    const timer = setInterval(loadNotifications, 60000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    const handler = (event) => {
      if (themeRef.current && !themeRef.current.contains(event.target)) setThemeMenuOpen(false);
      if (notificationRef.current && !notificationRef.current.contains(event.target)) setNotificationOpen(false);
      if (profileRef.current && !profileRef.current.contains(event.target)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const cycleTheme = () => {
    const order = ['dark', 'light', 'system'];
    const index = order.indexOf(theme);
    setTheme(order[(index + 1) % order.length]);
  };

  const handleLogout = async () => {
    setProfileOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  const ThemeIcon = theme === 'system' ? Monitor : resolvedTheme === 'light' ? Sun : Moon;
  const pageTitle = crumbs[crumbs.length - 1]?.label || 'Dashboard';

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button type="button" className="icon-btn topbar-menu" onClick={onMenu} aria-label="Open navigation">
          <Menu size={19} />
        </button>
        <span className="topbar-title" title={pageTitle}>
          {pageTitle}
        </span>
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link to="/dashboard">CodeMind AI</Link>
          {crumbs.map((crumb) => (
            <span key={crumb.path} className="breadcrumb-item">
              <ChevronRight size={13} />
              {crumb.isId ? (
                <span className="breadcrumb-muted">{crumb.label}</span>
              ) : (
                <Link to={crumb.path}>{crumb.label}</Link>
              )}
            </span>
          ))}
        </nav>
      </div>

      <div className="topbar-right">
        {onSearch ? (
          <button type="button" className="topbar-search" onClick={onSearch}>
            <Search size={15} />
            <span>Search workspace</span>
            <kbd>⌘K</kbd>
          </button>
        ) : null}

        <div className="topbar-menu-wrap" ref={notificationRef}>
          <button
            type="button"
            className="icon-btn topbar-notifications"
            onClick={() => setNotificationOpen((value) => !value)}
            aria-haspopup="menu"
            aria-expanded={notificationOpen}
            aria-label="Notifications"
          >
            <Bell size={17} />
            {notifications.length ? <span className="notification-dot" /> : null}
          </button>
          {notificationOpen ? (
            <div className="dropdown notification-dropdown" role="menu">
              <div className="dropdown-heading">Recent activity</div>
              {notifications.length ? (
                notifications.slice(0, 5).map((event) => (
                  <div className="notification-item" key={event._id || event.id}>
                    <span className={`notification-status ${event.status || 'success'}`} />
                    <div>
                      <strong>{event.type || event.category || 'Activity'}</strong>
                      <span>{formatRelativeTime(event.createdAt)}</span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="dropdown-empty">No recent activity events.</p>
              )}
              <Link to="/activity" className="dropdown-footer" onClick={() => setNotificationOpen(false)}>
                View all activity <ChevronRight size={14} />
              </Link>
            </div>
          ) : null}
        </div>

        <button
          type="button"
          className="icon-btn"
          onClick={cycleTheme}
          title={`Theme: ${theme}`}
          aria-label={`Switch theme (current: ${theme})`}
        >
          <ThemeIcon size={17} />
        </button>

        <Link to="/repositories/new" className="btn btn-primary btn-sm topbar-add" aria-label="Add repository" title="Add repository">
          <Plus size={15} />
          <span>New</span>
        </Link>

        <div className="topbar-menu-wrap" ref={themeRef}>
          <button
            type="button"
            className="topbar-theme-label"
            onClick={() => setThemeMenuOpen((value) => !value)}
            aria-haspopup="menu"
            aria-expanded={themeMenuOpen}
          >
            <span className={`topbar-theme-dot ${resolvedTheme}`} />
            <span>{theme === 'system' ? 'System' : theme === 'light' ? 'Light' : 'Dark'}</span>
          </button>
          {themeMenuOpen ? (
            <div className="dropdown" role="menu">
              {[
                { value: 'dark', label: 'Dark' },
                { value: 'light', label: 'Light' },
                { value: 'system', label: 'Match system' }
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="menuitem"
                  className={`dropdown-item ${theme === option.value ? 'active' : ''}`}
                  onClick={() => {
                    setTheme(option.value);
                    setThemeMenuOpen(false);
                  }}
                >
                  {option.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="topbar-menu-wrap" ref={profileRef}>
          <button
            type="button"
            className="topbar-profile"
            onClick={() => setProfileOpen((value) => !value)}
            aria-haspopup="menu"
            aria-expanded={profileOpen}
            aria-label="User profile"
          >
            <span className="avatar">{initials(user?.name)}</span>
          </button>
          {profileOpen ? (
            <div className="dropdown profile-dropdown" role="menu">
              <div className="dropdown-heading">
                <strong>{user?.name || 'Account'}</strong>
                <span>{user?.email || ''}</span>
              </div>
              <Link to="/profile" className="dropdown-item" onClick={() => setProfileOpen(false)}>
                <UserRound size={15} /> Profile
              </Link>
              <Link to="/settings" className="dropdown-item" onClick={() => setProfileOpen(false)}>
                <Settings size={15} /> Settings
              </Link>
              {user?.role === 'admin' ? (
                <Link to="/admin/design" className="dropdown-item" onClick={() => setProfileOpen(false)}>
                  <Palette size={15} /> Design Studio
                </Link>
              ) : null}
              <button type="button" className="dropdown-item" onClick={handleLogout}>
                <LogOut size={15} /> Sign out
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
