import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Search } from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';
import Input from '../components/ui/Input';
import Modal from '../components/ui/Modal';
import Toast from '../components/ui/Toast';
import { PageLoader, Skeleton, SkeletonCard } from '../components/ui/Skeleton';
import { Reveal, Stagger } from '../components/ui/Stagger';

describe('GlassCard', () => {
  it('exposes glass classes, interactive state and forwarded props', () => {
    const ref = React.createRef();
    render(
      <GlassCard ref={ref} interactive className="custom-glass" data-testid="glass-card">
        Content
      </GlassCard>
    );

    const card = screen.getByTestId('glass-card');
    expect(card).toHaveClass('glass-card', 'glass-card--interactive', 'custom-glass');
    expect(ref.current).toBe(card);
    expect(card).toHaveTextContent('Content');
  });
});

describe('Input', () => {
  it('links the label, icon and hint with accessible relationships', () => {
    render(
      <Input
        label="Repository name"
        hint="Use lowercase letters and hyphens."
        icon={Search}
        placeholder="atlas-web"
      />
    );

    const input = screen.getByLabelText('Repository name');
    expect(input).toHaveAttribute('placeholder', 'atlas-web');
    expect(input).toHaveAttribute('aria-invalid', 'false');
    expect(input).toHaveAttribute('aria-describedby', `${input.id}-hint`);
    expect(screen.getByText('Use lowercase letters and hyphens.')).toHaveAttribute('id', `${input.id}-hint`);
    expect(document.querySelector('.field-control')).toHaveClass('has-icon');
  });

  it('prioritizes an error message over the hint', () => {
    render(<Input label="Email" error="Email is required" hint="We never share it." />);

    const input = screen.getByLabelText('Email');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby', `${input.id}-error`);
    expect(screen.getByText('Email is required')).toHaveClass('field-error');
    expect(screen.queryByText('We never share it.')).not.toBeInTheDocument();
    expect(document.querySelector('.field-control')).toHaveClass('has-error');
  });
});

describe('Modal', () => {
  it('renders a labelled dialog and restores body scrolling when closed', () => {
    const { rerender } = render(
      <Modal open title="Manage account" subtitle="Administrator tools">
        <p>Dialog body</p>
      </Modal>
    );

    const dialog = screen.getByRole('dialog', { name: 'Manage account' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveClass('modal', 'modal-md');
    expect(screen.getByText('Dialog body')).toBeInTheDocument();
    expect(document.body).toHaveStyle({ overflow: 'hidden' });

    rerender(<Modal open={false} title="Manage account">Hidden</Modal>);
    expect(document.body).not.toHaveStyle({ overflow: 'hidden' });
  });

  it('closes from the escape key, close button and overlay', async () => {
    const onClose = vi.fn();
    render(<Modal open title="Confirmation" onClose={onClose}>Body</Modal>);

    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
    expect(onClose).toHaveBeenCalledTimes(2);

    fireEvent.mouseDown(document.querySelector('.modal-overlay'));
    expect(onClose).toHaveBeenCalledTimes(3);
  });
});

describe('Toast', () => {
  it('announces its type and offers dismissal', async () => {
    const onClose = vi.fn();
    render(<Toast type="success" title="Saved" message="Changes published" onClose={onClose} />);

    expect(screen.getByRole('status')).toHaveClass('toast', 'toast-success');
    expect(screen.getByText('Changes published')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('Skeleton states', () => {
  it('marks decorative skeletons as hidden and renders requested lines', () => {
    const { container } = render(
      <>
        <Skeleton width="60%" height={18} circle />
        <SkeletonCard lines={3} />
        <PageLoader label="Loading workspace" />
      </>
    );

    expect(container.querySelectorAll('.skeleton')).toHaveLength(5);
    expect(container.querySelector('.skeleton-circle')).toBeInTheDocument();
    expect(container.querySelectorAll('.skeleton')).toHaveLength(5);
    expect(screen.getByText('Loading workspace')).toBeInTheDocument();
    container.querySelectorAll('.skeleton').forEach((skeleton) => {
      expect(skeleton).toHaveAttribute('aria-hidden', 'true');
    });
  });
});

describe('Motion primitives', () => {
  it('applies and forwards stagger and reveal hooks', () => {
    const { container } = render(
      <Stagger className="workspace-stagger">
        <span>First</span>
        <Reveal className="reveal-item">Second</Reveal>
      </Stagger>
    );

    expect(container.querySelector('.cm-stagger')).toHaveClass('workspace-stagger');
    expect(screen.getByText('First')).toBeInTheDocument();
    expect(screen.getByText('Second')).toHaveClass('reveal-item');
  });
});
