import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, KeyRound, Loader2, X } from 'lucide-react';

export default function ReauthModal({
  websiteName,
  action = 'reveal',
  onVerify,
  onClose,
}) {
  const isEdit = action === 'edit';
  const [masterPassword, setMasterPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [isShaking, setIsShaking] = useState(false);
  const inputRef = useRef(null);
  const shakeTimerRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    };
  }, [onClose]);

  const triggerShake = () => {
    setIsShaking(false);
    requestAnimationFrame(() => {
      setIsShaking(true);
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = setTimeout(() => setIsShaking(false), 400);
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isVerifying) return;

    if (!masterPassword) {
      setError('Enter your Master Password.');
      triggerShake();
      return;
    }

    setIsVerifying(true);
    setError('');
    try {
      await onVerify(masterPassword);
      setMasterPassword('');
    } catch (err) {
      setError(err?.message || 'Incorrect Master Password.');
      triggerShake();
      setIsVerifying(false);
    }
  };

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 py-6 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reauth-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`glass-panel animate-modal-in w-full max-w-[380px] rounded-2xl p-6 ${
          isShaking ? 'animate-shake' : ''
        }`}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-indigo-400/20 bg-indigo-500/15 text-indigo-300">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="reauth-modal-title"
                className="text-base font-semibold tracking-tight text-white"
              >
                Verify identity
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400">
                {isEdit ? 'Edit credential for ' : 'Reveal password for '}
                <span className="text-zinc-200">{websiteName}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Close verification dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="reauth-master-password"
              className="mb-1.5 block text-xs font-medium text-zinc-400"
            >
              Master Password
            </label>
            <div className="relative">
              <input
                ref={inputRef}
                id="reauth-master-password"
                type={showPassword ? 'text' : 'password'}
                value={masterPassword}
                onChange={(e) => {
                  setMasterPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Enter Master Password"
                autoComplete="current-password"
                disabled={isVerifying}
                className="vault-input w-full rounded-xl px-3.5 py-2.5 pr-10 text-sm text-white placeholder:text-zinc-500 disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide Master Password' : 'Show Master Password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-zinc-500 transition-colors hover:bg-white/5 hover:text-zinc-200"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
            >
              {error}
            </p>
          )}

          <p className="text-[11px] text-zinc-500">
            {isEdit
              ? 'Enter your Master Password to unlock editing and viewing for this credential.'
              : 'For your security, the revealed password will hide automatically after 15 seconds.'}
          </p>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-medium text-zinc-300 transition-colors hover:bg-white/[0.08] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isVerifying}
              className="primary-btn flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium"
            >
              {isVerifying ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Verifying…</span>
                </>
              ) : (
                <span>{isEdit ? 'Continue to Edit' : 'Reveal Password'}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
