import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import CodeBlock from './CodeBlock';

function extractCode(children) {
  if (typeof children === 'string') return children;
  if (Array.isArray(children)) return children.map(extractCode).join('');
  if (React.isValidElement(children)) return extractCode(children.props.children);
  return '';
}

function languageFrom(children) {
  const child = React.Children.toArray(children)[0];
  if (React.isValidElement(child)) {
    const className = child.props.className || '';
    const match = /language-([\w-]+)/.exec(className);
    return match ? match[1] : 'text';
  }
  return 'text';
}

export default function Markdown({ children, className = '', codeReveal = false }) {
  return (
    <div className={`markdown aurora-markdown ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          pre({ children: preChildren }) {
            const code = extractCode(preChildren).replace(/\n$/, '');
            return (
              <CodeBlock
                code={code}
                language={languageFrom(preChildren)}
                compact
                maxHeight="460px"
                reveal={codeReveal}
              />
            );
          },
          code({ className: codeClass, children: codeChildren, ...props }) {
            if (codeClass) return <code className={codeClass} {...props}>{codeChildren}</code>;
            return (
              <code className="inline-code aurora-inline-code" {...props}>
                {codeChildren}
              </code>
            );
          },
          a({ href, children: linkChildren, ...props }) {
            const external = /^https?:\/\//i.test(href || '');
            return (
              <a
                href={href}
                target={external ? '_blank' : undefined}
                rel={external ? 'noreferrer noopener' : undefined}
                {...props}
              >
                {linkChildren}
              </a>
            );
          },
          table({ children: tableChildren }) {
            return (
              <div className="markdown-table-wrap aurora-md-table">
                <table>{tableChildren}</table>
              </div>
            );
          }
        }}
      >
        {children || ''}
      </ReactMarkdown>
    </div>
  );
}
