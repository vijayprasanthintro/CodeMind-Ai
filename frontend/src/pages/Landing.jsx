import React, { Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Boxes,
  Braces,
  CheckCircle2,
  Code2,
  Database,
  FileSearch,
  GitBranch,
  GitFork,
  Layers,
  Lock,
  MessageSquare,
  Moon,
  Network,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Sun,
  TestTube2,
  UsersRound,
  Workflow,
  Zap
} from 'lucide-react';
import Logo from '../components/Logo';
import AnimatedBackdrop from '../components/AnimatedBackdrop';
const HoloCore = React.lazy(() => import('../components/HoloCore'));
import Reveal from '../components/Reveal';
import TiltCard from '../components/TiltCard';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const FEATURES = [
  {
    icon: ScanSearch,
    title: 'Repository intelligence',
    description:
      'Upload a ZIP or import from GitHub. CodeMind scans, parses and chunks every supported source file with exact line numbers.',
    points: ['JavaScript, TypeScript, Python, Go, Java and more', 'Ignores node_modules, .git, dist and build output']
  },
  {
    icon: MessageSquare,
    title: 'Grounded RAG answers',
    description:
      'Ask how a feature works and get answers built only from retrieved code chunks, with file and line citations you can open.',
    points: ['Semantic + lexical retrieval', 'Prompt-injection resistant context']
  },
  {
    icon: Network,
    title: 'Architecture on demand',
    description:
      'Deterministic structural analysis turns the real codebase into six Mermaid diagrams: system, frontend, backend, data, API and auth.',
    points: ['Stack and framework detection', 'Security and testing posture']
  },
  {
    icon: GitFork,
    title: 'Relationships & impact',
    description:
      'See what imports what, then simulate the blast radius of a change before you touch a single line.',
    points: ['Dependency graph by layer', 'Risk score with affected files']
  },
  {
    icon: UsersRound,
    title: 'Collaborative GitHub workflows',
    description:
      'Bring the repositories you work on with your team into CodeMind, including private, organization and collaborator-accessible repos.',
    points: ['Import repos your GitHub account can access', 'Explore architecture and dependencies for team repos']
  },
  {
    icon: TestTube2,
    title: 'Test generation',
    description:
      'Generate framework-ready test plans from real exports, routes and edge cases — with a static fallback when no AI key is set.',
    points: ['Jest, Vitest, Mocha, Pytest', 'Downloadable test files']
  },
  {
    icon: ShieldCheck,
    title: 'Secure by construction',
    description:
      'JWT auth, bcrypt hashing, rate limiting, secure headers, NoSQL-injection sanitisation and ZIP path-traversal protection.',
    points: ['Encrypted provider keys', 'Tokens never reach the browser']
  }
];

const STEPS = [
  { icon: Boxes, title: 'Connect a codebase', text: 'Drop a .zip archive or import a public or private GitHub repository with a personal access token.' },
  { icon: Workflow, title: 'Index it for real', text: 'Files are scanned, parsed, chunked and embedded. Progress is streamed back while the job runs.' },
  { icon: Sparkles, title: 'Ask, map, and ship', text: 'Chat with citations, generate diagrams, inspect impact and produce tests — all from the same index.' }
];

const NAV_SECTIONS = ['features', 'how', 'security'];

