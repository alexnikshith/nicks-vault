import crypto from 'node:crypto';
import { get, put } from '@vercel/blob';

const VAULT_BLOB_PATH = 'vault-state.json';
const MAX_CREDENTIALS = 5000;
const MAX_FIELD_LEN = 20000;

function sendJson(res, status, payload) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.status(status).json(payload);
}

function isNonEmptyString(value, maxLen = MAX_FIELD_LEN) {
  return typeof value === 'string' && value.length > 0 && value.length <= maxLen;
}

function isValidMeta(meta) {
  if (!meta || typeof meta !== 'object') return false;
  return (
    typeof meta.iterations === 'number' &&
    meta.iterations >= 600_000 &&
    isNonEmptyString(meta.salt, 256) &&
    isNonEmptyString(meta.authSalt, 256) &&
    isNonEmptyString(meta.verifierIv, 128) &&
    isNonEmptyString(meta.verifierCiphertext, 2048) &&
    isNonEmptyString(meta.writeTokenDigest, 128)
  );
}

function sanitizeCredential(record) {
  if (!record || typeof record !== 'object') return null;
  if (
    !isNonEmptyString(record.id, 128) ||
    !isNonEmptyString(record.iv, 128) ||
    !isNonEmptyString(record.ciphertext, MAX_FIELD_LEN)
  ) {
    return null;
  }
  const updatedAt =
    typeof record.updatedAt === 'number' && Number.isFinite(record.updatedAt)
      ? record.updatedAt
      : Date.now();
  return {
    id: record.id,
    iv: record.iv,
    ciphertext: record.ciphertext,
    updatedAt,
  };
}

function sanitizePublicMeta(meta) {
  if (!meta) return null;
  const { writeTokenDigest: _hidden, ...publicMeta } = meta;
  return publicMeta;
}

function verifyWriteAuth(req, expectedDigestBase64) {
  if (!isNonEmptyString(expectedDigestBase64, 128)) return false;
  const token = req.headers['x-vault-auth'];
  if (!isNonEmptyString(token, 256)) return false;

  try {
    const tokenBytes = Buffer.from(token, 'base64');
    if (tokenBytes.length !== 32) return false;
    const actualDigest = crypto.createHash('sha256').update(tokenBytes).digest();
    const expectedDigest = Buffer.from(expectedDigestBase64, 'base64');
    if (actualDigest.length !== expectedDigest.length) return false;
    return crypto.timingSafeEqual(actualDigest, expectedDigest);
  } catch {
    return false;
  }
}

async function parseBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    return req.body.trim() ? JSON.parse(req.body) : {};
  }

  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? JSON.parse(raw) : {};
}

async function readVaultState() {
  const result = await get(VAULT_BLOB_PATH, {
    access: 'private',
    useCache: false,
  });
  if (!result || result.statusCode !== 200 || !result.stream) {
    return null;
  }
  const text = await new Response(result.stream).text();
  if (!text) return null;
  return JSON.parse(text);
}

async function writeVaultState(state) {
  await put(VAULT_BLOB_PATH, JSON.stringify(state), {
    access: 'private',
    allowOverwrite: true,
    addRandomSuffix: false,
    contentType: 'application/json',
  });
}

