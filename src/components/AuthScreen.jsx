import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import Logo from './Logo.jsx';
import { evaluatePasswordStrength } from '../utils/passwordGenerator.js';

const STRENGTH_COLORS = [
  'bg-zinc-800',
  'bg-rose-500/80',
  'bg-amber-400/80',
  'bg-sky-400/85',
  'bg-emerald-400/90',
];

export default function AuthScreen({ isFirstVisit, isCloudSynced = false, onCreateVault, onUnlockVault }) {
  const [masterPassword, setMasterPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isShaking, setIsShaking] = useState(false);
  const inputRef = useRef(null);
  const shakeTimerRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
    return () => {
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    };
  }, [isFirstVisit]);

  const strength = isFirstVisit ? evaluatePasswordStrength(masterPassword) : null;

  const triggerError = (message) => {
    setError(message);
    setIsShaking(false);
    requestAnimationFrame(() => {
      setIsShaking(true);
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = setTimeout(() => setIsShaking(false), 400);
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setError('');

    if (!masterPassword) {
      triggerError('Enter your Master Password.');
      return;
    }

    if (isFirstVisit) {
      if (masterPassword.length < 8) {
        triggerError('Use at least 8 characters for your Master Password.');
        return;
      }
      if (masterPassword !== confirmPassword) {
        triggerError('Passwords do not match.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      if (isFirstVisit) {
        await onCreateVault(masterPassword);
      } else {
        await onUnlockVault(masterPassword);
      }
      setMasterPassword('');
      setConfirmPassword('');
    } catch (err) {
      triggerError(err?.message || 'Unable to unlock vault.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-5 py-12">
      {/* Subtle ambient glow */}
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        aria-hidden="true"
      >
        <div className="absolute left-1/2 top-1/3 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-500/10 blur-[120px]" />
      </div>

      <div
        className={`glass-panel animate-fade-up w-full max-w-[400px] rounded-2xl p-8 ${
          isShaking ? 'animate-shake' : ''
        }`}
      >
        <div className="mb-7 flex flex-col items-center text-center">
          <div className="mb-4">
            <Logo size={48} />
          </div>
          <h1 className="text-[22px] font-semibold tracking-tight text-white">
            {isFirstVisit ? 'Create your vault' : "Unlock Nick's Vault"}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
            {isFirstVisit
              ? isCloudSynced
                ? 'Choose a Master Password to protect your encrypted vault across devices.'
                : 'Choose a Master Password to encrypt your credentials locally on this device.'
              : 'Enter your Master Password to decrypt your vault.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="master-password-input"
              className="mb-1.5 block text-xs font-medium text-zinc-400"
            >
              Master Password
            </label>
            <div className="relative">
              <input
                ref={inputRef}
                id="master-password-input"
                type={showPassword ? 'text' : 'password'}
                value={masterPassword}
                onChange={(e) => {
                  setMasterPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder={isFirstVisit ? 'Create a strong password' : 'Enter Master Password'}
                autoComplete={isFirstVisit ? 'new-password' : 'current-password'}
                disabled={isSubmitting}
                className="vault-input w-full rounded-xl px-3.5 py-2.5 pr-10 text-sm text-white placeholder:text-zinc-500 disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-zinc-500 transition-colors hover:bg-white/5 hover:text-zinc-200"
                aria-label={showPassword ? 'Hide Master Password' : 'Show Master Password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {isFirstVisit && masterPassword.length > 0 && (
              <div className="mt-2.5 flex items-center gap-2.5">
                <div className="flex flex-1 gap-1">
                  {[1, 2, 3, 4].map((level) => (
                    <div
                      key={level}
                      className={`h-1 flex-1 rounded-full transition-colors duration-200 ${
                        strength.score >= level
                          ? STRENGTH_COLORS[strength.score]
                          : 'bg-white/10'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-[11px] font-medium text-zinc-400">
                  {strength.label}
                </span>
              </div>
            )}
          </div>

          {isFirstVisit && (
            <div>
              <label
                htmlFor="confirm-master-password-input"
                className="mb-1.5 block text-xs font-medium text-zinc-400"
              >
                Confirm Master Password
              </label>
              <div className="relative">
                <input
                  id="confirm-master-password-input"
                  type={showConfirm ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Re-enter Master Password"
                  autoComplete="new-password"
                  disabled={isSubmitting}
                  className="vault-input w-full rounded-xl px-3.5 py-2.5 pr-10 text-sm text-white placeholder:text-zinc-500 disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-zinc-500 transition-colors hover:bg-white/5 hover:text-zinc-200"
                  aria-label={showConfirm ? 'Hide confirmed password' : 'Show confirmed password'}
                >
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="primary-btn mt-1 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{isFirstVisit ? 'Encrypting vault…' : 'Decrypting vault…'}</span>
              </>
            ) : (
              <>
                <span>{isFirstVisit ? 'Create Vault' : 'Unlock Vault'}</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-6 flex items-center justify-center gap-1.5 border-t border-white/[0.06] pt-5 text-[11px] text-zinc-500">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400/80" />
          <span>
            AES-256-GCM · PBKDF2-SHA256 · {isCloudSynced ? 'Encrypted sync' : 'Stored locally'}
          </span>
        </div>

        {isFirstVisit && (
          <p className="mt-3 text-center text-[11px] leading-relaxed text-zinc-500">
            Your Master Password is never saved and cannot be recovered if lost.
          </p>
        )}
      </div>
    </main>
  );
}
