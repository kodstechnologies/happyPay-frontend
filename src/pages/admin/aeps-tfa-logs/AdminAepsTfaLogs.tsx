import { showToast } from "../../../utils/toast";
import { useState, useEffect, useCallback } from "react";
import {
  Search,
  RefreshCw,
  X,
  Eye,
  ShieldCheck,
  Phone,
  Fingerprint,
  CheckCircle2,
  XCircle,
  Calendar,
} from "lucide-react";
import Pagination from "../../../components/common/Pagination";
import { getAepsTfaLogs } from "../../../apis/adminRetailer.apis";
import type {
  AepsTfaLog,
  PaginationMeta,
} from "../../../types/admin/retailer";

const STATUS_OPTIONS = [
  { label: "All Statuses", value: "ALL" },
  { label: "Success", value: "success" },
  { label: "Failed", value: "failed" },
] as const;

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

const JsonBlock = ({
  title,
  data,
}: {
  title: string;
  data: unknown;
}) => (
  <div className="rounded-xl border border-slate-200 bg-slate-50">
    <div className="border-b border-slate-200 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
      {title}
    </div>
    <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-all p-4 text-[11px] leading-relaxed text-slate-700">
      {data == null ? "—" : typeof data === "string" ? data : JSON.stringify(data, null, 2)}
    </pre>
  </div>
);

export default function AdminAepsTfaLogs() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState<"success" | "failed" | "ALL">("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [logs, setLogs] = useState<AepsTfaLog[]>([]);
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
  const [selected, setSelected] = useState<AepsTfaLog | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchLogs = useCallback(
    async (pageToFetch: number, isManualRefresh = false) => {
      if (isManualRefresh) setIsRefreshing(true);
      else setIsLoading(true);

      try {
        const response = await getAepsTfaLogs({
          page: pageToFetch,
          limit: pagination.limit,
          status: status !== "ALL" ? status : undefined,
          search: debouncedSearch.trim() || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        });

        setLogs(response?.transactions || []);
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
          showToast("success", "TFA logs refreshed successfully");
        }
      } catch (err: unknown) {
        console.error("Failed to fetch AEPS TFA logs:", err);
        showToast("error", err, "Unable to load AEPS TFA logs.");
        setLogs([]);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [pagination.limit, status, debouncedSearch, startDate, endDate]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchLogs(1);
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchLogs]);

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= pagination.totalPages && newPage !== pagination.page) {
      void fetchLogs(newPage);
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
    search.trim() !== "" || status !== "ALL" || startDate !== "" || endDate !== "";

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
              AEPS TFA Logs
            </h1>
            <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-[#315bd1]">
              {pagination.total.toLocaleString("en-IN")} Total
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Retailer daily 2FA (verify-tfa) attempts — provider payload, response & device used.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchLogs(pagination.page, true)}
          disabled={isLoading || isRefreshing}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
          title="Refresh TFA logs"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 text-[#315bd1] ${isRefreshing ? "animate-spin" : ""}`}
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
              placeholder="Search mobile, name, outlet ID, device..."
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
                setStatus(e.target.value as "success" | "failed" | "ALL")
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
            <ShieldCheck className="h-4 w-4 text-[#315bd1]" />
            <h2 className="text-sm font-bold text-slate-900">TFA Verification Records</h2>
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
                <div className="h-4 w-32 animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-24 animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-16 animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-16 animate-pulse rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : logs.length === 0 ? (
          <div className="py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#315bd1]">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-slate-800">No TFA Logs Found</h3>
            <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
              {hasActiveFilters
                ? "No records match your active filters. Try adjusting or clearing them."
                : "No AEPS TFA verification attempts have been logged yet."}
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
                  <th className="px-5 py-3 font-bold">OUTLET ID</th>
                  <th className="px-5 py-3 font-bold">DEVICE</th>
                  <th className="px-5 py-3 font-bold">MESSAGE</th>
                  <th className="px-5 py-3 font-bold">STATUS</th>
                  <th className="px-5 py-3 font-bold text-center">DETAILS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => {
                  const isSuccess = log.status === "success";
                  const retailerName = log.user?.fullName || log.fullName || "—";
                  const retailerMobile = log.user?.mobile || log.mobile || "";
                  const deviceLabel =
                    log.deviceName ||
                    [log.deviceMaker, log.rdsId].filter(Boolean).join(" / ") ||
                    "—";
                  return (
                    <tr
                      key={log._id}
                      className="text-slate-600 transition hover:bg-slate-50/60"
                    >
                      <td className="px-5 py-3.5 text-slate-500">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#315bd1]">
                            <Phone className="h-3.5 w-3.5" />
                          </div>
                          <div>
                            <p className="font-bold text-slate-800">{retailerName}</p>
                            <p className="text-[11px] text-slate-500">
                              {retailerMobile ? `+91 ${retailerMobile}` : "—"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="font-mono text-[11px] font-semibold text-slate-700">
                          {log.outletId || "—"}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="inline-flex items-center gap-1 text-slate-600">
                          <Fingerprint className="h-3.5 w-3.5 text-slate-400" />
                          <span className="max-w-[160px] truncate">{deviceLabel}</span>
                        </span>
                      </td>
                      <td className="max-w-[220px] truncate px-5 py-3.5 text-slate-500">
                        {log.message || "—"}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                            isSuccess
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-rose-200 bg-rose-50 text-rose-700"
                          }`}
                        >
                          {isSuccess ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <XCircle className="h-3 w-3" />
                          )}
                          {isSuccess ? "Success" : "Failed"}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <button
                          type="button"
                          onClick={() => setSelected(log)}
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

        {!isLoading && logs.length > 0 && (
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

      {/* ── Detail Modal ── */}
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
                  <ShieldCheck className="h-5 w-5 text-[#315bd1]" /> AEPS TFA Verification
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {formatDateTime(selected.createdAt)} · Outlet{" "}
                  {selected.outletId || "—"}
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
                  <p className="text-[10px] font-bold uppercase text-slate-400">Retailer</p>
                  <p className="mt-1 text-xs font-semibold text-slate-800">
                    {selected.user?.fullName || selected.fullName || "—"}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {selected.user?.mobile || selected.mobile
                      ? `+91 ${selected.user?.mobile || selected.mobile}`
                      : "—"}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Device</p>
                  <p className="mt-1 text-xs font-semibold text-slate-800">
                    {selected.deviceName || selected.deviceMaker || "—"}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {[selected.rdsId, selected.dpId].filter(Boolean).join(" · ") || "—"}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Aadhaar</p>
                  <p className="mt-1 font-mono text-xs font-semibold text-slate-800">
                    {selected.aadhaar || "—"}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Status</p>
                  <p className="mt-1">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                        selected.status === "success"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-rose-200 bg-rose-50 text-rose-700"
                      }`}
                    >
                      {selected.status === "success" ? "Success" : "Failed"}
                    </span>
                  </p>
                </div>
              </div>

              {selected.message && (
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Message</p>
                  <p className="mt-1 text-xs font-medium text-slate-700">{selected.message}</p>
                </div>
              )}

              <JsonBlock title="Request Payload (sent to provider)" data={selected.requestPayload} />
              <JsonBlock title="Provider Response (raw)" data={selected.providerResponse} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
