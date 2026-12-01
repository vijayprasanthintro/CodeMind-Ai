import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const auth = vi.hoisted(() => ({ current: { user: null, loading: false } }));
const adminSession = vi.hoisted(() => vi.fn());
const themeApi = vi.hoisted(() => ({
  get: vi.fn(async () => ({
    data: {
      success: true,
      data: {
        preset: 'obsidian-glass',
        label: 'Obsidian Glass',
        identity: { style: 'Deep midnight-navy glass', palette: ['#030712', '#0b1220', '#111c30', '#38bdf8', '#22d3ee'] },
        glass: { blur: '22px', background: 'rgba(18, 22, 28, 0.66)', border: 'rgba(214, 226, 238, 0.16)', opacity: 0.72 },
        motion: { duration: 520, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', reveal: 'glass-rise', hoverLift: -4 },
        tokens: {
          dark: {
            primary: '#4ade80', accent: '#38bdf8', background: '#06110f', surface: '#0e1c19', surfaceAlt: '#142a25',
            border: '#21443a', text: '#e7f6ee', muted: '#91ad9f', card: '#0e1c19', cardBorder: '#21443a',
            sidebarBackground: '#06110f', navbarBackground: '#0a1714', chartSeries: '#4ade80, #38bdf8, #7fb3a6, #c9a26a, #cf8f8f',
            glassBackground: 'rgba(14, 28, 25, 0.7)', glassBorder: 'rgba(214, 226, 238, 0.16)', glassBlur: '22px',
            buttonBackground: '#4ade80', buttonText: '#06110f', modalBackground: 'rgba(6, 17, 15, 0.92)',
            shadow: '0 24px 60px rgba(0, 0, 0, 0.55)', inputBackground: 'rgba(6, 17, 15, 0.72)'
          },
          light: { primary: '#059669', accent: '#0284c7', background: '#f4fbf7', surface: '#ffffff', surfaceAlt: '#eaf7f0', border: '#d3e9dd', text: '#14281f', muted: '#5f7a6b' }
        }
      }
    }
  }))
}));

vi.mock('../context/AuthContext', () => ({ useAuth: () => auth.current }));
vi.mock('../services/authService', () => ({ authService: { adminSession } }));
vi.mock('../services/api', () => ({ default: themeApi }));

import AdminRoute from '../components/AdminRoute';
import { ThemeProvider, useTheme } from '../context/ThemeContext';

function renderAdminRoute() {
  return render(
    <MemoryRouter initialEntries={['/admin']}>
      <Routes>
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <div>Admin workspace</div>
            </AdminRoute>
          }
        />
        <Route path="/admin/login" element={<div>Admin sign in screen</div>} />
        <Route path="/unauthorized" element={<div>Unauthorized screen</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('AdminRoute', () => {
  beforeEach(() => {
    auth.current = { user: null, loading: false };
    adminSession.mockReset();
    adminSession.mockResolvedValue({ user: { role: 'admin' } });
  });

  it('redirects anonymous visitors to the admin sign-in page', () => {
    renderAdminRoute();
    expect(screen.getByText('Admin sign in screen')).toBeInTheDocument();
    expect(screen.queryByText('Admin workspace')).not.toBeInTheDocument();
    expect(adminSession).not.toHaveBeenCalled();
  });

  it('redirects authenticated non-admins to unauthorized', () => {
    auth.current = { user: { _id: 'u1', role: 'user' }, loading: false };
    renderAdminRoute();
    expect(screen.getByText('Unauthorized screen')).toBeInTheDocument();
    expect(screen.queryByText('Admin workspace')).not.toBeInTheDocument();
    expect(adminSession).not.toHaveBeenCalled();
  });

  it('renders admin-only children after backend verification', async () => {
    auth.current = { user: { _id: 'u2', role: 'admin' }, loading: false };
    renderAdminRoute();
    expect(await screen.findByText('Admin workspace')).toBeInTheDocument();
    expect(adminSession).toHaveBeenCalledTimes(1);
  });

  it('denies the layout when the backend no longer reports an admin', async () => {
    auth.current = { user: { _id: 'u3', role: 'admin' }, loading: false };
    adminSession.mockResolvedValueOnce({ user: { role: 'user' } });
    renderAdminRoute();
    expect(await screen.findByText('Unauthorized screen')).toBeInTheDocument();
    expect(screen.queryByText('Admin workspace')).not.toBeInTheDocument();
  });
});

function ThemeProbe() {
  const { theme, setTheme, design } = useTheme();
  return (
    <div>
      <span data-testid="theme">{theme}</span>
      <span data-testid="preset">{design?.preset || 'none'}</span>
      <button type="button" onClick={() => setTheme('light')}>Use light</button>
    </div>
  );
}

describe('ThemeProvider', () => {
  beforeEach(() => {
    try {
      window.localStorage.clear();
    } catch (error) {
      // jsdom may run without a localStorage backend; ThemeProvider handles it.
    }
    themeApi.get.mockClear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('defaults to dark and applies global platform tokens', async () => {
    render(<ThemeProvider><ThemeProbe /></ThemeProvider>);
    expect(screen.getByTestId('theme')).toHaveTextContent('dark');
    expect(await screen.findByTestId('preset')).toHaveTextContent('obsidian-glass');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.dataset.design).toBe('obsidian-glass');
    await waitFor(() =>
      expect(document.documentElement.style.getPropertyValue('--theme-primary')).toBe('#4ade80')
    );
    expect(document.documentElement.style.getPropertyValue('--card')).toBe('#0e1c19');
    expect(document.documentElement.style.getPropertyValue('--sidebar-background')).toBe('#06110f');
    expect(document.documentElement.style.getPropertyValue('--chart-1')).toBe('#4ade80');
    expect(document.documentElement.style.getPropertyValue('--design-duration')).toBe('520ms');
  });

  it('updates the user mode without overwriting the global preset', async () => {
    render(<ThemeProvider><ThemeProbe /></ThemeProvider>);
    await screen.findByTestId('preset');
    fireEvent.click(screen.getByRole('button', { name: 'Use light' }));
    expect(screen.getByTestId('theme')).toHaveTextContent('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(await screen.findByTestId('preset')).toHaveTextContent('obsidian-glass');
  });
});
