import { postEncrypted, getEncrypted } from './paywizeClient.js';
import { config } from '../config/env.js';

const VALID_CHANNELS = ['FINO', 'COLLECTIONSANDBOX', 'CCAVENUE'];
const REMARKS_REGEX = /^[a-zA-Z0-9]{0,20}$/;
const SENDER_ID_REGEX = /^[a-zA-Z0-9]{1,36}$/;

/**
 * Validates a collection (UPI intent) request against the documented
 * field constraints before sending it to Paywize.
 */
export function validateCollectionInput(input) {
  const errors = [];
  const { senderId, txnType, vpa, channel, requestAmount, callbackUrl, remarks } = input;

  if (!senderId) errors.push('senderId is required');
  else if (senderId.length > 36) errors.push('senderId must not exceed 36 characters');
  else if (!SENDER_ID_REGEX.test(senderId)) {
    errors.push('senderId must contain only letters and numbers');
  }

  if (!txnType) errors.push('txnType is required');

  if (!vpa) errors.push('vpa is required');

  if (!channel) errors.push('channel is required');
  else if (!VALID_CHANNELS.some((c) => c.toLowerCase() === channel.toLowerCase())) {
    errors.push(`channel must be one of: ${VALID_CHANNELS.join(', ')}`);
  }

  if (!requestAmount) errors.push('requestAmount is required');
  else if (!/^\d+(\.\d{1,2})?$/.test(String(requestAmount))) {
    errors.push('requestAmount must be a number with up to 2 decimal places, e.g. "100.50"');
  }

  if (!callbackUrl) errors.push('callbackUrl is required');

  if (remarks && !REMARKS_REGEX.test(remarks)) {
    errors.push('remarks must be 0-20 alphanumeric characters with no special characters');
  }

  return errors;
}

/**
 * Initiates a UPI intent collection via POST /api/collection/v1/initiate/.
 *
 * Note: the sample payload in the docs uses uppercase values for txnType
 * ("INTENT") and channel ("FINO"), while the field description says
 * txnType is "Always 'Intent'" and channel is "'Fino' or 'NSDL'". We send
 * uppercase to match the working sample exactly, since samples tend to be
 * copy-pasted from real successful calls.
 */
export async function initiateCollection(input) {
  const payload = {
    senderId: input.senderId,
    txnType: 'INTENT',
    vpa: input.vpa || config.paywize.collectionVpa,
    channel: (input.channel || config.paywize.collectionChannel).toUpperCase(),
    requestAmount: formatAmount(input.requestAmount),
    remarks: input.remarks,
    callbackUrl: input.callbackUrl || config.paywize.callbackUrl,
  };

  const errors = validateCollectionInput(payload);
  if (errors.length) {
    const err = new Error('Collection validation failed');
    err.validationErrors = errors;
    throw err;
  }

  return postEncrypted('/api/collection/v1/initiate/', payload);
}

/**
 * Checks collection transaction status via GET /api/collection/v1/status.
 * Exactly one of txnId / senderId must be provided.
 */
export async function getCollectionStatus({ txnId, senderId }) {
  if (!txnId && !senderId) {
    throw new Error('Provide either txnId or senderId');
  }
  if (txnId && senderId) {
    throw new Error('Provide only one of txnId or senderId, not both');
  }

  const params = txnId ? { txnId } : { senderId };
  return getEncrypted('/api/collection/v1/status', params);
}

function formatAmount(amount) {
  return Number(amount).toFixed(2);
}
