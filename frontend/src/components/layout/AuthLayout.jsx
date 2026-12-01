import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Sparkles } from 'lucide-react';
import Logo from '../Logo';
import AnimatedBackdrop from '../AnimatedBackdrop';
import ParticleWave from '../ParticleWave';
import { GlowOrb, GradientMesh, Reveal } from '../../motion/MotionSystem';
import '../../styles/aurora-auth.css';

export default function AuthLayout({ title, subtitle, children, footer, backTo = '/' }) {
  return (
    <div className="auth-shell aurora-auth-shell">
      <aside className="auth-aside animated-surface aurora-auth-aside">
        <AnimatedBackdrop variant="compact" particle />
        <ParticleWave className="auth-particle-wave" />
        <div className="auth-aside-glow" aria-hidden="true" />
        <div className="auth-mirror-field" aria-hidden="true">
          <span className="mirror-light mirror-light-one" />
          <span className="mirror-light mirror-light-two" />
          <span className="mirror-light mirror-light-three" />
          <span className="mirror-wave" />
        </div>
        <GradientMesh />
        <GlowOrb className="aurora-auth-orb" size={120} />
        <Link to="/" className="auth-brand aurora-auth-brand">
          <Logo size={30} />
        </Link>
        <Reveal className="auth-aside-body aurora-auth-aside-body">
          <span className="hero-pill aurora-kicker">
            <Sparkles size={14} /> Codebase intelligence
          </span>
          <h2 className="aurora-gradient-text">Understand any repository before you change it.</h2>
          <p>
            Index a real repository and get grounded answers with file and line citations, architecture diagrams
            and impact analysis.
          </p>
          <ul className="auth-points aurora-auth-points">
            {[
              'Grounded RAG answers with citations',
              'Architecture and dependency insights',
              'Impact analysis before you ship',
              'Secure auth and encrypted secrets'
            ].map((point, index) => (
              <Reveal as="li" key={point} delay={0.08 + index * 0.07}>
                <CheckCircle2 size={15} />
                {point}
              </Reveal>
            ))}
          </ul>
        </Reveal>
        <div className="auth-aside-foot aurora-auth-foot">
          <span>Secure by default</span>
          <span>JWT + bcrypt + rate limits</span>
        </div>
      </aside>

      <main className="auth-main aurora-auth-main">
        <div className="auth-card aurora-auth-card">
          <div className="auth-card-shine" aria-hidden="true" />
          <Link to={backTo} className="auth-back aurora-auth-back">
            <ArrowLeft size={15} />
            Back
          </Link>
          <Reveal className="auth-card-head aurora-auth-card-head" delay={0.04}>
            <h1 className="aurora-gradient-text">{title}</h1>
            {subtitle ? <p>{subtitle}</p> : null}
          </Reveal>
          <Reveal className="auth-card-content" delay={0.12}>
            {children}
          </Reveal>
          {footer ? (
            <Reveal className="auth-footer aurora-auth-footer" delay={0.2}>
              {footer}
            </Reveal>
          ) : null}
        </div>
      </main>
    </div>
  );
}
