import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BadgeCheck, Github, ShieldCheck, Sparkles, UserRound } from 'lucide-react';
import AnimatedBackdrop from '../components/AnimatedBackdrop';
import Badge from '../components/ui/Badge';
import { useAuth } from '../context/AuthContext';
import { formatDate, initials } from '../utils/format';

export default function Profile() {
  const { user, aiConfigured, githubConnected } = useAuth();

  return (
    <div className="page profile-page cm-stagger">
      <div className="dash-hero animated-surface soft-hero-surface">
        <AnimatedBackdrop variant="hero" particle />
        <div className="dash-hero-text">
          <span className="eyebrow">Account</span>
          <h1>Profile</h1>
          <p>Your identity, access level and connected workspace services.</p>
        </div>
        <div className="dash-hero-actions">
          <Link to="/settings" className="btn btn-primary">
            Edit settings
            <ArrowRight size={15} />
          </Link>
        </div>
      </div>

      <div className="profile-grid">
        <section className="panel profile-identity">
          <span className="profile-avatar">{initials(user?.name)}</span>
          <div>
            <h2>{user?.name || 'Account'}</h2>
            <p>{user?.email || 'No email available'}</p>
            <div className="profile-badges">
              <Badge tone={user?.role === 'admin' ? 'warning' : 'neutral'} dot>
                {user?.role === 'admin' ? 'Administrator' : 'Member'}
              </Badge>
              {user?.createdAt ? <span>Joined {formatDate(user.createdAt)}</span> : null}
            </div>
          </div>
        </section>

        <section className="panel profile-details">
          <div className="dash-panel-head">
            <div>
              <h2>Workspace access</h2>
              <p>Connection status from your live account settings.</p>
            </div>
          </div>
          <div className="profile-capability-list">
            <div className="profile-capability">
              <UserRound size={17} />
              <span><strong>Account</strong><small>Authenticated with JWT</small></span>
              <Badge tone="success" dot>Connected</Badge>
            </div>
            <div className="profile-capability">
              <Sparkles size={17} />
              <span><strong>AI provider</strong><small>Grounded answers with citations</small></span>
              <Badge tone={aiConfigured ? 'success' : 'warning'} dot={aiConfigured}>
                {aiConfigured ? 'Configured' : 'Not configured'}
              </Badge>
            </div>
            <div className="profile-capability">
              <Github size={17} />
              <span><strong>GitHub</strong><small>Private repository imports</small></span>
              <Badge tone={githubConnected ? 'success' : 'neutral'} dot={githubConnected}>
                {githubConnected ? 'Connected' : 'Not connected'}
              </Badge>
            </div>
            {user?.role === 'admin' ? (
              <div className="profile-capability">
                <ShieldCheck size={17} />
                <span><strong>Admin Design Studio</strong><small>Global appearance control</small></span>
                <Link to="/admin/design" className="link-arrow">Open <ArrowRight size={14} /></Link>
              </div>
            ) : null}
          </div>
        </section>
      </div>

      <div className="profile-note panel">
        <BadgeCheck size={18} />
        <span>Profile data is read from your authenticated session. No values are simulated.</span>
      </div>
    </div>
  );
}
