import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Menu, Moon, Plus, Search, Sun, Monitor } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const LABELS = {
  dashboard: 'Dashboard',
  repositories: 'Repositories',
  conversations: 'AI Conversations',
  settings: 'Settings',
  code: 'Code explorer',
  chat: 'AI Chat',
  architecture: 'Architecture',
  relationships: 'Dependencies',
  tests: 'Test generation',
  new: 'Add repository',
  activity: 'Activity',
  github: 'GitHub'
};

function useCrumbs() {
  const { pathname } = useLocation();
  return pathname
    .split('/')
    .filter(Boolean)
    .map((segment, index, all) => {
      const isId = /^[a-f0-9]{24}$/i.test(segment);
      const label = isId ? (index === all.length - 1 ? 'Repository' : 'Repository') : LABELS[segment] || segment;
      return { label, path: `/${all.slice(0, index + 1).join('/')}`, isId };
    });
}

export default function Topbar({ onMenu, onSearch }) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const crumbs = useCrumbs();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handler = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const cycleTheme = () => {
    const order = ['dark', 'light', 'system'];
    const index = order.indexOf(theme);
    setTheme(order[(index + 1) % order.length]);
  };

  const ThemeIcon = theme === 'system' ? Monitor : resolvedTheme === 'light' ? Sun : Moon;

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button type="button" className="icon-btn topbar-menu" onClick={onMenu} aria-label="Open navigation">
          <Menu size={19} />
        </button>
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link to="/dashboard">CodeMind</Link>
          {crumbs.map((crumb) => (
            <span key={crumb.path} className="breadcrumb-item">
              <ChevronRight size={13} />
              {crumb.isId ? <span className="breadcrumb-muted">{crumb.label}</span> : <Link to={crumb.path}>{crumb.label}</Link>}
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
        <button
          type="button"
          className="icon-btn"
          onClick={cycleTheme}
          title={`Theme: ${theme}`}
          aria-label={`Switch theme (current: ${theme})`}
        >
          <ThemeIcon size={17} />
        </button>
        <Link to="/repositories/new" className="btn btn-primary btn-sm topbar-add">
          <Plus size={15} />
          <span>New</span>
        </Link>
        <div className="topbar-menu-wrap" ref={menuRef}>
          <button
            type="button"
            className="topbar-theme-label"
            onClick={() => setMenuOpen((value) => !value)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
          >
            <span className={`topbar-theme-dot ${resolvedTheme}`} />
            <span>{theme === 'system' ? 'System' : theme === 'light' ? 'Light' : 'Dark'}</span>
          </button>
          {menuOpen ? (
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
                    setMenuOpen(false);
                  }}
                >
                  {option.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
