import axios from 'axios';
import { config } from '../config/env.js';
import { decrypt } from '../utils/crypto.js';

/**
 * Paywize issues JWT access tokens that expire in ~300 seconds (5 minutes).
 * We cache the token in memory and refresh it proactively (slightly before
 * actual expiry) so request handlers never have to wait on a token fetch
 * unless the cache is genuinely empty or stale.
 */

let cachedToken = null;
let cachedTokenExpiresAt = 0; // epoch ms

const REFRESH_SAFETY_MARGIN_MS = 15_000; // refresh 15s before actual expiry

async function fetchNewToken() {
  const url = `${config.paywize.baseUrl}/api/v1/auth/clients/token`;

  const response = await axios.post(
    url,
    {
      api_key: config.paywize.apiKey,
      secret_key: config.paywize.secretKey,
    },
    { headers: { 'Content-Type': 'application/json' } }
  );

  const {
    data,
    expiresIn,
    respCode,
    resp_code,
    respMessage,
    resp_message,
  } = response.data;
  const code = respCode ?? resp_code;
  const message = respMessage ?? resp_message;

  if (code !== 2000) {
    throw new Error(`Paywize token request failed: ${message} (code ${code})`);
  }

  const decryptedToken = decrypt(data);

  cachedToken = decryptedToken;
  cachedTokenExpiresAt = Date.now() + Number(expiresIn || 300) * 1000;

  return cachedToken;
}

/**
 * Returns a valid JWT, fetching a new one if the cache is empty or about
 * to expire.
 */
export async function getAccessToken() {
  const isStale = !cachedToken || Date.now() >= cachedTokenExpiresAt - REFRESH_SAFETY_MARGIN_MS;

  if (isStale) {
    await fetchNewToken();
  }

  return cachedToken;
}

/**
 * Forces a fresh token fetch, bypassing the cache. Useful if a downstream
 * call fails with a 4001 "invalid or expired token" error and we want to
 * retry once with a guaranteed-fresh token.
 */
export async function forceRefreshToken() {
  return fetchNewToken();
}
