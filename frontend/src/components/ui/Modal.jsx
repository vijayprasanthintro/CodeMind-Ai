import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { modalOverlayVariants, modalVariants } from './motion';

export default function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = 'md',
  closeOnOverlay = true,
  className = ''
}) {
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', handleKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open ? (
        <div className="modal-layer" key="modal-layer" role="presentation">
          <motion.div
            className="modal-overlay"
            variants={reduceMotion ? undefined : modalOverlayVariants}
            initial={reduceMotion ? false : 'hidden'}
            animate={reduceMotion ? false : 'show'}
            exit={reduceMotion ? false : 'exit'}
            onMouseDown={(event) => {
              if (closeOnOverlay && event.target === event.currentTarget) onClose?.();
            }}
          />
          <motion.div
            className={`modal modal-${size} ${className}`.trim()}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            variants={reduceMotion ? undefined : modalVariants}
            initial={reduceMotion ? false : 'hidden'}
            animate={reduceMotion ? false : 'show'}
            exit={reduceMotion ? false : 'exit'}
          >
            <div className="modal-header">
              <div>
                <h2>{title}</h2>
                {subtitle ? <p>{subtitle}</p> : null}
              </div>
              <button type="button" className="icon-btn" onClick={onClose} aria-label="Close dialog">
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">{children}</div>
            {footer ? <div className="modal-footer">{footer}</div> : null}
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}
