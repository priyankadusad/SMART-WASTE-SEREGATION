import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastItem {
  id: number;
  message: string;
  tone: 'success' | 'warning' | 'info';
}

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)]"
    >
      {toasts.map((toast) => {
        const icon =
          toast.tone === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#39FF88] shrink-0" aria-hidden="true" />
          ) : toast.tone === 'warning' ? (
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
          ) : (
            <Info className="w-4 h-4 text-[#00D9FF] shrink-0" aria-hidden="true" />
          );

        const borderClass =
          toast.tone === 'success'
            ? 'border-[#39FF88]/45'
            : toast.tone === 'warning'
            ? 'border-amber-400/45'
            : 'border-[#00D9FF]/45';

        return (
          <div
            key={toast.id}
            className={`view-transition rounded-xl bg-[#171D26]/95 backdrop-blur-md border ${borderClass} px-4 py-3 shadow-2xl flex items-center justify-between gap-3 text-xs text-[#E6EDF3]`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {icon}
              <span className="leading-snug">{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="p-1 rounded-md text-[#9BA7B4] hover:text-[#E6EDF3] shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
