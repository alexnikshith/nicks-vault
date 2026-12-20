/**
 * Vaultify IndexedDB Storage Layer
 *
 * Stores ONLY:
 * - `meta`: random salt, iteration count, and AES-GCM encrypted verifier blob.
 * - `credentials`: `{ id, iv, ciphertext, updatedAt }` records.
 *
 * Never uses localStorage or sessionStorage.
 */

const DB_NAME = 'vaultify_db';
const DB_VERSION = 1;
const META_STORE = 'meta';
const CREDENTIALS_STORE = 'credentials';
const VAULT_META_ID = 'vault_meta';

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }

    const request = globalThis.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(CREDENTIALS_STORE)) {
        db.createObjectStore(CREDENTIALS_STORE, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open vault database.'));
  });
}

function runTransaction(storeName, mode, operation) {
  return openDatabase().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);

        let result;
        let hasRequest = false;

        try {
          const maybeRequest = operation(store, tx);
          if (maybeRequest && typeof maybeRequest === 'object' && 'onsuccess' in maybeRequest) {
            hasRequest = true;
            maybeRequest.onsuccess = () => {
              result = maybeRequest.result;
            };
            maybeRequest.onerror = () => {
              reject(maybeRequest.error || new Error('Database request failed.'));
            };
          }
        } catch (err) {
          db.close();
          reject(err);
          return;
        }

        tx.oncomplete = () => {
          db.close();
          resolve(hasRequest ? result : undefined);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error || new Error('Database transaction failed.'));
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error || new Error('Database transaction aborted.'));
        };
      })
  );
}

export async function getVaultMeta() {
  const meta = await runTransaction(META_STORE, 'readonly', (store) => store.get(VAULT_META_ID));
  return meta || null;
}

export async function saveVaultMeta(meta) {
  await runTransaction(META_STORE, 'readwrite', (store) =>
    store.put({ ...meta, id: VAULT_META_ID })
  );
}

export async function getAllEncryptedCredentials() {
  const items = await runTransaction(CREDENTIALS_STORE, 'readonly', (store) => store.getAll());
  return Array.isArray(items) ? items : [];
}

export async function getEncryptedCredential(id) {
  const item = await runTransaction(CREDENTIALS_STORE, 'readonly', (store) => store.get(id));
  return item || null;
}

export async function saveEncryptedCredential(record) {
  await runTransaction(CREDENTIALS_STORE, 'readwrite', (store) => store.put(record));
}

export async function bulkSaveEncryptedCredentials(records) {
  await runTransaction(CREDENTIALS_STORE, 'readwrite', (store) => {
    for (const record of records) {
      store.put(record);
    }
  });
}

export async function deleteEncryptedCredential(id) {
  await runTransaction(CREDENTIALS_STORE, 'readwrite', (store) => store.delete(id));
}
