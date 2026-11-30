import React from 'react';

export default function Card({ children, className = '', as: Tag = 'section', ...props }) {
  return (
    <Tag className={`card ${className}`} {...props}>
      {children}
    </Tag>
  );
}

export function CardHeader({ title, subtitle, action, icon: Icon, className = '' }) {
  return (
    <div className={`card-header ${className}`}>
      <div className="card-header-main">
        {Icon ? (
          <span className="card-header-icon">
            <Icon size={17} />
          </span>
        ) : null}
        <div>
          <h3>{title}</h3>
          {subtitle ? <p>{subtitle}</p> : null}
        </div>
      </div>
      {action ? <div className="card-header-action">{action}</div> : null}
    </div>
  );
}
