import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, FolderGit2, Search } from 'lucide-react';
import { pageVariants } from '../ui/motion';
import { PageLoader } from '../ui/Skeleton';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import Modal from '../ui/Modal';
import { repositoryService } from '../../services/repositoryService';
import { useAuth } from '../../context/AuthContext';
import { formatRelativeTime } from '../../utils/format';
import { useDebounce } from '../../hooks/useDebounce';

const QUICK_LINKS = [
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'All repositories', to: '/repositories' },
  { label: 'Add repository', to: '/repositories/new' },
  { label: 'AI conversations', to: '/conversations' },
  { label: 'Analytics', to: '/analytics' },
  { label: 'Deployments', to: '/github' },
  { label: 'Profile', to: '/profile' },
  { label: 'Activity', to: '/activity' },
  { label: 'GitHub connections', to: '/github' },
  { label: 'Settings', to: '/settings' }
];

function PageTransition({ children }) {
  const { pathname } = useLocation();
  const reduceMotion = useReducedMotion();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={pathname}
        className="route-view"
        variants={reduceMotion ? undefined : pageVariants}
        initial={reduceMotion ? false : 'hidden'}
        animate={reduceMotion ? false : 'show'}
        exit={reduceMotion ? false : 'exit'}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [repositories, setRepositories] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 180);
  const navigate = useNavigate();
  const { user } = useAuth();

  const loadRepositories = useCallback(async () => {
    try {
      const data = await repositoryService.list({ limit: 100 });
      setRepositories(data.repositories || []);
    } catch (error) {
      setRepositories([]);
    }
  }, []);

  useEffect(() => {
    loadRepositories();
    const interval = setInterval(loadRepositories, 45000);
    return () => clearInterval(interval);
  }, [loadRepositories]);

  useEffect(() => {
    const handler = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen((value) => !value);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const quickLinks = useMemo(
    () =>
      user?.role === 'admin'
        ? [
            ...QUICK_LINKS,
            { label: 'Admin control center', to: '/admin' },
            { label: 'Admin project management', to: '/admin/projects' },
            { label: 'Admin analysis history', to: '/admin/analysis' },
            { label: 'Admin analytics', to: '/admin/analytics' },
            { label: 'Admin Design Studio', to: '/admin/design' },
            { label: 'Admin settings', to: '/admin/settings' }
          ]
        : QUICK_LINKS,
    [user?.role]
  );

  const results = useMemo(() => {
    const needle = debouncedQuery.trim().toLowerCase();
    const repos = needle
      ? repositories.filter(
          (repository) =>
            repository.name.toLowerCase().includes(needle) ||
            (repository.github?.fullName || '').toLowerCase().includes(needle)
        )
      : repositories.slice(0, 6);
    const links = needle
      ? quickLinks.filter((link) => link.label.toLowerCase().includes(needle))
      : quickLinks;
    return { repos: repos.slice(0, 8), links: links.slice(0, 5) };
  }, [debouncedQuery, repositories, quickLinks]);

  const go = (to) => {
    setSearchOpen(false);
    setQuery('');
    navigate(to);
  };

  return (
    <div className="app-shell">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} repositories={repositories} />
      <div className="app-main">
        <Topbar onMenu={() => setSidebarOpen(true)} onSearch={() => setSearchOpen(true)} />
        <main className="app-content">
          <PageTransition>
            <Suspense fallback={<PageLoader label="Loading page" />}>
              <Outlet context={{ repositories, refreshRepositories: loadRepositories }} />
            </Suspense>
          </PageTransition>
        </main>
      </div>

      <Modal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="Search workspace"
        subtitle="Jump to a repository or a page. Press Esc to close."
        size="md"
        className="command-palette"
      >
        <div className="command-input">
          <Search size={17} />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search repositories, pages…"
            aria-label="Search workspace"
          />
        </div>

        {results.repos.length ? (
          <div className="command-group">
            <span className="command-group-label">Repositories</span>
            {results.repos.map((repository) => (
              <button
                key={repository._id}
                type="button"
                className="command-item"
                onClick={() => go(`/repositories/${repository._id}`)}
              >
                <span className="command-item-icon">
                  <FolderGit2 size={16} />
                </span>
                <span className="command-item-text">
                  <strong>{repository.name}</strong>
                  <span>
                    {repository.source === 'github' ? repository.github?.fullName : 'ZIP upload'} ·{' '}
                    {formatRelativeTime(repository.updatedAt)}
                  </span>
                </span>
                <ArrowRight size={15} />
              </button>
            ))}
          </div>
        ) : null}

        {results.links.length ? (
          <div className="command-group">
            <span className="command-group-label">Pages</span>
            {results.links.map((link) => (
              <button key={link.to} type="button" className="command-item" onClick={() => go(link.to)}>
                <span className="command-item-icon">
                  <ArrowRight size={16} />
                </span>
                <span className="command-item-text">
                  <strong>{link.label}</strong>
                </span>
              </button>
            ))}
          </div>
        ) : null}

        {!results.repos.length && !results.links.length ? (
          <p className="command-empty">No matches for “{query}”.</p>
        ) : null}
      </Modal>
    </div>
  );
}
