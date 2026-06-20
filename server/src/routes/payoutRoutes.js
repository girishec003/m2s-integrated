import { Router } from 'express';
import {
  initiatePayout,
  getPayoutStatus,
  checkWalletBalance,
} from '../services/payoutService.js';
import { addAuditLog, upsertTransaction } from '../services/store.js';

const router = Router();
const getDataObject = (value) => (value && typeof value === 'object' ? value : {});

/**
 * POST /api/payout/initiate
 * Body: { sender_id, wallet_id?, amount, payment_mode, beneficiary_name,
 *         beneficiary_ifsc, beneficiary_acc_number, remarks, callback_url? }
 */
router.post('/initiate', async (req, res) => {
  try {
    const result = await initiatePayout(req.body);
    const data = getDataObject(result.data);
    await upsertTransaction({
      type: 'payout',
      senderId: data.sender_id || req.body.sender_id,
      transactionId: data.transaction_id,
      amount: data.amount || req.body.amount,
      paymentMode: data.payment_mode || req.body.payment_mode,
      beneficiaryName: data.beneficiary?.beneficiary_name || req.body.beneficiary_name,
      status: data.status || 'Initiated',
      statusMessage: data.status_message || result.respMessage,
      raw: data,
    });
    await addAuditLog('payout.initiated', {
      senderId: data.sender_id || req.body.sender_id,
      transactionId: data.transaction_id,
      amount: data.amount || req.body.amount,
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
 * GET /api/payout/status?sender_id=... OR ?transaction_id=...
 */
router.get('/status', async (req, res) => {
  try {
    const { sender_id, transaction_id } = req.query;
    const result = await getPayoutStatus({
      senderId: sender_id,
      transactionId: transaction_id,
    });
    const data = getDataObject(result.data);
    await upsertTransaction({
      type: 'payout',
      senderId: data.sender_id || sender_id,
      transactionId: data.transaction_id || transaction_id,
      amount: data.amount,
      paymentMode: data.payment_mode,
      beneficiaryName: data.beneficiary?.beneficiary_name,
      status: data.status,
      statusMessage: data.status_message || result.respMessage,
      raw: data,
    });
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(err.status || 400).json({ success: false, message: err.message });
  }
});

/**
 * GET /api/payout/balance?wallet_id=...
 */
router.get('/balance', async (req, res) => {
  try {
    const result = await checkWalletBalance(req.query.wallet_id);
    await addAuditLog('wallet.balance.checked', {
      walletId: req.query.wallet_id || 'default',
    });
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(err.status || 400).json({ success: false, message: err.message });
  }
});

export default router;
