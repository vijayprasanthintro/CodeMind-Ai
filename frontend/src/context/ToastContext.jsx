import React, { createContext, useContext, useMemo } from 'react';
import { Toaster, toast as hotToast } from 'react-hot-toast';
import Toast from '../components/ui/Toast';

const ToastContext = createContext(null);

let counter = 0;

export function ToastProvider({ children }) {
  const push = useMemo(
    () =>
      (item) => {
        counter += 1;
        const id = `toast-${Date.now()}-${counter}`;

        return hotToast.custom(
          (activeToast) => (
            <Toast
              type={item.type || 'info'}
              title={item.title}
              message={item.message}
              onClose={() => hotToast.dismiss(activeToast.id)}
            />
          ),
          { id, duration: item.duration || 5000 }
        );
      },
    []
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
      <Toaster
        position="bottom-right"
        visibleToasts={5}
        gutter={12}
        containerClassName="toast-viewport"
        containerStyle={{
          top: 'auto',
          right: '16px',
          bottom: '16px',
          left: 'auto',
          transform: 'none'
        }}
      />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}
