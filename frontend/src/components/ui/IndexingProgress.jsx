import React from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw, XCircle } from 'lucide-react';
import ProgressBar from './ProgressBar';
import Button from './Button';
import { formatRelativeTime } from '../../utils/format';

export default function IndexingProgress({ data, onRetry, loadingRetry = false }) {
  if (!data) return null;
  const { status, progress, errorMessage, warnings, stats, lastIndexedAt } = data;
  const active = ['pending', 'queued', 'extracting', 'scanning', 'indexing'].includes(status);

  return (
    <div className={`indexing-progress ${status === 'failed' ? 'failed' : ''}`}>
      <div className="indexing-head">
        <div className="indexing-title">
          {status === 'ready' ? (
            <CheckCircle2 size={17} className="text-success" />
          ) : status === 'failed' ? (
            <XCircle size={17} className="text-danger" />
          ) : (
            <RefreshCw size={17} className="spin" />
          )}
          <strong>
            {status === 'ready'
              ? 'Indexing complete'
              : status === 'failed'
                ? 'Indexing failed'
                : `Indexing ${progress?.phase || status}`}
          </strong>
        </div>
        <span className="indexing-time">
          {lastIndexedAt ? `Last indexed ${formatRelativeTime(lastIndexedAt)}` : 'Not indexed yet'}
        </span>
      </div>

      <ProgressBar
        value={status === 'ready' ? 100 : progress?.percent || 0}
        tone={status === 'failed' ? 'danger' : status === 'ready' ? 'success' : 'accent'}
        label={progress?.message || 'Waiting to start'}
        showValue
      />

      {errorMessage ? (
        <div className="inline-alert danger">
          <AlertTriangle size={15} />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {warnings?.length ? (
        <div className="inline-alert warning">
          <AlertTriangle size={15} />
          <span>{warnings.join(' ')}</span>
        </div>
      ) : null}

      {status === 'failed' && onRetry ? (
        <Button size="sm" variant="secondary" icon={RefreshCw} onClick={onRetry} loading={loadingRetry}>
          Retry indexing
        </Button>
      ) : null}

      {active ? (
        <p className="indexing-hint">
          This runs on the server: scanning, parsing, chunking and embedding {stats?.fileCount || 0} files. You can
          keep working — the page updates automatically.
        </p>
      ) : null}
    </div>
  );
}
