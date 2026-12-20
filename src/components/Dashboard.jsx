import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import Logo from './Logo.jsx';
import {
  getDomainLabel,
  getInitials,
  getMonogramStyle,
  getSafeHref,
} from '../utils/url.js';

export default function Dashboard({
  credentials,
  searchQuery,
  onSearchChange,
  revealedState,
  copiedId,
  isCloudSynced = false,
  onAddClick,
  onImportClick,
  onLockVault,
  onRequestReveal,
  onHideReveal,
  onCopyPassword,
  onEditClick,
  onDeleteClick,
}) {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filtered = normalizedQuery
    ? credentials.filter((item) => {
        const name = item.websiteName.toLowerCase();
        const url = (item.websiteUrl || '').toLowerCase();
        const user = (item.username || '').toLowerCase();
        return (
          name.includes(normalizedQuery) ||
          url.includes(normalizedQuery) ||
          user.includes(normalizedQuery)
        );
      })
    : credentials;

  return (
    <div className="min-h-screen">
      {/* Sticky Minimal Header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#09090b]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Logo size={34} />
            <div className="flex items-baseline gap-2.5">
              <span className="text-[15px] font-semibold tracking-tight text-white">
                Nick&apos;s Vault
              </span>
              <span className="hidden rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-zinc-400 sm:inline-flex">
                {credentials.length} {credentials.length === 1 ? 'item' : 'items'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onImportClick}
              title="Bulk import list"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.09] bg-white/[0.03] px-3 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-white/15 hover:bg-white/[0.07] hover:text-white"
            >
              <Upload className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Import</span>
            </button>

            <button
              type="button"
              onClick={onAddClick}
              className="primary-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>Add Password</span>
            </button>

            <button
              type="button"
              onClick={onLockVault}
              title="Lock Vault"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.09] bg-white/[0.03] px-3 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-white/15 hover:bg-white/[0.07] hover:text-white"
            >
              <Lock className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Lock Vault</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-4xl px-4 pb-20 pt-8 sm:px-6">
        {/* Search bar */}
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              role="searchbox"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search websites, domains, or usernames…"
              aria-label="Search saved credentials"
              autoComplete="off"
              spellCheck={false}
              className="vault-input w-full rounded-xl py-2.5 pl-10 pr-9 text-sm text-white placeholder:text-zinc-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-zinc-500 transition-colors hover:bg-white/5 hover:text-zinc-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Empty Vault State */}
        {credentials.length === 0 ? (
          <div className="glass-panel animate-fade-up flex flex-col items-center justify-center rounded-2xl px-6 py-20 text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-zinc-400">
              <Lock className="h-5 w-5" />
            </div>
            <h2 className="text-base font-semibold text-white">Your vault is empty</h2>
            <p className="mt-1.5 max-w-xs text-sm text-zinc-400">
              Add your first password or import a list. Everything is encrypted locally with AES-256-GCM.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onAddClick}
                className="primary-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium"
              >
                <Plus className="h-4 w-4" />
                <span>Add Password</span>
              </button>
              <button
                type="button"
                onClick={onImportClick}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-medium text-zinc-300 transition-colors hover:bg-white/[0.08] hover:text-white"
              >
                <Upload className="h-4 w-4" />
                <span>Bulk Import</span>
              </button>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="glass-panel animate-fade-in flex flex-col items-center justify-center rounded-2xl px-6 py-16 text-center">
            <p className="text-sm font-medium text-zinc-200">
              No results for &ldquo;{searchQuery}&rdquo;
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Try searching by website name, domain, or username.
            </p>
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="mt-4 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:bg-white/[0.08] hover:text-white"
            >
              Clear search
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((item) => {
              const safeHref = getSafeHref(item.websiteUrl);
              const domainLabel = getDomainLabel(item.websiteUrl);
              const isRevealed = revealedState?.id === item.id;
              const isCopied = copiedId === item.id;
              const monogramStyle = getMonogramStyle(item.websiteName);

              return (
                <article
                  key={item.id}
                  className="credential-card animate-fade-up group relative overflow-hidden rounded-2xl px-4 py-3.5 sm:px-5"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    {/* Left: Identity */}
                    <div className="flex min-w-0 flex-1 items-center gap-3.5">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-gradient-to-br text-xs font-semibold tracking-tight ${monogramStyle}`}
                        aria-hidden="true"
                      >
                        {getInitials(item.websiteName)}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate text-sm font-medium text-white">
                            {item.websiteName}
                          </h3>
                          {safeHref && domainLabel && (
                            <a
                              href={safeHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-white/[0.06] bg-white/[0.03] px-1.5 py-0.5 text-[11px] text-zinc-400 transition-colors hover:border-indigo-400/30 hover:text-indigo-200"
                            >
                              <span className="max-w-[140px] truncate">{domainLabel}</span>
                              <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-zinc-400">
                          {item.username || 'No username'}
                        </p>
                      </div>
                    </div>

                    {/* Right: Password + Controls */}
                    <div className="flex items-center justify-between gap-2 border-t border-white/[0.05] pt-2.5 sm:justify-end sm:border-t-0 sm:pt-0">
                      <div className="flex min-w-0 items-center gap-2 rounded-xl border border-white/[0.06] bg-black/30 px-3 py-1.5">
                        <span
                          className={`truncate font-mono text-xs tracking-wider ${
                            isRevealed ? 'select-all text-indigo-100' : 'text-zinc-500'
                          }`}
                        >
                          {isRevealed ? revealedState.password : '••••••••••••'}
                        </span>
                        {isRevealed && (
                          <span className="shrink-0 rounded bg-indigo-500/20 px-1.5 py-0.5 font-mono text-[10px] font-medium text-indigo-200">
                            {revealedState.secondsLeft}s
                          </span>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => (isRevealed ? onHideReveal() : onRequestReveal(item))}
                          title={isRevealed ? 'Hide password' : 'Reveal password'}
                          aria-label={
                            isRevealed
                              ? `Hide password for ${item.websiteName}`
                              : `Reveal password for ${item.websiteName}`
                          }
                          className="rounded-lg p-2 text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-white"
                        >
                          {isRevealed ? (
                            <EyeOff className="h-4 w-4 text-indigo-300" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => onCopyPassword(item)}
                          title="Copy password"
                          aria-label={`Copy password for ${item.websiteName}`}
                          className="rounded-lg p-2 text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-white"
                        >
                          {isCopied ? (
                            <Check className="h-4 w-4 text-emerald-400" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => onEditClick(item)}
                          title="Edit credential"
                          aria-label={`Edit ${item.websiteName}`}
                          className="rounded-lg p-2 text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-white"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteClick(item)}
                          title="Delete credential"
                          aria-label={`Delete ${item.websiteName}`}
                          className="rounded-lg p-2 text-zinc-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* 15-second auto-hide countdown bar */}
                  {isRevealed && (
                    <div
                      className="absolute bottom-0 left-0 right-0 h-[2px] bg-white/[0.04]"
                      aria-hidden="true"
                    >
                      <div
                        className="h-full bg-gradient-to-r from-indigo-400 to-violet-400 transition-[width] duration-1000 ease-linear"
                        style={{
                          width: `${Math.max(0, (revealedState.secondsLeft / 15) * 100)}%`,
                        }}
                      />
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {/* Minimal footer status */}
        <footer className="mt-12 flex items-center justify-center text-[11px] text-zinc-600">
          <span>
            {isCloudSynced
              ? 'Zero-knowledge encrypted sync · AES-256-GCM · Auto-locks after 5 min'
              : 'Encrypted locally with AES-256-GCM · Auto-locks after 5 min of inactivity'}
          </span>
        </footer>
      </main>
    </div>
  );
}
