import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const auth = vi.hoisted(() => ({ current: { user: null, loading: false } }));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => auth.current
}));

import ProtectedRoute from '../components/ProtectedRoute';
import RepositoryCard from '../components/RepositoryCard';

function renderProtected() {
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <Routes>
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <div>Private workspace</div>
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<div>Login screen</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('ProtectedRoute', () => {
  beforeEach(() => {
    auth.current = { user: null, loading: false };
  });

  it('redirects anonymous visitors to the login page', () => {
    renderProtected();
    expect(screen.getByText('Login screen')).toBeInTheDocument();
    expect(screen.queryByText('Private workspace')).not.toBeInTheDocument();
  });

  it('renders the workspace for an authenticated user', () => {
    auth.current = { user: { _id: 'u1', name: 'Ada' }, loading: false };
    renderProtected();
    expect(screen.getByText('Private workspace')).toBeInTheDocument();
  });

  it('shows a loader while the session is restored', () => {
    auth.current = { user: null, loading: true };
    renderProtected();
    expect(screen.getByText('Restoring your workspace')).toBeInTheDocument();
  });
});

describe('RepositoryCard', () => {
  const repository = {
    _id: 'repo-1',
    name: 'acme-service',
    source: 'zip',
    status: 'ready',
    description: 'A demo service used to validate indexing.',
    stats: {
      fileCount: 12,
      chunkCount: 48,
      languages: [
        { name: 'javascript', files: 9 },
        { name: 'css', files: 3 }
      ]
    },
    lastIndexedAt: new Date().toISOString()
  };

  it('renders repository facts and links to the workspace', () => {
    render(
      <MemoryRouter>
        <RepositoryCard repository={repository} onDelete={vi.fn()} />
      </MemoryRouter>
    );

    expect(screen.getByRole('link', { name: 'acme-service' })).toHaveAttribute(
      'href',
      '/repositories/repo-1'
    );
    expect(screen.getByText('Ready')).toBeInTheDocument();
    expect(screen.getByText('12 files')).toBeInTheDocument();
    expect(screen.getByText('48 chunks')).toBeInTheDocument();
    expect(screen.getByText('javascript')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete repository' })).toBeInTheDocument();
  });

  it('shows indexing progress while a run is active', () => {
    render(
      <MemoryRouter>
        <RepositoryCard
          repository={{
            ...repository,
            status: 'indexing',
            indexProgress: { percent: 42, message: 'Embedding chunks' }
          }}
        />
      </MemoryRouter>
    );

    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '42');
    expect(screen.getByText('Embedding chunks')).toBeInTheDocument();
  });

  it('surfaces the failure message', () => {
    render(
      <MemoryRouter>
        <RepositoryCard
          repository={{
            ...repository,
            status: 'failed',
            errorMessage: 'Archive contains no indexable files',
            stats: { languages: [] }
          }}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('Archive contains no indexable files')).toBeInTheDocument();
  });
});
