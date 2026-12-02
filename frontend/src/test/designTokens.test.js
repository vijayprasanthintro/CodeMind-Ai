import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

function read(relativePath) {
  return readFileSync(new URL(relativePath, import.meta.url), 'utf8');
}

const tokens = read('../styles/tokens.css');
const redesign = read('../styles/redesign.css');
const foundation = read('../styles/foundation.css');
const publicPages = read('../styles/public-pages.css');
const authenticatedPages = read('../styles/authenticated-pages.css');
const analyticsAdmin = read('../styles/analytics-admin-pages.css');
const entry = read('../index.jsx');
const packageJson = JSON.parse(read('../../package.json'));

describe('premium design foundation', () => {
  it('defines the required base, accent, font and spacing tokens', () => {
    expect(tokens).toContain('--bg: #07080B !important;');
    expect(tokens).toContain('--surface: #0E1015 !important;');
    expect(tokens).toContain('--surface-2: #151821 !important;');
    expect(tokens).toContain('--surface-3: #1B1F2A !important;');
    expect(tokens).toContain('--accent: #7C6CFF !important;');
    expect(tokens).toContain('--cm-cyan: #3DD6F5 !important;');
    expect(tokens).toContain('--text: #F5F7FA !important;');
    expect(tokens).toContain('--text-secondary: #A8B0BF !important;');
    expect(tokens).toContain("font-family: var(--font-sans);");
    expect(tokens).toContain("'Inter'");
  });

  it('ships exactly three animated CSS aurora orbs', () => {
    expect(foundation).toContain('.aurora-field');
    for (const orb of ['--one', '--two', '--three']) {
      expect(foundation).toContain(`.aurora-orb${orb}`);
    }
    expect(foundation.match(/\.aurora-orb--/g)).toHaveLength(3);
    for (const keyframe of ['cm-aurora-a', 'cm-aurora-b', 'cm-aurora-c']) {
      expect(foundation).toContain(`@keyframes ${keyframe}`);
    }
  });

  it('declares dark color scheme, reduced-motion and hidden-tab fallbacks', () => {
    expect(tokens).toContain('color-scheme: dark !important;');
    expect(tokens).toContain('@media (prefers-reduced-motion: reduce)');
    expect(tokens).toContain("html[data-motion='paused'] *,");
    expect(redesign).toContain('animation-play-state: paused !important;');
  });

  it('keeps responsive breakpoints for desktop, tablet and mobile', () => {
    expect(redesign).toContain('@media (max-width: 1279px)');
    expect(redesign).toContain('@media (max-width: 1023px)');
    expect(redesign).toContain('@media (max-width: 767px)');
    expect(redesign).toContain('@media (max-width: 400px)');
  });
});

describe('visual layer integration', () => {
  it('loads tokens first and redesign last', () => {
    const tokenIndex = entry.indexOf('./styles/tokens.css');
    const redesignIndex = entry.indexOf('./styles/redesign.css');
    const foundationIndex = entry.indexOf('./styles/foundation.css');
    expect(tokenIndex).toBeGreaterThanOrEqual(0);
    expect(redesignIndex).toBeGreaterThanOrEqual(0);
    expect(foundationIndex).toBeGreaterThan(tokenIndex);
    expect(redesignIndex).toBeGreaterThan(foundationIndex);
  });

  it('keeps chart tokens scoped to analytics, admin and dashboard surfaces', () => {
    expect(analyticsAdmin).toContain('.analytics-page,');
    expect(analyticsAdmin).toContain('.admin-page,');
    expect(analyticsAdmin).toContain('.dashboard-page');
    expect(analyticsAdmin).toContain('--chart-1: #7C6CFF !important');
    expect(analyticsAdmin).toContain('--chart-2: #3DD6F5 !important');
    expect(redesign).toContain('html body .chart-shell');
    expect(redesign).toContain('html body .admin-card');
    expect(redesign).toContain('html body .studio-preset-card');
  });

  it('retains the approved motion, toast, chart and test libraries', () => {
    for (const dependency of ['framer-motion', 'react-hot-toast', 'recharts']) {
      expect(packageJson.dependencies).toHaveProperty(dependency);
    }
    for (const dependency of ['vitest', '@testing-library/react', '@testing-library/jest-dom']) {
      expect(packageJson.devDependencies).toHaveProperty(dependency);
    }
  });
});
