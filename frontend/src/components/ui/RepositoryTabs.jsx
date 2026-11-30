import React from 'react';
import { NavLink } from 'react-router-dom';
import { Code2, GitFork, LayoutDashboard, MessageSquare, Network, TestTube2 } from 'lucide-react';

const TABS = [
  { to: '', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: 'code', label: 'Code', icon: Code2 },
  { to: 'chat', label: 'AI Chat', icon: MessageSquare },
  { to: 'architecture', label: 'Architecture', icon: Network },
  { to: 'relationships', label: 'Relationships', icon: GitFork },
  { to: 'tests', label: 'Tests', icon: TestTube2 }
];

export default function RepositoryTabs({ repositoryId }) {
  return (
    <nav className="repository-tabs" aria-label="Repository workspace">
      {TABS.map((tab) => (
        <NavLink
          key={tab.label}
          to={`/repositories/${repositoryId}${tab.to ? `/${tab.to}` : ''}`}
          end={tab.end}
          className={({ isActive }) => `repository-tab ${isActive ? 'active' : ''}`}
        >
          <tab.icon size={15} />
          <span>{tab.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
