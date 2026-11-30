import React from 'react';

export default function Tabs({ items, value, onChange, className = '', ariaLabel = 'Tabs' }) {
  return (
    <div className={`tabs ${className}`} role="tablist" aria-label={ariaLabel}>
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            className={`tab ${active ? 'active' : ''}`}
            onClick={() => onChange(item.id)}
          >
            {Icon ? <Icon size={15} /> : null}
            <span>{item.label}</span>
            {item.count !== undefined ? <span className="tab-count">{item.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
