const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:4000";

export type PaymentMode = "IMPS" | "NEFT" | "RTGS";
export type TransactionType = "collection" | "payout";

export interface InitiateCollectionInput {
  requestAmount: string;
  remarks?: string;
  senderId?: string;
  productId?: number | string;
  productName?: string;
  quantity?: number;
}

export interface InitiateCollectionResponse {
  senderId?: string;
  txnId?: string;
  txn_id?: string;
  intentUrl?: string;
  intent_url?: string;
  paymentUrl?: string;
  payment_url?: string;
  status?: string;
  statusMessage?: string;
  status_message?: string;
  requestAmount?: string;
}

export interface CollectionStatusResponse extends InitiateCollectionResponse {
  paymentMode?: string;
  utr?: string;
  updatedAt?: string;
}

export interface InitiatePayoutInput {
  sender_id: string;
  amount: string;
  payment_mode: PaymentMode;
  beneficiary_name: string;
  beneficiary_ifsc: string;
  beneficiary_acc_number: string;
  remarks: string;
}

export interface PayoutStatusResponse {
  transaction_id?: string;
  sender_id?: string;
  amount?: string;
  payment_mode?: string;
  status?: string;
  status_message?: string;
  beneficiary?: {
    beneficiary_name?: string;
    beneficiary_ifsc?: string;
    beneficiary_acc_number?: string;
  };
  utr_number?: string;
  remarks?: string;
  created_at?: string;
  updated_at?: string;
}

export interface WalletBalanceResponse {
  availableBalance?: string;
  available_balance?: string;
  balance?: string;
  wallet_id?: string;
  updated_at?: string;
  updatedAt?: string;
}

export interface Beneficiary {
  id: string;
  name: string;
  accountNumber: string;
  ifsc: string;
  mobile: string;
  email: string;
  createdAt: string;
  updatedAt: string;
}

export type BeneficiaryInput = Omit<Beneficiary, "id" | "createdAt" | "updatedAt">;

export interface TransactionRecord {
  id: string;
  type: TransactionType;
  senderId?: string;
  txnId?: string;
  transactionId?: string;
  amount?: string;
  paymentMode?: string;
  beneficiaryName?: string;
  status?: string;
  statusMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  action: string;
  details: Record<string, unknown>;
  createdAt: string;
}

interface ApiErrorOptions {
  status?: number;
  errors?: string[];
  details?: unknown;
}

class ApiError extends Error {
  status?: number;
  errors?: string[];
  details?: unknown;

  constructor(message: string, options: ApiErrorOptions = {}) {
    super(message);
    this.name = "ApiError";
    this.status = options.status;
    this.errors = options.errors;
    this.details = options.details;
  }
}

function buildQuery(params: Record<string, string | number | undefined>) {
  const query = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "") query.set(key, String(value));
  });

  const next = query.toString();
  return next ? `?${next}` : "";
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const text = await response.text();
  const body = text ? JSON.parse(text) : null;

  if (!response.ok || body?.success === false) {
    throw new ApiError(body?.message || "Request failed", {
      status: response.status,
      errors: body?.errors,
      details: body,
    });
  }

  return (body?.data ?? body) as T;
}

export function initiateCollection(input: InitiateCollectionInput) {
  return request<InitiateCollectionResponse | { data: InitiateCollectionResponse }>("/api/collection/initiate", {
    method: "POST",
    body: JSON.stringify(input),
  }).then(normalizeCollectionResponse);
}

export function getCollectionStatus(params: { txnId?: string; senderId?: string }) {
  return request<CollectionStatusResponse | { data: CollectionStatusResponse }>(
    `/api/collection/status${buildQuery({
      txnId: params.txnId,
      senderId: params.senderId,
    })}`,
  ).then(normalizeCollectionResponse);
}

function normalizeCollectionResponse<T extends InitiateCollectionResponse | CollectionStatusResponse>(
  value: T | { data: T },
): T {
  if (value && typeof value === "object" && "data" in value && value.data) {
    return value.data;
  }

  return value as T;
}

export function initiatePayout(input: InitiatePayoutInput) {
  return request<PayoutStatusResponse>("/api/payout/initiate", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function getPayoutStatus(params: { transactionId?: string; senderId?: string }) {
  return request<PayoutStatusResponse>(
    `/api/payout/status${buildQuery({
      transaction_id: params.transactionId,
      sender_id: params.senderId,
    })}`,
  );
}

export function checkWalletBalance(walletId?: string) {
  return request<WalletBalanceResponse>(
    `/api/payout/balance${buildQuery({ wallet_id: walletId })}`,
  );
}

export function listBeneficiaries() {
  return request<Beneficiary[]>("/api/beneficiaries");
}

export function createBeneficiary(input: BeneficiaryInput) {
  return request<Beneficiary>("/api/beneficiaries", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateBeneficiary(id: string, input: BeneficiaryInput) {
  return request<Beneficiary>(`/api/beneficiaries/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export function deleteBeneficiary(id: string) {
  return request<Beneficiary>(`/api/beneficiaries/${id}`, {
    method: "DELETE",
  });
}

export function listTransactions(params: { type?: TransactionType; limit?: number } = {}) {
  return request<TransactionRecord[]>(
    `/api/transactions${buildQuery({ type: params.type, limit: params.limit })}`,
  );
}

export function listAuditLogs(limit = 50) {
  return request<AuditLog[]>(`/api/audit-logs${buildQuery({ limit })}`);
}

export { ApiError };
