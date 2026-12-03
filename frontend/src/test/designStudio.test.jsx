import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const apiMock = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), post: vi.fn() }));
const authMock = vi.hoisted(() => ({
  current: { user: { _id: 'admin-1', name: 'Ada', email: 'ada@example.com', role: 'admin' }, loading: false }
}));

vi.mock('../services/api', () => ({ default: apiMock }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => authMock.current }));

import { ThemeProvider, useTheme } from '../context/ThemeContext';
import { ToastProvider } from '../context/ToastContext';
import AdminDesign from '../pages/admin/AdminDesign';
import AdminLayout from '../pages/admin/AdminLayout';

const DARK_BASE = {
  primary: '#38bdf8',
  accent: '#22d3ee',
  background: '#030712',
  surface: '#0b1220',
  surfaceAlt: '#111c30',
  border: '#1e3a5f',
  text: '#e8f2ff',
  muted: '#8fa6c4',
  foreground: '#e8f2ff',
  surfaceSecondary: '#0f1b2e',
  card: 'rgba(9, 18, 33, 0.72)',
  cardBorder: 'rgba(56, 189, 248, 0.22)',
  sidebarBackground: '#050a14',
  navbarBackground: 'rgba(5, 11, 22, 0.82)',
  secondary: '#7dd3fc',
  buttonBackground: '#38bdf8',
  buttonText: '#04111f',
  shadow: '0 24px 70px rgba(14, 116, 220, 0.22)',
  glassBackground: 'rgba(8, 17, 32, 0.68)',
  glassBorder: 'rgba(56, 189, 248, 0.20)',
  glassBlur: '22px',
  chartSeries: '#38bdf8, #22d3ee, #60a5fa, #818cf8, #34d399, #93c5fd',
  inputBackground: 'rgba(4, 10, 20, 0.72)',
  modalBackground: 'rgba(6, 14, 26, 0.94)',
  hoverElevation: '0 20px 52px rgba(14, 165, 233, 0.26)'
};

const LIGHT_BASE = {
  ...DARK_BASE,
  primary: '#0284c7',
  accent: '#06b6d4',
  background: '#f4f9ff',
  surface: '#ffffff',
  surfaceAlt: '#e8f2ff',
  border: '#bae6fd',
  text: '#0b1b2b',
  muted: '#546b85',
  foreground: '#0b1b2b',
  surfaceSecondary: '#eff6ff',
  card: 'rgba(255, 255, 255, 0.88)',
  cardBorder: 'rgba(14, 165, 233, 0.26)',
  sidebarBackground: '#eaf3ff',
  navbarBackground: 'rgba(255, 255, 255, 0.86)',
  secondary: '#0ea5e9',
  buttonBackground: '#0284c7',
  buttonText: '#ffffff',
  chartSeries: '#0284c7, #06b6d4, #3b82f6, #6366f1, #10b981, #0ea5e9'
};

function makePreset(key, label, overrides = {}) {
  return {
    key,
    label,
    description: `${label} complete identity`,
    identity: {
      style: label,
      surfaceStyle: 'Glass surfaces',
      navigation: 'Translucent navigation',
      animationStyle: 'Elegant reveals',
      palette: ['#030712', '#0b1220', '#111c30', '#38bdf8', '#22d3ee']
    },
    glass: { blur: '22px', background: 'rgba(18, 22, 28, 0.66)', border: 'rgba(214, 226, 238, 0.16)', opacity: 0.78 },
    motion: {
      duration: 520,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      reveal: overrides.motion?.reveal || 'glass-rise',
      hoverLift: -4
    },
    tokens: {
      dark: { ...DARK_BASE, ...(overrides.dark || {}) },
      light: { ...LIGHT_BASE, ...(overrides.light || {}) }
    }
  };
}

const PRESETS = [
  makePreset('obsidian-glass', 'Obsidian Glass', { motion: { reveal: 'fade' } }),
  makePreset('crystal-white', 'Crystal White', {
    motion: { reveal: 'soft-fade' },
    dark: { background: '#f7fafc', surface: '#ffffff', primary: '#0f766e', card: '#ffffff' },
    light: { primary: '#0f766e', accent: '#a16207' }
  }),
  makePreset('graphite-luxury', 'Graphite Luxury', {
    motion: { reveal: 'section-reveal' },
    dark: { background: '#12100e', surface: '#1c1917', primary: '#c3a98b', card: '#221e1a' },
    light: { primary: '#7c5a3a' }
  }),
  makePreset('monochrome-fusion', 'Monochrome Fusion', {
    motion: { reveal: 'mono-reveal' },
    dark: { background: '#000000', surface: '#0a0a0a', primary: '#ffffff', card: '#050505' },
    light: { primary: '#000000', accent: '#585858' }
  })
];

