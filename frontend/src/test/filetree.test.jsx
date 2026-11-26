import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FileTree from '../components/ui/FileTree';

const tree = {
  name: 'root',
  path: '',
  type: 'folder',
  children: [
    {
      name: 'src',
      path: 'src',
      type: 'folder',
      children: [
        { name: 'app.js', path: 'src/app.js', type: 'file', language: 'javascript' },
        { name: 'server.js', path: 'src/server.js', type: 'file', language: 'javascript' }
      ]
    },
    { name: 'README.md', path: 'README.md', type: 'file', language: 'markdown' }
  ]
};

describe('FileTree', () => {
  it('expands folders and selects files', async () => {
    const onSelect = vi.fn();
    render(<FileTree tree={tree} onSelect={onSelect} />);

    expect(screen.queryByText('app.js')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /src/ }));
    expect(screen.getByText('app.js')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /app\.js/ }));
    expect(onSelect).toHaveBeenCalledWith('src/app.js');
  });

  it('auto-expands folders that contain filter matches', () => {
    render(<FileTree tree={tree} onSelect={vi.fn()} filter="server" />);

    expect(screen.getByText('server.js')).toBeInTheDocument();
    expect(screen.queryByText('README.md')).not.toBeInTheDocument();
  });

  it('shows an empty label when nothing is indexed', () => {
    render(<FileTree tree={{ children: [] }} onSelect={vi.fn()} emptyLabel="Nothing here" />);
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
  });
});
