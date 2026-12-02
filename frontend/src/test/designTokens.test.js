import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

function read(relativePath) {
  return readFileSync(new URL(relativePath, import.meta.url), 'utf8');
}

const tokens = read('../styles/tokens.css');
const redesign = read('../styles/redesign.css');
const themeSystem = read('../styles/theme-system.css');
const foundation = read('../styles/foundation.css');
const publicPages = read('../styles/public-pages.css');
const authenticatedPages = read('../styles/authenticated-pages.css');
const analyticsAdmin = read('../styles/analytics-admin-pages.css');
const entry = read('../index.jsx');
const packageJson = JSON.parse(read('../../package.json'));

describe('premium design foundation', () => {
  it('defines the required base, accent, font and spacing tokens', () => {
    expect(tokens).toContain('--bg: #07080B;');
    expect(tokens).toContain('--surface: #0E1015;');
    expect(tokens).toContain('--surface-2: #151821;');
    expect(tokens).toContain('--surface-3: #1B1F2A;');
    expect(tokens).toContain('--accent: #7C6CFF;');
    expect(tokens).toContain('--cm-cyan: #3DD6F5;');
    expect(tokens).toContain('--text: #F5F7FA;');
    expect(tokens).toContain('--text-secondary: #A8B0BF;');
    expect(tokens).toContain("font-family: var(--font-sans);");
    expect(tokens).toContain("'Inter'");
  });

  it('lets each design and mode override tokens at runtime', () => {
    // The theme engine writes inline variables on <html>; hard-coded !important
    // declarations here used to pin every design to the same dark palette.
    expect(tokens).not.toMatch(/--bg:\s*#07080B\s*!important/);
    expect(tokens).not.toMatch(/color-scheme:\s*dark\s*!important/);
    expect(tokens).toContain('color-scheme: dark;');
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

  it('declares reduced-motion and hidden-tab fallbacks', () => {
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
  it('loads the authoritative theme system after the layout layers', () => {
    const tokenIndex = entry.indexOf('./styles/tokens.css');
    const redesignIndex = entry.indexOf('./styles/redesign.css');
    const foundationIndex = entry.indexOf('./styles/foundation.css');
    const themeSystemIndex = entry.indexOf('./styles/theme-system.css');
    expect(tokenIndex).toBeGreaterThanOrEqual(0);
    expect(redesignIndex).toBeGreaterThanOrEqual(0);
    expect(themeSystemIndex).toBeGreaterThan(redesignIndex);
    expect(foundationIndex).toBeGreaterThan(tokenIndex);
    expect(redesignIndex).toBeGreaterThan(foundationIndex);
  });

  it('keeps chart colors on the live design tokens', () => {
    expect(analyticsAdmin).not.toContain('--chart-1: #7C6CFF !important');
    expect(tokens).toContain('--chart-1: #7C6CFF;');
    expect(tokens).toContain('--chart-5: #34D399;');
    expect(tokens).toContain('--chart-grid: rgba(255, 255, 255, 0.07);');
    expect(themeSystem).toContain("html[data-design='obsidian-glass'][data-theme='dark']");
    expect(themeSystem).toContain("html[data-design='crystal-white'][data-theme='light']");
    expect(themeSystem).toContain("html[data-design='graphite-luxury'][data-theme='dark']");
    expect(themeSystem).toContain("html[data-design='monochrome-fusion'][data-theme='light']");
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
