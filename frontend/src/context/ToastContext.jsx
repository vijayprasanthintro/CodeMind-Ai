import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

const ToastContext = createContext(null);

let counter = 0;

const ICONS = {
  success: CheckCircle2,
  error: XCircle,
  warning: AlertTriangle,
  info: Info
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const remove = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback(
    (toast) => {
      counter += 1;
      const id = `toast-${Date.now()}-${counter}`;
      setToasts((current) => [...current.slice(-4), { id, type: 'info', ...toast }]);
      window.setTimeout(() => remove(id), toast.duration || 5000);
    },
    [remove]
  );

  const toast = useMemo(
    () => ({
      success: (title, message) => push({ type: 'success', title, message }),
      error: (title, message) => push({ type: 'error', title, message, duration: 7000 }),
      warning: (title, message) => push({ type: 'warning', title, message }),
      info: (title, message) => push({ type: 'info', title, message }),
      push
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="toast-viewport" aria-live="polite" aria-atomic="false">
        {toasts.map((item) => {
          const Icon = ICONS[item.type] || Info;
          return (
            <div key={item.id} className={`toast toast-${item.type}`} role="status">
              <Icon size={18} className="toast-icon" />
              <div className="toast-content">
                <strong>{item.title}</strong>
                {item.message ? <p>{item.message}</p> : null}
              </div>
              <button type="button" className="toast-close" onClick={() => remove(item.id)} aria-label="Dismiss notification">
                <X size={15} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}
