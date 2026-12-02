import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Outlet, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ExternalLink,
  Github,
  Layers3,
  MoreHorizontal,
  RefreshCw,
  Trash2
} from 'lucide-react';
import RepositoryTabs from '../components/ui/RepositoryTabs';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { PageLoader } from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';
import AnimatedBackdrop from '../components/AnimatedBackdrop';
import { repositoryService } from '../services/repositoryService';
import { usePolling } from '../hooks/usePolling';
import { useToast } from '../context/ToastContext';
import { INDEX_ACTIVE_STATUSES, STATUS_META } from '../utils/constants';
import { formatRelativeTime, getErrorMessage } from '../utils/format';

export default function RepositoryLayout() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [statusData, setStatusData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const [detail, status] = await Promise.all([
          repositoryService.get(id),
          repositoryService.indexStatus(id).catch(() => null)
        ]);
        setData(detail);
        setStatusData(status);
        setError('');
      } catch (requestError) {
        setError(getErrorMessage(requestError, 'Could not load this repository'));
      } finally {
        setLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    load();
  }, [load]);

  const repository = data?.repository || null;
  const effectiveStatus = statusData?.status || repository?.status;
  const active = useMemo(
    () =>
      Boolean(statusData?.active) ||
      INDEX_ACTIVE_STATUSES.includes(effectiveStatus) ||
      INDEX_ACTIVE_STATUSES.includes(repository?.status),
    [statusData, effectiveStatus, repository]
  );

  usePolling(() => load(true), 2500, active);

  const reindex = async () => {
    try {
      await repositoryService.index(id);
      toast.info('Indexing queued', 'The repository is being re-indexed.');
      load(true);
    } catch (requestError) {
      toast.error('Could not start indexing', getErrorMessage(requestError));
    }
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await repositoryService.remove(id);
      toast.success('Repository deleted', 'Files, chunks and conversations were removed.');
      navigate('/repositories', { replace: true });
    } catch (requestError) {
      toast.error('Could not delete repository', getErrorMessage(requestError));
      setDeleting(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="page">
        <PageLoader label="Opening repository workspace" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="page">
        <EmptyState
          icon={AlertTriangle}
          title="Repository unavailable"
          description={error}
          action={
            <Link to="/repositories" className="btn btn-primary btn-sm">
              Back to repositories
            </Link>
          }
        />
      </div>
    );
  }

  const statusMeta = STATUS_META[effectiveStatus] || STATUS_META.pending;
  const status = {
    ...(statusData || {}),
    ...(repository || {}),
    status: effectiveStatus,
    progress: statusData?.progress || repository?.indexProgress,
    stats: statusData?.stats || repository?.stats,
    warnings: statusData?.warnings || repository?.warnings || [],
    errorMessage: statusData?.errorMessage || repository?.errorMessage || ''
  };

  return (
    <div className="repository-shell cm-stagger">
      <div className="repository-head animated-surface soft-hero-surface">
        <AnimatedBackdrop variant="surface" />
        <div className="repository-head-top">
          <Link to="/repositories" className="back-link">
            <ArrowLeft size={15} />
            Repositories
          </Link>

          <div className="repository-head-actions">
            <Button
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              onClick={reindex}
              loading={active}
              disabled={active}
            >
              {active ? 'Indexing…' : 'Re-index'}
            </Button>
            {repository?.github?.htmlUrl ? (
              <a
                href={repository.github.htmlUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="btn btn-secondary btn-sm"
              >
                <Github size={15} />
                GitHub
                <ExternalLink size={13} />
              </a>
            ) : null}
            <div className="repo-actions-menu">
              <button
                type="button"
                className="icon-btn"
                onClick={() => setMenuOpen((value) => !value)}
                aria-label="Repository actions"
                aria-expanded={menuOpen}
              >
                <MoreHorizontal size={18} />
              </button>
              {menuOpen ? (
                <div className="dropdown dropdown-right" role="menu">
                  <button
                    type="button"
                    className="dropdown-item"
                    onClick={() => {
                      setMenuOpen(false);
                      reindex();
                    }}
                  >
                    <RefreshCw size={14} /> Re-index repository
                  </button>
                  <button
                    type="button"
                    className="dropdown-item danger"
                    onClick={() => {
                      setMenuOpen(false);
                      setConfirmDelete(true);
                    }}
                  >
                    <Trash2 size={14} /> Delete repository
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <div className="repository-title-row">
          <div className="repository-title">
            <span className={`repo-glyph lg source-${repository?.source}`}>
              {repository?.source === 'github' ? <Github size={22} /> : <Layers3 size={22} />}
            </span>
            <div>
              <div className="repository-name-line">
                <h1>{repository?.name}</h1>
                <Badge tone={statusMeta.tone} dot={active}>
                  {statusMeta.label}
                </Badge>
                {repository?.github?.isPrivate ? <Badge tone="warning">Private</Badge> : null}
              </div>
              <p className="repository-subtitle">
                {repository?.description ||
                  repository?.github?.description ||
                  'No description provided for this repository.'}
              </p>
              <div className="repository-meta">
                <span>{repository?.source === 'github' ? repository.github?.fullName : 'ZIP upload'}</span>
                {repository?.github?.branch ? <span>Branch: {repository.github.branch}</span> : null}
                <span>Updated {formatRelativeTime(repository?.updatedAt)}</span>
                {repository?.lastIndexedAt ? (
                  <span>Indexed {formatRelativeTime(repository.lastIndexedAt)}</span>
                ) : (
                  <span>Not indexed yet</span>
                )}
                {repository?.indexVersion ? <span>Index v{repository.indexVersion}</span> : null}
              </div>
            </div>
          </div>
        </div>
      </div>

      <RepositoryTabs repositoryId={id} />

      <div className="repository-content">
        <Outlet
          context={{
            repository,
            status,
            statusData,
            languages: data?.languages || [],
            recentConversations: data?.recentConversations || [],
            architectureReportId: data?.architectureReportId || null,
            active,
            refresh: load,
            reindex
          }}
        />
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={remove}
        loading={deleting}
        title="Delete this repository?"
        confirmLabel="Delete repository"
        message={`"${repository?.name}" and its indexed files, chunks, conversations and architecture reports will be permanently removed.`}
      />
    </div>
  );
}
