import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const auth = vi.hoisted(() => ({ current: { user: null, loading: false } }));
const themeApi = vi.hoisted(() => ({
  get: vi.fn(async () => ({
    data: {
      success: true,
      data: {
        preset: 'aurora',
        tokens: {
          dark: { primary: '#4ade80', accent: '#38bdf8', background: '#06110f', surface: '#0e1c19', surfaceAlt: '#142a25', border: '#21443a', text: '#e7f6ee', muted: '#91ad9f' },
          light: { primary: '#059669', accent: '#0284c7', background: '#f4fbf7', surface: '#ffffff', surfaceAlt: '#eaf7f0', border: '#d3e9dd', text: '#14281f', muted: '#5f7a6b' }
        }
      }
    }
  }))
}));

vi.mock('../context/AuthContext', () => ({ useAuth: () => auth.current }));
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
        <Route path="/login" element={<div>Sign in screen</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('AdminRoute', () => {
  beforeEach(() => {
    auth.current = { user: null, loading: false };
  });

  it('redirects anonymous visitors to sign in', () => {
    renderAdminRoute();
    expect(screen.getByText('Sign in screen')).toBeInTheDocument();
    expect(screen.queryByText('Admin workspace')).not.toBeInTheDocument();
  });

  it('denies authenticated non-admins', () => {
    auth.current = { user: { _id: 'u1', role: 'user' }, loading: false };
    renderAdminRoute();
    expect(screen.getByText('Administrator access required')).toBeInTheDocument();
    expect(screen.queryByText('Admin workspace')).not.toBeInTheDocument();
  });

  it('renders admin-only children for an administrator', () => {
    auth.current = { user: { _id: 'u2', role: 'admin' }, loading: false };
    renderAdminRoute();
    expect(screen.getByText('Admin workspace')).toBeInTheDocument();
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
    expect(await screen.findByTestId('preset')).toHaveTextContent('aurora');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.style.getPropertyValue('--theme-primary')).toBe('#4ade80');
  });

  it('updates the user mode without overwriting the global preset', async () => {
    render(<ThemeProvider><ThemeProbe /></ThemeProvider>);
    await screen.findByTestId('preset');
    fireEvent.click(screen.getByRole('button', { name: 'Use light' }));
    expect(screen.getByTestId('theme')).toHaveTextContent('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(await screen.findByTestId('preset')).toHaveTextContent('aurora');
  });
});
