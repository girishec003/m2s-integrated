import { Router } from 'express';
import {
  addAuditLog,
  createId,
  listAuditLogs,
  listTransactions,
  readStore,
  updateStore,
} from '../services/store.js';

const router = Router();
const asyncRoute = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

const isEmail = (value) => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const isMobile = (value) => !value || /^[6-9]\d{9}$/.test(value);
const isIfsc = (value) => /^[A-Z]{4}0[A-Z0-9]{6}$/.test(value);

function sanitizeBeneficiary(input) {
  return {
    name: String(input.name || '').trim(),
    accountNumber: String(input.accountNumber || '').trim(),
    ifsc: String(input.ifsc || '').trim().toUpperCase(),
    mobile: String(input.mobile || '').trim(),
    email: String(input.email || '').trim().toLowerCase(),
  };
}

function validateBeneficiary(input) {
  const errors = [];

  if (!input.name) errors.push('Beneficiary name is required');
  if (!input.accountNumber || input.accountNumber.length < 6) {
    errors.push('Account number must be at least 6 characters');
  }
  if (!input.ifsc || !isIfsc(input.ifsc)) errors.push('IFSC code is invalid');
  if (!isMobile(input.mobile)) errors.push('Mobile number must be a valid Indian mobile number');
  if (!isEmail(input.email)) errors.push('Email address is invalid');

  return errors;
}

router.get('/beneficiaries', asyncRoute(async (_req, res) => {
  const store = await readStore();
  res.json({ success: true, data: store.beneficiaries });
}));

router.post('/beneficiaries', asyncRoute(async (req, res) => {
  const input = sanitizeBeneficiary(req.body);
  const errors = validateBeneficiary(input);

  if (errors.length) {
    return res.status(400).json({ success: false, errors });
  }

  const now = new Date().toISOString();
  const beneficiary = {
    id: createId('bene'),
    ...input,
    createdAt: now,
    updatedAt: now,
  };

  await updateStore((store) => {
    const exists = store.beneficiaries.some((item) => (
      item.accountNumber === beneficiary.accountNumber && item.ifsc === beneficiary.ifsc
    ));

    if (exists) {
      const err = new Error('Beneficiary already exists');
      err.status = 409;
      throw err;
    }

    store.beneficiaries.unshift(beneficiary);
  });

  await addAuditLog('beneficiary.created', {
    beneficiaryId: beneficiary.id,
    name: beneficiary.name,
  });

  res.status(201).json({ success: true, data: beneficiary });
}));

router.put('/beneficiaries/:id', asyncRoute(async (req, res) => {
  const input = sanitizeBeneficiary(req.body);
  const errors = validateBeneficiary(input);

  if (errors.length) {
    return res.status(400).json({ success: false, errors });
  }

  const updated = await updateStore((store) => {
    const index = store.beneficiaries.findIndex((item) => item.id === req.params.id);
    if (index === -1) return null;

    store.beneficiaries[index] = {
      ...store.beneficiaries[index],
      ...input,
      updatedAt: new Date().toISOString(),
    };

    return store.beneficiaries[index];
  });

  if (!updated) {
    return res.status(404).json({ success: false, message: 'Beneficiary not found' });
  }

  await addAuditLog('beneficiary.updated', {
    beneficiaryId: updated.id,
    name: updated.name,
  });

  res.json({ success: true, data: updated });
}));

router.delete('/beneficiaries/:id', asyncRoute(async (req, res) => {
  const removed = await updateStore((store) => {
    const index = store.beneficiaries.findIndex((item) => item.id === req.params.id);
    if (index === -1) return null;
    const [beneficiary] = store.beneficiaries.splice(index, 1);
    return beneficiary;
  });

  if (!removed) {
    return res.status(404).json({ success: false, message: 'Beneficiary not found' });
  }

  await addAuditLog('beneficiary.deleted', {
    beneficiaryId: removed.id,
    name: removed.name,
  });

  res.json({ success: true, data: removed });
}));

router.get('/transactions', asyncRoute(async (req, res) => {
  const data = await listTransactions(req.query);
  res.json({ success: true, data });
}));

router.get('/audit-logs', asyncRoute(async (req, res) => {
  const data = await listAuditLogs(req.query.limit);
  res.json({ success: true, data });
}));

router.use((err, _req, res, next) => {
  if (!err) return next();
  res.status(err.status || 500).json({ success: false, message: err.message });
});

export default router;