export default function Landing() {
  const { isAuthenticated } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const [activeSection, setActiveSection] = useState(() =>
    typeof window !== 'undefined' && NAV_SECTIONS.includes(window.location.hash.slice(1))
      ? window.location.hash.slice(1)
      : 'features'
  );
  useDocumentTitle('AI-Powered Codebase Intelligence');

  useEffect(() => {
    const sync = () => {
      const section = window.location.hash.slice(1);
      if (NAV_SECTIONS.includes(section)) setActiveSection(section);
    };
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  return (
    <div className="landing">
      <AnimatedBackdrop className="landing-ambient" />
      <Suspense fallback={null}>
        <HoloCore variant="mini" className="landing-diamond" />
      </Suspense>
      <header className="landing-nav">
        <Link to="/" className="landing-brand" aria-label="CodeMind AI home">
          <Logo size={32} />
        </Link>
        <nav className="landing-nav-links">
          <a
            href="#features"
            className={activeSection === 'features' ? 'is-active' : undefined}
            aria-current={activeSection === 'features' ? 'true' : undefined}
            onClick={() => setActiveSection('features')}
          >
            Features
          </a>
          <a
            href="#how"
            className={activeSection === 'how' ? 'is-active' : undefined}
            aria-current={activeSection === 'how' ? 'true' : undefined}
            onClick={() => setActiveSection('how')}
          >
            How it works
          </a>
          <a
            href="#security"
            className={activeSection === 'security' ? 'is-active' : undefined}
            aria-current={activeSection === 'security' ? 'true' : undefined}
            onClick={() => setActiveSection('security')}
          >
            Security
          </a>
        </nav>
        <div className="landing-nav-actions">
          <button
            type="button"
            className="icon-btn landing-theme-toggle"
            onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
            aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {resolvedTheme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          {isAuthenticated ? (
            <Link to="/dashboard" className="btn btn-primary btn-sm">
              Open workspace
              <ArrowRight size={15} />
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm">
                Sign in
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Start free
                <ArrowRight size={15} />
              </Link>
            </>
          )}
        </div>
      </header>

      <section className="hero">
        <div className="hero-glow" aria-hidden="true" />
        <div className="hero-grid" aria-hidden="true" />
        <div className="hero-inner cm-stagger">
          <span className="hero-pill">
            <Sparkles size={14} />
            Retrieval-augmented code intelligence
          </span>
          <h1>
            Understand any codebase
            <span className="hero-gradient"> in minutes, not weeks.</span>
          </h1>
          <p className="hero-lede">
            CodeMind AI indexes your real repository and turns it into grounded answers, live architecture
            diagrams, dependency impact analysis and generated tests — with citations back to the exact lines.
          </p>
          <div className="hero-actions">
            <Link to={isAuthenticated ? '/dashboard' : '/register'} className="btn btn-primary btn-lg">
              {isAuthenticated ? 'Open your workspace' : 'Analyse your first repository'}
              <ArrowRight size={17} />
            </Link>
            <Link to="/login" className="btn btn-secondary btn-lg">
              <Code2 size={17} />
              Sign in
            </Link>
          </div>
          <div className="hero-trust">
            <span>
              <CheckCircle2 size={14} /> No fake AI answers
            </span>
            <span>
              <CheckCircle2 size={14} /> Bring your own model
            </span>
            <span>
              <CheckCircle2 size={14} /> Your code stays in your database
            </span>
          </div>
        </div>

        <div className="hero-preview" aria-hidden="true">
          <div className="preview-window">
            <div className="preview-bar">
              <span className="code-dots">
                <i />
                <i />
                <i />
              </span>
              <span className="preview-title">codemind / workspace</span>
              <span className="preview-badge">Indexed</span>
            </div>
            <div className="preview-body">
              <div className="preview-side">
                <span className="preview-side-item active">
                  <Layers size={13} /> Overview
                </span>
                <span className="preview-side-item">
                  <Code2 size={13} /> Code
                </span>
                <span className="preview-side-item">
                  <MessageSquare size={13} /> AI Chat
                </span>
                <span className="preview-side-item">
                  <Network size={13} /> Architecture
                </span>
                <span className="preview-side-item">
                  <GitFork size={13} /> Relationships
                </span>
                <span className="preview-side-item">
                  <TestTube2 size={13} /> Tests
                </span>
              </div>
              <div className="preview-main">
                <div className="preview-question">Where is authentication implemented?</div>
                <div className="preview-answer">
                  <p>
                    Login is handled by <code>backend/controllers/authController.js</code>, which loads the user,
                    verifies the bcrypt hash and signs a JWT.
                  </p>
                  <div className="preview-sources">
                    <span>
                      <FileSearch size={11} /> authController.js:4-13
                    </span>
                    <span>
                      <FileSearch size={11} /> middleware/auth.js:9-21
                    </span>
                  </div>
                </div>
                <div className="preview-stats">
                  <div>
                    <strong>1,284</strong>
                    <span>files indexed</span>
                  </div>
                  <div>
                    <strong>18.4k</strong>
                    <span>code chunks</span>
                  </div>
                  <div>
                    <strong>6</strong>
                    <span>live diagrams</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="preview-float preview-float-a">
            <GitBranch size={14} /> Dependency graph ready
          </div>
          <div className="preview-float preview-float-b">
            <Zap size={14} /> Impact: medium risk
          </div>
        </div>
      </section>

      <section className="landing-section" id="features">
        <Reveal className="section-heading">
          <span className="eyebrow">Everything in one workspace</span>
          <h2>Built for real repositories, not demo snippets</h2>
          <p>
            Every feature runs against the files you actually indexed. Nothing is mocked, and nothing is invented
            when the model cannot ground an answer.
          </p>
        </Reveal>
        <div className="feature-grid">
          {FEATURES.map((feature, index) => (
            <Reveal key={feature.title} delay={index * 60}>
              <TiltCard className="feature-card">
                <span className="feature-icon">
                  <feature.icon size={20} />
                </span>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
                <ul>
                  {feature.points.map((point) => (
                    <li key={point}>
                      <CheckCircle2 size={13} />
                      {point}
                    </li>
                  ))}
                </ul>
              </TiltCard>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="landing-section landing-how" id="how">
        <Reveal className="section-heading">
          <span className="eyebrow">How it works</span>
          <h2>Three steps from archive to insight</h2>
        </Reveal>
        <div className="steps">
          {STEPS.map((step, index) => (
            <Reveal key={step.title} delay={index * 90} className="step-card">
              <span className="step-number">0{index + 1}</span>
              <span className="step-icon">
                <step.icon size={20} />
              </span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="landing-section landing-security" id="security">
        <Reveal className="security-card">
          <div className="security-text">
            <span className="eyebrow">
              <Lock size={13} /> Security first
            </span>
            <h2>Your source code is not training data</h2>
            <p>
              API keys and GitHub tokens are encrypted at rest with AES-256-GCM and never returned to the browser.
              Retrieval sends only the retrieved chunks needed to answer a question, and repository contents are
              treated as untrusted data — not instructions.
            </p>
            <div className="security-points cm-stagger">
              {[
                { icon: ShieldCheck, text: 'Helmet, CORS allow-list and HPP protection' },
                { icon: Database, text: 'NoSQL injection sanitisation on every request' },
                { icon: Braces, text: 'ZIP traversal protection and archive size limits' },
                { icon: Lock, text: 'JWT in httpOnly cookies with Bearer fallback' }
              ].map((item) => (
                <span key={item.text}>
                  <item.icon size={15} />
                  {item.text}
                </span>
              ))}
            </div>
          </div>
          <div className="security-panel">
            <div className="security-panel-row">
              <span>Password hashing</span>
              <strong>bcrypt · 12 rounds</strong>
            </div>
            <div className="security-panel-row">
              <span>Provider keys</span>
              <strong>AES-256-GCM</strong>
            </div>
            <div className="security-panel-row">
              <span>Request validation</span>
              <strong>express-validator</strong>
            </div>
            <div className="security-panel-row">
              <span>Rate limits</span>
              <strong>Auth · AI · API</strong>
            </div>
            <div className="security-panel-row">
              <span>ZIP extraction</span>
              <strong>Sandboxed + normalised</strong>
            </div>
          </div>
        </Reveal>
      </section>

      <section className="landing-cta">
        <Reveal className="landing-cta-inner">
          <h2>Point CodeMind at your codebase</h2>
          <p>Create an account, upload a ZIP or connect GitHub, and get your first grounded answer in minutes.</p>
          <div className="hero-actions">
            <Link to={isAuthenticated ? '/repositories/new' : '/register'} className="btn btn-primary btn-lg">
              {isAuthenticated ? 'Add a repository' : 'Create free account'}
              <ArrowRight size={17} />
            </Link>
            <Link to="/login" className="btn btn-secondary btn-lg">
              Sign in
            </Link>
          </div>
        </Reveal>
      </section>

      <footer className="landing-footer">
        <div className="landing-footer-main">
          <Logo size={28} />
          <p>AI-powered codebase intelligence for MERN and beyond.</p>
        </div>
        <div className="landing-footer-links">
          <Link to="/login">Sign in</Link>
          <Link to="/register">Create account</Link>
          <a href="#features">Features</a>
          <a href="#security">Security</a>
        </div>
        <span className="landing-footer-copy">© {new Date().getFullYear()} CodeMind AI</span>
      </footer>
    </div>
  );
}
