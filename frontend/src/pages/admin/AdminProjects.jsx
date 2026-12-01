import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  ChevronLeft,
  ChevronRight,
  Eye,
  FolderGit2,
  RefreshCw,
  Search
} from 'lucide-react';
import { adminService } from '../../services/adminService';
import { formatDate, formatDateTime, formatNumber, getErrorMessage } from '../../utils/format';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import Select from '../../components/ui/Select';
import { SkeletonCard } from '../../components/ui/Skeleton';

const STATUS_FILTERS = [
  { value: 'all', label: 'All statuses' },
  { value: 'ready', label: 'Ready' },
  { value: 'indexing', label: 'Indexing' },
  { value: 'failed', label: 'Failed' }
];

const SOURCE_FILTERS = [
  { value: 'all', label: 'All sources' },
  { value: 'zip', label: 'ZIP upload' },
  { value: 'github', label: 'GitHub' }
];

export default function AdminProjects() {
  const [filters, setFilters] = useState({ search: '', status: 'all', source: 'all', page: 1 });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await adminService.projects(filters));
    } catch (loadError) {
      setError(getErrorMessage(loadError, 'Unable to load platform projects.'));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  const update = (key, value) => setFilters((current) => ({ ...current, [key]: value, page: 1 }));

  const closeDetail = () => {
    setSelected(null);
    setDetail(null);
    setDetailError('');
    setConfirmArchive(false);
  };

  const openDetail = async (project) => {
    setSelected(project);
    setDetail(null);
    setDetailError('');
    setConfirmArchive(false);
    setDetailLoading(true);
    try {
      setDetail(await adminService.project(project.id || project._id));
    } catch (requestError) {
      setDetailError(getErrorMessage(requestError, 'Unable to load repository details.'));
    } finally {
      setDetailLoading(false);
    }
  };

  const toggleArchive = async () => {
    if (!selected || !detail) return;
    setSaving(true);
    setDetailError('');
    try {
      const archived = !Boolean(detail.archived);
      const updated = await adminService.updateProject(selected.id || selected._id, { archived });
      setDetail((current) => ({ ...current, ...updated, archived }));
      setConfirmArchive(false);
      await load();
    } catch (requestError) {
      setDetailError(getErrorMessage(requestError, 'Unable to update this repository.'));
    } finally {
      setSaving(false);
    }
  };

  const counts = detail?.counts || detail?._count || {};

  return (
    <section className="admin-section">
      <div className="section-heading">
        <div>
          <h2>Repository management</h2>
          <p>Every indexed repository on the platform, with owner, health and indexing information.</p>
        </div>
        <Button variant="ghost" size="sm" icon={RefreshCw} onClick={load}>Refresh</Button>
      </div>

      {error ? <p className="inline-notice is-error">{error}</p> : null}

      <div className="admin-filters">
        <Input
          icon={Search}
          placeholder="Search projects or GitHub repositories"
          value={filters.search}
          onChange={(event) => update('search', event.target.value)}
          aria-label="Search projects"
        />
        <Select value={filters.status} onChange={(event) => update('status', event.target.value)} options={STATUS_FILTERS} aria-label="Filter by status" />
        <Select value={filters.source} onChange={(event) => update('source', event.target.value)} options={SOURCE_FILTERS} aria-label="Filter by source" />
      </div>

      {loading && !data ? (
        <div className="admin-grid"><SkeletonCard lines={6} /><SkeletonCard lines={6} /></div>
      ) : !data?.projects?.length ? (
        <EmptyState icon={FolderGit2} title="No projects found" description="Adjust the filters or add a repository to the workspace." />
      ) : (
        <section className="admin-card table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Project</th>
                <th>Owner</th>
                <th>Source</th>
                <th>Status</th>
                <th>Files</th>
                <th>Created</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {data.projects.map((project) => (
                <tr key={project.id}>
                  <td>
                    <strong>{project.name}</strong>
                    {project.githubName ? <small className="muted-text"> {project.githubName}</small> : null}
                    {project.errorMessage ? <small className="muted-text"> {project.errorMessage}</small> : null}
                  </td>
                  <td>{project.owner?.name || project.owner?.email || '—'}</td>
                  <td>{project.source === 'github' ? 'GitHub' : 'ZIP'}</td>
                  <td>
                    <Badge tone={project.status === 'ready' ? 'success' : project.status === 'failed' ? 'danger' : 'warning'}>
                      {project.status}
                    </Badge>
                  </td>
                  <td>{formatNumber(project.fileCount)}</td>
                  <td>{formatDate(project.createdAt)}</td>
                  <td>
                    <Button variant="ghost" size="sm" icon={Eye} onClick={() => openDetail(project)}>
                      Details
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="pagination-row">
            <span className="muted-text">
              Page {data.pagination.page} of {data.pagination.pages} · {formatNumber(data.pagination.total)} projects
            </span>
            <div className="pagination-actions">
              <Button variant="ghost" size="sm" icon={ChevronLeft} disabled={filters.page <= 1} onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}>Previous</Button>
              <Button variant="ghost" size="sm" icon={ChevronRight} disabled={filters.page >= data.pagination.pages} onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}>Next</Button>
            </div>
          </div>
        </section>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={closeDetail}
        title="Repository details"
        subtitle={selected ? `${selected.name} · ${selected.githubName || selected.source}` : ''}
        size="md"
      >
        {detailLoading ? (
          <p className="muted-text">Loading repository details…</p>
        ) : detailError ? (
          <p className="inline-notice is-error">{detailError}</p>
        ) : detail ? (
          <>
            <div className="admin-detail-meta">
              <span><strong>Owner</strong> {detail.owner?.name || detail.owner?.email || '—'}</span>
              <span><strong>Status</strong> {detail.status || '—'}</span>
              <span><strong>Created</strong> {formatDate(detail.createdAt)}</span>
            </div>

            <div className="admin-detail-counts">
              <div><strong>{formatNumber(counts.fileCount || detail.fileCount)}</strong><span>Files</span></div>
              <div><strong>{formatNumber(counts.chunkCount || detail.chunkCount)}</strong><span>Chunks</span></div>
              <div><strong>{formatNumber(counts.conversationCount || detail.conversationCount)}</strong><span>Conversations</span></div>
              <div><strong>{formatNumber(counts.messageCount || detail.messageCount)}</strong><span>Messages</span></div>
            </div>

            {detail.errorMessage ? (
              <p className="inline-notice is-error">{detail.errorMessage}</p>
            ) : null}

            <div className="admin-danger-zone">
              <div>
                <AlertTriangle size={16} />
                <div>
                  <strong>{detail.archived ? 'Restore repository' : 'Archive repository'}</strong>
                  <p>
                    {detail.archived
                      ? 'Restore this repository to the active workspace list.'
                      : 'Remove this repository from the active workspace list without deleting its data.'}
                  </p>
                </div>
              </div>
              {confirmArchive ? (
                <div className="admin-danger-confirm">
                  <Button variant="danger" size="sm" loading={saving} onClick={toggleArchive}>
                    Yes, {detail.archived ? 'restore' : 'archive'} it
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setConfirmArchive(false)}>Cancel</Button>
                </div>
              ) : (
                <Button
                  variant={detail.archived ? 'secondary' : 'danger'}
                  size="sm"
                  icon={detail.archived ? ArchiveRestore : Archive}
                  onClick={() => setConfirmArchive(true)}
                >
                  {detail.archived ? 'Restore repository' : 'Archive repository'}
                </Button>
              )}
            </div>
          </>
        ) : null}

        <div className="modal-footer-inline">
          <Button variant="ghost" onClick={closeDetail}>Close</Button>
        </div>
      </Modal>
    </section>
  );
}
