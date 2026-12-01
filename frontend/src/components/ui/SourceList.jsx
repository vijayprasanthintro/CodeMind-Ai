import React from 'react';
import { Link } from 'react-router-dom';
import { FileCode2 } from 'lucide-react';
import { shortPath } from '../../utils/format';

export default function SourceList({ sources = [], repositoryId, title = 'Sources', compact = false }) {
  if (!sources.length) return null;

  return (
    <div className={`source-list aurora-source-list ${compact ? 'compact' : ''}`}>
      {title ? <span className="source-list-title aurora-source-title">{title}</span> : null}
      <div className="source-chips aurora-source-chips">
        {sources.map((source, index) => {
          const line = source.startLine || 1;
          const end = source.endLine || line;
          const target = `/repositories/${repositoryId}/code?path=${encodeURIComponent(
            source.path
          )}&line=${line}&end=${end}`;
          return (
            <Link
              key={`${source.path}-${line}-${index}`}
              to={target}
              className="source-chip aurora-citation aurora-source-chip"
              title={`${source.path}:${line}-${end}`}
            >
              <FileCode2 size={13} />
              <span className="source-path">{shortPath(source.path, compact ? 2 : 3)}</span>
              <span className="source-lines">
                {line}-{end}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
