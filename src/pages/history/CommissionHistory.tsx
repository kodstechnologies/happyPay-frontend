import { useEffect, useState } from "react";
import {
  BadgeIndianRupee,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Filter,
  Loader2,
  Printer,
  RefreshCw,
  Search,
  X,
  XCircle,
} from "lucide-react";
import { showToast } from "../../utils/toast";
import ExportMenu from "../../components/common/ExportMenu";
import type { ExportTableOptions } from "../../utils/tableExport";
import {
  getCommissionsApi,
  type CommissionItem,
  type CommissionSummary,
  type PaginationInfo,
} from "../../apis/transaction.apis";

const SERVICE_OPTIONS = [
  { label: "All Services", value: "ALL" },
  { label: "AEPS", value: "AEPS" },
  { label: "DMT", value: "DMT" },
  { label: "BBPS", value: "BBPS" },
  { label: "CMS", value: "CMS" },
  { label: "UPI Cash Point", value: "UPI" },
  { label: "Settlement", value: "SETTLEMENT" },
  { label: "Wallet Topup", value: "RAZORPAY" },
] as const;

const STATUS_OPTIONS = [
  { label: "All Statuses", value: "ALL" },
  { label: "Success", value: "success" },
  { label: "Pending", value: "pending" },
  { label: "Failed", value: "failed" },
  { label: "Reversed", value: "reversed" },
] as const;

const EMPTY_SUMMARY: CommissionSummary = { gross: 0, tds: 0, gst: 0, net: 0 };

const formatAmount = (amount: number) =>
  Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const formatDate = (isoString?: string) => {
  if (!isoString) return { date: "—", time: "" };
  const d = new Date(isoString);
  return {
    date: d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }),
    time: d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true }),
  };
};

const serviceLabel = (service: string) => (service === "PAYOUT" ? "SETTLEMENT" : service);

const commissionTypeLabel = (item: CommissionItem) =>
  item.commissionType === "distributor" ? "Distributor Commission" : "Retailer Commission";

const inputClass =
  "h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 outline-none focus:border-[#7c3aed] focus:bg-white transition";

