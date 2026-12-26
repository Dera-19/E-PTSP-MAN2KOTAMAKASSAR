import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { ToastItem } from '../types';

interface Props {
  toasts: ToastItem[];
  onClose: (id: string) => void;
}

export function ToastContainer({ toasts, onClose }: Props) {
  if (toasts.length === 0) return null;

  const styleMap = {
    success: {
      cls: 'bg-emerald-700 border-emerald-800 text-white',
      Icon: CheckCircle2,
    },
    error: {
      cls: 'bg-rose-700 border-rose-800 text-white',
      Icon: XCircle,
    },
    warning: {
      cls: 'bg-amber-600 border-amber-700 text-white',
      Icon: AlertTriangle,
    },
    info: {
      cls: 'bg-teal-700 border-teal-800 text-white',
      Icon: Info,
    },
  };

  return (
    <div
      aria-live="polite"
      className="fixed top-5 left-1/2 -translate-x-1/2 z-[120] flex flex-col gap-2.5 w-[92%] max-w-md pointer-events-none"
    >
      {toasts.map((t) => {
        const { cls, Icon } = styleMap[t.type];
        return (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-2xl border shadow-lg text-sm font-medium ${cls}`}
          >
            <Icon className="w-5 h-5 shrink-0" />
            <span className="flex-1 leading-snug">{t.message}</span>
            <button
              type="button"
              onClick={() => onClose(t.id)}
              aria-label="Tutup notifikasi"
              className="p-1 rounded-lg hover:bg-white/15 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
