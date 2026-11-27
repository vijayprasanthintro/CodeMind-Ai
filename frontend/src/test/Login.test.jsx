import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const { login } = vi.hoisted(() => ({ login: vi.fn() }));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    login,
    isAuthenticated: false,
    user: null,
    loading: false
  })
}));

import Login from '../pages/Login';

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Login />
    </MemoryRouter>
  );
}

describe('Login page', () => {
  beforeEach(() => {
    login.mockReset();
  });

  it('submits trimmed credentials', async () => {
    login.mockResolvedValue({ token: 'token' });
    renderLogin();

    await userEvent.type(screen.getByLabelText('Email'), '  ada@example.com  ');
    await userEvent.type(screen.getByLabelText('Password'), 'supersecret');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() =>
      expect(login).toHaveBeenCalledWith('ada@example.com', 'supersecret', { rememberMe: true })
    );
  });

  it('offers Google and GitHub provider sign-in', () => {
    renderLogin();

    expect(screen.getByRole('link', { name: 'Continue with Google' }).getAttribute('href')).toMatch(
      /\/api\/auth\/google$/
    );
    expect(screen.getByRole('link', { name: 'Continue with GitHub' }).getAttribute('href')).toMatch(
      /\/api\/auth\/github$/
    );
  });

  it('passes the remember-me preference to sign in', async () => {
    login.mockResolvedValue({ token: 'token' });
    renderLogin();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Remember me' }));
    await userEvent.type(screen.getByLabelText('Email'), 'ada@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'supersecret');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() =>
      expect(login).toHaveBeenCalledWith('ada@example.com', 'supersecret', { rememberMe: false })
    );
  });

  it('shows the API error message when sign in fails', async () => {
    login.mockRejectedValue({
      response: { data: { error: { message: 'Invalid email or password' } } }
    });
    renderLogin();

    await userEvent.type(screen.getByLabelText('Email'), 'ada@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'wrongpassword');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  it('toggles password visibility', async () => {
    renderLogin();

    const password = screen.getByLabelText('Password');
    expect(password).toHaveAttribute('type', 'password');

    await userEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');

    await userEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password).toHaveAttribute('type', 'password');
  });
});
