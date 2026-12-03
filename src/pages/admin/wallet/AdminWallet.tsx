import { useCallback, useEffect, useState } from "react";
import {
  IndianRupee,
  Loader2,
  RefreshCw,
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
} from "lucide-react";
import { showToast } from "../../../utils/toast";
import {
  getAdminWalletBalance,
  getAdminWalletTransactions,
  type AdminWalletBalance,
  type AdminWalletTransaction,
} from "../../../services/api/admin/adminWalletApi";

const formatAmount = (val: number) =>
  Number(val || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const formatDate = (iso?: string) => {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
};

export default function AdminWallet() {
  const [balance, setBalance] = useState<AdminWalletBalance | null>(null);
  const [transactions, setTransactions] = useState<AdminWalletTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [txLoading, setTxLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const loadBalance = useCallback(async () => {
    const res = await getAdminWalletBalance();
    if (res?.data) setBalance(res.data);
  }, []);

  const loadTransactions = useCallback(async (pageNum = 1) => {
    setTxLoading(true);
    try {
      const res = await getAdminWalletTransactions({ page: pageNum, limit: 15 });
      setTransactions(Array.isArray(res?.data) ? res.data : []);
      setTotalPages(res?.meta?.totalPages || 1);
      setPage(res?.meta?.page || pageNum);
    } finally {
      setTxLoading(false);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([loadBalance(), loadTransactions(1)]);
    } catch (err) {
      showToast("error", err, "Failed to load admin wallet");
    } finally {
      setLoading(false);
    }
  }, [loadBalance, loadTransactions]);

  /* eslint-disable react-hooks/set-state-in-effect -- initial admin wallet load */
  useEffect(() => {
    refreshAll();
  }, [refreshAll]);
  /* eslint-enable react-hooks/set-state-in-effect */

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">Admin Wallet</h1>
          <p className="text-sm text-slate-500">
            Amounts debited from retailer wallets are credited here.
          </p>
        </div>
        <button
          type="button"
          onClick={refreshAll}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50 to-white p-5 shadow-sm">
          <div className="mb-2 flex items-center gap-2 text-emerald-600">
            <Wallet className="h-4 w-4" />
            <span className="text-[11px] font-bold uppercase tracking-wider">Available Balance</span>
          </div>
          <p className="text-2xl font-extrabold text-emerald-700">
            {loading && !balance ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              `₹${formatAmount(balance?.availableBalance ?? 0)}`
            )}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <div className="mb-2 flex items-center gap-2 text-slate-500">
            <IndianRupee className="h-4 w-4" />
            <span className="text-[11px] font-bold uppercase tracking-wider">Total Balance</span>
          </div>
          <p className="text-2xl font-extrabold text-slate-800">
            ₹{formatAmount(balance?.balance ?? 0)}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-100 bg-amber-50/60 p-5 shadow-sm">
          <div className="mb-2 flex items-center gap-2 text-amber-600">
            <ArrowDownLeft className="h-4 w-4" />
            <span className="text-[11px] font-bold uppercase tracking-wider">On Hold</span>
          </div>
          <p className="text-2xl font-extrabold text-amber-700">
            ₹{formatAmount(balance?.holdBalance ?? 0)}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-800">Recent Wallet Activity</h2>
          {txLoading && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
        </div>

        {transactions.length === 0 && !txLoading ? (
          <p className="py-10 text-center text-sm text-slate-400">
            No admin wallet transactions yet. Debit a retailer wallet to see credits here.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="px-3 py-2 font-bold">Txn ID</th>
                  <th className="px-3 py-2 font-bold">Type</th>
                  <th className="px-3 py-2 font-bold">From / To</th>
                  <th className="px-3 py-2 font-bold">Amount</th>
                  <th className="px-3 py-2 font-bold">Balance After</th>
                  <th className="px-3 py-2 font-bold">Date</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((txn) => {
                  const isCredit = txn.type === "credit";
                  return (
                    <tr key={txn.id} className="border-b border-slate-50 hover:bg-slate-50/70">
                      <td className="px-3 py-3 font-mono text-xs text-slate-600">{txn.id}</td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            isCredit
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {isCredit ? (
                            <ArrowDownLeft className="h-3 w-3" />
                          ) : (
                            <ArrowUpRight className="h-3 w-3" />
                          )}
                          {txn.type}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-semibold text-slate-800">{txn.payee?.name || "-"}</p>
                        <p className="text-xs text-slate-400">
                          {txn.payee?.mobile || txn.payee?.shopName || txn.description || ""}
                        </p>
                      </td>
                      <td
                        className={`px-3 py-3 font-bold ${
                          isCredit ? "text-emerald-600" : "text-rose-600"
                        }`}
                      >
                        {isCredit ? "+" : "-"}₹{formatAmount(txn.amount)}
                      </td>
                      <td className="px-3 py-3 text-slate-700">
                        ₹{formatAmount(txn.balanceAfter ?? 0)}
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-500">{formatDate(txn.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-4 flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={page <= 1 || txLoading}
              onClick={() => loadTransactions(page - 1)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 disabled:opacity-40"
            >
              Prev
            </button>
            <span className="text-xs text-slate-500">
              Page {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages || txLoading}
              onClick={() => loadTransactions(page + 1)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
