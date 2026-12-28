import { showToast } from "../../../utils/toast";
import { Eye, RefreshCw, Search, Store, Ban, CheckCircle, Users, Layers, ArrowUpRight, Trash2, X } from "lucide-react";
import Pagination from "../../../components/common/Pagination";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { clearAdminSession } from "../../../utils/adminAuth";

import type { AdminRetailer } from "../../../types/admin/retailer";
import { DUMMY_RETAILERS, updateDummyRetailerStatus } from "./mockRetailers";
import {
  getAdminRetailers,
  updateAdminRetailerAccountStatus,
  convertRetailerToDistributor,
  deleteAdminRetailer,
} from "../../../apis/adminRetailer.apis";

const kycBadge: Record<string, { bg: string; text: string; border: string; dot: string }> = {
  approved: {
    bg: "bg-emerald-50",
    text: "text-emerald-700",
    border: "border-emerald-200",
    dot: "bg-emerald-500",
  },
  pending: {
    bg: "bg-amber-50",
    text: "text-amber-700",
    border: "border-amber-200",
    dot: "bg-amber-500",
  },
  rejected: {
    bg: "bg-rose-50",
    text: "text-rose-700",
    border: "border-rose-200",
    dot: "bg-rose-500",
  },
};

export default function AdminRetailers() {
  const navigate = useNavigate();

  const [items, setItems] = useState<AdminRetailer[]>([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState("");
  const [roleTab, setRoleTab] = useState<"all" | "distributor" | "retailer">("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [usingMockFallback, setUsingMockFallback] = useState(false);
  const [deletingItem, setDeletingItem] = useState<AdminRetailer | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const PAGE_SIZE = 10;

  // Debounce search input (400ms delay)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch((prev) => {
        if (prev !== search) {
          setPage(1);
          return search;
        }
        return prev;
      });
    }, 400);

    return () => {
      window.clearTimeout(timer);
    };
  }, [search]);

  const handleRequestError = useCallback(
    (caught: unknown) => {
      const message =
        caught instanceof Error
          ? caught.message
          : "Unable to load retailers.";

      if (
        message
          .toLowerCase()
          .includes("invalid or expired access token")
      ) {
        clearAdminSession();
        navigate("/admin/login", { replace: true });
        return;
      }

      showToast("error", message);
    },
    [navigate],
  );

  const load = useCallback(async () => {
    setLoading(true);

    try {
      const res = await getAdminRetailers({
        page,
        limit: PAGE_SIZE,
        search: debouncedSearch.trim() || undefined,
        status: status || undefined,
        role: roleTab !== "all" ? roleTab : undefined,
      });

      if (res) {
        setItems(res.items || []);
        setTotal(res.total ?? 0);
        setTotalPages(res.totalPages || 1);
        setUsingMockFallback(false);
      }
    } catch (caught) {
      console.warn("Could not fetch retailers from API, falling back to mock:", caught);
      // Fallback to mock data for resilience
      let filteredItems = [...DUMMY_RETAILERS];
      if (debouncedSearch) {
        const query = debouncedSearch.toLowerCase();
        filteredItems = filteredItems.filter(item =>
          item.fullName?.toLowerCase().includes(query) ||
          item.email?.toLowerCase().includes(query) ||
          item.mobile?.includes(query) ||
          item.id.toLowerCase().includes(query)
        );
      }
      if (roleTab === "distributor") {
        filteredItems = filteredItems.filter(item => item.role === "distributor");
      } else if (roleTab === "retailer") {
        filteredItems = filteredItems.filter(item => item.role !== "distributor");
      }
      if (status) {
        if (status === 'distributor') {
          filteredItems = filteredItems.filter(item => item.role === 'distributor');
        } else {
          filteredItems = filteredItems.filter(item => item.status === status);
        }
      }

      setItems(filteredItems);
      setTotal(filteredItems.length);
      setTotalPages(Math.ceil(filteredItems.length / PAGE_SIZE) || 1);
      setUsingMockFallback(true);
      handleRequestError(caught);
    } finally {
      setLoading(false);
    }
  }, [
    page,
    debouncedSearch,
    status,
    roleTab,
    handleRequestError,
  ]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, [load]);

  const updateStatus = async (id: string, newStatus: AdminRetailer['status']) => {
    setActionLoadingId(id);
    try {
      if (newStatus) {
        await updateAdminRetailerAccountStatus(id, newStatus);
      }
      setItems((prevItems) =>
        prevItems.map((item) =>
          item.id === id ? ({ ...item, status: newStatus } as AdminRetailer) : item
        )
      );
    } catch (err) {
      console.warn("Could not persist status update to backend, updating locally:", err);
      updateDummyRetailerStatus(id, newStatus);
      setItems((prevItems) =>
        prevItems.map((item) =>
          item.id === id ? ({ ...item, status: newStatus } as AdminRetailer) : item
        )
      );
    } finally {
      setActionLoadingId(null);
    }
  };

  const convertToDistributor = async (id: string) => {
    setActionLoadingId(id);
    try {
      await convertRetailerToDistributor(id);
      setItems((prevItems) =>
        prevItems.map((item) =>
          item.id === id ? ({ ...item, role: "distributor" } as AdminRetailer) : item
        )
      );
      showToast("success", "Retailer converted to distributor successfully");
    } catch (err) {
      console.error("Failed to convert retailer to distributor:", err);
      showToast("error", "Failed to convert retailer to distributor");
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDeleteRetailer = async () => {
    if (!deletingItem || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteAdminRetailer(deletingItem.id);
      setItems((prev) => prev.filter((item) => item.id !== deletingItem.id));
      setTotal((prev) => Math.max(0, prev - 1));
      showToast("success", "Retailer deleted successfully");
      setDeletingItem(null);
    } catch (err) {
      console.error("Failed to delete retailer:", err);
      const apiMessage =
        (err as { response?: { data?: { message?: string; error?: string } } })
          ?.response?.data?.message ||
        (err as { response?: { data?: { message?: string; error?: string } } })
          ?.response?.data?.error;
      showToast(
        "error",
        typeof apiMessage === "string" && apiMessage.trim()
          ? apiMessage
          : "Failed to delete retailer"
      );
      // Keep the confirmation modal open so the admin can retry after
      // resolving the wallet balance.
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSearch = () => {
    if (debouncedSearch !== search) {
      setDebouncedSearch(search);
      setPage(1);
    } else {
      void load();
    }
  };

  return (
    <div className="mx-auto w-full space-y-6">
      <section>
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#315bd1]">
          Management
        </p>

        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          Retailers & Distributors
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          View retailer & distributor registration details, roles, and verification status.
        </p>
      </section>

      <section className="hp-card overflow-hidden rounded-2xl">
        {/* Top Header & Search/Filters */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 p-5">
          <div className="flex items-center gap-2 shrink-0">
            <Store className="h-5 w-5 text-[#315bd1]" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                User Records
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {total.toLocaleString("en-IN")} total {roleTab === "distributor" ? "distributors" : roleTab === "retailer" ? "retailers" : "records"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:justify-end">
            <div className="relative w-full sm:w-[220px]">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") handleSearch();
                }}
                placeholder="Search Name, email, mobile, PAN..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs outline-none focus:border-[#315bd1] focus:bg-white"
              />
            </div>

            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs outline-none"
            >
              <option value="">All Statuses</option>
              <option value="approved">Approved</option>
              <option value="pending">Pending</option>
              <option value="blocked">Blocked</option>
              <option value="rejected">Rejected</option>
            </select>

            <button
              type="button"
              onClick={() => void load()}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
              title="Refresh"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Role Segmented Tabs (All / Distributor / Retailer) */}
        <div className="flex items-center gap-2 px-5 py-3 border-b border-slate-100 bg-slate-50/40">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/50 rounded-xl">
            <button
              type="button"
              id="tab-all-retailers"
              onClick={() => {
                setRoleTab("all");
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${roleTab === "all"
                ? "bg-white text-[#315bd1] shadow-xs"
                : "text-slate-600 hover:text-slate-900"
                }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>All</span>
            </button>
            <button
              type="button"
              id="tab-distributors"
              onClick={() => {
                setRoleTab("distributor");
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${roleTab === "distributor"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
                }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Distributor</span>
            </button>
            <button
              type="button"
              id="tab-retailers"
              onClick={() => {
                setRoleTab("retailer");
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${roleTab === "retailer"
                ? "bg-[#315bd1] text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
                }`}
            >
              <Store className="h-3.5 w-3.5" />
              <span>Retailer</span>
            </button>
          </div>
        </div>


        {loading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="h-12 animate-pulse rounded-lg bg-slate-100"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            No records found for the selected filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="hp-table min-w-[1100px]">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Email</th>
                  <th>Mobile</th>
                  <th>PAN Card</th>
                  <th>Wallet Balance</th>
                  <th>Account Status</th>
                  <th>KYC Status</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>

              <tbody>
                {(usingMockFallback ? items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) : items).map((item) => {
                  const kyc = (item.adminApproved || item.kycStatus || "pending").toLowerCase();
                  const cfg = kycBadge[kyc] || kycBadge.pending;
                  const isBlocked = item.status === "blocked";
                  const isUpdating = actionLoadingId === item.id;
                  const isDistributor = item.role === "distributor";

                  return (
                    <tr
                      key={item.id}
                      className={
                        isDistributor
                          ? "bg-indigo-50/25 hover:bg-indigo-50/50 transition-colors"
                          : "hover:bg-slate-50/60 transition-colors"
                      }
                    >
                      <td className="px-5 py-4 font-bold text-slate-800">
                        <div className="flex items-center gap-2">
                          <span>{item.fullName || "-"}</span>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        {isDistributor ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-100/80 text-indigo-800 border border-indigo-200 shadow-2xs">
                            <span className="h-1.5 w-1.5 rounded-full bg-indigo-600 animate-pulse" />
                            Distributor
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-slate-100 text-slate-600 border border-slate-200">
                            <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                            Retailer
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        {item.email || "-"}
                      </td>
                      <td className="px-5 py-4">
                        {item.mobile || "-"}
                      </td>
                      <td className="px-5 py-4 font-medium">
                        {item.panNumber || "-"}
                      </td>
                      <td className="px-5 py-4">
                        <span className="font-bold text-slate-900">
                          ₹{(item.walletBalance || item.balance || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase border ${
                            item.status === "active" || item.status === "approved"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : item.status === "blocked"
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : item.status === "pending"
                              ? "bg-amber-50 text-amber-700 border-amber-200"
                              : "bg-slate-50 text-slate-600 border-slate-200"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              item.status === "active" || item.status === "approved"
                                ? "bg-emerald-500"
                                : item.status === "blocked"
                                ? "bg-rose-500"
                                : item.status === "pending"
                                ? "bg-amber-500"
                                : "bg-slate-400"
                            }`}
                          />
                          {item.status || "Unknown"}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase border ${cfg.bg} ${cfg.text} ${cfg.border}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
                          {kyc}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {/* View Button */}
                          <button
                            type="button"
                            onClick={() => navigate(`/admin/retailers/${item.id}`)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-[#315bd1] bg-[#f0f4ff] hover:bg-[#315bd1] hover:text-white transition-all shadow-sm"
                            title={isDistributor ? "View Distributor Details & Added Retailers" : "View Retailer Details"}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>View</span>
                          </button>

                          {/* Convert to Distributor Button - Only show for retailers */}
                          {!isDistributor && (
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() => convertToDistributor(item.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-600 hover:text-white transition-all shadow-sm border border-indigo-200/60 disabled:opacity-50"
                              title="Convert Retailer to Distributor"
                            >
                              <ArrowUpRight className="h-3.5 w-3.5" />
                              <span>{isUpdating ? "Converting..." : "Convert to Distributor"}</span>
                            </button>
                          )}

                          {/* Block / Unblock Toggle Button */}
                          {isBlocked ? (
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() => updateStatus(item.id, "active")}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-600 hover:text-white transition-all shadow-sm border border-emerald-200/60 disabled:opacity-50"
                              title="Unblock Retailer Account"
                            >
                              <CheckCircle className="h-3.5 w-3.5" />
                              <span>{isUpdating ? "Updating..." : "Unblock"}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() => updateStatus(item.id, "blocked")}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-600 hover:text-white transition-all shadow-sm border border-rose-200/60 disabled:opacity-50"
                              title="Block Retailer Account"
                            >
                              <Ban className="h-3.5 w-3.5" />
                              <span>{isUpdating ? "Updating..." : "Block"}</span>
                            </button>
                          )}

                          {/* Delete Button */}
                          <button
                            type="button"
                            disabled={isUpdating || isDeleting}
                            onClick={() => setDeletingItem(item)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-600 hover:text-white transition-all shadow-sm border border-rose-200/60 disabled:opacity-50"
                            title="Delete Retailer Permanently"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="border-t border-slate-100 px-5 py-3">
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            onPageChange={setPage}
            totalItems={total}
            pageSize={PAGE_SIZE}
          />
        </div>
      </section>

      {/* Delete Confirmation Modal */}
      {deletingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => !isDeleting && setDeletingItem(null)}
          />
          <div className="relative w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-100 overflow-hidden">
            <div className="px-6 pt-6 pb-4">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-xl bg-rose-100 flex items-center justify-center shrink-0">
                  <Trash2 className="h-5 w-5 text-rose-600" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-800">Delete Retailer?</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {deletingItem.fullName || "This retailer"} ({deletingItem.mobile || deletingItem.email || deletingItem.id})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => !isDeleting && setDeletingItem(null)}
                  className="ml-auto p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="px-6 pb-2">
              <p className="text-sm text-slate-600 leading-relaxed">
                This will <span className="font-bold text-rose-600">permanently delete</span> the account along with its wallet, distributor mappings, and AEPS eKYC record. This action cannot be undone.
              </p>
            </div>
            <div className="px-6 py-4 mt-2 flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/50">
              <button
                type="button"
                onClick={() => setDeletingItem(null)}
                disabled={isDeleting}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteRetailer}
                disabled={isDeleting}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 transition-all shadow-sm flex items-center gap-1.5 disabled:opacity-50"
              >
                {isDeleting ? "Deleting..." : "Delete Permanently"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
