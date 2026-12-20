import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, RefreshCw, X } from 'lucide-react';
import { generateStrongPassword } from '../utils/passwordGenerator.js';

export default function CredentialModal({
  mode = 'add',
  initialData = null,
  onSave,
  onClose,
}) {
  const isEdit = mode === 'edit';
  const [websiteName, setWebsiteName] = useState(initialData?.websiteName || '');
  const [websiteUrl, setWebsiteUrl] = useState(initialData?.websiteUrl || '');
  const [username, setUsername] = useState(initialData?.username || '');
  const [password, setPassword] = useState(initialData?.password || '');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const nameRef = useRef(null);

  useEffect(() => {
    nameRef.current?.focus();
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleGenerate = () => {
    setPassword(generateStrongPassword(20));
    setShowPassword(true);
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSaving) return;

    if (!websiteName.trim()) {
      setError('Website name is required.');
      return;
    }
    if (!password) {
      setError('Password is required.');
      return;
    }

    setIsSaving(true);
    setError('');
    try {
      await onSave({
        id: initialData?.id || null,
        createdAt: initialData?.createdAt || null,
        websiteName: websiteName.trim(),
        websiteUrl: websiteUrl.trim(),
        username: username.trim(),
        password,
      });
    } catch (err) {
      setError(err?.message || 'Failed to save credential.');
      setIsSaving(false);
    }
  };

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 py-6 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="credential-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass-panel animate-modal-in w-full max-w-[440px] rounded-2xl p-6">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2
              id="credential-modal-title"
              className="text-lg font-semibold tracking-tight text-white"
            >
              {isEdit ? 'Edit Credential' : 'Add Password'}
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Encrypted with AES-256-GCM before saving locally.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="cred-website-name"
              className="mb-1.5 block text-xs font-medium text-zinc-400"
            >
              Website Name
            </label>
            <input
              ref={nameRef}
              id="cred-website-name"
              type="text"
              value={websiteName}
              onChange={(e) => {
                setWebsiteName(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g. GitHub, Outlook, College Wi-Fi"
              autoComplete="off"
              className="vault-input w-full rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500"
            />
          </div>

          <div>
            <label
              htmlFor="cred-website-url"
              className="mb-1.5 flex items-center justify-between text-xs font-medium text-zinc-400"
            >
              <span>Website URL / Domain</span>
              <span className="font-normal text-zinc-500">Optional</span>
            </label>
            <input
              id="cred-website-url"
              type="text"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              placeholder="e.g. github.com"
              autoComplete="off"
              className="vault-input w-full rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500"
            />
          </div>

          <div>
            <label
              htmlFor="cred-username"
              className="mb-1.5 flex items-center justify-between text-xs font-medium text-zinc-400"
            >
              <span>Username / Email</span>
              <span className="font-normal text-zinc-500">Optional</span>
            </label>
            <input
              id="cred-username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. you@example.com"
              autoComplete="off"
              className="vault-input w-full rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500"
            />
          </div>

          <div>
            <label
              htmlFor="cred-password"
              className="mb-1.5 block text-xs font-medium text-zinc-400"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="cred-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Enter password or PIN"
                autoComplete="new-password"
                className="vault-input w-full rounded-xl px-3.5 py-2.5 pr-20 font-mono text-sm text-white placeholder:font-sans placeholder:text-zinc-500"
              />
              <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
                <button
                  type="button"
                  onClick={handleGenerate}
                  title="Generate strong password"
                  aria-label="Generate strong password"
                  className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-white/5 hover:text-indigo-300"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-white/5 hover:text-zinc-200"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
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

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-medium text-zinc-300 transition-colors hover:bg-white/[0.08] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="primary-btn rounded-xl px-5 py-2 text-sm font-medium"
            >
              {isSaving ? 'Saving…' : isEdit ? 'Save Changes' : 'Save Password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
