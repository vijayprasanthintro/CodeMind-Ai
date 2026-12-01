import React, { useMemo, useState } from 'react';
import {
  Braces,
  ChevronRight,
  File,
  FileCode2,
  FileJson,
  FileText,
  Folder,
  FolderOpen
} from 'lucide-react';
import { LANGUAGE_COLORS } from '../../utils/constants';

function fileIcon(node) {
  if (node.language === 'markdown') return FileText;
  if (node.language === 'json') return FileJson;
  if (['javascript', 'typescript', 'jsx', 'tsx', 'css', 'scss', 'html', 'python', 'go', 'java'].includes(node.language)) {
    return FileCode2;
  }
  if (node.name.endsWith('.json')) return Braces;
  return File;
}

function matchesFilter(node, filter) {
  if (!filter) return true;
  const needle = filter.toLowerCase();
  if (node.type === 'file') return node.path.toLowerCase().includes(needle);
  return node.children?.some((child) => matchesFilter(child, filter));
}

function TreeNode({ node, depth, filter, selectedPath, onSelect, expanded, toggle }) {
  const isFolder = node.type === 'folder';
  const isOpen = filter ? true : expanded.has(node.path);
  const isSelected = !isFolder && selectedPath === node.path;
  const Icon = isFolder ? (isOpen ? FolderOpen : Folder) : fileIcon(node);
  const languageColor = LANGUAGE_COLORS[node.language] || '#64748b';

  if (!matchesFilter(node, filter)) return null;

  return (
    <div className="tree-node">
      <button
        type="button"
        className={`tree-row aurora-tree-row ${isSelected ? 'selected' : ''} ${isFolder ? 'is-folder' : ''}`}
        style={{ paddingLeft: `${8 + depth * 14}px` }}
        onClick={() => (isFolder ? toggle(node.path) : onSelect(node.path))}
        title={node.path}
        aria-expanded={isFolder ? isOpen : undefined}
      >
        {isFolder ? (
          <ChevronRight size={13} className={`tree-chevron ${isOpen ? 'open' : ''}`} />
        ) : (
          <span className="tree-chevron-spacer" />
        )}
        <Icon size={15} className={`tree-icon aurora-tree-icon ${isFolder ? 'folder' : ''}`} />
        <span className="tree-label">{node.name}</span>
        {!isFolder && node.language ? (
          <span className="tree-language-dot aurora-tree-dot" style={{ background: languageColor }} />
        ) : null}
      </button>
      {isFolder && isOpen ? (
        <div className="tree-children">
          {node.children?.map((child) => (
            <TreeNode
              key={child.path}
              node={child}
              depth={depth + 1}
              filter={filter}
              selectedPath={selectedPath}
              onSelect={onSelect}
              expanded={expanded}
              toggle={toggle}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default function FileTree({ tree, selectedPath, onSelect, filter = '', emptyLabel = 'No files indexed yet' }) {
  const [expanded, setExpanded] = useState(() => new Set());

  const toggle = (path) => {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const rootChildren = useMemo(() => tree?.children || [], [tree]);

  if (!rootChildren.length) {
    return <div className="file-tree-empty aurora-tree-empty">{emptyLabel}</div>;
  }

  return (
    <div className="file-tree aurora-file-tree" role="tree" aria-label="Repository files">
      {rootChildren.map((child) => (
        <TreeNode
          key={child.path}
          node={child}
          depth={0}
          filter={filter}
          selectedPath={selectedPath}
          onSelect={onSelect}
          expanded={expanded}
          toggle={toggle}
        />
      ))}
    </div>
  );
}
