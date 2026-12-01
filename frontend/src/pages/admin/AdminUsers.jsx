import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserCog,
  Users
} from 'lucide-react';
import { adminService } from '../../services/adminService';
import { useAuth } from '../../context/AuthContext';
import { formatDate, formatDateTime, formatNumber, getErrorMessage, initials } from '../../utils/format';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Modal from '../../components/ui/Modal';
import { SkeletonCard } from '../../components/ui/Skeleton';
import { CountUp } from '../../motion/MotionSystem';

const EMPTY_DETAIL = { counts: {}, recentActivity: [] };

export default function AdminUsers() {
  const { user: currentUser } = useAuth();
  const [filters, setFilters] = useState({ search: '', role: 'all', status: 'all', page: 1 });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(EMPTY_DETAIL);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteText, setDeleteText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await adminService.users(filters);
      setData(result);
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Unable to load users.'));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  const openDetail = async (user) => {
    setSelected(user);
    setDetail(EMPTY_DETAIL);
    try {
      const result = await adminService.user(user.id || user._id);
      setDetail(result);
    } catch (requestError) {
      setNotice(getErrorMessage(requestError, 'Unable to load user details.'));
    }
  };

  const updateUser = async (payload) => {
    if (!selected) return;
    setSaving(true);
    setNotice('');
    try {
      const updated = await adminService.updateUser(selected.id || selected._id, payload);
      setSelected((previous) => ({ ...previous, ...updated }));
      setNotice('Account updated successfully.');
      await load();
    } catch (requestError) {
      setNotice(getErrorMessage(requestError, 'Unable to update this account.'));
    } finally {
      setSaving(false);
    }
  };

  const removeUser = async () => {
    if (!selected || deleteText.trim().toUpperCase() !== 'DELETE') return;
    setDeleting(true);
    setNotice('');
    try {
      await adminService.deleteUser(selected.id || selected._id);
      setSelected(null);
      setConfirmDelete(false);
      setDeleteText('');
      setNotice('Account deleted successfully.');
      await load();
    } catch (requestError) {
      setNotice(getErrorMessage(requestError, 'Unable to delete this account.'));
    } finally {
      setDeleting(false);
    }
  };

  const isSelf = selected && String(selected.id || selected._id) === String(currentUser?._id);

  return (
    <div className="admin-section">
      <div className="section-heading aurora-page-hero">
        <div className="aurora-page-hero-copy">
          <span className="aurora-kicker">Administration · People</span>
          <h2 className="aurora-gradient-text">User management</h2>
          <p>Search accounts, inspect activity and manage roles. Changes are recorded in the audit log.</p>
        </div>
        <Button variant="ghost" size="sm" icon={RefreshCw} onClick={load}>Refresh</Button>
      </div>

      <div className="filter-bar aurora-toolbar">
        <label className="search-field">
          <Search size={16} />
          <input
            type="search"
            value={filters.search}
            placeholder="Search by name or email"
            onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value, page: 1 }))}
          />
        </label>
        <select
          aria-label="Filter by role"
          value={filters.role}
          onChange={(event) => setFilters((current) => ({ ...current, role: event.target.value, page: 1 }))}
        >
          <option value="all">All roles</option>
          <option value="user">Users</option>
          <option value="admin">Admins</option>
        </select>
        <select
          aria-label="Filter by status"
          value={filters.status}
          onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value, page: 1 }))}
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {notice ? <p className={`inline-notice aurora-notice ${notice.includes('successfully') ? 'is-success' : 'is-error'}`}>{notice}</p> : null}
      {error ? <p className="inline-notice aurora-notice is-error">{error}</p> : null}

      {loading ? (
        <div className="admin-grid aurora-loading-grid"><SkeletonCard lines={4} /><SkeletonCard lines={4} /></div>
      ) : data?.users?.length ? (
        <>
          <div className="table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Repositories</th>
                  <th>Conversations</th>
                  <th>Last login</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {data.users.map((account) => (
                  <tr key={account.id}>
                    <td>
                      <div className="table-user">
                        <span className="avatar">{initials(account.name)}</span>
                        <span>
                          <strong>{account.name}</strong>
                          <small>{account.email}</small>
                        </span>
                      </div>
                    </td>
                    <td>
                      <Badge tone={account.role === 'admin' ? 'violet' : 'neutral'}>
                        {account.role === 'admin' ? <ShieldCheck size={12} /> : null}
                        {account.role}
                      </Badge>
                    </td>
                    <td><Badge tone={account.isActive ? 'success' : 'danger'} dot>{account.isActive ? 'Active' : 'Inactive'}</Badge></td>
                    <td>{formatNumber(account.repositoryCount)}</td>
                    <td>{formatNumber(account.conversationCount)}</td>
                    <td>{formatDate(account.lastLoginAt)}</td>
                    <td>
                      <Button variant="ghost" size="sm" onClick={() => openDetail(account)}>Manage</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pagination-row">
            <span>
              {formatNumber((data.pagination.page - 1) * data.pagination.limit + 1)}–{formatNumber(Math.min(data.pagination.page * data.pagination.limit, data.pagination.total))} of {formatNumber(data.pagination.total)}
            </span>
            <div>
              <button type="button" className="icon-btn" disabled={filters.page <= 1} onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))} aria-label="Previous page"><ChevronLeft size={16} /></button>
              <span>{filters.page} / {data.pagination.pages}</span>
              <button type="button" className="icon-btn" disabled={filters.page >= data.pagination.pages} onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))} aria-label="Next page"><ChevronRight size={16} /></button>
            </div>
          </div>
        </>
      ) : (
        <EmptyState icon={Users} title="No matching accounts" description="Adjust the filters or invite a user to register." />
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => {
          setSelected(null);
          setConfirmDelete(false);
          setDeleteText('');
          setNotice('');
        }}
        title="Manage account"
        subtitle={selected ? `${selected.name} · ${selected.email}` : ''}
        size="md"
      >
        <div className="admin-detail-meta">
          <span><strong>Joined</strong> {formatDate(selected?.createdAt)}</span>
          <span><strong>Last login</strong> {formatDateTime(selected?.lastLoginAt)}</span>
          <span><strong>Events</strong> {formatNumber(detail.activityCount || detail.counts?.activityCount || 0)}</span>
        </div>

        <div className="admin-detail-counts">
          <div><strong>{formatNumber(detail.counts?.repositoryCount)}</strong><span>Repositories</span></div>
          <div><strong>{formatNumber(detail.counts?.conversationCount)}</strong><span>Conversations</span></div>
          <div><strong>{formatNumber(detail.counts?.testPlanCount)}</strong><span>Test plans</span></div>
          <div><strong>{formatNumber(detail.counts?.architectureCount)}</strong><span>Reports</span></div>
        </div>

        <div className="admin-form-grid">
          <label>
            <span>Role</span>
            <select
              value={selected?.role || 'user'}
              disabled={isSelf}
              onChange={(event) => setSelected((current) => ({ ...current, role: event.target.value }))}
            >
              <option value="user">User</option>
              <option value="admin">Administrator</option>
            </select>
          </label>
          <label>
            <span>Account status</span>
            <select
              value={selected?.isActive === false ? 'inactive' : 'active'}
              disabled={isSelf}
              onChange={(event) => setSelected((current) => ({ ...current, isActive: event.target.value === 'active' }))}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </label>
        </div>
        {isSelf ? <p className="form-hint">Your own role and status cannot be changed from this screen.</p> : null}
        {notice ? <p className={`inline-notice ${notice.includes('successfully') ? 'is-success' : 'is-error'}`}>{notice}</p> : null}

        <div className="admin-recent-events">
          <h4>Recent activity</h4>
          {detail.recentActivity?.length ? detail.recentActivity.slice(0, 6).map((event) => (
            <div key={event.id}>
              {event.status === 'failed' ? <AlertTriangle size={13} /> : <CheckCircle2 size={13} />}
              <span>{event.message || event.type}</span>
              <time>{formatDateTime(event.createdAt)}</time>
            </div>
          )) : <p className="muted-text">No recent events for this account.</p>}
        </div>

        {!isSelf ? (
          <div className="admin-danger-zone">
            <div>
              <AlertTriangle size={16} />
              <div>
                <strong>Danger zone</strong>
                <p>Delete this account and its owned workspace data. This cannot be undone.</p>
              </div>
            </div>
            {confirmDelete ? (
              <div className="admin-danger-confirm">
                <label>
                  <span>Type DELETE to confirm</span>
                  <input
                    type="text"
                    value={deleteText}
                    onChange={(event) => setDeleteText(event.target.value)}
                    placeholder="DELETE"
                    aria-label="Type DELETE to confirm"
                  />
                </label>
                <Button
                  variant="danger"
                  size="sm"
                  loading={deleting}
                  disabled={deleteText.trim().toUpperCase() !== 'DELETE'}
                  icon={Trash2}
                  onClick={removeUser}
                >
                  Delete account
                </Button>
                <Button variant="ghost" size="sm" onClick={() => { setConfirmDelete(false); setDeleteText(''); }}>
                  Cancel
                </Button>
              </div>
            ) : (
              <Button variant="danger" size="sm" icon={Trash2} onClick={() => setConfirmDelete(true)}>
                Delete account
              </Button>
            )}
          </div>
        ) : null}

        <div className="modal-footer-inline">
          <Button variant="ghost" onClick={() => setSelected(null)}>Close</Button>
          <Button
            icon={UserCog}
            loading={saving}
            disabled={isSelf}
            onClick={() => updateUser({ role: selected.role, isActive: selected.isActive !== false })}
          >
            Save changes
          </Button>
        </div>
      </Modal>
    </div>
  );
}
