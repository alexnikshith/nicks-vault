import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Upload, X } from 'lucide-react';
import { parseBulkCredentials } from '../utils/parseBulkList.js';

export default function BulkImportModal({ onImport, onClose }) {
  const [rawText, setRawText] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [error, setError] = useState('');
  const textareaRef = useRef(null);

  useEffect(() => {
    textareaRef.current?.focus();
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const parsedEntries = useMemo(() => parseBulkCredentials(rawText), [rawText]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isImporting || parsedEntries.length === 0) return;

    setIsImporting(true);
    setError('');
    try {
      await onImport(parsedEntries);
      setRawText('');
    } catch (err) {
      setError(err?.message || 'Failed to import credentials.');
      setIsImporting(false);
    }
  };

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 py-6 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-import-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass-panel animate-modal-in w-full max-w-[480px] rounded-2xl p-6">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2
              id="bulk-import-title"
              className="text-lg font-semibold tracking-tight text-white"
            >
              Bulk Import
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Paste one entry per line. Each item is encrypted immediately on your device.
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs text-zinc-400">
              <label htmlFor="bulk-import-textarea" className="font-medium">
                Credentials List
              </label>
              <span className="text-[11px] text-zinc-500">
                {parsedEntries.length > 0
                  ? `${parsedEntries.length} ${parsedEntries.length === 1 ? 'entry' : 'entries'} ready`
                  : 'name: password'}
              </span>
            </div>
            <textarea
              ref={textareaRef}
              id="bulk-import-textarea"
              rows={8}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                if (error) setError('');
              }}
              placeholder={
                'github: your-password\noutlook: your-password\nGitHub | github.com | you@mail.com | password'
              }
              autoComplete="off"
              spellCheck={false}
              className="vault-input w-full resize-none rounded-xl px-3.5 py-3 font-mono text-xs leading-relaxed text-zinc-100 placeholder:text-zinc-600"
            />
            <p className="mt-1.5 text-[11px] text-zinc-500">
              Supports <code className="text-zinc-400">name: password</code> or{' '}
              <code className="text-zinc-400">name | domain | user | password</code>.
            </p>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
            >
              {error}
            </p>
          )}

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
              disabled={isImporting || parsedEntries.length === 0}
              className="primary-btn flex items-center gap-2 rounded-xl px-5 py-2 text-sm font-medium"
            >
              {isImporting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Encrypting…</span>
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  <span>
                    Encrypt &amp; Import
                    {parsedEntries.length > 0 ? ` (${parsedEntries.length})` : ''}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