function published(preset) {
  return {
    preset: preset.key,
    activeTheme: preset.key,
    label: preset.label,
    description: preset.description,
    identity: preset.identity,
    glass: preset.glass,
    motion: preset.motion,
    updatedAt: '2026-01-01T00:00:00.000Z',
    tokens: preset.tokens
  };
}

let currentPreset;

function mockApi() {
  currentPreset = PRESETS[0];
  apiMock.get.mockImplementation(async (url) => {
    if (url === '/design/theme') {
      return { data: { success: true, data: published(currentPreset) } };
    }
    if (url === '/admin/design') {
      return {
        data: {
          success: true,
          data: {
            ...published(currentPreset),
            presets: PRESETS.map((preset) => ({ ...preset })),
            modes: ['dark', 'light']
          }
        }
      };
    }
    return { data: { success: true, data: {} } };
  });
  apiMock.put.mockImplementation(async (_url, payload) => {
    currentPreset = PRESETS.find((preset) => preset.key === payload.preset) || currentPreset;
    return { data: { success: true, data: { theme: published(currentPreset) } } };
  });
  apiMock.post.mockResolvedValue({ data: { success: true, data: { theme: published(PRESETS[0]) } } });
}

function renderStudio() {
  return render(
    <MemoryRouter initialEntries={['/admin/design']}>
      <ToastProvider>
        <ThemeProvider>
          <Routes>
            <Route path="/admin/design" element={<AdminDesign />} />
          </Routes>
        </ThemeProvider>
      </ToastProvider>
    </MemoryRouter>
  );
}

describe('Admin Design Studio', () => {
  beforeEach(() => {
    mockApi();
    apiMock.put.mockClear();
    apiMock.post.mockClear();
    try {
      window.localStorage.clear();
    } catch (error) {
      // jsdom may not expose a localStorage backend.
    }
    document.documentElement.removeAttribute('data-design');
  });

  it('shows four large visual preview cards with selection indicators', async () => {
    renderStudio();
    expect(await screen.findAllByRole('button', { name: /Select design|Selected/i })).toHaveLength(4);
    for (const preset of PRESETS) {
      expect(screen.getByText(preset.label)).toBeInTheDocument();
    }
    expect(screen.getAllByText('Selected')).toHaveLength(1);
    expect(screen.getByText(/Currently active: Obsidian Glass/i)).toBeInTheDocument();
    expect(
      Array.from(document.querySelectorAll('.studio-preset-card .design-mockup')).map((preview) => preview.dataset.motion)
    ).toEqual(['fade', 'soft-fade', 'section-reveal', 'mono-reveal']);
  });

  it('applies a design in one click and keeps preview/cancel available', async () => {
    renderStudio();
    await screen.findAllByRole('button', { name: /Select design|Selected/i });

    fireEvent.click(screen.getByRole('button', { name: /Crystal White/i }));

    await waitFor(() =>
      expect(apiMock.put).toHaveBeenCalledWith(
        '/admin/design',
        expect.objectContaining({ preset: 'crystal-white' })
      )
    );
    await waitFor(() => expect(document.documentElement.dataset.design).toBe('crystal-white'));
    expect(screen.getByText(/Design applied/i)).toBeInTheDocument();

    const callsAfterSelection = apiMock.put.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: /Preview theme/i }));
    expect(await screen.findByText(/Preview mode is active for this administrator only/i)).toBeInTheDocument();
    expect(apiMock.put).toHaveBeenCalledTimes(callsAfterSelection);

    fireEvent.click(screen.getAllByRole('button', { name: /Cancel preview/i })[0]);
    await waitFor(() => expect(document.documentElement.dataset.design).toBe('crystal-white'));
    expect(apiMock.put).toHaveBeenCalledTimes(callsAfterSelection);
  });

  it('publishes the selected theme globally and updates the active indicator', async () => {
    renderStudio();
    await screen.findAllByRole('button', { name: /Select design|Selected/i });

    fireEvent.click(screen.getByRole('button', { name: /Graphite Luxury/i }));

    await waitFor(() => {
      expect(apiMock.put).toHaveBeenCalledWith(
        '/admin/design',
        expect.objectContaining({
          preset: 'graphite-luxury',
          tokens: expect.objectContaining({
            dark: expect.objectContaining({ primary: expect.any(String) }),
            light: expect.objectContaining({ primary: expect.any(String) })
          })
        })
      );
    });
    const editableKeys = ['accent', 'background', 'border', 'muted', 'primary', 'surface', 'surfaceAlt', 'text'];
    const payload = apiMock.put.mock.calls[0][1];
    expect(Object.keys(payload.tokens.dark).sort()).toEqual(editableKeys);
    expect(Object.keys(payload.tokens.light).sort()).toEqual(editableKeys);
    await waitFor(() => expect(document.documentElement.dataset.design).toBe('graphite-luxury'));
    expect(screen.getAllByText(/Graphite Luxury/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Active').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Design applied/i).length).toBeGreaterThan(0);
  });

  it('sends only supported tokens when publishing one color mode', async () => {
    renderStudio();
    await screen.findAllByRole('button', { name: /Select design|Selected/i });

    fireEvent.click(screen.getByRole('button', { name: 'Light' }));
    fireEvent.click(screen.getByLabelText('Both modes'));
    fireEvent.click(screen.getByRole('button', { name: /Apply theme globally/i }));

    await waitFor(() => expect(apiMock.put).toHaveBeenCalled());
    const [url, payload] = apiMock.put.mock.calls[0];
    expect(url).toBe('/admin/design');
    expect(payload.mode).toBe('light');
    expect(Object.keys(payload.tokens).sort()).toEqual([
      'accent',
      'background',
      'border',
      'muted',
      'primary',
      'surface',
      'surfaceAlt',
      'text'
    ]);
  });

  it('keeps the previous theme and surfaces an error when selection fails', async () => {
    apiMock.put.mockRejectedValueOnce({
      response: { data: { error: { message: 'Invalid design preset.' } } }
    });
    renderStudio();
    await screen.findAllByRole('button', { name: /Select design|Selected/i });

    fireEvent.click(screen.getByRole('button', { name: /Monochrome Fusion/i }));

    expect((await screen.findAllByText('Invalid design preset.')).length).toBeGreaterThan(0);
    await waitFor(() => expect(document.documentElement.dataset.design).toBe('obsidian-glass'));
    expect(screen.getByText(/Theme update failed/i)).toBeInTheDocument();
    expect(screen.getAllByText('Selected')).toHaveLength(1);
  });
});

