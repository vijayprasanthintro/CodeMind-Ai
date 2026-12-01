import React, { useEffect, useState } from 'react';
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
  Network,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  TestTube2,
  Workflow,
  Zap
} from 'lucide-react';
import Logo from '../components/Logo';
import HeroScene from '../components/landing/HeroScene';
import { useAuth } from '../context/AuthContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { CountUp, FadeItem, GlowOrb, GradientMesh, Magnetic, Reveal, Stagger, TiltCard } from '../motion/MotionSystem';

const FEATURES = [
  {
    icon: ScanSearch,
    title: 'Repository intelligence',
    description:
      'Upload a ZIP or import from GitHub. CodeMind scans, parses and chunks every supported source file with exact line numbers.',
    points: ['JavaScript, TypeScript, Python, Go, Java and more', 'Ignores node_modules, .git, dist and build output'],
    wide: true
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
    points: ['Dependency graph by layer', 'Risk score with affected files'],
    wide: true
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

const SECURITY_POINTS = [
  { icon: ShieldCheck, text: 'Helmet, CORS allow-list and HPP protection' },
  { icon: Database, text: 'NoSQL injection sanitisation on every request' },
  { icon: Braces, text: 'ZIP traversal protection and archive size limits' },
  { icon: Lock, text: 'JWT in httpOnly cookies with Bearer fallback' }
];

const SECURITY_FACTS = [
  ['Password hashing', 'bcrypt · 12 rounds'],
  ['Provider keys', 'AES-256-GCM'],
  ['Request validation', 'express-validator'],
  ['Rate limits', 'Auth · AI · API'],
  ['ZIP extraction', 'Sandboxed + normalised']
];

const PREVIEW_ITEMS = [
  { icon: Layers, label: 'Overview', active: true },
  { icon: Code2, label: 'Code' },
  { icon: MessageSquare, label: 'AI Chat' },
  { icon: Network, label: 'Architecture' },
  { icon: GitFork, label: 'Relationships' },
  { icon: TestTube2, label: 'Tests' }
];

export default function Landing() {
  const { isAuthenticated } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  useDocumentTitle('AI-Powered Codebase Intelligence');

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="aurora-landing">
      <header className={`aurora-nav ${scrolled ? 'is-scrolled' : ''}`}>
        <Link to="/" className="aurora-nav-brand" aria-label="CodeMind AI home">
          <Logo size={30} />
          <span>CodeMind AI</span>
        </Link>
        <nav className="aurora-nav-links" aria-label="Landing sections">
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
          <a href="#security">Security</a>
        </nav>
        <div className="aurora-nav-actions">
          {isAuthenticated ? (
            <Magnetic>
              <Link to="/dashboard" className="btn btn-primary btn-sm">
                Open workspace <ArrowRight size={15} />
              </Link>
            </Magnetic>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm">Sign in</Link>
              <Magnetic>
                <Link to="/register" className="btn btn-primary btn-sm">
                  Start free <ArrowRight size={15} />
                </Link>
              </Magnetic>
            </>
          )}
        </div>
      </header>

      <main>
        <section className="aurora-hero aurora-landing-hero">
          <GradientMesh />
          <GlowOrb className="aurora-hero-orb-a" size={180} />
          <GlowOrb className="aurora-hero-orb-b" size={130} delay={2.4} />

          <div className="aurora-hero-inner">
            <Reveal className="aurora-hero-copy">
              <span className="hero-pill aurora-kicker">
                <Sparkles size={14} /> Retrieval-augmented code intelligence
              </span>
              <h1>
                Understand any codebase <span className="aurora-gradient-text">in minutes, not weeks.</span>
              </h1>
              <p className="hero-lede">
                CodeMind AI indexes your real repository and turns it into grounded answers, live architecture
                diagrams, dependency impact analysis and generated tests — with citations back to the exact lines.
              </p>
              <div className="hero-actions">
                <Magnetic>
                  <Link to={isAuthenticated ? '/dashboard' : '/register'} className="btn btn-primary btn-lg">
                    {isAuthenticated ? 'Open your workspace' : 'Analyse your first repository'}
                    <ArrowRight size={17} />
                  </Link>
                </Magnetic>
                <Link to="/login" className="btn btn-secondary btn-lg">
                  <Code2 size={17} /> Sign in
                </Link>
              </div>
              <div className="aurora-trust">
                {['No fake AI answers', 'Bring your own model', 'Your code stays in your database'].map((item) => (
                  <span key={item}><CheckCircle2 size={14} /> {item}</span>
                ))}
              </div>
            </Reveal>

            <Reveal className="aurora-hero-preview" delay={0.12}>
              <HeroScene />
              <div className="aurora-preview-window">
                <div className="preview-bar">
                  <span className="code-dots"><i /><i /><i /></span>
                  <span className="preview-title">codemind / workspace</span>
                  <span className="preview-badge">Indexed</span>
                </div>
                <div className="preview-body">
                  <div className="preview-side">
                    {PREVIEW_ITEMS.map((item) => (
                      <span key={item.label} className={`preview-side-item ${item.active ? 'active' : ''}`}>
                        <item.icon size={13} /> {item.label}
                      </span>
                    ))}
                  </div>
                  <div className="preview-main">
                    <div className="preview-question">Where is authentication implemented?</div>
                    <div className="preview-answer">
                      <p>
                        Login is handled by <code>backend/controllers/authController.js</code>, which loads the user,
                        verifies the bcrypt hash and signs a JWT.
                      </p>
                      <div className="preview-sources">
                        <span><FileSearch size={11} /> authController.js:4-13</span>
                        <span><FileSearch size={11} /> middleware/auth.js:9-21</span>
                      </div>
                    </div>
                    <div className="preview-stats">
                      <div><strong><CountUp value="1,284" /></strong><span>files indexed</span></div>
                      <div><strong><CountUp value="18.4k" /></strong><span>code chunks</span></div>
                      <div><strong><CountUp value="6" /></strong><span>live diagrams</span></div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="preview-float preview-float-a"><GitBranch size={14} /> Dependency graph ready</div>
              <div className="preview-float preview-float-b"><Zap size={14} /> Impact: medium risk</div>
            </Reveal>
          </div>
        </section>

        <section className="aurora-landing-section" id="features">
          <Reveal className="aurora-section-heading">
            <span className="aurora-kicker">Everything in one workspace</span>
            <h2>Built for real repositories, not demo snippets</h2>
            <p>
              Every feature runs against the files you actually indexed. Nothing is mocked, and nothing is invented
              when the model cannot ground an answer.
            </p>
          </Reveal>
          <Stagger className="aurora-bento" gap={0.1}>
            {FEATURES.map((feature) => (
              <FadeItem key={feature.title} className={`aurora-bento-card ${feature.wide ? 'is-wide' : ''}`}>
                <TiltCard className="aurora-feature-inner" max={4}>
                  <span className="aurora-feature-icon"><feature.icon size={20} /></span>
                  <h3>{feature.title}</h3>
                  <p>{feature.description}</p>
                  <ul>
                    {feature.points.map((point) => (
                      <li key={point}><CheckCircle2 size={13} /> {point}</li>
                    ))}
                  </ul>
                </TiltCard>
              </FadeItem>
            ))}
          </Stagger>
        </section>

        <section className="aurora-landing-section" id="how">
          <Reveal className="aurora-section-heading">
            <span className="aurora-kicker">How it works</span>
            <h2>Three steps from archive to insight</h2>
          </Reveal>
          <div className="aurora-timeline aurora-how-grid">
            {STEPS.map((step, index) => (
              <Reveal key={step.title} className="aurora-step" delay={index * 0.12}>
                <span className="aurora-step-label">0{index + 1}</span>
                <span className="aurora-step-icon"><step.icon size={20} /></span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="aurora-landing-section" id="security">
          <Reveal className="aurora-security-card">
            <div className="aurora-security-copy">
              <span className="aurora-kicker"><Lock size={13} /> Security first</span>
              <h2>Your source code is not training data</h2>
              <p>
                API keys and GitHub tokens are encrypted at rest with AES-256-GCM and never returned to the browser.
                Retrieval sends only the retrieved chunks needed to answer a question, and repository contents are
                treated as untrusted data — not instructions.
              </p>
              <div className="aurora-security-points">
                {SECURITY_POINTS.map((item) => (
                  <span key={item.text}><item.icon size={15} /> {item.text}</span>
                ))}
              </div>
            </div>
            <div className="aurora-security-panel">
              {SECURITY_FACTS.map(([label, value]) => (
                <div className="security-panel-row" key={label}>
                  <span>{label}</span><strong>{value}</strong>
                </div>
              ))}
            </div>
          </Reveal>
        </section>

        <section className="aurora-final-cta">
          <GradientMesh />
          <Reveal className="aurora-final-cta-inner">
            <span className="aurora-kicker">Ready when you are</span>
            <h2>Point CodeMind at your codebase</h2>
            <p>Create an account, upload a ZIP or connect GitHub, and get your first grounded answer in minutes.</p>
            <div className="hero-actions">
              <Magnetic>
                <Link to={isAuthenticated ? '/repositories/new' : '/register'} className="btn btn-primary btn-lg">
                  {isAuthenticated ? 'Add a repository' : 'Create free account'} <ArrowRight size={17} />
                </Link>
              </Magnetic>
              <Link to="/login" className="btn btn-secondary btn-lg">Sign in</Link>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="aurora-footer">
        <div className="aurora-footer-main">
          <Logo size={28} />
          <p>AI-powered codebase intelligence for MERN and beyond.</p>
        </div>
        <div className="aurora-footer-links">
          <Link to="/login">Sign in</Link>
          <Link to="/register">Create account</Link>
          <a href="#features">Features</a>
          <a href="#security">Security</a>
        </div>
        <span>© {new Date().getFullYear()} CodeMind AI</span>
      </footer>
    </div>
  );
}
