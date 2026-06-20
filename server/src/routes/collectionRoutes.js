import { Router } from 'express';
import crypto from 'crypto';
import { initiateCollection, getCollectionStatus } from '../services/collectionService.js';
import { addAuditLog, upsertTransaction } from '../services/store.js';

const router = Router();
const getDataObject = (value) => (value && typeof value === 'object' ? value : {});

/**
 * POST /api/collection/initiate
 * Body: { senderId?, vpa?, channel?, requestAmount, remarks?, callbackUrl? }
 *
 * senderId is auto-generated if not provided, since the "Buy Now" flow on
 * the storefront doesn't need the frontend to invent a unique reference ID.
 */
router.post('/initiate', async (req, res) => {
  try {
    const input = { ...req.body };
    if (!input.senderId) {
      input.senderId = `M2S${Date.now()}${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    }

    const result = await initiateCollection(input);
    const data = getDataObject(result.data);
    await upsertTransaction({
      type: 'collection',
      senderId: data.senderId || input.senderId,
      txnId: data.txnId || data.txn_id,
      amount: data.requestAmount || input.requestAmount,
      status: data.status || 'INITIATED',
      statusMessage: data.statusMessage || result.respMessage,
      raw: data,
    });
    await addAuditLog('collection.initiated', {
      senderId: data.senderId || input.senderId,
      amount: data.requestAmount || input.requestAmount,
    });
    res.json({ success: true, ...result });
  } catch (err) {
    if (err.validationErrors) {
      return res.status(400).json({ success: false, errors: err.validationErrors });
    }
    res.status(err.status || 500).json({ success: false, message: err.message });
  }
});

/**
 * GET /api/collection/status?txnId=... OR ?senderId=...
 */
router.get('/status', async (req, res) => {
  try {
    const { txnId, senderId } = req.query;
    const result = await getCollectionStatus({ txnId, senderId });
    const data = getDataObject(result.data);
    await upsertTransaction({
      type: 'collection',
      senderId: data.senderId || senderId,
      txnId: data.txnId || data.txn_id || txnId,
      amount: data.requestAmount,
      status: data.status,
      statusMessage: data.statusMessage || result.respMessage,
      raw: data,
    });
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(err.status || 400).json({ success: false, message: err.message });
  }
});

export default router;
