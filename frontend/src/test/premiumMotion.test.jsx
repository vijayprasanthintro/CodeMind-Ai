import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import IndexingProgress from '../components/ui/IndexingProgress';
import ThinkingDots from '../components/ui/ThinkingDots';
import CodeBlock from '../components/ui/CodeBlock';
import { layoutGraph } from '../components/graph/graphLayout';

describe('IndexingProgress motion states', () => {
  it('shows the scan surface and timeline only while indexing is active', () => {
    const { container, rerender } = render(
      <IndexingProgress
        data={{
          status: 'indexing',
          progress: { phase: 'scanning', percent: 8, message: 'Scanning repository files' }
        }}
      />
    );

    expect(container.querySelector('.index-scan')).toBeInTheDocument();
    expect(container.querySelector('.indexing-progress')).toHaveClass('is-scan-active');
    expect(screen.getByText('Repository connected')).toHaveClass('is-complete');
    expect(screen.getByText('Files scanned')).toHaveClass('is-current');
    expect(screen.queryByText('Indexing complete')).not.toBeInTheDocument();

    rerender(
      <IndexingProgress
        data={{
          status: 'ready',
          progress: { phase: 'ready', percent: 100, message: 'Indexed 42 files' },
          lastIndexedAt: new Date().toISOString()
        }}
      />
    );

    expect(container.querySelector('.index-scan')).not.toBeInTheDocument();
    expect(container.querySelector('.indexing-progress')).toHaveClass('is-complete');
    expect(container.querySelector('.index-state-glyph path')).toBeInTheDocument();
    expect(screen.getByText('Indexing complete')).toBeInTheDocument();
  });

  it('uses the failure state instead of success when the backend reports failure', () => {
    const { container } = render(
      <IndexingProgress
        data={{
          status: 'failed',
          errorMessage: 'Indexing failed: missing source',
          progress: { phase: 'failed', percent: 42, message: 'Indexing failed: missing source' }
        }}
      />
    );

    expect(container.querySelector('.indexing-progress')).toHaveClass('failed');
    expect(container.querySelector('.indexing-progress')).toHaveClass('is-failed');
    expect(container.querySelector('.indexing-progress')).not.toHaveClass('is-complete');
    expect(container.querySelector('.index-scan')).not.toBeInTheDocument();
    expect(screen.getByText('Indexing failed')).toBeInTheDocument();
    expect(container.querySelector('.inline-alert.danger')).toHaveTextContent('Indexing failed: missing source');
  });
});

describe('ThinkingDots', () => {
  it('exposes a polite status and three decorative particles', () => {
    const { container } = render(<ThinkingDots label="CodeMind is thinking" />);

    expect(screen.getByRole('status')).toHaveTextContent('CodeMind is thinking');
    expect(container.querySelectorAll('.thinking-dot')).toHaveLength(3);
  });
});

describe('CodeBlock reveal', () => {
  it('keeps the full code and copy control available during the visual reveal', () => {
    const { container } = render(
      <CodeBlock code={'const value = 42;\nconsole.log(value);'} language="javascript" reveal />
    );

    expect(container.querySelector('.code-block')).toHaveClass('is-revealing');
    expect(container.querySelector('code')).toHaveTextContent('const value = 42;');
    expect(screen.getByRole('button', { name: /copy/i })).toBeInTheDocument();
  });
});

describe('graph entrance metadata', () => {
  it('stamps deterministic reveal delays without changing graph identity', () => {
    const layout = layoutGraph({
      direction: 'TB',
      nodes: [
        { id: 'a', label: 'A', group: 'frontend', type: 'component' },
        { id: 'b', label: 'B', group: 'backend', type: 'endpoint' }
      ],
      edges: [{ id: 'a-b', source: 'a', target: 'b' }],
      groups: []
    });

    expect(layout.nodes[0]).toHaveProperty('className', 'flow-node-enter');
    expect(layout.nodes[0].style).toHaveProperty('--enter-delay');
    expect(layout.edges[0]).toHaveProperty('className', 'flow-edge-enter');
    expect(layout.edges[0].style).toHaveProperty('--enter-delay');
    expect(layout.nodes.map((node) => node.id)).toEqual(['a', 'b']);
  });
});
