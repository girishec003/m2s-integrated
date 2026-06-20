import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env'), override: true });
dotenv.config();

function required(name, fallback = undefined) {
  const value = process.env[name] ?? fallback;
  if (value === undefined) {
    // eslint-disable-next-line no-console
    console.warn(`[config] Warning: environment variable ${name} is not set.`);
  }
  return value;
}

const corsOrigin = (process.env.CORS_ORIGIN || 'http://localhost:8080')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

export const config = {
  port: process.env.PORT || 4000,
  corsOrigin: corsOrigin.includes('*') ? true : corsOrigin,

  paywize: {
    baseUrl: required('PAYWIZE_BASE_URL', 'https://sandbox.paywize.dev'),
    apiKey: required('PAYWIZE_API_KEY'),
    secretKey: required('PAYWIZE_SECRET_KEY'),
    swapKeyIv: String(process.env.PAYWIZE_SWAP_KEY_IV).toLowerCase() === 'true',
    walletId: required('PAYWIZE_WALLET_ID'),
    collectionVpa: required('PAYWIZE_COLLECTION_VPA', '8973804960@paywizesandbox'),
    collectionChannel: required('PAYWIZE_COLLECTION_CHANNEL', 'COLLECTIONSANDBOX'),
    callbackUrl: required('PAYWIZE_CALLBACK_URL'),
    webhookHmacSecret: required('PAYWIZE_WEBHOOK_HMAC_SECRET'),
  },
};
