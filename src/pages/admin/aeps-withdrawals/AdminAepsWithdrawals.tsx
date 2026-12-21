import { showToast } from "../../../utils/toast";
import { useState, useEffect, useCallback } from "react";
import {
  Search,
  RefreshCw,
  X,
  Eye,
  Wallet,
  Phone,
  Building2,
  CheckCircle2,
  XCircle,
  Clock,
  HelpCircle,
  Calendar,
} from "lucide-react";
import Pagination from "../../../components/common/Pagination";
import { getAepsCashWithdrawals } from "../../../apis/adminRetailer.apis";
import type {
  AdminTransaction,
  PaginationMeta,
} from "../../../types/admin/retailer";

const STATUS_OPTIONS = [
  { label: "All Statuses", value: "ALL" },
  { label: "Success", value: "success" },
  { label: "Pending", value: "pending" },
  { label: "Failed", value: "failed" },
  { label: "Reversed", value: "reversed" },
] as const;

const formatCurrency = (val?: number) => {
  const num = typeof val === "number" && !Number.isNaN(val) ? val : 0;
  return `₹${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const formatDateTime = (isoString?: string) => {
  if (!isoString) return "—";
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return isoString;
    return d.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  } catch {
    return isoString;
  }
};

const getStatusBadge = (status?: string) => {
  const s = String(status || "").toLowerCase();
  switch (s) {
    case "success":
      return {
        label: "Success",
        bg: "bg-emerald-50 text-emerald-700 border-emerald-200",
        icon: <CheckCircle2 className="h-3 w-3 text-emerald-600" />,
      };
    case "pending":
      return {
        label: "Pending",
        bg: "bg-amber-50 text-amber-700 border-amber-200",
        icon: <Clock className="h-3 w-3 text-amber-600" />,
      };
    case "failed":
      return {
        label: "Failed",
        bg: "bg-rose-50 text-rose-700 border-rose-200",
        icon: <XCircle className="h-3 w-3 text-rose-600" />,
      };
    default:
      return {
        label: status || "Unknown",
        bg: "bg-slate-50 text-slate-700 border-slate-200",
        icon: <HelpCircle className="h-3 w-3 text-slate-500" />,
      };
  }
};

const JsonBlock = ({
  title,
  data,
  accent,
}: {
  title: string;
  data: unknown;
  accent: string;
}) => (
  <div className="rounded-xl border border-slate-200 bg-slate-50">
    <div
      className={`border-b border-slate-200 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider ${accent}`}
    >
      {title}
    </div>
    <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-all p-4 text-[11px] leading-relaxed text-slate-700">
      {data == null ? "—" : typeof data === "string" ? data : JSON.stringify(data, null, 2)}
    </pre>
  </div>
);

export default function AdminAepsWithdrawals() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState<"pending" | "success" | "failed" | "reversed" | "ALL">("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [transactions, setTransactions] = useState<AdminTransaction[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 0,
    hasNextPage: false,
    hasPrevPage: false,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selected, setSelected] = useState<AdminTransaction | null>(null);

  // Debounce search input (400ms)
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchWithdrawals = useCallback(
    async (pageToFetch: number, isManualRefresh = false) => {
      if (isManualRefresh) setIsRefreshing(true);
      else setIsLoading(true);

      try {
        const response = await getAepsCashWithdrawals({
          page: pageToFetch,
          limit: pagination.limit,
          status: status !== "ALL" ? status : undefined,
          search: debouncedSearch.trim() || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        });

        setTransactions(response?.transactions || []);
        setPagination(
          response?.pagination || {
            total: 0,
            page: pageToFetch,
            limit: pagination.limit,
            totalPages: 0,
            hasNextPage: false,
            hasPrevPage: false,
          }
        );
        if (isManualRefresh) {
          showToast("success", "Withdrawals refreshed successfully");
        }
      } catch (err: unknown) {
        console.error("Failed to fetch AEPS cash withdrawals:", err);
        showToast("error", err, "Unable to load AEPS cash withdrawals.");
        setTransactions([]);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [pagination.limit, status, debouncedSearch, startDate, endDate]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchWithdrawals(1);
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchWithdrawals]);

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= pagination.totalPages && newPage !== pagination.page) {
      void fetchWithdrawals(newPage);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleLimitChange = (newLimit: number) => {
    setPagination((prev) => ({ ...prev, limit: newLimit, page: 1 }));
  };

  const clearAllFilters = () => {
    setSearch("");
    setStatus("ALL");
    setStartDate("");
    setEndDate("");
  };

  const hasActiveFilters =
    search.trim() !== "" ||
    status !== "ALL" ||
    startDate !== "" ||
    endDate !== "";

  return (
    <div className="mx-auto w-full space-y-6">
      {/* ── Page Header ── */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#315bd1]">
            System
          </p>
          <div className="mt-1 flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              AEPS Cash Withdrawals
            </h1>
            <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-[#315bd1]">
              {pagination.total.toLocaleString("en-IN")} Total
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Raw provider responses for every retailer cash withdrawal (AEPS).
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchWithdrawals(pagination.page, true)}
          disabled={isLoading || isRefreshing}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
          title="Refresh withdrawal records"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 text-[#315bd1] ${
              isRefreshing ? "animate-spin" : ""
            }`}
          />
          <span>Refresh</span>
        </button>
      </section>

      {/* ── Filters ── */}
      <section className="hp-card rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search retailer name, mobile, txn ID, bank..."
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-8 text-xs text-slate-800 placeholder-slate-400 outline-none transition focus:border-[#315bd1] focus:bg-white"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <div>
            <select
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as "pending" | "success" | "failed" | "reversed" | "ALL")
              }
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 outline-none transition focus:border-[#315bd1] focus:bg-white"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="relative">
            <Calendar className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-700 outline-none transition focus:border-[#315bd1] focus:bg-white"
              title="From date"
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-700 outline-none transition focus:border-[#315bd1] focus:bg-white"
                title="To date"
              />
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 px-3 text-xs font-bold text-slate-600 transition hover:bg-slate-200"
                title="Clear all active filters"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </section>

      {/* ── Table ── */}
      <section className="hp-card overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-[#315bd1]" />
            <h2 className="text-sm font-bold text-slate-900">
              Cash Withdrawal Records
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">Rows per page:</span>
            <select
              value={pagination.limit}
              onChange={(e) => handleLimitChange(Number(e.target.value))}
              className="h-7 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-bold text-slate-700 outline-none focus:border-[#315bd1]"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
        </div>

        {isLoading ? (
          <div className="divide-y divide-slate-100 p-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="flex items-center justify-between py-3">
                <div className="h-4 w-28 animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-40 animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-24 animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-48 animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-20 animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-16 animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-16 animate-pulse rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <div className="py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#315bd1]">
              <Wallet className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-slate-800">
              No Cash Withdrawals Found
            </h3>
            <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
              {hasActiveFilters
                ? "No records match your active filters. Try adjusting or clearing them."
                : "No AEPS cash withdrawal transactions have been recorded yet."}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-3 inline-flex items-center rounded-xl bg-[#315bd1] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#2849a8]"
              >
                Reset All Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[10px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-bold">DATE & TIME</th>
                  <th className="px-5 py-3 font-bold">RETAILER</th>
                  <th className="px-5 py-3 font-bold">TRANSACTION ID</th>
                  <th className="px-5 py-3 font-bold">BANK</th>
                  <th className="px-5 py-3 font-bold">AMOUNT</th>
                  <th className="px-5 py-3 font-bold">PROVIDER STATUS</th>
                  <th className="px-5 py-3 font-bold">STATUS</th>
                  <th className="px-5 py-3 font-bold text-center">RESPONSE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.map((tx) => {
                  const statusInfo = getStatusBadge(tx.status);
                  const retailer = tx.wallet?.user;
                  return (
                    <tr
                      key={tx._id || tx.transactionId}
                      className="text-slate-600 transition hover:bg-slate-50/60"
                    >
                      <td className="px-5 py-3.5 text-slate-500">
                        {formatDateTime(tx.createdAt)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#315bd1]">
                            <Phone className="h-3.5 w-3.5" />
                          </div>
                          <div>
                            <p className="font-bold text-slate-800">
                              {retailer?.fullName || "—"}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {retailer?.mobile ? `+91 ${retailer.mobile}` : "—"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="font-mono font-bold text-[#315bd1]">
                          {tx.transactionId || tx.providerTxnId || "—"}
                        </span>
                        {tx.providerTxnId && tx.providerTxnId !== tx.transactionId && (
                          <p className="text-[10px] text-slate-400">
                            Provider: {tx.providerTxnId}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="inline-flex items-center gap-1 text-slate-600">
                          <Building2 className="h-3.5 w-3.5 text-slate-400" />
                          {tx.payee?.bankName || "—"}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-bold text-slate-900">
                        {formatCurrency(tx.amount)}
                      </td>
                      <td className="px-5 py-3.5">
                        {tx.providerStatus ? (
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                              String(tx.providerStatus).toUpperCase() === "SUCCESS"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                : "border-rose-200 bg-rose-50 text-rose-700"
                            }`}
                          >
                            {tx.providerStatus}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusInfo.bg}`}
                        >
                          {statusInfo.icon}
                          {statusInfo.label}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <button
                          type="button"
                          onClick={() => setSelected(tx)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-[#315bd1] transition hover:bg-blue-50"
                        >
                          <Eye className="h-3 w-3" />
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* ── Pagination Footer ── */}
        {!isLoading && transactions.length > 0 && (
          <div className="border-t border-slate-100 px-5 py-4">
            <Pagination
              currentPage={pagination.page}
              totalPages={pagination.totalPages}
              totalItems={pagination.total}
              pageSize={pagination.limit}
              onPageChange={handlePageChange}
            />
          </div>
        )}
      </section>

      {/* ── Response Detail Modal ── */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                  <Wallet className="h-5 w-5 text-[#315bd1]" /> AEPS Cash Withdrawal
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {formatDateTime(selected.createdAt)} · Txn{" "}
                  {selected.transactionId || "—"}
                </p>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Meta strip */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-[10px] font-bold uppercase text-slate-400">
                    Retailer
                  </p>
                  <p className="mt-1 text-xs font-semibold text-slate-800">
                    {selected.wallet?.user?.fullName || "—"}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {selected.wallet?.user?.mobile
                      ? `+91 ${selected.wallet.user.mobile}`
                      : "—"}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-[10px] font-bold uppercase text-slate-400">
                    Amount
                  </p>
                  <p className="mt-1 text-xs font-semibold text-slate-800">
                    {formatCurrency(selected.amount)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-[10px] font-bold uppercase text-slate-400">
                    Bank
                  </p>
                  <p className="mt-1 text-xs font-semibold text-slate-800">
                    {selected.payee?.bankName || "—"}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-[10px] font-bold uppercase text-slate-400">
                    Status
                  </p>
                  <p className="mt-1">
                    {(() => {
                      const info = getStatusBadge(selected.status);
                      return (
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${info.bg}`}
                        >
                          {info.label}
                        </span>
                      );
                    })()}
                  </p>
                </div>
              </div>

              {selected.description && (
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-[10px] font-bold uppercase text-slate-400">
                    Description
                  </p>
                  <p className="mt-1 text-xs font-medium text-slate-700">
                    {selected.description}
                  </p>
                  {selected.failureReason && (
                    <p className="mt-1 text-[11px] font-semibold text-rose-600">
                      Failure: {selected.failureReason}
                    </p>
                  )}
                </div>
              )}

              <JsonBlock
                title="Provider Response (raw)"
                data={selected.providerInitResponse}
                accent="text-amber-700"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