function TokenProbe() {
  const { setTheme } = useTheme();
  return <button type="button" onClick={() => setTheme('light')}>Switch mode</button>;
}

describe('Global theme token engine', () => {
  beforeEach(() => {
    mockApi();
    try {
      window.localStorage.clear();
    } catch (error) {
      // jsdom may not expose a localStorage backend.
    }
  });

  it('maps the complete published identity to global CSS variables', async () => {
    render(<ThemeProvider><TokenProbe /></ThemeProvider>);
    await waitFor(() => expect(document.documentElement.dataset.design).toBe('obsidian-glass'));

    const style = document.documentElement.style;
    expect(style.getPropertyValue('--background')).toBe('#030712');
    expect(style.getPropertyValue('--surface')).toBe('#0b1220');
    expect(style.getPropertyValue('--card')).toBe('rgba(9, 18, 33, 0.72)');
    expect(style.getPropertyValue('--sidebar-background')).toBe('#050a14');
    expect(style.getPropertyValue('--navbar-background')).toBe('rgba(5, 11, 22, 0.82)');
    expect(style.getPropertyValue('--glass-blur')).toBe('22px');
    expect(style.getPropertyValue('--chart-5')).toBe('#34d399');
    expect(style.getPropertyValue('--design-easing')).toBe('cubic-bezier(0.22, 1, 0.36, 1)');

    fireEvent.click(screen.getByRole('button', { name: 'Switch mode' }));
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('light'));
    expect(style.getPropertyValue('--background')).toBe('#f4f9ff');
  });
});

describe('Admin navigation', () => {
  beforeEach(() => {
    mockApi();
  });

  it('exposes every required admin section', async () => {
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <ThemeProvider>
          <Routes>
            <Route path="/admin" element={<AdminLayout />} />
          </Routes>
        </ThemeProvider>
      </MemoryRouter>
    );
    await waitFor(() => expect(document.documentElement.dataset.design).toBe('obsidian-glass'));

    for (const label of [
      'Dashboard',
      'User management',
      'Project management',
      'Analysis history',
      'Analytics',
      'Design Studio',
      'Settings'
    ]) {
      expect(screen.getByRole('link', { name: new RegExp(label, 'i') })).toBeInTheDocument();
    }
  });
});