function StatusBadge({ status }: { status: string }) {
  const value = String(status || "").toLowerCase();
  const tone =
    value === "success"
      ? "bg-[#e5f7ee] text-[#087f5b] border-emerald-200"
      : value === "pending"
      ? "bg-[#fff2df] text-[#c56b08] border-amber-200"
      : "bg-[#ffe6ea] text-[#c21d3d] border-rose-200";
  const Icon = value === "success" ? CheckCircle2 : value === "pending" ? Clock : XCircle;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${tone}`}>
      <Icon className="h-3 w-3" />
      {status}
    </span>
  );
}

export default function CommissionHistory() {
  const [commissions, setCommissions] = useState<CommissionItem[]>([]);
  const [summary, setSummary] = useState<CommissionSummary>(EMPTY_SUMMARY);
  const [pagination, setPagination] = useState<PaginationInfo>({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 0,
    hasNextPage: false,
    hasPrevPage: false,
  });

  const [service, setService] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [selected, setSelected] = useState<CommissionItem | null>(null);

  const requestKey = JSON.stringify([service, status, dateFilter, debouncedSearch, page, limit, refreshKey]);
  const isLoading = loadedKey !== requestKey;
  const isDebouncing = search !== debouncedSearch;
  const hasActiveFilters = service !== "ALL" || status !== "ALL" || dateFilter !== "" || search !== "";

  useEffect(() => {
    if (search === debouncedSearch) return;
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 500);
    return () => clearTimeout(handler);
  }, [search, debouncedSearch]);

  useEffect(() => {
    let active = true;
    getCommissionsApi({
      page,
      limit,
      service,
      status,
      search: debouncedSearch,
      startDate: dateFilter || undefined,
      endDate: dateFilter || undefined,
    })
      .then((response) => {
        if (!active || !response?.success || !response.data) return;
        setCommissions(response.data.commissions || []);
        setSummary(response.data.summary || EMPTY_SUMMARY);
        setPagination(response.data.pagination);
      })
      .catch((err: unknown) => {
        if (!active) return;
        console.error("Error fetching commission history:", err);
        showToast("error", err, "Unable to load commission history. Please verify your connection.");
      })
      .finally(() => {
        if (active) setLoadedKey(requestKey);
      });
    return () => {
      active = false;
    };
  }, [requestKey, page, limit, service, status, debouncedSearch, dateFilter]);

  const updateFilter = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setPage(1);
  };

  const clearFilters = () => {
    setService("ALL");
    setStatus("ALL");
    setDateFilter("");
    setSearch("");
    setDebouncedSearch("");
    setPage(1);
  };

  const buildExport = async (): Promise<ExportTableOptions> => {
    const rows: CommissionItem[] = [];
    let totals = EMPTY_SUMMARY;
    for (let current = 1; ; current += 1) {
      const response = await getCommissionsApi({
        page: current,
        limit: 100,
        service,
        status,
        search: debouncedSearch,
        startDate: dateFilter || undefined,
        endDate: dateFilter || undefined,
      });
      if (current === 1) totals = response.data?.summary || EMPTY_SUMMARY;
      rows.push(...(response.data?.commissions || []));
      if (!response.data?.pagination?.hasNextPage || current >= 50) break;
    }
    if (!rows.length) throw new Error("No commission records to export.");
    const money = (value: number) => Number(value || 0).toFixed(2);
    return {
      title: "Commission History",
      fileName: "commission_history",
      columns: [
        "Transaction ID",
        "Service",
        "Type",
        "Txn Amount (INR)",
        "Gross (INR)",
        "TDS (INR)",
        "GST (INR)",
        "Net (INR)",
        "Status",
        "Date & Time",
      ],
      rows: [
        ...rows.map((item) => [
          item.sourceTransactionId || item.transactionId || item._id,
          item.service === "PAYOUT" ? "SETTLEMENT" : item.service || "-",
          item.commissionType === "distributor" ? "Distributor" : "Retailer",
          item.transactionAmount != null ? money(item.transactionAmount) : "-",
          money(item.gross),
          money(item.tds),
          money(item.gst),
          money(item.net),
          String(item.status || "-").toUpperCase(),
          item.createdAt ? new Date(item.createdAt).toLocaleString("en-IN") : "-",
        ]),
        ["Total (successful)", "", "", "", money(totals.gross), money(totals.tds), money(totals.gst), money(totals.net), "", ""],
      ],
    };
  };

  const summaryCards = [
    { label: "Gross Commission", value: summary.gross, tone: "text-slate-900" },
    { label: "TDS Deducted", value: summary.tds, tone: "text-rose-600" },
    { label: "GST Deducted", value: summary.gst, tone: "text-rose-600" },
    { label: "Net Commission", value: summary.net, tone: "text-emerald-600" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {summaryCards.map((card) => (
          <div key={card.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{card.label}</p>
            <p className={`mt-1 text-lg font-bold ${card.tone}`}>
              {isLoading ? "—" : `₹${formatAmount(card.value)}`}
            </p>
          </div>
        ))}
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="space-y-3 border-b border-slate-100 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <BadgeIndianRupee className="h-5 w-5 text-[#7c3aed]" />
              <h2 className="text-base font-bold text-slate-900">Commission Records</h2>
              {pagination.total > 0 && (
                <span className="rounded-full bg-[#f8f5ff] px-2.5 py-0.5 text-xs font-bold text-[#7c3aed]">
                  {pagination.total}
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              {hasActiveFilters && (
                <button type="button" onClick={clearFilters} className="text-xs font-bold text-[#7c3aed] hover:underline">
                  Reset Filters
                </button>
              )}
              <ExportMenu
                getExportData={buildExport}
                disabled={isLoading || pagination.total === 0}
              />
              <button
                type="button"
                onClick={() => setRefreshKey((key) => key + 1)}
                disabled={isLoading}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 hover:text-[#7c3aed] disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin text-[#7c3aed]" : ""}`} />
                {isLoading ? "Syncing..." : "Refresh"}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 pt-2 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search reference, description..."
                aria-label="Search commission reference or description"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={`${inputClass} pl-9 pr-8`}
              />
              {isDebouncing ? (
                <Loader2 className="absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-[#7c3aed]" />
              ) : search ? (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
            <input
              type="date"
              aria-label="Filter commission by date"
              value={dateFilter}
              onChange={(e) => updateFilter(setDateFilter)(e.target.value)}
              className={inputClass}
            />
            <select
              aria-label="Filter commission by service"
              value={service}
              onChange={(e) => updateFilter(setService)(e.target.value)}
              className={inputClass}
            >
              {SERVICE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            <select
              aria-label="Filter commission by status"
              value={status}
              onChange={(e) => updateFilter(setStatus)(e.target.value)}
              className={inputClass}
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3 divide-y divide-slate-100 p-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="flex items-center justify-between py-3">
                <div className="space-y-2">
                  <div className="h-4 w-32 animate-pulse rounded bg-slate-100" />
                  <div className="h-3 w-48 animate-pulse rounded bg-slate-50" />
                </div>
                <div className="h-4 w-20 animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-16 animate-pulse rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : commissions.length === 0 ? (
          <div className="space-y-3 py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-50 text-slate-400">
              <Filter className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">No Commission Found</h3>
            <p className="mx-auto max-w-sm text-xs text-slate-500">
              {hasActiveFilters
                ? "No commission records match the current filter criteria. Try adjusting or clearing filters."
                : "No commission has been earned yet."}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-2 inline-flex items-center rounded-xl bg-[#7c3aed] px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#6d28d9]"
              >
                Clear All Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[10px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-semibold">Transaction ID</th>
                  <th className="px-5 py-3 font-semibold">Service</th>
                  <th className="px-5 py-3 font-semibold">Description</th>
                  <th className="px-5 py-3 font-semibold">Txn Amount</th>
                  <th className="px-5 py-3 font-semibold">Gross</th>
                  <th className="px-5 py-3 font-semibold">TDS</th>
                  <th className="px-5 py-3 font-semibold">GST</th>
                  <th className="px-5 py-3 font-semibold">Net Commission</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Date & Time</th>
                  <th className="px-5 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {commissions.map((item) => {
                  const { date, time } = formatDate(item.createdAt);
                  return (
                    <tr key={item._id} className="text-slate-600 transition-colors hover:bg-slate-50/50">
                      <td className="px-5 py-4">
                        <span className="font-mono font-bold text-[#7c3aed]">
                          {item.sourceTransactionId || item.transactionId || item._id.slice(-8).toUpperCase()}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span className="inline-flex items-center rounded-lg border border-[#ede7fc] bg-[#f8f5ff] px-2.5 py-1 text-[11px] font-bold text-[#7c3aed]">
                          {serviceLabel(item.service)}
                        </span>
                      </td>
                      <td className="w-[240px] max-w-[240px] whitespace-normal px-5 py-4">
                        <span className="block font-semibold text-slate-900">{commissionTypeLabel(item)}</span>
                        {item.description && (
                          <p className="mt-0.5 line-clamp-2 break-words text-[11px] text-slate-500" title={item.description}>
                            {item.description}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4 font-semibold text-slate-700">
                        {item.transactionAmount != null ? `₹${formatAmount(item.transactionAmount)}` : "—"}
                      </td>
                      <td className="px-5 py-4 font-semibold text-slate-800">₹{formatAmount(item.gross)}</td>
                      <td className="px-5 py-4 text-rose-600">{item.tds > 0 ? `-₹${formatAmount(item.tds)}` : "—"}</td>
                      <td className="px-5 py-4 text-rose-600">{item.gst > 0 ? `-₹${formatAmount(item.gst)}` : "—"}</td>
                      <td className="px-5 py-4">
                        <span className="inline-flex items-center rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                          +₹{formatAmount(item.net)}
                        </span>
                      </td>
                      <td className="px-5 py-4"><StatusBadge status={item.status} /></td>
                      <td className="px-5 py-4 font-medium text-slate-700">
                        {date} <span className="text-[11px] text-slate-400">{time}</span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => setSelected(item)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm transition hover:border-[#7c3aed] hover:bg-[#7c3aed] hover:text-white"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {pagination.total > 0 && (
          <div className="flex flex-col justify-between gap-4 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span>
                Showing <strong className="font-semibold text-slate-800">{(pagination.page - 1) * pagination.limit + 1}</strong> to{" "}
                <strong className="font-semibold text-slate-800">{Math.min(pagination.page * pagination.limit, pagination.total)}</strong> of{" "}
                <strong className="font-semibold text-slate-800">{pagination.total}</strong> records
              </span>
              <div className="hidden items-center gap-1.5 border-l border-slate-200 pl-3 sm:flex">
                <span>Per page:</span>
                <select
                  value={limit}
                  aria-label="Commission records per page"
                  onChange={(e) => {
                    setLimit(Number(e.target.value));
                    setPage(1);
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs outline-none focus:border-[#7c3aed]"
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
              </div>
            </div>
            <div className="flex items-center gap-1 self-end sm:self-auto">
              <button
                type="button"
                onClick={() => setPage(pagination.page - 1)}
                disabled={!pagination.hasPrevPage || isLoading}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Previous Page"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-1 px-2 text-xs font-bold text-slate-700">
                <span>Page {pagination.page}</span>
                <span className="text-slate-400">/</span>
                <span>{pagination.totalPages || 1}</span>
              </div>
              <button
                type="button"
                onClick={() => setPage(pagination.page + 1)}
                disabled={!pagination.hasNextPage || isLoading}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Next Page"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </section>

      {selected && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-sm sm:p-6">
          <div className="receipt-print-area relative my-auto w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="receipt-no-print absolute right-4 top-4 rounded-full bg-slate-100 p-2 text-slate-500 transition hover:bg-slate-200"
              aria-label="Close commission details"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="flex flex-col items-center border-b border-slate-100 pb-5 pt-2 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <BadgeIndianRupee className="h-7 w-7" />
              </div>
              <h2 className="text-xl font-bold text-slate-900">{commissionTypeLabel(selected)}</h2>
              {selected.description && <p className="mt-1 px-2 text-xs italic text-slate-500">{selected.description}</p>}
              <p className="mt-1 text-xs font-semibold text-slate-500">
                {formatDate(selected.createdAt).date} at {formatDate(selected.createdAt).time}
              </p>
              <h3 className="mt-3 text-3xl font-black text-emerald-600">+₹{formatAmount(selected.net)}</h3>
            </div>
            <div className="mt-5 space-y-3 text-xs">
              {[
                ["Transaction ID", selected.sourceTransactionId || selected.transactionId || selected._id],
                ...(selected.transactionId && selected.transactionId !== selected.sourceTransactionId
                  ? [["Commission ID", selected.transactionId]]
                  : []),
                ["Service", serviceLabel(selected.service)],
                ["Status", String(selected.status).toUpperCase()],
                ...(selected.transactionAmount != null
                  ? [["Transaction Amount", `₹${formatAmount(selected.transactionAmount)}`]]
                  : []),
                ["Gross Commission", `₹${formatAmount(selected.gross)}`],
                ["TDS", `-₹${formatAmount(selected.tds)}`],
                ["GST", `-₹${formatAmount(selected.gst)}`],
                ["Net Commission", `₹${formatAmount(selected.net)}`],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between border-b border-slate-50 py-1">
                  <span className="text-slate-500">{label}</span>
                  <span className="font-bold text-slate-900">{value}</span>
                </div>
              ))}
            </div>
            <div className="receipt-no-print mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-3 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 hover:text-[#7c3aed]"
              >
                <Printer className="h-4 w-4" />
                Print
              </button>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="flex items-center justify-center rounded-xl bg-[#7c3aed] px-5 py-3 text-xs font-bold text-white shadow-sm hover:bg-[#6d28d9]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
