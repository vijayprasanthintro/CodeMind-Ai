import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

function read(relativePath) {
  return readFileSync(new URL(relativePath, import.meta.url), 'utf8');
}

const foundation = read('../styles/foundation.css');
const publicPages = read('../styles/public-pages.css');
const authenticatedPages = read('../styles/authenticated-pages.css');
const analyticsAdmin = read('../styles/analytics-admin-pages.css');
const entry = read('../index.jsx');
const packageJson = JSON.parse(read('../../package.json'));

describe('premium design foundation', () => {
  it('defines the required base, gradient, font and spacing tokens', () => {
    expect(foundation).toContain('--cm-bg: #090c10');
    expect(foundation).toContain('--cm-violet: #7c5cff');
    expect(foundation).toContain('--cm-cyan: #22d3ee');
    expect(foundation).toContain("font-family: var(--cm-font)");
    expect(foundation).toContain("'Inter'");
    for (const step of ['--cm-space-0: 4px', '--cm-space-1: 8px', '--cm-space-2: 16px', '--cm-space-3: 24px', '--cm-space-4: 32px', '--cm-space-5: 40px', '--cm-space-6: 48px']) {
      expect(foundation).toContain(step);
    }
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

  it('declares glassmorphism, stagger and reduced-motion fallbacks', () => {
    expect(foundation).toContain('.glass-card');
    expect(foundation).toContain('backdrop-filter: blur(var(--cm-glass-blur))');
    expect(foundation).toContain('.cm-stagger > *');
    expect(foundation).toContain('@media (prefers-reduced-motion: reduce)');
    expect(foundation).toContain('animation: none !important');
    expect(foundation).toContain('transition: none !important');
  });

  it('uses the 375 / 768 / 1280 responsive breakpoints', () => {
    for (const layer of [foundation, publicPages, authenticatedPages, analyticsAdmin]) {
      expect(layer).toMatch(/@media[^{]*(?:max-width: 767px|min-width: 768px|min-width: 1280px)/);
    }
    expect(foundation).toContain('@media (min-width: 768px)');
    expect(foundation).toContain('@media (min-width: 1280px)');
  });
});

describe('visual layer integration', () => {
  it('loads each redesign layer in order with the charts/admin layer last', () => {
    const order = [
      './styles/foundation.css',
      './styles/public-pages.css',
      './styles/authenticated-pages.css',
      './styles/analytics-admin-pages.css'
    ].map((token) => entry.indexOf(token));

    expect(order.every((index) => index >= 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('keeps chart tokens scoped to analytics, admin and dashboard surfaces', () => {
    expect(analyticsAdmin).toContain('.analytics-page,');
    expect(analyticsAdmin).toContain('.admin-page,');
    expect(analyticsAdmin).toContain('.dashboard-page');
    expect(analyticsAdmin).toContain('--chart-1: #7c5cff !important');
    expect(analyticsAdmin).toContain('--chart-2: #22d3ee !important');
    expect(analyticsAdmin).toContain(".analytics-page .chart-shell");
    expect(analyticsAdmin).toContain('.admin-card');
    expect(analyticsAdmin).toContain('.studio-preset-card');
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
