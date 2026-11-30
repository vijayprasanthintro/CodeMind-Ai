import React, { useId } from 'react';
import { ChevronDown } from 'lucide-react';

export default function Select({ label, error, hint, options = [], className = '', id, children, ...props }) {
  const generatedId = useId();
  const selectId = id || generatedId;

  return (
    <div className={`field ${className}`}>
      {label ? (
        <label className="field-label" htmlFor={selectId}>
          {label}
        </label>
      ) : null}
      <div className={`field-control field-select ${error ? 'has-error' : ''}`}>
        <select id={selectId} className="field-input" {...props}>
          {children ||
            options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
        </select>
        <ChevronDown size={15} className="field-select-chevron" />
      </div>
      {error ? <p className="field-error">{error}</p> : hint ? <p className="field-hint">{hint}</p> : null}
    </div>
  );
}
