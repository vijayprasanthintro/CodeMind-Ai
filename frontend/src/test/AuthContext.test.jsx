import React, { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const { authService, storedToken, setStoredToken, setTheme } = vi.hoisted(() => ({
  authService: {
    login: vi.fn(),
    register: vi.fn(),
    me: vi.fn(),
    logout: vi.fn()
  },
  storedToken: { value: null },
  setStoredToken: vi.fn((token) => {
    storedToken.value = token;
  }),
  setTheme: vi.fn()
}));

vi.mock('../services/authService', () => ({ authService }));
vi.mock('../services/api', () => ({
  getStoredToken: () => storedToken.value,
  setStoredToken
}));
vi.mock('../context/ThemeContext', () => ({ useTheme: () => ({ setTheme }) }));

import { AuthProvider, useAuth } from '../context/AuthContext';

function LoginProbe() {
  const { login, user } = useAuth();
  const [error, setError] = useState('');

  const submit = () => {
    login('ada@example.com', 'password')
      .then(() => setError(''))
      .catch((requestError) => setError(requestError.message));
  };

  return (
    <>
      <button type="button" onClick={submit}>Sign in</button>
      <span data-testid="auth-user">{user?.email || 'signed out'}</span>
      {error ? <p role="alert">{error}</p> : null}
    </>
  );
}

describe('AuthContext login restoration', () => {
  beforeEach(() => {
    storedToken.value = null;
    setStoredToken.mockClear();
    setTheme.mockClear();
    authService.login.mockReset();
    authService.me.mockReset();
    authService.register.mockReset();
    authService.logout.mockReset();
  });

  it('establishes a session from the successful login response without a profile request', async () => {
    authService.login.mockResolvedValue({
      token: 'valid-login-token',
      user: { email: 'ada@example.com' }
    });
    authService.me.mockRejectedValue(new Error('Profile endpoint unavailable'));

    render(
      <AuthProvider>
        <LoginProbe />
      </AuthProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => expect(storedToken.value).toBe('valid-login-token'));
    expect(screen.getByTestId('auth-user')).toHaveTextContent('ada@example.com');
    expect(authService.me).not.toHaveBeenCalled();
  });
});
