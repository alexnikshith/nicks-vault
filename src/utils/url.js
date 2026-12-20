const MONOGRAM_GRADIENTS = [
  'from-indigo-500/25 to-blue-500/15 text-indigo-200 border-indigo-400/20',
  'from-violet-500/25 to-fuchsia-500/15 text-violet-200 border-violet-400/20',
  'from-emerald-500/25 to-teal-500/15 text-emerald-200 border-emerald-400/20',
  'from-sky-500/25 to-cyan-500/15 text-sky-200 border-sky-400/20',
  'from-amber-500/25 to-orange-500/15 text-amber-200 border-amber-400/20',
  'from-rose-500/25 to-pink-500/15 text-rose-200 border-rose-400/20',
];

export function getSafeHref(rawUrl) {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;

  const candidate = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

export function getDomainLabel(rawUrl) {
  const href = getSafeHref(rawUrl);
  if (!href) return '';

  try {
    const parsed = new URL(href);
    return parsed.hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

export function getInitials(name) {
  const cleaned = (name || '').trim();
  if (!cleaned) return '?';

  const parts = cleaned.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export function getMonogramStyle(name) {
  const text = (name || '').toLowerCase();
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  }
  return MONOGRAM_GRADIENTS[hash % MONOGRAM_GRADIENTS.length];
}
