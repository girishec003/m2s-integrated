import { postEncrypted, getEncrypted } from './paywizeClient.js';
import { config } from '../config/env.js';

const SENDER_ID_REGEX = /^[a-zA-Z0-9 _-]+$/;
const VALID_PAYMENT_MODES = ['IMPS', 'NEFT', 'RTGS'];

/**
 * Validates a payout request body against the documented field constraints
 * before it ever leaves our server. This gives fast, clear errors instead
 * of round-tripping to Paywize for things we can check locally.
 */
export function validatePayoutInput(input) {
  const errors = [];

  const {
    sender_id,
    wallet_id,
    amount,
    payment_mode,
    beneficiary_name,
    beneficiary_ifsc,
    beneficiary_acc_number,
    remarks,
  } = input;

  if (!sender_id) errors.push('sender_id is required');
  else if (sender_id.length > 38) errors.push('sender_id must not exceed 38 characters');
  else if (!SENDER_ID_REGEX.test(sender_id)) {
    errors.push('sender_id may only contain letters, numbers, spaces, _ and -');
  }

  if (!wallet_id) errors.push('wallet_id is required');

  if (!amount) errors.push('amount is required');
  else if (!/^\d+(\.\d{1,2})?$/.test(String(amount))) {
    errors.push('amount must be a number with up to 2 decimal places, e.g. "1000.00"');
  }

  if (!payment_mode) errors.push('payment_mode is required');
  else if (!VALID_PAYMENT_MODES.includes(payment_mode)) {
    errors.push(`payment_mode must be one of: ${VALID_PAYMENT_MODES.join(', ')}`);
  }

  if (!beneficiary_name) errors.push('beneficiary_name is required');

  if (!beneficiary_ifsc) errors.push('beneficiary_ifsc is required');
  else if (beneficiary_ifsc.length !== 11) errors.push('beneficiary_ifsc must be 11 characters');

  if (!beneficiary_acc_number) errors.push('beneficiary_acc_number is required');

  if (remarks && remarks.length > 20) errors.push('remarks must not exceed 20 characters');

  if (payment_mode === 'RTGS' && amount && Number(amount) < 200000) {
    errors.push('RTGS transactions require a minimum amount of ₹2,00,000');
  }

  return errors;
}

/**
 * Initiates a payout via POST /api/v1/payout/request-payout.
 * Automatically fills wallet_id and callback_url from config if not
 * provided by the caller.
 */
export async function initiatePayout(input) {
  const payload = {
    sender_id: input.sender_id,
    wallet_id: input.wallet_id || config.paywize.walletId,
    amount: formatAmount(input.amount),
    payment_mode: input.payment_mode,
    beneficiary_name: input.beneficiary_name,
    beneficiary_ifsc: input.beneficiary_ifsc,
    beneficiary_acc_number: input.beneficiary_acc_number,
    remarks: input.remarks,
    callback_url: input.callback_url || config.paywize.callbackUrl,
  };

  const errors = validatePayoutInput(payload);
  if (errors.length) {
    const err = new Error('Payout validation failed');
    err.validationErrors = errors;
    throw err;
  }

  return postEncrypted('/api/v1/payout/request-payout', payload);
}

/**
 * Checks payout status via GET /api/v1/payout/get-status.
 * Exactly one of senderId / transactionId must be provided.
 */
export async function getPayoutStatus({ senderId, transactionId }) {
  if (!senderId && !transactionId) {
    throw new Error('Provide either senderId or transactionId');
  }
  if (senderId && transactionId) {
    throw new Error('Provide only one of senderId or transactionId, not both');
  }

  const params = senderId ? { sender_id: senderId } : { transaction_id: transactionId };
  return getEncrypted('/api/v1/payout/get-status', params);
}

/**
 * Checks wallet balance via GET /api/v1/payout/check-balance.
 */
export async function checkWalletBalance(walletId = config.paywize.walletId) {
  if (!walletId) throw new Error('walletId is required');
  return getEncrypted('/api/v1/payout/check-balance', { wallet_id: walletId });
}

function formatAmount(amount) {
  return Number(amount).toFixed(2);
}
