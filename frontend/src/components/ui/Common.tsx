import React from 'react';
import { Loader2, X, ChevronLeft, ChevronRight } from 'lucide-react';

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const s = (status || '').toUpperCase();
  const styles =
    s === 'APPROVED' || s === 'VERIFIED' || s === 'ACTIVE' || s === 'CLEARED' || s === 'REGISTERED'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
      : s === 'PENDING' ||
          s === 'SUBMITTED' ||
          s === 'UNDER_REVIEW' ||
          s === 'PENDING_APPROVAL' ||
          s === 'DRAFT'
        ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
        : s === 'REJECTED' || s === 'SUSPENDED' || s === 'WITHDRAWN' || s === 'DROPPED'
          ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
          : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles}`}
    >
      {s.replace(/_/g, ' ')}
    </span>
  );
};

export const StatCard: React.FC<{
  label: string;
  value: string | number;
  sublabel?: string;
  icon: React.ReactNode;
  accent?: 'indigo' | 'emerald' | 'amber' | 'rose' | 'sky';
}> = ({ label, value, sublabel, icon, accent = 'indigo' }) => {
  const accentMap = {
    indigo: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400',
    emerald: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
    amber: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
    rose: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400',
    sky: 'bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400'
  };

  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {label}
          </p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {value}
          </p>
          {sublabel && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {sublabel}
            </p>
          )}
        </div>
        <div className={`rounded-xl p-2.5 ${accentMap[accent]}`}>{icon}</div>
      </div>
    </div>
  );
};

export const LoadingSpinner: React.FC<{ text?: string }> = ({
  text = 'Loading...'
}) => (
  <div className="flex flex-col items-center justify-center gap-3 py-14 text-slate-500 dark:text-slate-400">
    <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
    <span className="text-sm font-medium">{text}</span>
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  maxWidth?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, maxWidth = 'max-w-2xl', children }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div
        className={`card flex max-h-[90vh] w-full flex-col overflow-hidden ${maxWidth}`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
            {title}
          </h3>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  variant?: 'primary' | 'danger' | 'success';
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  variant = 'primary',
  loading = false,
  onCancel,
  onConfirm
}) => {
  if (!open) return null;
  const btnClass =
    variant === 'danger'
      ? 'btn-danger'
      : variant === 'success'
        ? 'btn-success'
        : 'btn-primary';

  return (
    <Modal open={open} onClose={onCancel} title={title} maxWidth="max-w-md">
      <p className="text-sm text-slate-600 dark:text-slate-300">{description}</p>
      <div className="mt-6 flex justify-end gap-3">
        <button onClick={onCancel} className="btn-secondary" disabled={loading}>
          Cancel
        </button>
        <button onClick={onConfirm} className={btnClass} disabled={loading}>
          {loading ? 'Processing...' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
};

export const Pagination: React.FC<{
  page: number;
  pages: number;
  total: number;
  onPageChange: (nextPage: number) => void;
}> = ({ page, pages, total, onPageChange }) => {
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
      <span>
        Page {page} of {pages} ({total} total records)
      </span>
      <div className="flex items-center gap-2">
        <button
          className="btn-secondary px-2.5 py-1.5 text-xs"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="h-4 w-4" /> Prev
        </button>
        <button
          className="btn-secondary px-2.5 py-1.5 text-xs"
          disabled={page >= pages}
          onClick={() => onPageChange(page + 1)}
        >
          Next <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
