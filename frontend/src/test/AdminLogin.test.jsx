import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const auth = vi.hoisted(() => ({
  current: { adminLogin: vi.fn(), isAuthenticated: false, user: null, loading: false }
}));

vi.mock('../context/AuthContext', () => ({ useAuth: () => auth.current }));

import AdminLogin from '../pages/AdminLogin';

function renderAdminLogin() {
  return render(
    <MemoryRouter initialEntries={['/admin/login']}>
      <Routes>
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<div>Admin dashboard screen</div>} />
        <Route path="/unauthorized" element={<div>Unauthorized screen</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('AdminLogin page', () => {
  beforeEach(() => {
    auth.current.adminLogin.mockReset();
    auth.current.adminLogin.mockResolvedValue({ token: 'admin-token' });
    auth.current.isAuthenticated = false;
    auth.current.user = null;
    auth.current.loading = false;
  });

  it('submits trimmed admin credentials and redirects to /admin', async () => {
    renderAdminLogin();

    await userEvent.type(screen.getByLabelText('Administrator email'), '  admin@example.com  ');
    await userEvent.type(screen.getByLabelText('Password'), 'supersecret');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in to admin console' }));

    await waitFor(() =>
      expect(auth.current.adminLogin).toHaveBeenCalledWith('admin@example.com', 'supersecret', {
        rememberMe: true
      })
    );
    expect(await screen.findByText('Admin dashboard screen')).toBeInTheDocument();
  });

  it('shows the backend error without leaving the admin sign-in page', async () => {
    auth.current.adminLogin.mockRejectedValue({
      response: { data: { error: { message: 'Invalid administrator credentials' } } }
    });
    renderAdminLogin();

    await userEvent.type(screen.getByLabelText('Administrator email'), 'admin@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'wrongpassword');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in to admin console' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid administrator credentials');
    expect(screen.queryByText('Admin dashboard screen')).not.toBeInTheDocument();
  });

  it('sends the remember-me preference to the admin login endpoint', async () => {
    renderAdminLogin();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Keep me signed in' }));
    await userEvent.type(screen.getByLabelText('Administrator email'), 'admin@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'supersecret');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in to admin console' }));

    await waitFor(() =>
      expect(auth.current.adminLogin).toHaveBeenCalledWith('admin@example.com', 'supersecret', {
        rememberMe: false
      })
    );
  });

  it('sends an already signed-in admin straight to the dashboard', async () => {
    auth.current.isAuthenticated = true;
    auth.current.user = { _id: 'a1', role: 'admin' };
    renderAdminLogin();
    expect(await screen.findByText('Admin dashboard screen')).toBeInTheDocument();
    expect(auth.current.adminLogin).not.toHaveBeenCalled();
  });

  it('sends an authenticated non-admin to the unauthorized page', async () => {
    auth.current.isAuthenticated = true;
    auth.current.user = { _id: 'u1', role: 'user' };
    renderAdminLogin();
    expect(await screen.findByText('Unauthorized screen')).toBeInTheDocument();
    expect(auth.current.adminLogin).not.toHaveBeenCalled();
  });
});
