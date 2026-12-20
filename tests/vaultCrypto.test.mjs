import test from 'node:test';
import assert from 'node:assert/strict';
import {
  IV_BYTE_LENGTH,
  InvalidMasterPasswordError,
  PBKDF2_ITERATIONS,
  SALT_BYTE_LENGTH,
  base64ToBytes,
  createVaultMeta,
  decryptCredentialRecord,
  decryptPayload,
  deriveWriteToken,
  digestWriteToken,
  encryptCredentialRecord,
  toCredentialSummary,
  unlockWithMasterPassword,
} from '../src/crypto/vaultCrypto.js';
import { parseBulkCredentials } from '../src/utils/parseBulkList.js';
import { getDomainLabel, getSafeHref } from '../src/utils/url.js';

test('createVaultMeta uses PBKDF2 >= 600k iterations, random 32-byte salt, and AES-256-GCM verifier', async () => {
  const { key, meta } = await createVaultMeta('StrongMasterPass!2026');

  assert.equal(key.algorithm.name, 'AES-GCM');
  assert.equal(key.algorithm.length, 256);
  assert.equal(key.extractable, false);
  assert.equal(meta.iterations, PBKDF2_ITERATIONS);
  assert.ok(meta.iterations >= 600_000);
  assert.equal(meta.algorithm, 'AES-256-GCM');
  assert.equal(meta.kdf, 'PBKDF2-SHA-256');
  assert.equal(base64ToBytes(meta.salt).length, SALT_BYTE_LENGTH);
  assert.equal(base64ToBytes(meta.verifierIv).length, IV_BYTE_LENGTH);

  // Two vaults with the same password must generate unique salts and IVs
  const second = await createVaultMeta('StrongMasterPass!2026');
  assert.notEqual(meta.salt, second.meta.salt);
  assert.notEqual(meta.verifierIv, second.meta.verifierIv);
  assert.notEqual(meta.verifierCiphertext, second.meta.verifierCiphertext);
});

test('unlockWithMasterPassword succeeds with right password and rejects wrong password', async () => {
  const { meta } = await createVaultMeta('CorrectHorseBatteryStaple!');

  const unlockedKey = await unlockWithMasterPassword('CorrectHorseBatteryStaple!', meta);
  assert.equal(unlockedKey.algorithm.name, 'AES-GCM');
  assert.equal(unlockedKey.extractable, false);

  await assert.rejects(
    () => unlockWithMasterPassword('WrongPassword!', meta),
    InvalidMasterPasswordError
  );
});

test('encrypt/decrypt credential records produce unique IVs, hide plaintext, and detect tampering', async () => {
  const { key, meta } = await createVaultMeta('VaultSecret#99');
  const sample = {
    websiteName: 'Example Service',
    websiteUrl: 'example.com',
    username: 'user@example.com',
    password: 'super-secret-value:with:colons!',
  };

  const rec1 = await encryptCredentialRecord(key, sample);
  const rec2 = await encryptCredentialRecord(key, sample);

  // Unique random IV & different ciphertext each time
  assert.notEqual(rec1.iv, rec2.iv);
  assert.notEqual(rec1.ciphertext, rec2.ciphertext);
  assert.equal(base64ToBytes(rec1.iv).length, IV_BYTE_LENGTH);

  // Stored encrypted record contains no plaintext secrets
  const serialized = JSON.stringify(rec1);
  assert.ok(!serialized.includes(sample.password));
  assert.ok(!serialized.includes(sample.websiteName));
  assert.ok(!serialized.includes(sample.username));

  // Round-trip decrypt after re-deriving key from Master Password
  const rederivedKey = await unlockWithMasterPassword('VaultSecret#99', meta);
  const decrypted = await decryptCredentialRecord(rederivedKey, rec1);
  assert.equal(decrypted.websiteName, sample.websiteName);
  assert.equal(decrypted.websiteUrl, sample.websiteUrl);
  assert.equal(decrypted.username, sample.username);
  assert.equal(decrypted.password, sample.password);

  // Summary must never contain the password field
  const summary = toCredentialSummary(decrypted);
  assert.equal('password' in summary, false);

  // Tampering with ciphertext must fail GCM authentication
  const tamperedBytes = base64ToBytes(rec1.ciphertext);
  tamperedBytes[0] ^= 0xff;
  const tamperedBase64 = Buffer.from(tamperedBytes).toString('base64');
  await assert.rejects(() => decryptPayload(rederivedKey, rec1.iv, tamperedBase64));
});

test('parseBulkCredentials parses colon and pipe formats safely without breaking colons in passwords', () => {
  const input = [
    'service_a: pass123$',
    'user@example.com: my:colon:password',
    'GitHub | github.com | devuser | strongPass!',
    '   ',
    'invalid-line-without-separator',
    'pin_entry : 1234',
  ].join('\n');

  const parsed = parseBulkCredentials(input);
  assert.equal(parsed.length, 4);
  assert.deepEqual(parsed[0], {
    websiteName: 'service_a',
    websiteUrl: '',
    username: '',
    password: 'pass123$',
  });
  assert.deepEqual(parsed[1], {
    websiteName: 'user@example.com',
    websiteUrl: '',
    username: 'user@example.com',
    password: 'my:colon:password',
  });
  assert.deepEqual(parsed[2], {
    websiteName: 'GitHub',
    websiteUrl: 'github.com',
    username: 'devuser',
    password: 'strongPass!',
  });
  assert.deepEqual(parsed[3], {
    websiteName: 'pin_entry',
    websiteUrl: '',
    username: '',
    password: '1234',
  });
});

test('URL helper sanitizes protocols and formats domain labels', () => {
  assert.equal(getSafeHref('github.com'), 'https://github.com/');
  assert.equal(getSafeHref('https://www.outlook.com/mail'), 'https://www.outlook.com/mail');
  assert.equal(getSafeHref('javascript:alert(1)'), null);
  assert.equal(getSafeHref('data:text/html,evil'), null);
  assert.equal(getDomainLabel('https://www.github.com/settings'), 'github.com');
  assert.equal(getDomainLabel(''), '');
});

test('write-auth token derivation is domain-separated and verifies via SHA-256 digest', async () => {
  const { meta, writeToken } = await createVaultMeta('CloudVaultPass!2026');
  assert.equal(meta.version, 2);
  assert.equal(base64ToBytes(meta.authSalt).length, SALT_BYTE_LENGTH);
  assert.notEqual(meta.salt, meta.authSalt);
  assert.ok(writeToken);
  assert.equal(await digestWriteToken(writeToken), meta.writeTokenDigest);

  const unlocked = await unlockWithMasterPassword('CloudVaultPass!2026', meta, {
    includeWriteToken: true,
  });
  assert.equal(unlocked.writeToken, writeToken);
  assert.equal(await digestWriteToken(unlocked.writeToken), meta.writeTokenDigest);

  const wrong = await deriveWriteToken('DifferentPass!2026', meta.authSalt, meta.iterations);
  assert.notEqual(await digestWriteToken(wrong), meta.writeTokenDigest);
});
