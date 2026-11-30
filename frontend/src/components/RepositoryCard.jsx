import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Clock3,
  FileCode2,
  Github,
  Layers3,
  MoreHorizontal,
  RefreshCw,
  Trash2
} from 'lucide-react';
import Badge from './ui/Badge';
import ProgressBar from './ui/ProgressBar';
import { LANGUAGE_COLORS, INDEX_ACTIVE_STATUSES, STATUS_META } from '../utils/constants';
import { formatNumber, formatRelativeTime, truncate } from '../utils/format';

export default function RepositoryCard({ repository, onDelete, onReindex, onMenu }) {
  const statusMeta = STATUS_META[repository.status] || STATUS_META.pending;
  const active = INDEX_ACTIVE_STATUSES.includes(repository.status);
  const languages = repository.stats?.languages || [];
  const progress = repository.indexProgress || {};

  return (
    <article className="repo-card">
      <div className="repo-card-top">
        <div className="repo-card-title">
          <span className={`repo-glyph source-${repository.source}`}>
            {repository.source === 'github' ? <Github size={18} /> : <Layers3 size={18} />}
          </span>
          <div>
            <Link to={`/repositories/${repository._id}`} className="repo-name">
              {repository.name}
            </Link>
            <span className="repo-source">
              {repository.source === 'github'
                ? repository.github?.fullName || 'GitHub import'
                : 'ZIP archive'}
            </span>
          </div>
        </div>
        <div className="repo-card-actions">
          <Badge tone={statusMeta.tone} dot={active}>
            {statusMeta.label}
          </Badge>
          {onMenu ? (
            <div className="repo-menu-wrap">
              <button
                type="button"
                className="icon-btn"
                onClick={() => onMenu(repository)}
                aria-label={`Actions for ${repository.name}`}
              >
                <MoreHorizontal size={17} />
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <p className="repo-description">
        {truncate(repository.description || repository.github?.description || 'No description provided yet.', 120)}
      </p>

      {active ? (
        <ProgressBar
          value={progress.percent || 0}
          label={progress.message || progress.phase || 'Indexing'}
          showValue
          size="sm"
        />
      ) : (
        <div className="repo-stats">
          <span>
            <FileCode2 size={13} />
            {formatNumber(repository.stats?.fileCount || 0)} files
          </span>
          <span>
            <Layers3 size={13} />
            {formatNumber(repository.stats?.chunkCount || 0)} chunks
          </span>
          <span>
            <Clock3 size={13} />
            {formatRelativeTime(repository.lastIndexedAt || repository.updatedAt)}
          </span>
        </div>
      )}

      {languages.length ? (
        <div className="repo-languages">
          {languages.slice(0, 4).map((language) => (
            <span key={language.name} className="language-chip">
              <i style={{ background: LANGUAGE_COLORS[language.name] || '#64748b' }} />
              {language.name}
              <b>{language.files}</b>
            </span>
          ))}
          {languages.length > 4 ? <span className="language-more">+{languages.length - 4}</span> : null}
        </div>
      ) : (
        <div className="repo-languages repo-languages-empty">
          {repository.status === 'failed'
            ? repository.errorMessage || 'Indexing failed. Re-index to try again.'
            : 'Language statistics appear after indexing.'}
        </div>
      )}

      <div className="repo-card-footer">
        <Link to={`/repositories/${repository._id}`} className="btn btn-secondary btn-sm">
          Open workspace
          <ArrowUpRight size={14} />
        </Link>
        <div className="repo-footer-actions">
          {onReindex && repository.status !== 'ready' ? (
            <button
              type="button"
              className="icon-btn"
              onClick={() => onReindex(repository)}
              aria-label="Re-index repository"
              title="Re-index"
            >
              <RefreshCw size={15} />
            </button>
          ) : null}
          {onDelete ? (
            <button
              type="button"
              className="icon-btn danger"
              onClick={() => onDelete(repository)}
              aria-label="Delete repository"
              title="Delete repository"
            >
              <Trash2 size={15} />
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
