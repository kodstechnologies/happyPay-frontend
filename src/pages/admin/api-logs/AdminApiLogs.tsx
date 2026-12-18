import { useState, useEffect, useCallback } from "react";
import {
  Search, RefreshCw, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, X,
  AlertTriangle, User, Globe, Clock,
} from "lucide-react";
import {
  getApiErrorLogs,
  getApiErrorLogById,
  type ApiErrorLogItem,
  type ApiErrorLogPagination,
} from "../../../services/api/admin/apiLogsApi";
import { showToast } from "../../../utils/toast";

const PAGE_SIZES = [10, 20, 50, 100];

const getPageNumbers = (current: number, total: number): (number | "...")[] => {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set<number>([1, total, current - 1, current, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: (number | "...")[] = [];
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) out.push("...");
    out.push(sorted[i]);
  }
  return out;
};

const roleBadge = (role?: string) => {
  const map: Record<string, string> = {
    admin: "bg-purple-100 text-purple-700",
    retailer: "bg-blue-100 text-blue-700",
    distributor: "bg-emerald-100 text-emerald-700",
    guest: "bg-slate-100 text-slate-600",
    unknown: "bg-slate-100 text-slate-600",
  };
  return map[role || "unknown"] || map.unknown;
};

const statusColor = (code: number) =>
  code >= 500 ? "bg-red-100 text-red-700" : code >= 400 ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-600";

const methodColor = (m: string) =>
  m === "GET" ? "text-blue-600" : m === "POST" ? "text-emerald-600" : m === "PUT" || m === "PATCH" ? "text-amber-600" : "text-red-600";

const JsonBlock = ({ title, data, accent }: { title: string; data: unknown; accent: string }) => (
  <div className="rounded-xl border border-slate-200 bg-slate-50">
    <div className={`px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider border-b border-slate-200 ${accent}`}>
      {title}
    </div>
    <pre className="max-h-64 overflow-auto p-4 text-[11px] leading-relaxed text-slate-700 whitespace-pre-wrap break-all">
      {data == null ? "—" : typeof data === "string" ? data : JSON.stringify(data, null, 2)}
    </pre>
  </div>
);

