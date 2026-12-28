'use client';

import React, { useEffect } from 'react';
import { AlertTriangle, LogOut, X } from 'lucide-react';

interface AdminConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  icon?: 'danger' | 'logout';
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function AdminConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  icon = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}: AdminConfirmModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="adm-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="adm-confirm-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
    >
      <div className="adm-modal">
        <div className="adm-modal-head">
          <div className={`adm-modal-icon ${variant}`}>
            {icon === 'logout' ? <LogOut size={20} /> : <AlertTriangle size={20} />}
          </div>
          <button
            type="button"
            className="adm-modal-close"
            onClick={onCancel}
            disabled={busy}
            aria-label="Close confirmation dialog"
          >
            <X size={18} />
          </button>
        </div>

        <h3 id="adm-confirm-title" className="adm-modal-title">
          {title}
        </h3>
        <p className="adm-modal-msg">{message}</p>

        <div className="adm-modal-actions">
          <button
            type="button"
            className="cc-btn outline"
            onClick={onCancel}
            disabled={busy}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={variant === 'danger' ? 'adm-btn-danger' : 'cc-btn'}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? 'Please wait...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
