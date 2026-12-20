import { Check, Info, AlertCircle } from 'lucide-react';

export default function Toast({ toast }) {
  if (!toast) return null;

  const isError = toast.type === 'error';
  const isInfo = toast.type === 'info';

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-toast-in fixed bottom-6 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/12 bg-zinc-900/95 px-4 py-2 text-xs font-medium text-zinc-100 shadow-[0_14px_38px_-10px_rgba(0,0,0,0.85)] backdrop-blur-xl"
    >
      {isError ? (
        <AlertCircle className="h-3.5 w-3.5 text-rose-400" />
      ) : isInfo ? (
        <Info className="h-3.5 w-3.5 text-indigo-300" />
      ) : (
        <Check className="h-3.5 w-3.5 text-emerald-400" />
      )}
      <span>{toast.message}</span>
    </div>
  );
}
