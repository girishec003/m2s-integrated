import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataFile = path.resolve(__dirname, '../../data/paywize-store.json');

const initialStore = {
  beneficiaries: [],
  transactions: [],
  webhooks: [],
  auditLogs: [],
};

async function ensureStoreFile() {
  await fs.mkdir(path.dirname(dataFile), { recursive: true });

  try {
    await fs.access(dataFile);
  } catch {
    await fs.writeFile(dataFile, JSON.stringify(initialStore, null, 2));
  }
}

export async function readStore() {
  await ensureStoreFile();
  const raw = await fs.readFile(dataFile, 'utf8');
  return { ...initialStore, ...JSON.parse(raw) };
}

async function writeStore(store) {
  await ensureStoreFile();
  await fs.writeFile(dataFile, JSON.stringify(store, null, 2));
  return store;
}

export async function updateStore(mutator) {
  const store = await readStore();
  const result = await mutator(store);
  await writeStore(store);
  return result;
}

export function createId(prefix) {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
}

export async function addAuditLog(action, details = {}) {
  const log = {
    id: createId('audit'),
    action,
    details,
    createdAt: new Date().toISOString(),
  };

  await updateStore((store) => {
    store.auditLogs.unshift(log);
    store.auditLogs = store.auditLogs.slice(0, 250);
  });

  return log;
}

export async function listAuditLogs(limit = 100) {
  const store = await readStore();
  return store.auditLogs.slice(0, Number(limit) || 100);
}

export async function upsertTransaction(record) {
  const now = new Date().toISOString();

  return updateStore((store) => {
    const key = record.transactionId || record.txnId || record.senderId || record.id;
    const index = store.transactions.findIndex((item) => {
      return [item.transactionId, item.txnId, item.senderId, item.id].includes(key);
    });

    const next = {
      id: index >= 0 ? store.transactions[index].id : createId('txn'),
      createdAt: index >= 0 ? store.transactions[index].createdAt : now,
      updatedAt: now,
      ...store.transactions[index],
      ...record,
    };

    if (index >= 0) store.transactions[index] = next;
    else store.transactions.unshift(next);

    store.transactions = store.transactions.slice(0, 500);
    return next;
  });
}

export async function listTransactions({ type, status, limit = 100 } = {}) {
  const store = await readStore();
  const normalizedStatus = status ? String(status).toLowerCase() : '';

  return store.transactions
    .filter((item) => (type ? item.type === type : true))
    .filter((item) => (
      normalizedStatus ? String(item.status || '').toLowerCase() === normalizedStatus : true
    ))
    .slice(0, Number(limit) || 100);
}

export async function addWebhookEvent(event) {
  const webhook = {
    id: createId('webhook'),
    event,
    createdAt: new Date().toISOString(),
  };

  await updateStore((store) => {
    store.webhooks.unshift(webhook);
    store.webhooks = store.webhooks.slice(0, 250);
  });

  return webhook;
}
