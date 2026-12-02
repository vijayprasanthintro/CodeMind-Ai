import React, { Suspense } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Sparkles } from 'lucide-react';
import Logo from '../Logo';
import AnimatedBackdrop from '../AnimatedBackdrop';

const HoloCore = React.lazy(() => import('../HoloCore'));

export default function AuthLayout({ title, subtitle, children, footer, backTo = '/' }) {
  return (
    <div className="auth-shell">
      <aside className="auth-aside animated-surface">
        <AnimatedBackdrop variant="compact" particle />
        <Suspense fallback={null}>
          <HoloCore variant="mini" />
        </Suspense>
        <div className="auth-aside-glow" aria-hidden="true" />
        <div className="auth-mirror-field" aria-hidden="true">
          <span className="mirror-light mirror-light-one" />
          <span className="mirror-light mirror-light-two" />
          <span className="mirror-light mirror-light-three" />
          <span className="mirror-wave" />
        </div>
        <Link to="/" className="auth-brand">
          <Logo size={30} />
        </Link>
        <div className="auth-aside-body">
          <span className="hero-pill">
            <Sparkles size={14} /> Codebase intelligence
          </span>
          <h2>Ask better questions about your code.</h2>
          <p>
            Index a real repository and get grounded answers with file and line citations, architecture diagrams
            and impact analysis.
          </p>
          <ul className="auth-points cm-stagger">
            {[
              'Grounded RAG — never fabricated answers',
              'Six generated Mermaid architecture diagrams',
              'Dependency graph and change blast radius',
              'Test plans from your actual exports'
            ].map((point) => (
              <li key={point}>
                <CheckCircle2 size={15} />
                {point}
              </li>
            ))}
          </ul>
        </div>
        <div className="auth-aside-foot">
          <span>Secure by default</span>
          <span>JWT · bcrypt · rate limiting</span>
        </div>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <div className="auth-card-shine" aria-hidden="true" />
          <Link to={backTo} className="auth-back">
            <ArrowLeft size={15} />
            Back
          </Link>
          <div className="auth-card-head">
            <h1>{title}</h1>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          {children}
          {footer ? <div className="auth-footer">{footer}</div> : null}
        </div>
      </main>
    </div>
  );
}
