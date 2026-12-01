import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BookOpen, BrainCircuit, Github, LifeBuoy, Plus, Settings } from 'lucide-react';
import AnimatedBackdrop from '../components/AnimatedBackdrop';
import ParticleWave from '../components/ParticleWave';
import Badge from '../components/ui/Badge';
import PageHeader from '../components/ui/PageHeader';
import { GlowOrb, GradientMesh, Reveal, Stagger } from '../motion/MotionSystem';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import '../styles/aurora-auth.css';

const RESOURCES = [
  {
    icon: Plus,
    title: 'Add your first repository',
    description: 'Upload a ZIP or import a GitHub repository to start indexing.',
    to: '/repositories/new'
  },
  {
    icon: BrainCircuit,
    title: 'Ask the codebase',
    description: 'Use grounded AI conversations with file and line citations.',
    to: '/conversations'
  },
  {
    icon: BookOpen,
    title: 'Code exploration',
    description: 'Browse indexed files, architecture diagrams and dependencies.',
    to: '/repositories'
  },
  {
    icon: Settings,
    title: 'Account settings',
    description: 'Configure AI credentials, themes, notifications and connections.',
    to: '/settings'
  },
  {
    icon: Github,
    title: 'GitHub connections',
    description: 'Manage repository OAuth and personal access tokens separately.',
    to: '/github'
  }
];

export default function Help() {
  useDocumentTitle('Help and support');

  return (
    <div className="page help-page">
      <div className="dash-hero aurora-hero aurora-page-hero animated-surface">
        <AnimatedBackdrop variant="compact" particle />
        <ParticleWave className="dash-particle-wave" />
        <GradientMesh />
        <GlowOrb className="aurora-page-orb" size={120} />
        <Reveal className="dash-hero-text">
          <span className="eyebrow aurora-kicker">Support</span>
          <h1 className="aurora-gradient-text">Help and support</h1>
          <p>Everything you need to work confidently with your indexed codebase.</p>
        </Reveal>
        <Reveal className="dash-hero-actions" delay={0.1}>
          <Badge tone="accent" dot>
            Documentation included
          </Badge>
        </Reveal>
      </div>

      <Reveal>
        <PageHeader
          className="aurora-page-header"
          title="Resources"
          subtitle="Start with the guide that matches what you are trying to accomplish."
        />
      </Reveal>

      <Stagger className="help-grid aurora-help-grid" gap={0.07}>
        {RESOURCES.map(({ icon: Icon, title, description, to }) => (
          <Link key={title} className="panel help-card aurora-help-card" to={to}>
            <span className="metric-icon">
              <Icon size={17} />
            </span>
            <div>
              <h3>{title}</h3>
              <p>{description}</p>
            </div>
            <ArrowUpRight size={16} />
          </Link>
        ))}
      </Stagger>

      <Reveal className="aurora-help-contact-wrap" delay={0.08}>
        <div className="panel help-contact aurora-help-contact">
          <div>
            <LifeBuoy size={20} />
            <div>
              <h3>Need a hand with a repository?</h3>
              <p>
                Ask a grounded question in Repository Chat. Answers are generated from your indexed files with
                file and line citations.
              </p>
            </div>
          </div>
          <Link to="/repositories" className="btn btn-primary btn-sm">
            Open repositories
            <ArrowUpRight size={15} />
          </Link>
        </div>
      </Reveal>

      <Reveal className="aurora-help-contact-wrap" delay={0.14}>
        <div className="panel help-contact aurora-help-contact">
          <div>
            <Github size={20} />
            <div>
              <h3>GitHub access</h3>
              <p>
                Repository OAuth and provider sign-in are separate. Use the GitHub page to manage repository
                connections and PAT access safely.
              </p>
            </div>
          </div>
          <Link to="/github" className="btn btn-secondary btn-sm">
            Manage GitHub
            <ArrowUpRight size={15} />
          </Link>
        </div>
      </Reveal>
    </div>
  );
}
