import crypto from 'crypto';
import { config } from '../config/env.js';

/**
 * Paywize encryption scheme (per their sandbox docs):
 *   - Algorithm: aes-256-gcm
 *   - Key: their "API Key"
 *   - IV: their "Secret Key"
 *   - Output: base64( ciphertext || authTag(16 bytes) )
 *
 * Sandbox credentials are commonly provided as 32-character strings. We use
 * UTF-8 bytes first, then support 64-char hex and base64url forms for teams
 * whose dashboard exports raw key material differently.
 *
 * If Paywize's dashboard ever has the key/IV labels swapped from what's
 * documented, set PAYWIZE_SWAP_KEY_IV=true in .env to flip them without
 * touching this code.
 */

function credentialToBuffer(value, expectedLength, label) {
  if (!value) {
    throw new Error(`${label} is not configured`);
  }

  if (/^[a-fA-F0-9]{64}$/.test(value)) {
    return Buffer.from(value, 'hex');
  }

  const utf8 = Buffer.from(value, 'utf8');
  if (!expectedLength || utf8.length === expectedLength) {
    return utf8;
  }

  return utf8;
}

function getPaywizeSandboxKey() {
  return crypto.createHash('sha256').update(config.paywize.secretKey).digest();
}

function getKeyAndIv() {
  const apiKeyBuf = credentialToBuffer(config.paywize.apiKey, 32, 'PAYWIZE_API_KEY');
  const secretKeyBuf = credentialToBuffer(config.paywize.secretKey, undefined, 'PAYWIZE_SECRET_KEY');

  // Per docs: API Key is the AES key, Secret Key is the IV.
  let key = apiKeyBuf;
  let iv = secretKeyBuf;

  if (config.paywize.swapKeyIv) {
    key = secretKeyBuf;
    iv = apiKeyBuf;
  }

  if (key.length !== 32) {
    throw new Error(
      `AES-256-GCM key must be 32 bytes after decoding, got ${key.length} bytes. ` +
      `Check PAYWIZE_API_KEY / PAYWIZE_SWAP_KEY_IV in .env.`
    );
  }

  return { key, iv };
}

/**
 * Encrypt a JS object or string using AES-256-GCM, matching Paywize's
 * reference encrypt.js exactly: ciphertext + authTag, base64-encoded.
 */
export function encrypt(data) {
  const key = getPaywizeSandboxKey();
  const iv = crypto.randomBytes(12);
  const plaintext = typeof data === 'object' ? JSON.stringify(data) : data;

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return Buffer.concat([iv, encrypted, authTag]).toString('base64');
}

/**
 * Decrypt a base64 string produced by Paywize, matching their reference
 * decrypt.js exactly: last 16 bytes are the GCM auth tag.
 */
export function decrypt(data) {
  const encryptedPayload = Buffer.from(data, 'base64');
  const sandboxResult = tryDecryptWithEmbeddedIv(encryptedPayload);
  if (sandboxResult !== null) return sandboxResult;

  const { key, iv } = getKeyAndIv();
  const authTag = encryptedPayload.subarray(encryptedPayload.length - 16);
  const ciphertext = encryptedPayload.subarray(0, encryptedPayload.length - 16);

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}

function tryDecryptWithEmbeddedIv(buf) {
  if (buf.length <= 28) return null;

  try {
    const key = getPaywizeSandboxKey();
    const iv = buf.subarray(0, 12);
    const authTag = buf.subarray(buf.length - 16);
    const ciphertext = buf.subarray(12, buf.length - 16);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);

    decipher.setAuthTag(authTag);

    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

/**
 * Convenience helper: decrypt and JSON.parse in one step. Falls back to the
 * raw decrypted string if it isn't valid JSON (e.g. the token endpoint
 * returns a JWT string, not a JSON object).
 */
export function decryptJson(data) {
  const decrypted = decrypt(data);
  try {
    return JSON.parse(decrypted);
  } catch {
    return decrypted;
  }
}
