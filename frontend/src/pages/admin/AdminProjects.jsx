import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, FolderGit2, RefreshCw, Search } from 'lucide-react';
import { adminService } from '../../services/adminService';
import { formatDate, formatNumber, getErrorMessage } from '../../utils/format';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Input from '../../components/ui/Input';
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

  return (
    <section className="admin-section cm-stagger">
      <div className="section-heading">
        <div>
          <h2>Project management</h2>
          <p>Every indexed repository on the platform, with owner and health status.</p>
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
              </tr>
            </thead>
            <tbody>
              {data.projects.map((project) => (
                <tr key={project.id}>
                  <td data-label="Project">
                    <strong>{project.name}</strong>
                    {project.githubName ? <small className="muted-text"> {project.githubName}</small> : null}
                    {project.errorMessage ? <small className="muted-text"> {project.errorMessage}</small> : null}
                  </td>
                  <td data-label="Owner">{project.owner?.name || project.owner?.email || '—'}</td>
                  <td data-label="Source">{project.source === 'github' ? 'GitHub' : 'ZIP'}</td>
                  <td data-label="Status">
                    <Badge tone={project.status === 'ready' ? 'success' : project.status === 'failed' ? 'danger' : 'warning'}>
                      {project.status}
                    </Badge>
                  </td>
                  <td data-label="Files">{formatNumber(project.fileCount)}</td>
                  <td data-label="Created">{formatDate(project.createdAt)}</td>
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
    </section>
  );
}
