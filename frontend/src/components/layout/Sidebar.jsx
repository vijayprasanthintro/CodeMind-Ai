import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  ChevronRight,
  FolderGit2,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Plus,
  Settings,
  Sparkles,
  X
} from 'lucide-react';
import Logo from '../Logo';
import Badge from '../ui/Badge';
import { useAuth } from '../../context/AuthContext';
import { initials } from '../../utils/format';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/repositories', label: 'Repositories', icon: FolderGit2 },
  { to: '/conversations', label: 'AI Conversations', icon: MessageSquare },
  { to: '/settings', label: 'Settings', icon: Settings }
];

export default function Sidebar({ open, onClose, repositories = [] }) {
  const { user, logout, aiConfigured } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <>
      {open ? <div className="sidebar-scrim" onClick={onClose} role="presentation" /> : null}
      <aside className={`sidebar ${open ? 'is-open' : ''}`}>
        <div className="sidebar-top">
          <NavLink to="/dashboard" className="sidebar-brand" onClick={onClose}>
            <Logo size={30} />
          </NavLink>
          <button type="button" className="icon-btn sidebar-close" onClick={onClose} aria-label="Close navigation">
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          <span className="sidebar-section-label">Workspace</span>
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            >
              <item.icon size={17} />
              <span>{item.label}</span>
            </NavLink>
          ))}

          <span className="sidebar-section-label sidebar-section-spaced">Recent repositories</span>
          {repositories.length ? (
            <div className="sidebar-repos">
              {repositories.slice(0, 5).map((repository) => (
                <NavLink
                  key={repository._id}
                  to={`/repositories/${repository._id}`}
                  onClick={onClose}
                  className="sidebar-repo"
                  title={repository.name}
                >
                  <span className={`sidebar-repo-dot status-${repository.status}`} />
                  <span className="sidebar-repo-name">{repository.name}</span>
                  <ChevronRight size={13} />
                </NavLink>
              ))}
            </div>
          ) : (
            <p className="sidebar-empty">No repositories yet.</p>
          )}

          <NavLink to="/repositories/new" onClick={onClose} className="sidebar-add">
            <Plus size={15} />
            <span>Add repository</span>
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <div className={`sidebar-ai-status ${aiConfigured ? 'ready' : ''}`}>
            <Sparkles size={15} />
            <div>
              <strong>{aiConfigured ? 'AI connected' : 'AI not configured'}</strong>
              <span>{aiConfigured ? 'Grounded answers enabled' : 'Add a key in Settings'}</span>
            </div>
            {aiConfigured ? <Badge tone="success" dot /> : null}
          </div>

          <div className="sidebar-user">
            <span className="avatar">{initials(user?.name)}</span>
            <div className="sidebar-user-text">
              <strong>{user?.name || 'Account'}</strong>
              <span>{user?.email || ''}</span>
            </div>
            <button type="button" className="icon-btn" onClick={handleLogout} aria-label="Sign out" title="Sign out">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
