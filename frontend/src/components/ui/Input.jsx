import React, { forwardRef, useId } from 'react';

const Input = forwardRef(function Input(
  { label, error, hint, icon: Icon, rightElement, className = '', id, mono = false, ...props },
  ref
) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const descriptionId = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;

  return (
    <div className={`field ${className}`}>
      {label ? (
        <label className="field-label" htmlFor={inputId}>
          {label}
        </label>
      ) : null}
      <div className={`field-control ${error ? 'has-error' : ''} ${Icon ? 'has-icon' : ''} ${mono ? 'is-mono' : ''}`}>
        {Icon ? <Icon size={16} className="field-icon" /> : null}
        <input
          ref={ref}
          id={inputId}
          className="field-input"
          aria-invalid={Boolean(error)}
          aria-describedby={descriptionId}
          {...props}
        />
        {rightElement ? <div className="field-right">{rightElement}</div> : null}
      </div>
      {error ? (
        <p id={descriptionId} className="field-error">
          {error}
        </p>
      ) : hint ? (
        <p id={descriptionId} className="field-hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
});

export default Input;
