import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import ProgressBar from './ProgressBar';
import Button from './Button';
import { motion, useReducedMotion } from '../../motion/MotionSystem';
import { formatRelativeTime } from '../../utils/format';

const ACTIVE_STATUSES = new Set(['pending', 'queued', 'extracting', 'scanning', 'indexing']);
const ANALYSIS_STAGES = [
  'Repository connected',
  'Files scanned',
  'Architecture analyzed',
  'Dependencies mapped',
  'Report generated'
];

function resolveStage(status, progress) {
  if (status === 'failed' || progress?.phase === 'failed') return -1;
  if (status === 'ready') return ANALYSIS_STAGES.length;

  const phase = progress?.phase || status;
  if (['pending', 'queued', 'extracting', 'extracted'].includes(phase)) return 0;
  if (phase === 'scanning' || phase === 'analyzing') return 1;
  if (phase === 'storing' || phase === 'chunking') return Number(progress?.percent) >= 84 ? 3 : 2;
  if (phase === 'embedding') return 3;
  const percent = Number(progress?.percent) || 0;
  return Math.max(0, Math.min(ANALYSIS_STAGES.length - 1, Math.floor((percent / 100) * ANALYSIS_STAGES.length)));
}

export default function IndexingProgress({ data, onRetry, loadingRetry = false }) {
  const reduced = useReducedMotion();
  if (!data) return null;

  const { status, errorMessage, warnings, stats, lastIndexedAt } = data;
  const progress = data.progress || data.indexProgress || {};
  const failed =
    status === 'failed' ||
    progress.phase === 'failed' ||
    (Boolean(errorMessage) && !data.active);
  const ready = status === 'ready' && !failed;
  const active = !ready && !failed && (Boolean(data.active) || ACTIVE_STATUSES.has(status));

  const stage = ready ? ANALYSIS_STAGES.length : failed ? -1 : resolveStage(status, progress);
  const failedPercent = Number(progress.percent) || 0;
  const failedStage = failed
    ? Math.max(0, Math.min(ANALYSIS_STAGES.length - 1, Math.floor((failedPercent / 100) * ANALYSIS_STAGES.length)))
    : -1;
  const completeCount = ready ? ANALYSIS_STAGES.length : failed ? failedStage : Math.max(0, stage);
  const progressValue = ready ? 100 : Math.max(0, Math.min(100, Number(progress.percent) || 0));

  return (
    <div
      className={[
        'indexing-progress',
        ready ? 'is-complete' : '',
        failed ? 'failed is-failed' : '',
        active ? 'is-scan-active' : ''
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="indexing-head">
        <div className="indexing-title">
          {ready ? (
            <svg className="index-state-glyph" viewBox="0 0 36 36" aria-hidden="true">
              <circle cx="18" cy="18" r="15" />
              <path d="M10 18.5l5.2 5.2L26 12.8" />
            </svg>
          ) : failed ? (
            <svg className="index-state-glyph" viewBox="0 0 36 36" aria-hidden="true">
              <circle cx="18" cy="18" r="15" />
              <path d="M12 12l12 12M24 12L12 24" />
            </svg>
          ) : (
            <RefreshCw size={17} className="spin" />
          )}
          <strong>
            {ready
              ? 'Indexing complete'
              : failed
                ? 'Indexing failed'
                : `Indexing ${progress.phase || status}`}
          </strong>
        </div>
        <span
          className={`aurora-index-ring${failed ? ' is-failed' : ''}${ready ? ' is-complete' : ''}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 44 44">
            <circle className="aurora-index-track" cx="22" cy="22" r="18" pathLength="100" />
            <motion.circle
              className="aurora-index-value"
              cx="22"
              cy="22"
              r="18"
              pathLength="100"
              strokeDasharray="100"
              initial={{ strokeDashoffset: reduced ? 100 - progressValue : 100 }}
              animate={{ strokeDashoffset: 100 - progressValue }}
              transition={{ duration: reduced ? 0 : 0.9, ease: [0.22, 1, 0.36, 1] }}
            />
          </svg>
          <span>{Math.round(progressValue)}%</span>
        </span>
        <span className="indexing-time">
          {lastIndexedAt ? `Last indexed ${formatRelativeTime(lastIndexedAt)}` : 'Not indexed yet'}
        </span>
      </div>

      {active ? (
        <div className="index-scan" aria-hidden="true">
          <div className="index-scan-code">
            {[0, 1, 2, 3, 4].map((line) => (
              <i key={line} style={{ '--line': line }} />
            ))}
          </div>
          <span className="index-scan-beam" />
          <span className="index-scan-label">{progress.phase || status}</span>
        </div>
      ) : null}

      <ProgressBar
        value={ready ? 100 : progress.percent || 0}
        tone={failed ? 'danger' : ready ? 'success' : 'accent'}
        label={progress.message || 'Waiting to start'}
        showValue
      />

      <div className="analysis-timeline" aria-label="Analysis stages">
        {ANALYSIS_STAGES.map((label, index) => {
          const complete = completeCount > index;
          const current = !ready && !failed && index === stage;
          const stageFailed = failed && index === failedStage;
          return (
            <span
              key={label}
              className={[
                'analysis-stage',
                complete ? 'is-complete' : '',
                current ? 'is-current' : '',
                stageFailed ? 'is-failed' : ''
              ]
                .filter(Boolean)
                .join(' ')}
              aria-current={current ? 'step' : undefined}
            >
              {label}
            </span>
          );
        })}
      </div>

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

      {failed && onRetry ? (
        <div className="aurora-index-failure">
          <span className="aurora-index-failure-icon" aria-hidden="true">
            <AlertTriangle size={18} />
          </span>
          <span className="aurora-index-failure-copy">
            <strong>Indexing stopped before completion.</strong>
            <span>Review the error above, then retry. Repository data is preserved.</span>
          </span>
          <Button size="sm" variant="secondary" icon={RefreshCw} onClick={onRetry} loading={loadingRetry}>
            Retry indexing
          </Button>
        </div>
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
