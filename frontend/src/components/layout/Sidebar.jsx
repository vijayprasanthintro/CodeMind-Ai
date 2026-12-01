import React, { useCallback, useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  BrainCircuit,
  ChevronDown,
  ChevronRight,
  Code2,
  Compass,
  FolderGit2,
  History,
  Github,
  LayoutDashboard,
  LifeBuoy,
  Lock,
  LogOut,
  MessageSquare,
  Network,
  Palette,
  Plus,
  Server,
  Settings,
  ShieldCheck,
  Sparkles,
  TestTube2,
  UserRound,
  Users,
  X
} from 'lucide-react';
import Logo from '../Logo';
import Badge from '../ui/Badge';
import { AnimatePresence, motion, useReducedMotion } from '../../motion/MotionSystem';
import { useAuth } from '../../context/AuthContext';
import { initials } from '../../utils/format';

const STORAGE_KEY = 'cm_nav_groups';

function readCollapsed() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {};
  } catch (error) {
    return {};
  }
}

export default function Sidebar({ open, onClose, repositories = [] }) {
  const { user, logout, aiConfigured } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const reduced = useReducedMotion();
  const [collapsed, setCollapsed] = useState(readCollapsed);

  const repoMatch = pathname.match(/^\/repositories\/([a-f0-9]{24})/i);
  const repoId = repoMatch?.[1] || '';

  const toggleGroup = useCallback((id) => {
    setCollapsed((current) => {
      const next = { ...current, [id]: !current[id] };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch (error) {
        // storage is optional
      }
      return next;
    });
  }, []);

  const groups = useMemo(
    () => [
      {
        id: 'overview',
        label: 'Overview',
        items: [
          { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
          { to: '/repositories', label: 'Repositories', icon: FolderGit2, end: true },
          { to: '/repositories', label: 'Browse Repositories', icon: Compass, end: true },
          { to: '/analytics', label: 'Analytics', icon: BarChart3 },
          { to: '/activity', label: 'Activity', icon: Activity },
          { to: '/conversations', label: 'AI Code Analysis', icon: BrainCircuit },
          {
            to: repoId ? `/repositories/${repoId}/architecture` : '/repositories',
            label: 'Architecture',
            icon: Network,
            end: true
          }
        ]
      },
      {
        id: 'intelligence',
        label: 'Code intelligence',
        items: repoId
          ? [
              { to: `/repositories/${repoId}`, label: 'Repository overview', icon: LayoutDashboard, end: true },
              { to: `/repositories/${repoId}/code`, label: 'Code explorer', icon: Code2 },
              { to: `/repositories/${repoId}/architecture`, label: 'Architecture', icon: Network },
              { to: `/repositories/${repoId}/relationships`, label: 'Dependencies', icon: GitBranchIcon }
            ]
          : [
              { to: '/repositories', label: 'Browse Repositories', icon: FolderGit2, end: true },
              { to: '/repositories/new', label: 'Import repository', icon: Plus }
            ]
      },
      {
        id: 'ai',
        label: 'AI tools',
        items: repoId
          ? [
              { to: `/repositories/${repoId}/chat`, label: 'Repository chat', icon: BrainCircuit },
              { to: `/repositories/${repoId}/tests`, label: 'Test generation', icon: TestTube2 },
              { to: '/conversations', label: 'Agents', icon: MessageSquare }
            ]
          : [
              { to: '/conversations', label: 'Agents', icon: MessageSquare },
              { to: '/repositories', label: 'Ask the codebase', icon: BrainCircuit }
            ]
      },
      {
        id: 'workspace',
        label: 'Workspace',
        items: [
          { to: '/github', label: 'Deployments', icon: Github },
          { to: '/settings', label: 'Settings', icon: Settings },
          { to: '/profile', label: 'Profile', icon: UserRound },
          { to: '/help', label: 'Help and Support', icon: LifeBuoy }
        ]
      },
      ...(user?.role === 'admin'
        ? [
            {
              id: 'admin',
              label: 'Administration',
              items: [
                { to: '/admin', label: 'Control center', icon: ShieldCheck, end: true },
                { to: '/admin/users', label: 'User management', icon: Users },
                { to: '/admin/repositories', label: 'Repository management', icon: FolderGit2 },
                { to: '/admin/ai-usage', label: 'AI usage', icon: BrainCircuit },
                { to: '/admin/analysis', label: 'Analysis history', icon: History },
                { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
                { to: '/admin/activity', label: 'Activity logs', icon: Activity },
                { to: '/admin/system-health', label: 'System health', icon: Server },
                { to: '/admin/design', label: 'Design Studio', icon: Palette },
                { to: '/admin/settings', label: 'Admin settings', icon: Settings },
                { to: '/admin/security', label: 'Security', icon: Lock }
              ]
            }
          ]
        : [])
    ],
    [repoId, user?.role]
  );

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
          {groups.map((group) => {
            const isCollapsed = Boolean(collapsed[group.id]);
            return (
              <div key={group.id} className="sidebar-group">
                <button
                  type="button"
                  className="sidebar-group-toggle"
                  aria-expanded={!isCollapsed}
                  onClick={() => toggleGroup(group.id)}
                >
                  <span>{group.label}</span>
                  <motion.span
                    className="sidebar-group-chevron"
                    animate={{ rotate: isCollapsed ? -90 : 0 }}
                    transition={{ duration: reduced ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <ChevronDown size={13} />
                  </motion.span>
                </button>
                <AnimatePresence initial={false}>
                  {!isCollapsed ? (
                    <motion.div
                      key="items"
                      className="sidebar-group-items"
                      initial={reduced ? false : { height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      transition={{ duration: reduced ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
                      style={{ overflow: 'hidden' }}
                    >
                      {group.items.map((item) => (
                        <NavLink
                          key={`${group.id}-${item.to}-${item.label}`}
                          to={item.to}
                          end={item.end}
                          onClick={onClose}
                          className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                        >
                          {({ isActive }) => (
                            <>
                              {isActive ? (
                                <motion.span
                                  className="sidebar-active-indicator"
                                  layoutId="sidebar-active-nav"
                                  aria-hidden="true"
                                  transition={
                                    reduced ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }
                                  }
                                />
                              ) : null}
                              <item.icon size={16} />
                              <span>{item.label}</span>
                            </>
                          )}
                        </NavLink>
                      ))}
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            );
          })}

          <div className="sidebar-group">
            <span className="sidebar-section-label">Recent repositories</span>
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
          </div>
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
          </div>
          <button type="button" className="sidebar-logout" onClick={handleLogout} aria-label="Logout" title="Logout">
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
}

/* lucide does not export a single dependency glyph we want everywhere; keep
   the name local so the nav definition stays readable. */
function GitBranchIcon(props) {
  return <Network {...props} />;
}
