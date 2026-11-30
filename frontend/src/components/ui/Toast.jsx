import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { CM_EASE } from './motion';

const ICONS = {
  success: CheckCircle2,
  error: XCircle,
  warning: AlertTriangle,
  info: Info
};

export default function Toast({ type = 'info', title, message, onClose }) {
  const reduceMotion = useReducedMotion();
  const Icon = ICONS[type] || Info;

  return (
    <motion.div
      className={`toast toast-${type}`}
      role="status"
      initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.97 }}
      animate={reduceMotion ? false : { opacity: 1, y: 0, scale: 1 }}
      exit={reduceMotion ? false : { opacity: 0, y: 8, scale: 0.98 }}
      transition={{ duration: 0.24, ease: CM_EASE }}
    >
      <Icon size={18} className="toast-icon" />
      <div className="toast-content">
        <strong>{title}</strong>
        {message ? <p>{message}</p> : null}
      </div>
      <button
        type="button"
        className="toast-close"
        onClick={onClose}
        aria-label="Dismiss notification"
      >
        <X size={15} />
      </button>
    </motion.div>
  );
}
