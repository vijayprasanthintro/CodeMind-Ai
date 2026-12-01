import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BadgeCheck, Github, ShieldCheck, Sparkles, UserRound } from 'lucide-react';
import AnimatedBackdrop from '../components/AnimatedBackdrop';
import ParticleWave from '../components/ParticleWave';
import Badge from '../components/ui/Badge';
import { GlowOrb, GradientMesh, Reveal } from '../motion/MotionSystem';
import { useAuth } from '../context/AuthContext';
import { formatDate, initials } from '../utils/format';
import '../styles/aurora-auth.css';

export default function Profile() {
  const { user, aiConfigured, githubConnected } = useAuth();

  return (
    <div className="page profile-page">
      <div className="dash-hero aurora-hero aurora-page-hero animated-surface">
        <AnimatedBackdrop variant="hero" particle />
        <ParticleWave className="dash-particle-wave" />
        <GradientMesh />
        <GlowOrb className="aurora-page-orb" size={120} />
        <Reveal className="dash-hero-text">
          <span className="eyebrow aurora-kicker">Account</span>
          <h1 className="aurora-gradient-text">Profile</h1>
          <p>Your identity, access level and connected workspace services.</p>
        </Reveal>
        <Reveal className="dash-hero-actions" delay={0.1}>
          <Link to="/settings" className="btn btn-primary">
            Edit settings
            <ArrowRight size={15} />
          </Link>
        </Reveal>
      </div>

      <div className="profile-grid aurora-profile-grid">
        <Reveal as="section" className="panel profile-identity aurora-profile-identity">
          <span className="profile-avatar">{initials(user?.name)}</span>
          <div>
            <h2>{user?.name || 'Account'}</h2>
            <p>{user?.email || 'No email available'}</p>
            <div className="profile-badges aurora-profile-badges">
              <Badge tone={user?.role === 'admin' ? 'warning' : 'neutral'} dot>
                {user?.role === 'admin' ? 'Administrator' : 'Member'}
              </Badge>
              {user?.createdAt ? <span>Joined {formatDate(user.createdAt)}</span> : null}
            </div>
          </div>
        </Reveal>

        <Reveal as="section" className="panel profile-details aurora-profile-details" delay={0.08}>
          <div className="dash-panel-head">
            <div>
              <h2>Workspace access</h2>
              <p>Connection status from your live account settings.</p>
            </div>
          </div>
          <div className="profile-capability-list aurora-profile-capability-list">
            <div className="profile-capability aurora-profile-capability">
              <UserRound size={17} />
              <span><strong>Account</strong><small>Authenticated with JWT</small></span>
              <Badge tone="success" dot>Connected</Badge>
            </div>
            <div className="profile-capability aurora-profile-capability">
              <Sparkles size={17} />
              <span><strong>AI provider</strong><small>Grounded answers with citations</small></span>
              <Badge tone={aiConfigured ? 'success' : 'warning'} dot={aiConfigured}>
                {aiConfigured ? 'Configured' : 'Not configured'}
              </Badge>
            </div>
            <div className="profile-capability aurora-profile-capability">
              <Github size={17} />
              <span><strong>GitHub</strong><small>Private repository imports</small></span>
              <Badge tone={githubConnected ? 'success' : 'neutral'} dot={githubConnected}>
                {githubConnected ? 'Connected' : 'Not connected'}
              </Badge>
            </div>
            {user?.role === 'admin' ? (
              <div className="profile-capability aurora-profile-capability">
                <ShieldCheck size={17} />
                <span><strong>Admin Design Studio</strong><small>Global appearance control</small></span>
                <Link to="/admin/design" className="link-arrow">Open <ArrowRight size={14} /></Link>
              </div>
            ) : null}
          </div>
        </Reveal>
      </div>

      <Reveal delay={0.16}>
        <div className="profile-note panel aurora-profile-note">
          <BadgeCheck size={18} />
          <span>Profile data is read from your authenticated session. No values are simulated.</span>
        </div>
      </Reveal>
    </div>
  );
}
