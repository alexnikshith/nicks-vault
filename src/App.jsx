import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createVaultMeta,
  decryptCredentialRecord,
  encryptCredentialRecord,
  toCredentialSummary,
  unlockWithMasterPassword,
} from './crypto/vaultCrypto.js';
import {
  bulkSaveEncryptedCredentials,
  deleteEncryptedCredential,
  getAllEncryptedCredentials,
  getEncryptedCredential,
  getVaultMeta,
  saveEncryptedCredential,
  saveVaultMeta,
} from './storage/vaultDb.js';
import AuthScreen from './components/AuthScreen.jsx';
import Dashboard from './components/Dashboard.jsx';
import CredentialModal from './components/CredentialModal.jsx';
import BulkImportModal from './components/BulkImportModal.jsx';
import ReauthModal from './components/ReauthModal.jsx';
import ConfirmDeleteModal from './components/ConfirmDeleteModal.jsx';
import Toast from './components/Toast.jsx';
import Logo from './components/Logo.jsx';

const AUTO_LOCK_MS = 5 * 60 * 1000; // 5 minutes
const REVEAL_DURATION_MS = 15 * 1000; // 15 seconds

async function copyTextToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  // Fallback for restricted contexts without async clipboard API
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(textarea);
  if (!ok) {
    throw new Error('Clipboard access denied.');
  }
}

