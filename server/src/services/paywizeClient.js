import axios from 'axios';
import { config } from '../config/env.js';
import { encrypt, decrypt, decryptJson } from '../utils/crypto.js';
import { getAccessToken, forceRefreshToken } from './authTokenManager.js';

const client = axios.create({
  baseURL: config.paywize.baseUrl,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15_000,
});

/**
 * POST an encrypted payload to a Paywize auth-required endpoint and return
 * the decrypted JSON response.
 *
 * Handles:
 *  - attaching the Bearer token
 *  - encrypting the request body into { payload: "..." }
 *  - decrypting the response's `data` field
 *  - one automatic retry with a forcibly refreshed token if the call fails
 *    with the "invalid or expired token" error (resp_code 4001)
 */
export async function postEncrypted(path, body, { _retried = false } = {}) {
  const token = await getAccessToken();

  try {
    const response = await client.post(
      path,
      { payload: encrypt(body) },
      { headers: { Authorization: `Bearer ${token}` } }
    );

    return normalizeResponse(response.data);
  } catch (err) {
    if (isExpiredTokenError(err) && !_retried) {
      await forceRefreshToken();
      return postEncrypted(path, body, { _retried: true });
    }
    throw toPaywizeError(err);
  }
}

/**
 * GET an auth-required endpoint with query params and return the decrypted
 * JSON response. Some Paywize GET endpoints (e.g. check-balance) return an
 * unencrypted `data` object directly, so we only attempt decryption when
 * `data` is a string.
 */
export async function getEncrypted(path, params = {}, { _retried = false } = {}) {
  const token = await getAccessToken();

  try {
    const response = await client.get(path, {
      params,
      headers: { Authorization: `Bearer ${token}` },
    });

    return normalizeResponse(response.data);
  } catch (err) {
    if (isExpiredTokenError(err) && !_retried) {
      await forceRefreshToken();
      return getEncrypted(path, params, { _retried: true });
    }
    throw toPaywizeError(err);
  }
}

function normalizeResponse(body) {
  const respCode = body?.resp_code ?? body?.respCode ?? body?.statusCode;
  const respMessage = body?.resp_message ?? body?.respMessage ?? body?.message;
  const data = body?.data;

  let decryptedData = data;
  if (typeof data === 'string') {
    decryptedData = decryptJson(data);
  }

  return { respCode, respMessage, data: decryptedData };
}

function isExpiredTokenError(err) {
  const code = err?.response?.data?.resp_code ?? err?.response?.data?.respCode;
  return err?.response?.status === 401 || code === 4001;
}

function toPaywizeError(err) {
  if (err.response) {
    const { resp_code, respCode, resp_message, respMessage } = err.response.data || {};
    const code = resp_code ?? respCode;
    const message = resp_message ?? respMessage ?? err.message;
    const wrapped = new Error(`Paywize API error (${code}): ${message}`);
    wrapped.paywizeCode = code;
    wrapped.status = err.response.status;
    return wrapped;
  }
  return err;
}

export { decrypt, encrypt };
