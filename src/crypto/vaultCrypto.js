/**
 * Vaultify Web Crypto Module
 *
 * Security properties:
 * - Key derivation: PBKDF2-HMAC-SHA-256 with >= 600,000 iterations.
 * - Encryption: AES-256-GCM with a unique random 96-bit (12-byte) IV per operation.
 * - Vault salt: unique random 256-bit (32-byte) salt generated on vault creation.
 * - Derived CryptoKey is non-extractable (extractable: false) and held in memory only.
 * - Never logs or persists the Master Password, raw key bytes, or plaintext payloads.
 */

export const PBKDF2_ITERATIONS = 600_000;
export const SALT_BYTE_LENGTH = 32;
export const IV_BYTE_LENGTH = 12;
export const VERIFIER_MAGIC = 'vaultify:v1:ok';

export class InvalidMasterPasswordError extends Error {
  constructor() {
    super('Incorrect Master Password.');
    this.name = 'InvalidMasterPasswordError';
  }
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function getSubtleCrypto() {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto API is unavailable. Use HTTPS or localhost.');
  }
  return subtle;
}

export function generateRandomBytes(length) {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

export function bytesToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return globalThis.btoa(binary);
}

export function base64ToBytes(base64) {
  const binary = globalThis.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function deriveEncryptionKey(masterPassword, saltBytes, iterations = PBKDF2_ITERATIONS) {
  if (typeof masterPassword !== 'string' || masterPassword.length === 0) {
    throw new InvalidMasterPasswordError();
  }
  if (iterations < PBKDF2_ITERATIONS) {
    throw new Error('Unsupported key derivation iteration count.');
  }

  const subtle = getSubtleCrypto();
  const keyMaterial = await subtle.importKey(
    'raw',
    textEncoder.encode(masterPassword),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    {
      name: 'AES-GCM',
      length: 256,
    },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptPayload(cryptoKey, payloadObject) {
  const subtle = getSubtleCrypto();
  const iv = generateRandomBytes(IV_BYTE_LENGTH);
  const plaintext = textEncoder.encode(JSON.stringify(payloadObject));

  const ciphertextBuffer = await subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
    },
    cryptoKey,
    plaintext
  );

  // Best-effort zeroing of encoded plaintext buffer
  plaintext.fill(0);

  return {
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(ciphertextBuffer)),
  };
}

export async function decryptPayload(cryptoKey, ivBase64, ciphertextBase64) {
  const subtle = getSubtleCrypto();
  const iv = base64ToBytes(ivBase64);
  const ciphertext = base64ToBytes(ciphertextBase64);

  const plaintextBuffer = await subtle.decrypt(
    {
      name: 'AES-GCM',
      iv,
    },
    cryptoKey,
    ciphertext
  );

  const plaintextBytes = new Uint8Array(plaintextBuffer);
  try {
    const jsonString = textDecoder.decode(plaintextBytes);
    return JSON.parse(jsonString);
  } finally {
    plaintextBytes.fill(0);
  }
}

export async function createVaultMeta(masterPassword) {
  const saltBytes = generateRandomBytes(SALT_BYTE_LENGTH);
  const key = await deriveEncryptionKey(masterPassword, saltBytes, PBKDF2_ITERATIONS);
  const now = Date.now();
  const verifier = await encryptPayload(key, {
    magic: VERIFIER_MAGIC,
    createdAt: now,
  });

  return {
    key,
    meta: {
      id: 'vault_meta',
      version: 1,
      algorithm: 'AES-256-GCM',
      kdf: 'PBKDF2-SHA-256',
      iterations: PBKDF2_ITERATIONS,
      salt: bytesToBase64(saltBytes),
      verifierIv: verifier.iv,
      verifierCiphertext: verifier.ciphertext,
      createdAt: now,
    },
  };
}

export async function unlockWithMasterPassword(masterPassword, meta) {
  if (!meta?.salt || !meta?.verifierIv || !meta?.verifierCiphertext) {
    throw new Error('Vault metadata is corrupted or missing.');
  }

  const saltBytes = base64ToBytes(meta.salt);
  const iterations = meta.iterations || PBKDF2_ITERATIONS;
  const key = await deriveEncryptionKey(masterPassword, saltBytes, iterations);

  try {
    const verifier = await decryptPayload(key, meta.verifierIv, meta.verifierCiphertext);
    if (verifier?.magic !== VERIFIER_MAGIC) {
      throw new InvalidMasterPasswordError();
    }
    return key;
  } catch {
    throw new InvalidMasterPasswordError();
  }
}

export async function encryptCredentialRecord(cryptoKey, credentialData, existingId = null) {
  const now = Date.now();
  const id = existingId || globalThis.crypto.randomUUID();
  const payload = {
    websiteName: credentialData.websiteName.trim(),
    websiteUrl: (credentialData.websiteUrl || '').trim(),
    username: (credentialData.username || '').trim(),
    password: credentialData.password,
    createdAt: credentialData.createdAt || now,
    updatedAt: now,
  };

  const encrypted = await encryptPayload(cryptoKey, payload);

  return {
    id,
    iv: encrypted.iv,
    ciphertext: encrypted.ciphertext,
    updatedAt: now,
  };
}

export async function decryptCredentialRecord(cryptoKey, record) {
  const payload = await decryptPayload(cryptoKey, record.iv, record.ciphertext);
  return {
    id: record.id,
    websiteName: payload.websiteName || '',
    websiteUrl: payload.websiteUrl || '',
    username: payload.username || '',
    password: payload.password ?? '',
    createdAt: payload.createdAt || record.updatedAt || Date.now(),
    updatedAt: payload.updatedAt || record.updatedAt || Date.now(),
  };
}

/**
 * Extracts only non-password metadata so plaintext passwords do not linger
 * in dashboard list state while idle.
 */
export function toCredentialSummary(decrypted) {
  return {
    id: decrypted.id,
    websiteName: decrypted.websiteName,
    websiteUrl: decrypted.websiteUrl,
    username: decrypted.username,
    createdAt: decrypted.createdAt,
    updatedAt: decrypted.updatedAt,
  };
}
