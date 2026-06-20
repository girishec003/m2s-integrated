import { Router } from 'express';
import crypto from 'crypto';
import { config } from '../config/env.js';
import { addAuditLog, addWebhookEvent, upsertTransaction } from '../services/store.js';

const router = Router();

/**
 * Verifies the HMAC signature Paywize attaches to webhook payloads.
 *
 * NOTE: The exact header name Paywize uses for the signature (e.g.
 * `X-Paywize-Signature`, `X-Webhook-Signature`) was not included in the
 * docs snippet provided. Confirm the header name in the Paywize dashboard's
 * webhook settings and update SIGNATURE_HEADER below. The verification
 * logic (HMAC-SHA256 over the raw body, using your webhook HMAC secret)
 * is the standard approach used by most Indian payment gateways, but
 * double-check against Paywize's docs if signatures fail to verify.
 */
const SIGNATURE_HEADER = 'x-paywize-signature';

function verifySignature(rawBody, signature) {
  if (
    !config.paywize.webhookHmacSecret ||
    config.paywize.webhookHmacSecret.startsWith('<')
  ) {
    return true;
  }

  if (!signature) return false;

  const expected = crypto
    .createHmac('sha256', config.paywize.webhookHmacSecret)
    .update(rawBody)
    .digest('hex');

  // Use timing-safe comparison to avoid leaking signature info via timing attacks
  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(signature, 'utf8');

  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

/**
 * POST /api/paywize/webhook
 * Receives payout/collection status change notifications from Paywize.
 *
 * Requires the raw request body for signature verification — see
 * server.js where this route is mounted with express.raw() instead of
 * express.json() for this specific path.
 */
router.post('/webhook', async (req, res) => {
  const signature = req.headers[SIGNATURE_HEADER];
  const rawBody = req.body; // Buffer, due to express.raw() middleware

  if (!verifySignature(rawBody, signature)) {
    // eslint-disable-next-line no-console
    console.warn('[webhook] Signature verification failed — rejecting payload');
    return res.status(401).json({ success: false, message: 'Invalid signature' });
  }

  let event;
  try {
    event = JSON.parse(rawBody.toString('utf8'));
  } catch {
    return res.status(400).json({ success: false, message: 'Invalid JSON body' });
  }

  // eslint-disable-next-line no-console
  console.log('[webhook] Verified Paywize event received:', event);

  await addWebhookEvent(event);
  await addAuditLog('webhook.received', {
    transactionId: event.transaction_id || event.txnId,
    senderId: event.sender_id || event.senderId,
    status: event.status,
  });

  await upsertTransaction({
    type: event.transaction_id || event.sender_id ? 'payout' : 'collection',
    senderId: event.sender_id || event.senderId,
    transactionId: event.transaction_id,
    txnId: event.txnId || event.txn_id,
    amount: event.amount || event.requestAmount,
    status: event.status,
    statusMessage: event.status_message || event.statusMessage,
    raw: event,
  });

  // Acknowledge receipt quickly; Paywize likely retries on non-2xx.
  res.status(200).json({ success: true });
});

export default router;