export default async function handler(req, res) {
  const method = (req.method || 'GET').toUpperCase();

  try {
    if (method === 'GET') {
      const state = await readVaultState();
      if (!state?.meta) {
        return sendJson(res, 200, {
          initialized: false,
          meta: null,
          credentials: [],
        });
      }

      return sendJson(res, 200, {
        initialized: true,
        meta: sanitizePublicMeta(state.meta),
        credentials: Array.isArray(state.credentials) ? state.credentials : [],
        updatedAt: state.updatedAt || null,
      });
    }

    if (method === 'POST') {
      const existing = await readVaultState();
      if (existing?.meta) {
        return sendJson(res, 409, {
          error: 'Vault is already initialized.',
        });
      }

      const body = await parseBody(req);
      if (!isValidMeta(body?.meta)) {
        return sendJson(res, 400, { error: 'Invalid vault metadata.' });
      }

      const incoming = Array.isArray(body.credentials) ? body.credentials : [];
      if (incoming.length > MAX_CREDENTIALS) {
        return sendJson(res, 400, { error: 'Too many credential records.' });
      }

      const credentials = [];
      for (const item of incoming) {
        const clean = sanitizeCredential(item);
        if (!clean) {
          return sendJson(res, 400, { error: 'Invalid encrypted credential payload.' });
        }
        credentials.push(clean);
      }

      const now = Date.now();
      const nextState = {
        version: 2,
        meta: {
          id: 'vault_meta',
          version: 2,
          algorithm: 'AES-256-GCM',
          kdf: 'PBKDF2-SHA-256',
          iterations: body.meta.iterations,
          salt: body.meta.salt,
          authSalt: body.meta.authSalt,
          verifierIv: body.meta.verifierIv,
          verifierCiphertext: body.meta.verifierCiphertext,
          writeTokenDigest: body.meta.writeTokenDigest,
          createdAt: typeof body.meta.createdAt === 'number' ? body.meta.createdAt : now,
        },
        credentials,
        updatedAt: now,
      };

      await writeVaultState(nextState);

      return sendJson(res, 201, {
        ok: true,
        meta: sanitizePublicMeta(nextState.meta),
        credentials: nextState.credentials,
      });
    }

    if (method === 'PUT') {
      const state = await readVaultState();
      if (!state?.meta) {
        return sendJson(res, 404, { error: 'Vault not initialized.' });
      }

      if (!verifyWriteAuth(req, state.meta.writeTokenDigest)) {
        return sendJson(res, 401, { error: 'Unauthorized.' });
      }

      const body = await parseBody(req);
      const updates = Array.isArray(body?.credentials) ? body.credentials : [];
      if (updates.length === 0 || updates.length > MAX_CREDENTIALS) {
        return sendJson(res, 400, { error: 'Provide encrypted credentials to save.' });
      }

      const byId = new Map();
      for (const current of Array.isArray(state.credentials) ? state.credentials : []) {
        byId.set(current.id, current);
      }

      for (const item of updates) {
        const clean = sanitizeCredential(item);
        if (!clean) {
          return sendJson(res, 400, { error: 'Invalid encrypted credential payload.' });
        }
        const prev = byId.get(clean.id);
        if (!prev || clean.updatedAt >= (prev.updatedAt || 0)) {
          byId.set(clean.id, clean);
        }
      }

      if (byId.size > MAX_CREDENTIALS) {
        return sendJson(res, 400, { error: 'Vault entry limit exceeded.' });
      }

      const nextState = {
        ...state,
        credentials: Array.from(byId.values()),
        updatedAt: Date.now(),
      };

      await writeVaultState(nextState);
      return sendJson(res, 200, {
        ok: true,
        count: nextState.credentials.length,
        updatedAt: nextState.updatedAt,
      });
    }

    if (method === 'DELETE') {
      const state = await readVaultState();
      if (!state?.meta) {
        return sendJson(res, 404, { error: 'Vault not initialized.' });
      }

      if (!verifyWriteAuth(req, state.meta.writeTokenDigest)) {
        return sendJson(res, 401, { error: 'Unauthorized.' });
      }

      const url = new URL(req.url || '/', 'http://localhost');
      const id = req.query?.id || url.searchParams.get('id');
      if (!isNonEmptyString(id, 128)) {
        return sendJson(res, 400, { error: 'Credential ID is required.' });
      }

      const currentList = Array.isArray(state.credentials) ? state.credentials : [];
      const nextList = currentList.filter((item) => item.id !== id);

      const nextState = {
        ...state,
        credentials: nextList,
        updatedAt: Date.now(),
      };

      await writeVaultState(nextState);
      return sendJson(res, 200, {
        ok: true,
        deleted: currentList.length - nextList.length,
        updatedAt: nextState.updatedAt,
      });
    }

    res.setHeader('Allow', 'GET, POST, PUT, DELETE');
    return sendJson(res, 405, { error: 'Method not allowed.' });
  } catch {
    return sendJson(res, 500, { error: 'Unable to access encrypted vault storage.' });
  }
}