export default function AdminApiLogs() {
  const [items, setItems] = useState<ApiErrorLogItem[]>([]);
  const [pagination, setPagination] = useState<ApiErrorLogPagination>({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusCode, setStatusCode] = useState("");
  const [role, setRole] = useState("");
  const [selected, setSelected] = useState<ApiErrorLogItem | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const fetchLogs = useCallback(async (p = page) => {
    setLoading(true);
    try {
      const res = await getApiErrorLogs({
        page: p,
        limit: pageSize,
        search: search || undefined,
        statusCode: statusCode ? Number(statusCode) : undefined,
        role: role || undefined,
      });
      setItems(res.items);
      setPagination(res.pagination);
      setPage(res.pagination.page);
    } catch (err) {
      showToast("error", err, "Failed to load API logs");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, statusCode, role]);

  useEffect(() => {
    const t = setTimeout(() => void fetchLogs(1), 0);
    return () => clearTimeout(t);
  }, [search, statusCode, role]); // eslint-disable-line react-hooks/exhaustive-deps

  const openDetail = async (item: ApiErrorLogItem) => {
    setDetailLoading(true);
    setSelected(item);
    try {
      const full = await getApiErrorLogById(item._id);
      if (full) setSelected(full);
    } catch { /* keep list-level data */ } finally {
      setDetailLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">API Error Logs</h1>
        <p className="text-sm text-slate-500">Failed API requests — who called what, our response, and provider responses.</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search URL, error, user, mobile..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-4 text-sm outline-none focus:border-[#7c3aed] focus:ring-2 focus:ring-[#7c3aed]/15"
          />
        </div>
        <select
          value={statusCode}
          onChange={(e) => setStatusCode(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#7c3aed]"
        >
          <option value="">All Status Codes</option>
          <option value="400">400</option>
          <option value="401">401</option>
          <option value="403">403</option>
          <option value="404">404</option>
          <option value="409">409</option>
          <option value="422">422</option>
          <option value="500">500</option>
        </select>
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#7c3aed]"
        >
          <option value="">All Roles</option>
          <option value="admin">Admin</option>
          <option value="retailer">Retailer</option>
          <option value="distributor">Distributor</option>
          <option value="guest">Guest</option>
        </select>
        <button
          onClick={() => fetchLogs(page)}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Request</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Error</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && items.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-400">Loading...</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-400">No API errors logged yet</td></tr>
              ) : items.map((log) => (
                <tr key={log._id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-xs font-semibold text-slate-800">{log.userName || "—"}</div>
                    {log.userMobile && <div className="text-[11px] text-slate-500">{log.userMobile}</div>}
                    {log.userEmail && <div className="text-[11px] text-slate-400">{log.userEmail}</div>}
                    {!log.userMobile && !log.userEmail && <div className="text-[11px] text-slate-400">—</div>}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${roleBadge(log.role)}`}>
                      {log.role || "unknown"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-bold ${methodColor(log.method)}`}>{log.method}</span>{" "}
                    <span className="text-xs text-slate-600 break-all">{log.url}</span>
                    {log.providerRoute && (
                      <div className="mt-1">
                        <span className="inline-flex items-center rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700" title={log.providerUrl || log.providerRoute}>
                          → {log.providerRoute}
                        </span>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${statusColor(log.statusCode)}`}>
                      {log.statusCode}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 max-w-[240px] truncate">{log.errorMessage || "—"}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => openDetail(log)}
                      className="text-xs font-bold text-[#7c3aed] hover:underline"
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <p className="text-xs text-slate-500">
              Page {pagination.page} of {Math.max(1, pagination.totalPages)} · {pagination.total} logs
            </p>
            <label className="flex items-center gap-1.5 text-xs text-slate-500">
              Rows:
              <select
                value={pageSize}
                onChange={(e) => {
                  const size = Number(e.target.value);
                  setPageSize(size);
                  setPage(1);
                  void fetchLogs(1);
                }}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs outline-none focus:border-[#7c3aed]"
              >
                {PAGE_SIZES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              disabled={page <= 1 || loading}
              onClick={() => { const p = 1; setPage(p); void fetchLogs(p); }}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
              title="First page"
            >
              <ChevronsLeft className="h-4 w-4" />
            </button>
            <button
              disabled={page <= 1 || loading}
              onClick={() => { const p = page - 1; setPage(p); void fetchLogs(p); }}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            {getPageNumbers(page, Math.max(1, pagination.totalPages)).map((p, i) =>
              p === "..." ? (
                <span key={`ellipsis-${i}`} className="px-1 text-xs text-slate-400">…</span>
              ) : (
                <button
                  key={p}
                  disabled={loading}
                  onClick={() => { setPage(p); void fetchLogs(p); }}
                  className={`h-8 w-8 rounded-lg text-xs font-bold transition ${
                    p === page
                      ? "bg-[#7c3aed] text-white"
                      : "border border-slate-200 text-slate-600 hover:bg-slate-50"
                  } disabled:opacity-50`}
                >
                  {p}
                </button>
              )
            )}
            <button
              disabled={page >= pagination.totalPages || loading}
              onClick={() => { const p = page + 1; setPage(p); void fetchLogs(p); }}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              disabled={page >= pagination.totalPages || loading}
              onClick={() => { const p = pagination.totalPages; setPage(p); void fetchLogs(p); }}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
              title="Last page"
            >
              <ChevronsRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" onClick={() => setSelected(null)}>
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                  <AlertTriangle className="h-5 w-5 text-red-500" /> API Error Detail
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {new Date(selected.createdAt).toLocaleString("en-IN")}
                </p>
              </div>
              <button onClick={() => setSelected(null)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            {detailLoading ? (
              <p className="py-8 text-center text-sm text-slate-400">Loading details...</p>
            ) : (
              <div className="space-y-4">
                {/* Meta strip */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-slate-200 p-3">
                    <p className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-400"><User className="h-3 w-3" /> User</p>
                    <p className="mt-1 text-xs font-semibold text-slate-800">{selected.userName || "—"}</p>
                    {selected.userMobile && <p className="text-[11px] text-slate-500">{selected.userMobile}</p>}
                    {selected.userEmail && <p className="text-[11px] text-slate-400">{selected.userEmail}</p>}
                  </div>
                  <div className="rounded-xl border border-slate-200 p-3">
                    <p className="text-[10px] font-bold uppercase text-slate-400">Role</p>
                    <p className="mt-1"><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${roleBadge(selected.role)}`}>{selected.role || "unknown"}</span></p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-3">
                    <p className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-400"><Globe className="h-3 w-3" /> IP</p>
                    <p className="mt-1 text-xs font-semibold text-slate-800">{selected.ip || "—"}</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-3">
                    <p className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-400"><Clock className="h-3 w-3" /> Status</p>
                    <p className="mt-1"><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${statusColor(selected.statusCode)}`}>{selected.statusCode}</span></p>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 p-3">
                  <p className={`text-sm font-bold ${methodColor(selected.method)}`}>{selected.method}</p>
                  <p className="mt-0.5 break-all text-xs text-slate-600">{selected.url}</p>
                  {selected.userAgent && (
                    <p className="mt-1 truncate text-[10px] text-slate-400" title={selected.userAgent}>{selected.userAgent}</p>
                  )}
                </div>

                {(selected.providerRoute || selected.providerUrl) && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">Provider API Route</p>
                    <p className="mt-1 break-all text-xs font-semibold text-amber-900">{selected.providerUrl || selected.providerRoute}</p>
                    {selected.providerRoute && selected.providerUrl && (
                      <p className="mt-0.5 break-all text-[10px] text-amber-700">{selected.providerRoute}</p>
                    )}
                  </div>
                )}

                <JsonBlock title="Request Body (sanitized)" data={selected.requestBody} accent="text-slate-600" />
                <JsonBlock title="Our API Response" data={selected.apiResponse} accent="text-[#315bd1]" />
                <JsonBlock
                  title="Provider Response"
                  data={selected.providerResponse}
                  accent={selected.providerResponse ? "text-amber-700" : "text-slate-400"}
                />
                {selected.stack && (
                  <JsonBlock title="Stack Trace" data={selected.stack} accent="text-red-600" />
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
