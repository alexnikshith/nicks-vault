/**
 * Parses lines formatted as `name: password` or `name | username | password`.
 * Splits on the first colon for `name: password` so colons inside passwords are preserved.
 */
export function parseBulkCredentials(rawText) {
  if (!rawText || typeof rawText !== 'string') return [];

  const entries = [];
  const lines = rawText.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Optional pipe format: Website Name | Website URL | Username | Password
    if (line.includes('|')) {
      const parts = line.split('|').map((p) => p.trim());
      if (parts.length >= 2) {
        const websiteName = parts[0];
        const password = parts[parts.length - 1];
        let websiteUrl = '';
        let username = '';

        if (parts.length === 3) {
          username = parts[1];
        } else if (parts.length >= 4) {
          websiteUrl = parts[1];
          username = parts[2];
        }

        if (websiteName && password) {
          entries.push({ websiteName, websiteUrl, username, password });
          continue;
        }
      }
    }

    const colonIndex = line.indexOf(':');
    if (colonIndex <= 0) continue;

    const label = line.slice(0, colonIndex).trim();
    const password = line.slice(colonIndex + 1).trim();

    if (!label || !password) continue;

    // If the label looks like an email address, store it as both name and username
    const looksLikeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(label);

    entries.push({
      websiteName: label,
      websiteUrl: '',
      username: looksLikeEmail ? label : '',
      password,
    });
  }

  return entries;
}
