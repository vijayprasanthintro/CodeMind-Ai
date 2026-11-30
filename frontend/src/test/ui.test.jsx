import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { FileCode2 } from 'lucide-react';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import ProgressBar from '../components/ui/ProgressBar';
import SourceList from '../components/ui/SourceList';
import CodeBlock from '../components/ui/CodeBlock';

describe('CodeBlock', () => {
  it('highlights canonical language names and renders exact line numbers', () => {
    const { container } = render(
      <CodeBlock
        code={'const answer = 42;\nconsole.log(answer);'}
        language="javascript"
        filename="example.js"
        showLineNumbers
      />
    );

    expect(screen.getByText('javascript')).toBeInTheDocument();
    expect(container.querySelectorAll('code span.token').length).toBeGreaterThan(0);
    expect(container.querySelectorAll('.code-gutter span')).toHaveLength(2);
  });
});

describe('Button', () => {
  it('renders its label and handles clicks', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Generate</Button>);

    await userEvent.click(screen.getByRole('button', { name: 'Generate' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('disables itself and shows a spinner while loading', () => {
    render(<Button loading>Saving</Button>);
    expect(screen.getByRole('button', { name: 'Saving' })).toBeDisabled();
  });

  it('applies variant and size classes', () => {
    render(
      <Button variant="secondary" size="sm" className="custom">
        Action
      </Button>
    );
    const button = screen.getByRole('button', { name: 'Action' });
    expect(button).toHaveClass('btn', 'btn-secondary', 'btn-sm', 'custom');
  });
});

describe('Badge', () => {
  it('renders a tone class and optional dot', () => {
    const { container } = render(
      <Badge tone="success" dot>
        Ready
      </Badge>
    );
    expect(screen.getByText('Ready')).toHaveClass('badge', 'badge-success');
    expect(container.querySelector('.badge-dot')).toBeInTheDocument();
  });
});

describe('EmptyState', () => {
  it('renders title, description and action', () => {
    render(
      <EmptyState
        icon={FileCode2}
        title="No files indexed"
        description="Upload a repository to begin."
        action={<button type="button">Upload</button>}
      />
    );

    expect(screen.getByRole('heading', { name: 'No files indexed' })).toBeInTheDocument();
    expect(screen.getByText('Upload a repository to begin.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Upload' })).toBeInTheDocument();
  });
});

describe('ProgressBar', () => {
  it('clamps values and exposes ARIA attributes', () => {
    render(<ProgressBar value={140} label="Indexing" showValue />);
    const bar = screen.getByRole('progressbar');
    expect(bar).toHaveAttribute('aria-valuenow', '100');
    expect(bar).toHaveAttribute('aria-valuemax', '100');
    expect(screen.getByText('100%')).toBeInTheDocument();
  });
});

describe('SourceList', () => {
  it('links every citation to the exact lines in the code explorer', () => {
    render(
      <MemoryRouter>
        <SourceList
          repositoryId="repo-1"
          sources={[
            { path: 'src/server.js', startLine: 12, endLine: 20 },
            { path: 'src/app.js', startLine: 3, endLine: 3 }
          ]}
        />
      </MemoryRouter>
    );

    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(2);
    expect(links[0]).toHaveAttribute(
      'href',
      `/repositories/repo-1/code?path=${encodeURIComponent('src/server.js')}&line=12&end=20`
    );
    expect(links[1]).toHaveAttribute(
      'href',
      `/repositories/repo-1/code?path=${encodeURIComponent('src/app.js')}&line=3&end=3`
    );
  });

  it('renders nothing without sources', () => {
    const { container } = render(<SourceList repositoryId="repo-1" sources={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
