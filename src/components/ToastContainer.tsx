import React from 'react';
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { useProject } from '../hooks/useProject';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useProject();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 end-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((toast) => {
        const Icon =
          toast.type === 'warning' || toast.type === 'error'
            ? AlertTriangle
            : toast.type === 'info'
            ? Info
            : CheckCircle2;
        const borderStyle =
          toast.type === 'error'
            ? 'border-red-300 dark:border-red-800 text-red-800 dark:text-red-200'
            : toast.type === 'warning'
            ? 'border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-200'
            : 'border-emerald-300 dark:border-emerald-800 text-slate-900 dark:text-slate-100';

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-center justify-between gap-3 rounded-xl border bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-4 py-3 shadow-lg text-sm transition-all ${borderStyle}`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Icon className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span className="truncate font-medium">{toast.message}</span>
            </div>
            <button
              onClick={() => dismissToast(toast.id)}
              className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              aria-label="Dismiss"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
