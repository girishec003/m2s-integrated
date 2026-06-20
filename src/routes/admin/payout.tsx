import { createFileRoute, Link } from "@tanstack/react-router";
import type { ComponentType } from "react";
import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  History,
  IndianRupee,
  Pencil,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Users,
  Wallet,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ApiError,
  checkWalletBalance,
  createBeneficiary,
  deleteBeneficiary,
  getPayoutStatus,
  initiatePayout,
  listAuditLogs,
  listBeneficiaries,
  listTransactions,
  updateBeneficiary,
  type AuditLog,
  type Beneficiary,
  type BeneficiaryInput,
  type PaymentMode,
  type PayoutStatusResponse,
  type TransactionRecord,
  type WalletBalanceResponse,
} from "@/lib/paymentsApi";

export const Route = createFileRoute("/admin/payout")({
  head: () => ({
    meta: [
      { title: "Paywize Payouts | Monday2Sunday" },
      {
        name: "description",
        content: "Beneficiary management, payout initiation, wallet balance, and Paywize transaction tracking.",
      },
    ],
  }),
  component: PayoutsRoute,
});

type Banner = { kind: "success" | "error"; text: string } | null;

interface PayoutForm {
  sender_id: string;
  amount: string;
  payment_mode: PaymentMode;
  beneficiary_name: string;
  beneficiary_ifsc: string;
  beneficiary_acc_number: string;
  remarks: string;
}

const emptyBeneficiary: BeneficiaryInput = {
  name: "",
  accountNumber: "",
  ifsc: "",
  mobile: "",
  email: "",
};

const createPayoutForm = (): PayoutForm => ({
  sender_id: `M2S-PAYOUT-${Date.now()}`,
  amount: "",
  payment_mode: "IMPS",
  beneficiary_name: "",
  beneficiary_ifsc: "",
  beneficiary_acc_number: "",
  remarks: "VendorPayout",
});

