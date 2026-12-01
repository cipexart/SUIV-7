import React, { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { useI18n } from '../hooks/useI18n';

interface ConfirmDeleteButtonProps {
  onConfirm: () => void;
  title?: string;
  className?: string;
}

export const ConfirmDeleteButton: React.FC<ConfirmDeleteButtonProps> = ({
  onConfirm,
  title,
  className = '',
}) => {
  const { t } = useI18n();
  const [confirming, setConfirming] = useState(false);

  if (confirming) {
    return (
      <span className="inline-flex items-center gap-1 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-lg px-1.5 py-0.5 text-[11px] shrink-0">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onConfirm();
            setConfirming(false);
          }}
          className="font-bold text-red-700 dark:text-red-300 hover:underline whitespace-nowrap"
        >
          {t.app.confirmDelete}
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setConfirming(false);
          }}
          className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 p-0.5"
          aria-label={t.app.cancel}
        >
          <X className="h-3 w-3" />
        </button>
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        setConfirming(true);
      }}
      title={title || t.app.delete}
      className={`p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors ${className}`}
      aria-label={title || t.app.delete}
    >
      <Trash2 className="h-3.5 w-3.5" />
    </button>
  );
};
