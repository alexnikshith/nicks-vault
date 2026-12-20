# Nick's Vault

A minimal, zero-knowledge personal password manager with real client-side encryption and cross-device cloud sync.

**Live App:** [https://nicksvault.vercel.app](https://nicksvault.vercel.app)

---

## Screenshots

### Unlock Screen
![Unlock Nick's Vault](docs/screenshots/unlock-screen.jpg)

### Password Dashboard
![Dashboard](docs/screenshots/dashboard.jpg)

### Add Password & Bulk Import
| Add Password | Bulk Import |
| :---: | :---: |
| ![Add Password](docs/screenshots/add-password.jpg) | ![Bulk Import](docs/screenshots/bulk-import.jpg) |

### Quick Actions & Vault Lock
![Quick Actions](docs/screenshots/quick-actions.png)

## Features

- **Single-Vault Lock Screen** — Unlock the same encrypted vault from any browser, phone, or private window.
- **Zero-Knowledge Sync** — Credentials are encrypted in the browser before syncing to private Vercel Blob storage (`/api/vault`), with local IndexedDB fallback for offline/dev use.
- **On-Demand Password Reveal** — Passwords stay hidden by default; clicking the eye icon re-verifies your Master Password and automatically hides the value after 15 seconds.
- **Quick Actions** — Search by name, domain, or username, copy to clipboard with toast confirmation, edit credentials (including optional domain URLs), and delete with confirmation.
- **Bulk Import** — Paste entries as `name: password` or `name | domain | user | password` to encrypt and import multiple items at once.
- **Built-in Password Generator** — CSPRNG password generator inside the Add/Edit modal.
- **Auto-Lock** — Manual **Lock Vault** button plus automatic lock after 5 minutes of inactivity.

## Security Architecture

- **Encryption:** AES-256-GCM via the Web Crypto API with a unique random 12-byte IV per record.
- **Key Derivation:** PBKDF2-SHA-256 (`600,000` iterations) with a unique random 32-byte salt. The derived `CryptoKey` is non-extractable (`extractable: false`) and held in memory only while unlocked.
- **Write Authorization:** Cloud mutations (`PUT` / `DELETE`) require a domain-separated write token (`authSalt`); the server only stores its SHA-256 digest and verifies it with `crypto.timingSafeEqual`.
- **At Rest:** Only encrypted ciphertext and public salt/verifier metadata are stored—never the Master Password or plaintext credentials.
- **No Plaintext State Leakage:** Dashboard list state holds metadata only; passwords are decrypted on demand for reveal, copy, or edit.

## Tech Stack

- **Frontend:** React, Vite, Tailwind CSS, Lucide Icons
- **Crypto:** Web Crypto API (`AES-256-GCM`, `PBKDF2-SHA-256`)
- **Storage & Sync:** Vercel Private Blob + Serverless Function (`/api/vault`), IndexedDB fallback

## Local Development

```bash
npm install
npm test
npm run dev
```

Build for production:

```bash
npm run build
```

> **Note:** On local dev without Vercel Functions, the app automatically falls back to browser IndexedDB.

## Project Structure

```text
api/vault.js                 # Zero-knowledge sync endpoint (Vercel Blob)
src/crypto/vaultCrypto.js    # PBKDF2 + AES-256-GCM encryption & auth tokens
src/storage/vaultApi.js      # Cloud sync client
src/storage/vaultDb.js       # Local IndexedDB fallback
src/components/              # Minimal dark-themed UI components
tests/vaultCrypto.test.mjs   # Web Crypto & utility unit tests
```