function PayoutsRoute() {
  const [activeTab, setActiveTab] = useState("beneficiaries");
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [beneficiaryDraft, setBeneficiaryDraft] = useState<BeneficiaryInput>(emptyBeneficiary);
  const [editingBeneficiaryId, setEditingBeneficiaryId] = useState<string | null>(null);
  const [beneficiarySearch, setBeneficiarySearch] = useState("");
  const [payoutForm, setPayoutForm] = useState<PayoutForm>(createPayoutForm);
  const [wallet, setWallet] = useState<WalletBalanceResponse | null>(null);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [lastPayout, setLastPayout] = useState<PayoutStatusResponse | null>(null);
  const [banner, setBanner] = useState<Banner>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    void refreshAll();
  }, []);

  const filteredBeneficiaries = useMemo(() => {
    const needle = beneficiarySearch.trim().toLowerCase();
    if (!needle) return beneficiaries;

    return beneficiaries.filter((beneficiary) => {
      return [
        beneficiary.name,
        beneficiary.accountNumber,
        beneficiary.ifsc,
        beneficiary.mobile,
        beneficiary.email,
      ].some((value) => value.toLowerCase().includes(needle));
    });
  }, [beneficiaries, beneficiarySearch]);

  const payoutTransactions = transactions.filter((transaction) => transaction.type === "payout");
  const collectionTransactions = transactions.filter((transaction) => transaction.type === "collection");
  const walletBalance = wallet?.availableBalance || wallet?.available_balance || wallet?.balance || "0.00";

  async function refreshAll() {
    setLoading(true);
    setBanner(null);

    const [beneficiaryResult, transactionResult, auditResult, walletResult] = await Promise.allSettled([
      listBeneficiaries(),
      listTransactions({ limit: 100 }),
      listAuditLogs(50),
      checkWalletBalance(),
    ]);

    if (beneficiaryResult.status === "fulfilled") setBeneficiaries(beneficiaryResult.value);
    if (transactionResult.status === "fulfilled") setTransactions(transactionResult.value);
    if (auditResult.status === "fulfilled") setAuditLogs(auditResult.value);
    if (walletResult.status === "fulfilled") setWallet(walletResult.value);

    const failures = [beneficiaryResult, transactionResult, auditResult, walletResult].filter(
      (result) => result.status === "rejected",
    );

    if (failures.length) {
      setBanner({
        kind: "error",
        text: "Some Paywize admin data could not be refreshed. Check that the backend server is running.",
      });
    }

    setLoading(false);
  }

  function showError(error: unknown, fallback: string) {
    if (error instanceof ApiError && error.errors?.length) {
      setBanner({ kind: "error", text: error.errors.join(", ") });
      return;
    }

    setBanner({
      kind: "error",
      text: error instanceof Error ? error.message : fallback,
    });
  }

  function updateBeneficiaryDraft<K extends keyof BeneficiaryInput>(
    key: K,
    value: BeneficiaryInput[K],
  ) {
    setBeneficiaryDraft((current) => ({ ...current, [key]: value }));
  }

  async function handleSaveBeneficiary(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setBanner(null);

    try {
      if (editingBeneficiaryId) {
        await updateBeneficiary(editingBeneficiaryId, beneficiaryDraft);
        setBanner({ kind: "success", text: "Beneficiary updated." });
      } else {
        await createBeneficiary(beneficiaryDraft);
        setBanner({ kind: "success", text: "Beneficiary added." });
      }

      setBeneficiaryDraft(emptyBeneficiary);
      setEditingBeneficiaryId(null);
      setBeneficiaries(await listBeneficiaries());
      setAuditLogs(await listAuditLogs(50));
    } catch (error) {
      showError(error, "Unable to save beneficiary.");
    } finally {
      setLoading(false);
    }
  }

  function startEditBeneficiary(beneficiary: Beneficiary) {
    setEditingBeneficiaryId(beneficiary.id);
    setBeneficiaryDraft({
      name: beneficiary.name,
      accountNumber: beneficiary.accountNumber,
      ifsc: beneficiary.ifsc,
      mobile: beneficiary.mobile,
      email: beneficiary.email,
    });
  }

  async function handleDeleteBeneficiary(id: string) {
    setLoading(true);
    setBanner(null);

    try {
      await deleteBeneficiary(id);
      setBeneficiaries(await listBeneficiaries());
      setAuditLogs(await listAuditLogs(50));
      setBanner({ kind: "success", text: "Beneficiary deleted." });
    } catch (error) {
      showError(error, "Unable to delete beneficiary.");
    } finally {
      setLoading(false);
    }
  }

  function chooseBeneficiary(beneficiary: Beneficiary) {
    setPayoutForm((current) => ({
      ...current,
      beneficiary_name: beneficiary.name,
      beneficiary_ifsc: beneficiary.ifsc,
      beneficiary_acc_number: beneficiary.accountNumber,
    }));
    setActiveTab("create");
  }

  function updatePayoutForm<K extends keyof PayoutForm>(key: K, value: PayoutForm[K]) {
    setPayoutForm((current) => ({ ...current, [key]: value }));
  }

  async function handleCreatePayout(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setBanner(null);

    try {
      const payout = await initiatePayout(payoutForm);
      setLastPayout(payout);
      setPayoutForm(createPayoutForm());
      setTransactions(await listTransactions({ limit: 100 }));
      setAuditLogs(await listAuditLogs(50));
      setBanner({ kind: "success", text: "Payout request sent to Paywize sandbox." });
      setActiveTab("history");
    } catch (error) {
      showError(error, "Unable to initiate payout.");
    } finally {
      setLoading(false);
    }
  }

  async function refreshPayoutStatus(transaction: TransactionRecord) {
    setLoading(true);
    setBanner(null);

    try {
      await getPayoutStatus({
        transactionId: transaction.transactionId,
        senderId: transaction.transactionId ? undefined : transaction.senderId,
      });
      setTransactions(await listTransactions({ limit: 100 }));
      setBanner({ kind: "success", text: "Payout status refreshed." });
    } catch (error) {
      showError(error, "Unable to refresh payout status.");
    } finally {
      setLoading(false);
    }
  }

  async function refreshWallet() {
    setLoading(true);
    setBanner(null);

    try {
      setWallet(await checkWalletBalance());
      setAuditLogs(await listAuditLogs(50));
      setBanner({ kind: "success", text: "Wallet balance refreshed." });
    } catch (error) {
      showError(error, "Unable to refresh wallet balance.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#F7F5F2] text-[#1A1A2E]">
      <header className="border-b border-[#E5E0D8] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-5 md:flex-row md:items-center md:justify-between md:px-8">
          <div>
            <Link to="/" className="text-sm font-semibold text-[#6B6B6B] hover:text-[#E8833A]">
              Monday2Sunday
            </Link>
            <h1 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl">
              Paywize Payouts
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={refreshAll} disabled={loading}>
              <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            <Button onClick={() => setActiveTab("create")}>
              <Send className="mr-2 h-4 w-4" />
              New Payout
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-6 px-5 py-6 md:px-8">
        {banner && (
          <div
            className={`flex items-start gap-2 rounded-md border px-4 py-3 text-sm ${
              banner.kind === "success"
                ? "border-green-200 bg-green-50 text-green-800"
                : "border-red-200 bg-red-50 text-red-800"
            }`}
          >
            {banner.kind === "success" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4" />
            )}
            <span>{banner.text}</span>
          </div>
        )}

        <section className="grid gap-4 md:grid-cols-4">
          <SummaryTile icon={Users} label="Beneficiaries" value={String(beneficiaries.length)} />
          <SummaryTile icon={Send} label="Payouts" value={String(payoutTransactions.length)} />
          <SummaryTile icon={History} label="Collections" value={String(collectionTransactions.length)} />
          <SummaryTile icon={Wallet} label="Wallet Balance" value={`INR ${walletBalance}`} />
        </section>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid h-auto w-full grid-cols-2 rounded-md bg-white p-1 md:w-[720px] md:grid-cols-4">
            <TabsTrigger value="beneficiaries">Beneficiaries</TabsTrigger>
            <TabsTrigger value="create">Create Payout</TabsTrigger>
            <TabsTrigger value="history">Payout History</TabsTrigger>
            <TabsTrigger value="wallet">Wallet Balance</TabsTrigger>
          </TabsList>

          <TabsContent value="beneficiaries" className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-[390px_1fr]">
              <Card>
                <CardHeader>
                  <CardTitle>{editingBeneficiaryId ? "Edit Beneficiary" : "Add Beneficiary"}</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSaveBeneficiary} className="space-y-4">
                    <TextField
                      id="beneficiaryName"
                      label="Beneficiary Name"
                      value={beneficiaryDraft.name}
                      onChange={(value) => updateBeneficiaryDraft("name", value)}
                      required
                    />
                    <TextField
                      id="accountNumber"
                      label="Account Number"
                      value={beneficiaryDraft.accountNumber}
                      onChange={(value) => updateBeneficiaryDraft("accountNumber", value)}
                      required
                    />
                    <TextField
                      id="ifsc"
                      label="IFSC Code"
                      value={beneficiaryDraft.ifsc}
                      onChange={(value) => updateBeneficiaryDraft("ifsc", value.toUpperCase())}
                      maxLength={11}
                      required
                    />
                    <TextField
                      id="mobile"
                      label="Mobile Number"
                      value={beneficiaryDraft.mobile}
                      onChange={(value) => updateBeneficiaryDraft("mobile", value)}
                    />
                    <TextField
                      id="email"
                      label="Email Address"
                      type="email"
                      value={beneficiaryDraft.email}
                      onChange={(value) => updateBeneficiaryDraft("email", value)}
                    />
                    <div className="flex gap-2">
                      <Button type="submit" className="flex-1" disabled={loading}>
                        {editingBeneficiaryId ? "Save Changes" : "Add Beneficiary"}
                      </Button>
                      {editingBeneficiaryId && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            setEditingBeneficiaryId(null);
                            setBeneficiaryDraft(emptyBeneficiary);
                          }}
                        >
                          Cancel
                        </Button>
                      )}
                    </div>
                  </form>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Saved Beneficiaries</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="relative">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#6B6B6B]" />
                    <Input
                      className="pl-9"
                      placeholder="Search name, account, IFSC, mobile, or email"
                      value={beneficiarySearch}
                      onChange={(event) => setBeneficiarySearch(event.target.value)}
                    />
                  </div>
                  <div className="overflow-x-auto rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Name</TableHead>
                          <TableHead>Account</TableHead>
                          <TableHead>IFSC</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredBeneficiaries.map((beneficiary) => (
                          <TableRow key={beneficiary.id}>
                            <TableCell>
                              <div className="font-medium">{beneficiary.name}</div>
                              <div className="text-xs text-[#6B6B6B]">{beneficiary.email || beneficiary.mobile}</div>
                            </TableCell>
                            <TableCell>{beneficiary.accountNumber}</TableCell>
                            <TableCell>{beneficiary.ifsc}</TableCell>
                            <TableCell>
                              <div className="flex justify-end gap-2">
                                <Button size="sm" variant="outline" onClick={() => chooseBeneficiary(beneficiary)}>
                                  Use
                                </Button>
                                <Button size="icon" variant="ghost" onClick={() => startEditBeneficiary(beneficiary)}>
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button size="icon" variant="ghost" onClick={() => void handleDeleteBeneficiary(beneficiary.id)}>
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                        {!filteredBeneficiaries.length && (
                          <TableRow>
                            <TableCell colSpan={4} className="py-8 text-center text-sm text-[#6B6B6B]">
                              No beneficiaries found.
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="create">
            <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
              <Card>
                <CardHeader>
                  <CardTitle>Create Payout</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleCreatePayout} className="grid gap-4 md:grid-cols-2">
                    <TextField
                      id="senderId"
                      label="Sender Reference ID"
                      value={payoutForm.sender_id}
                      onChange={(value) => updatePayoutForm("sender_id", value)}
                      maxLength={38}
                      required
                    />
                    <TextField
                      id="amount"
                      label="Amount"
                      type="number"
                      value={payoutForm.amount}
                      onChange={(value) => updatePayoutForm("amount", value)}
                      required
                    />
                    <div className="space-y-2">
                      <Label htmlFor="paymentMode">Payment Mode</Label>
                      <select
                        id="paymentMode"
                        value={payoutForm.payment_mode}
                        onChange={(event) => updatePayoutForm("payment_mode", event.target.value as PaymentMode)}
                        className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                      >
                        <option value="IMPS">IMPS</option>
                        <option value="NEFT">NEFT</option>
                        <option value="RTGS">RTGS</option>
                      </select>
                    </div>
                    <TextField
                      id="remarks"
                      label="Remarks"
                      value={payoutForm.remarks}
                      onChange={(value) => updatePayoutForm("remarks", value)}
                      maxLength={20}
                      required
                    />
                    <TextField
                      id="payoutBeneficiaryName"
                      label="Beneficiary Name"
                      value={payoutForm.beneficiary_name}
                      onChange={(value) => updatePayoutForm("beneficiary_name", value)}
                      required
                    />
                    <TextField
                      id="payoutIfsc"
                      label="IFSC Code"
                      value={payoutForm.beneficiary_ifsc}
                      onChange={(value) => updatePayoutForm("beneficiary_ifsc", value.toUpperCase())}
                      maxLength={11}
                      required
                    />
                    <div className="md:col-span-2">
                      <TextField
                        id="payoutAccount"
                        label="Account Number"
                        value={payoutForm.beneficiary_acc_number}
                        onChange={(value) => updatePayoutForm("beneficiary_acc_number", value)}
                        required
                      />
                    </div>
                    <div className="md:col-span-2">
                      <Button type="submit" disabled={loading}>
                        <IndianRupee className="mr-2 h-4 w-4" />
                        Initiate Payout
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Last Payout</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  {lastPayout ? (
                    <>
                      <StatusPill status={lastPayout.status || "Initiated"} />
                      <DetailRow label="Transaction ID" value={lastPayout.transaction_id || "-"} />
                      <DetailRow label="Reference ID" value={lastPayout.sender_id || "-"} />
                      <DetailRow label="Message" value={lastPayout.status_message || "-"} />
                    </>
                  ) : (
                    <p className="text-[#6B6B6B]">Submit a payout to see sandbox response details here.</p>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="history">
            <Card>
              <CardHeader>
                <CardTitle>Payout History</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Reference</TableHead>
                        <TableHead>Beneficiary</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Updated</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {payoutTransactions.map((transaction) => (
                        <TableRow key={transaction.id}>
                          <TableCell>
                            <div className="font-medium">{transaction.senderId || "-"}</div>
                            <div className="text-xs text-[#6B6B6B]">{transaction.transactionId || "No txn id yet"}</div>
                          </TableCell>
                          <TableCell>{transaction.beneficiaryName || "-"}</TableCell>
                          <TableCell>{transaction.amount ? `INR ${transaction.amount}` : "-"}</TableCell>
                          <TableCell><StatusPill status={transaction.status || "Unknown"} /></TableCell>
                          <TableCell>{formatDate(transaction.updatedAt)}</TableCell>
                          <TableCell className="text-right">
                            <Button size="sm" variant="outline" onClick={() => void refreshPayoutStatus(transaction)}>
                              Refresh
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                      {!payoutTransactions.length && (
                        <TableRow>
                          <TableCell colSpan={6} className="py-8 text-center text-sm text-[#6B6B6B]">
                            No payout transactions recorded yet.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="wallet">
            <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
              <Card>
                <CardHeader>
                  <CardTitle>Wallet Balance</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="rounded-md bg-[#1A1A2E] p-5 text-white">
                    <div className="text-xs uppercase tracking-[0.2em] text-white/60">Available</div>
                    <div className="mt-2 text-3xl font-bold">INR {walletBalance}</div>
                    <div className="mt-2 text-xs text-white/60">
                      {wallet?.updated_at || wallet?.updatedAt ? formatDate(wallet.updated_at || wallet.updatedAt) : "Not refreshed yet"}
                    </div>
                  </div>
                  <Button onClick={refreshWallet} disabled={loading} className="w-full">
                    <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                    Refresh Balance
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Audit Logs</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {auditLogs.map((log) => (
                      <div key={log.id} className="rounded-md border bg-white px-3 py-2">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-sm font-semibold">{log.action}</span>
                          <span className="text-xs text-[#6B6B6B]">{formatDate(log.createdAt)}</span>
                        </div>
                        <pre className="mt-1 overflow-x-auto text-xs text-[#6B6B6B]">
                          {JSON.stringify(log.details, null, 2)}
                        </pre>
                      </div>
                    ))}
                    {!auditLogs.length && (
                      <div className="rounded-md border bg-white p-6 text-center text-sm text-[#6B6B6B]">
                        No audit logs recorded yet.
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>

        <div className="flex items-center gap-2 text-xs text-[#6B6B6B]">
          <ShieldCheck className="h-4 w-4" />
          Paywize credentials and AES-GCM encryption stay on the local backend server.
        </div>
      </div>
    </main>
  );
}

function SummaryTile({
  icon: Icon,
  label,
  value,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-md border border-[#E5E0D8] bg-white p-4">
      <div className="flex items-center gap-3">
        <div className="rounded-md bg-[#F7F5F2] p-2 text-[#E8833A]">
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <div className="text-xs text-[#6B6B6B]">{label}</div>
          <div className="text-xl font-bold">{value}</div>
        </div>
      </div>
    </div>
  );
}

function TextField({
  id,
  label,
  value,
  onChange,
  type = "text",
  maxLength,
  required,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  maxLength?: number;
  required?: boolean;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        value={value}
        maxLength={maxLength}
        required={required}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[#6B6B6B]">{label}</span>
      <span className="break-all text-right font-medium">{value}</span>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const normalized = status.toLowerCase();
  const tone = normalized.includes("success")
    ? "bg-green-50 text-green-700 border-green-200"
    : normalized.includes("fail")
      ? "bg-red-50 text-red-700 border-red-200"
      : "bg-amber-50 text-amber-700 border-amber-200";

  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${tone}`}>
      {status}
    </span>
  );
}

function formatDate(value?: string) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
