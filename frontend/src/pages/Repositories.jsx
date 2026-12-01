import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderGit2, Plus, RefreshCw, Search, SlidersHorizontal, Trash2, UploadCloud } from 'lucide-react';
import AnimatedBackdrop from '../components/AnimatedBackdrop';
import ParticleWave from '../components/ParticleWave';
import PageHeader from '../components/ui/PageHeader';
import RepositoryCard from '../components/RepositoryCard';
import EmptyState from '../components/ui/EmptyState';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import Select from '../components/ui/Select';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import { SkeletonCard } from '../components/ui/Skeleton';
import { repositoryService } from '../services/repositoryService';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useDebounce } from '../hooks/useDebounce';
import { usePolling } from '../hooks/usePolling';
import { useToast } from '../context/ToastContext';
import { INDEX_ACTIVE_STATUSES, STATUS_META } from '../utils/constants';
import { formatNumber, getErrorMessage } from '../utils/format';

const STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  ...Object.entries(STATUS_META).map(([value, meta]) => ({ value, label: meta.label }))
];

export default function Repositories() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const debouncedSearch = useDebounce(search, 300);

  useDocumentTitle('Repositories');

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const result = await repositoryService.list({
          search: debouncedSearch || undefined,
          status: status === 'all' ? undefined : status,
          limit: 100
        });
        setData(result);
      } catch (error) {
        toast.error('Could not load repositories', getErrorMessage(error));
      } finally {
        setLoading(false);
      }
    },
    [debouncedSearch, status, toast]
  );

  useEffect(() => {
    load();
  }, [load]);

  const repositories = data?.repositories || [];
  const summary = data?.summary || {};

  const hasActive = useMemo(
    () => repositories.some((repository) => INDEX_ACTIVE_STATUSES.includes(repository.status)),
    [repositories]
  );

  usePolling(() => load(true), 3500, hasActive);

  const handleReindex = async (repository) => {
    try {
      await repositoryService.index(repository._id);
      toast.info('Indexing queued', `${repository.name} is being re-indexed.`);
      load(true);
    } catch (error) {
      toast.error('Could not start indexing', getErrorMessage(error));
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await repositoryService.remove(deleteTarget._id);
      toast.success('Repository deleted', `${deleteTarget.name} and its index were removed.`);
      setDeleteTarget(null);
      load(true);
    } catch (error) {
      toast.error('Could not delete repository', getErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="page repositories-page">
      <div className="dash-hero animated-surface" style={{ marginBottom: 18 }}>
        <AnimatedBackdrop variant="hero" particle />
        <ParticleWave className="dash-particle-wave" />
        <div className="dash-hero-text">
          <span className="eyebrow">Library</span>
          <h1>Repositories</h1>
          <p>Every codebase in this workspace, its index status and language breakdown.</p>
        </div>
        <div className="dash-hero-actions">
          <Link to="/repositories/new" className="btn btn-primary">
            <Plus size={16} />
            Add repository
          </Link>
        </div>
      </div>

      <div className="toolbar">
        <div className="toolbar-search">
          <Input
            icon={Search}
            placeholder="Search repositories…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search repositories"
          />
        </div>
        <div className="toolbar-filter">
          <SlidersHorizontal size={15} />
          <Select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter by status">
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </div>
        <div className="toolbar-meta">
          <strong>{formatNumber(summary.repositories || repositories.length)}</strong>
          <span>repositories</span>
        </div>
      </div>

      {loading ? (
        <div className="repo-grid">
          <SkeletonCard lines={4} />
          <SkeletonCard lines={4} />
          <SkeletonCard lines={4} />
        </div>
      ) : repositories.length ? (
        <div className="repo-grid">
          {repositories.map((repository) => (
            <RepositoryCard
              key={repository._id}
              repository={repository}
              onDelete={setDeleteTarget}
              onReindex={handleReindex}
            />
          ))}
        </div>
      ) : search || status !== 'all' ? (
        <EmptyState
          icon={FolderGit2}
          title="No repositories match those filters"
          description="Try a different name or clear the status filter."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSearch('');
                setStatus('all');
              }}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <EmptyState
          icon={UploadCloud}
          title="Your library is empty"
          description="Add a ZIP archive or import a GitHub repository to start indexing."
          action={
            <Link to="/repositories/new" className="btn btn-primary btn-sm">
              <Plus size={15} />
              Add repository
            </Link>
          }
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete repository?"
        confirmLabel="Delete repository"
        message={
          deleteTarget
            ? `"${deleteTarget.name}" will be removed together with its indexed files, chunks, conversations and architecture reports. This cannot be undone.`
            : ''
        }
      />
    </div>
  );
}
