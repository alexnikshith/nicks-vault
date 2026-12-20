/**
 * Zero-Knowledge Cloud Sync Client for Vaultify (`/api/vault`).
 *
 * Sends and receives ONLY AES-256-GCM encrypted records and public salt/verifier metadata.
 * Write operations include `X-Vault-Auth` (domain-separated PBKDF2 token, never the Master Password).
 */

const API_PATH = '/api/vault';

async function parseJsonSafe(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function fetchCloudVaultState() {
  try {
    const response = await fetch(API_PATH, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      return { available: false, initialized: false, meta: null, credentials: [] };
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { available: false, initialized: false, meta: null, credentials: [] };
    }

    const data = await parseJsonSafe(response);
    if (!data || typeof data.initialized !== 'boolean') {
      return { available: false, initialized: false, meta: null, credentials: [] };
    }

    return {
      available: true,
      initialized: data.initialized,
      meta: data.meta || null,
      credentials: Array.isArray(data.credentials) ? data.credentials : [],
    };
  } catch {
    return { available: false, initialized: false, meta: null, credentials: [] };
  }
}

export async function initializeCloudVault(meta, credentials = []) {
  const response = await fetch(API_PATH, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ meta, credentials }),
  });

  const data = await parseJsonSafe(response);
  if (!response.ok) {
    throw new Error(data?.error || 'Failed to initialize synced vault.');
  }
  return data;
}

export async function upsertCloudCredentials(encryptedRecords, writeToken) {
  const response = await fetch(API_PATH, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-Vault-Auth': writeToken || '',
    },
    body: JSON.stringify({ credentials: encryptedRecords }),
  });

  const data = await parseJsonSafe(response);
  if (!response.ok) {
    throw new Error(data?.error || 'Failed to save encrypted credentials.');
  }
  return data;
}

export async function deleteCloudCredential(id, writeToken) {
  const response = await fetch(`${API_PATH}?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: {
      Accept: 'application/json',
      'X-Vault-Auth': writeToken || '',
    },
  });

  const data = await parseJsonSafe(response);
  if (!response.ok) {
    throw new Error(data?.error || 'Failed to delete credential.');
  }
  return data;
}