export default function App() {
  const [isInitializing, setIsInitializing] = useState(true);
  const [initError, setInitError] = useState('');
  const [vaultMeta, setVaultMeta] = useState(null);
  const [isUnlocked, setIsUnlocked] = useState(false);

  // Stores decrypted metadata ONLY (never plaintext passwords)
  const [credentials, setCredentials] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');

  // Currently revealed single password: { id, password, expiresAt, secondsLeft }
  const [revealedState, setRevealedState] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  // Modal states
  const [credentialModal, setCredentialModal] = useState(null); // { mode: 'add' | 'edit', initialData }
  const [showImportModal, setShowImportModal] = useState(false);
  const [reauthTarget, setReauthTarget] = useState(null); // credential summary
  const [deleteTarget, setDeleteTarget] = useState(null); // credential summary

  const [toast, setToast] = useState(null);

  // In-memory encryption key (never persisted, never stored in React state)
  const cryptoKeyRef = useRef(null);
  const toastTimerRef = useRef(null);
  const copyTimerRef = useRef(null);
  const autoLockTimerRef = useRef(null);
  const revealIntervalRef = useRef(null);

  const showToast = useCallback((message, type = 'success') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, type, key: Date.now() });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 2800);
  }, []);

  const clearReveal = useCallback(() => {
    if (revealIntervalRef.current) {
      clearInterval(revealIntervalRef.current);
      revealIntervalRef.current = null;
    }
    setRevealedState(null);
  }, []);

  const lockVault = useCallback(
    (reason = 'manual') => {
      cryptoKeyRef.current = null;
      if (autoLockTimerRef.current) {
        clearTimeout(autoLockTimerRef.current);
        autoLockTimerRef.current = null;
      }
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
      clearReveal();
      setCopiedId(null);
      setIsUnlocked(false);
      setCredentials([]);
      setSearchQuery('');
      setCredentialModal(null);
      setShowImportModal(false);
      setReauthTarget(null);
      setDeleteTarget(null);

      if (reason === 'inactivity') {
        showToast('Vault locked after 5 min of inactivity', 'info');
      } else if (reason === 'manual') {
        showToast('Vault locked', 'info');
      }
    },
    [clearReveal, showToast]
  );

  // Load vault metadata on startup
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const meta = await getVaultMeta();
        if (active) {
          setVaultMeta(meta);
        }
      } catch (err) {
        if (active) {
          setInitError(err?.message || 'Unable to access local encrypted storage.');
        }
      } finally {
        if (active) {
          setIsInitializing(false);
        }
      }
    })();

    return () => {
      active = false;
      cryptoKeyRef.current = null;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (autoLockTimerRef.current) clearTimeout(autoLockTimerRef.current);
      if (revealIntervalRef.current) clearInterval(revealIntervalRef.current);
    };
  }, []);

  // Auto-lock after 5 minutes of inactivity
  useEffect(() => {
    if (!isUnlocked) return undefined;

    const resetTimer = () => {
      if (autoLockTimerRef.current) clearTimeout(autoLockTimerRef.current);
      autoLockTimerRef.current = setTimeout(() => {
        lockVault('inactivity');
      }, AUTO_LOCK_MS);
    };

    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'];
    events.forEach((evt) => window.addEventListener(evt, resetTimer, { passive: true }));
    resetTimer();

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, resetTimer));
      if (autoLockTimerRef.current) {
        clearTimeout(autoLockTimerRef.current);
        autoLockTimerRef.current = null;
      }
    };
  }, [isUnlocked, lockVault]);

  // 15-second auto-hide countdown for revealed password
  useEffect(() => {
    if (!revealedState?.expiresAt) return undefined;

    if (revealIntervalRef.current) {
      clearInterval(revealIntervalRef.current);
    }

    revealIntervalRef.current = setInterval(() => {
      const remainingMs = revealedState.expiresAt - Date.now();
      if (remainingMs <= 0) {
        clearReveal();
        return;
      }
      setRevealedState((prev) => {
        if (!prev || prev.expiresAt !== revealedState.expiresAt) return prev;
        const secondsLeft = Math.ceil(remainingMs / 1000);
        if (prev.secondsLeft === secondsLeft) return prev;
        return { ...prev, secondsLeft };
      });
    }, 250);

    return () => {
      if (revealIntervalRef.current) {
        clearInterval(revealIntervalRef.current);
        revealIntervalRef.current = null;
      }
    };
  }, [revealedState?.expiresAt, clearReveal]);

  const loadCredentialSummaries = useCallback(async (key) => {
    const encryptedRecords = await getAllEncryptedCredentials();
    const summaries = [];
    for (const record of encryptedRecords) {
      const decrypted = await decryptCredentialRecord(key, record);
      summaries.push(toCredentialSummary(decrypted));
    }
    summaries.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    return summaries;
  }, []);

  const handleCreateVault = async (masterPassword) => {
    const { key, meta } = await createVaultMeta(masterPassword);
    await saveVaultMeta(meta);
    cryptoKeyRef.current = key;
    setVaultMeta(meta);
    setCredentials([]);
    setIsUnlocked(true);
    showToast('Vault created & encrypted');
  };

  const handleUnlockVault = async (masterPassword) => {
    const key = await unlockWithMasterPassword(masterPassword, vaultMeta);
    const summaries = await loadCredentialSummaries(key);
    cryptoKeyRef.current = key;
    setCredentials(summaries);
    setIsUnlocked(true);
  };

  const handleSaveCredential = async (data) => {
    const key = cryptoKeyRef.current;
    if (!key) {
      lockVault('manual');
      return;
    }

    const encrypted = await encryptCredentialRecord(
      key,
      {
        websiteName: data.websiteName,
        websiteUrl: data.websiteUrl,
        username: data.username,
        password: data.password,
        createdAt: data.createdAt,
      },
      data.id
    );

    await saveEncryptedCredential(encrypted);

    // Clear reveal if the edited entry was currently visible
    if (revealedState?.id === encrypted.id) {
      clearReveal();
    }

    const summary = {
      id: encrypted.id,
      websiteName: data.websiteName,
      websiteUrl: data.websiteUrl,
      username: data.username,
      createdAt: data.createdAt || encrypted.updatedAt,
      updatedAt: encrypted.updatedAt,
    };

    setCredentials((prev) => {
      const exists = prev.some((item) => item.id === summary.id);
      const next = exists
        ? prev.map((item) => (item.id === summary.id ? summary : item))
        : [summary, ...prev];
      return next.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    });

    setCredentialModal(null);
    showToast(data.id ? 'Credential updated' : 'Password saved');
  };

  const handleBulkImport = async (entries) => {
    const key = cryptoKeyRef.current;
    if (!key) {
      lockVault('manual');
      return;
    }

    const encryptedRecords = [];
    const newSummaries = [];

    for (const entry of entries) {
      const encrypted = await encryptCredentialRecord(key, entry);
      encryptedRecords.push(encrypted);
      newSummaries.push({
        id: encrypted.id,
        websiteName: entry.websiteName,
        websiteUrl: entry.websiteUrl,
        username: entry.username,
        createdAt: encrypted.updatedAt,
        updatedAt: encrypted.updatedAt,
      });
    }

    await bulkSaveEncryptedCredentials(encryptedRecords);
    setCredentials((prev) =>
      [...newSummaries, ...prev].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    );
    setShowImportModal(false);
    showToast(`Encrypted & imported ${newSummaries.length} entries`);
  };

  const handleVerifyReveal = async (masterPassword) => {
    if (!reauthTarget || !vaultMeta) return;

    // Re-verify Master Password directly against the vault's salt & verifier
    const verifiedKey = await unlockWithMasterPassword(masterPassword, vaultMeta);
    const record = await getEncryptedCredential(reauthTarget.id);
    if (!record) {
      setReauthTarget(null);
      throw new Error('Credential could not be found.');
    }

    const decrypted = await decryptCredentialRecord(verifiedKey, record);
    const expiresAt = Date.now() + REVEAL_DURATION_MS;

    setRevealedState({
      id: decrypted.id,
      password: decrypted.password,
      expiresAt,
      secondsLeft: 15,
    });
    setReauthTarget(null);
  };

  const handleCopyPassword = async (summary) => {
    const key = cryptoKeyRef.current;
    if (!key) {
      lockVault('manual');
      return;
    }

    try {
      const record = await getEncryptedCredential(summary.id);
      if (!record) {
        showToast('Credential not found', 'error');
        return;
      }

      const decrypted = await decryptCredentialRecord(key, record);
      await copyTextToClipboard(decrypted.password);

      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      setCopiedId(summary.id);
      copyTimerRef.current = setTimeout(() => {
        setCopiedId(null);
      }, 1800);

      showToast('Password copied to clipboard');
    } catch {
      showToast('Failed to copy password', 'error');
    }
  };

  const handleEditClick = async (summary) => {
    const key = cryptoKeyRef.current;
    if (!key) {
      lockVault('manual');
      return;
    }

    try {
      const record = await getEncryptedCredential(summary.id);
      if (!record) {
        showToast('Credential not found', 'error');
        return;
      }
      const decrypted = await decryptCredentialRecord(key, record);
      setCredentialModal({ mode: 'edit', initialData: decrypted });
    } catch {
      showToast('Unable to decrypt credential', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;

    await deleteEncryptedCredential(deleteTarget.id);
    if (revealedState?.id === deleteTarget.id) {
      clearReveal();
    }
    setCredentials((prev) => prev.filter((item) => item.id !== deleteTarget.id));
    setDeleteTarget(null);
    showToast('Credential deleted');
  };

  if (isInitializing) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3">
        <Logo size={42} />
        <span className="text-xs text-zinc-500">Opening Vaultify…</span>
      </div>
    );
  }

  if (initError) {
    return (
      <main className="flex min-h-screen items-center justify-center px-5">
        <div className="glass-panel max-w-sm rounded-2xl p-7 text-center">
          <div className="mb-4 flex justify-center">
            <Logo size={42} />
          </div>
          <h1 className="text-base font-semibold text-white">Storage unavailable</h1>
          <p className="mt-2 text-sm text-zinc-400">{initError}</p>
        </div>
      </main>
    );
  }

  return (
    <>
      {!isUnlocked ? (
        <AuthScreen
          isFirstVisit={!vaultMeta}
          onCreateVault={handleCreateVault}
          onUnlockVault={handleUnlockVault}
        />
      ) : (
        <Dashboard
          credentials={credentials}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          revealedState={revealedState}
          copiedId={copiedId}
          onAddClick={() => setCredentialModal({ mode: 'add', initialData: null })}
          onImportClick={() => setShowImportModal(true)}
          onLockVault={() => lockVault('manual')}
          onRequestReveal={(item) => setReauthTarget(item)}
          onHideReveal={clearReveal}
          onCopyPassword={handleCopyPassword}
          onEditClick={handleEditClick}
          onDeleteClick={(item) => setDeleteTarget(item)}
        />
      )}

      {credentialModal && (
        <CredentialModal
          mode={credentialModal.mode}
          initialData={credentialModal.initialData}
          onSave={handleSaveCredential}
          onClose={() => setCredentialModal(null)}
        />
      )}

      {showImportModal && (
        <BulkImportModal
          onImport={handleBulkImport}
          onClose={() => setShowImportModal(false)}
        />
      )}

      {reauthTarget && (
        <ReauthModal
          websiteName={reauthTarget.websiteName}
          onVerify={handleVerifyReveal}
          onClose={() => setReauthTarget(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmDeleteModal
          websiteName={deleteTarget.websiteName}
          onConfirm={handleConfirmDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}

      <Toast key={toast?.key} toast={toast} />
    </>
  );
}
