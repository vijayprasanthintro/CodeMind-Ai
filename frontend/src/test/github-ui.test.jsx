import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import GitHubPatGuide from '../components/GitHubPatGuide';
import ErrorBoundary from '../components/ErrorBoundary';
import { RepositoryStatusLegend } from '../components/charts/Charts';

describe('GitHub PAT guide', () => {
  it('contains the exact official warning and documentation link', () => {
    render(<GitHubPatGuide />);

    expect(
      screen.getByText(/GitHub only displays the complete token once\. Store it securely\. Never share your token with anyone\./i)
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: /Managing your personal access tokens/i }).getAttribute('href')).toBe(
      'https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens'
    );
  });

  it('lists all seventeen requested steps', () => {
    const { container } = render(<GitHubPatGuide />);
    const steps = container.querySelectorAll('.pat-steps li');

    expect(steps).toHaveLength(17);
    expect(steps[0].textContent).toMatch(/Open GitHub/i);
    expect(steps[14].textContent).toMatch(/Copy the token immediately/i);
    expect(steps[16].textContent).toMatch(/Click Connect GitHub/i);
  });
});

describe('ErrorBoundary', () => {
  it('renders a safe recovery screen instead of a blank page', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const Boom = () => {
      throw new Error('render failure fixture');
    };

    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>
    );

    expect(screen.getByText(/This view could not be rendered/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Reload workspace/i })).toBeTruthy();
    consoleError.mockRestore();
  });
});

describe('chart UI primitives', () => {
  it('derives readable status labels from real repository data', () => {
    render(
      <RepositoryStatusLegend
        repositories={[{ status: 'ready' }, { status: 'ready' }, { status: 'indexing' }]}
      />
    );

    expect(screen.getByText(/Ready/i)).toBeTruthy();
    expect(screen.getByText(/Indexing/i)).toBeTruthy();
    expect(screen.queryByText(/Failed/i)).toBeNull();
  });
});
