import { useCallback, useEffect, useMemo, useState, type DragEvent, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { showToast } from "../../../utils/toast";
import {
  Network,
  RefreshCw,
  Loader2,
  Eye,
  Search,
  ChevronDown,
  ChevronRight,
  UserPlus,
  Unlink,
  X,
  Store,
  Users,
} from "lucide-react";
import {
  getDistributorMapping,
  assignRetailerToDistributorApi,
  type DistributorMappingResponse,
  type DistributorNode,
  type MappedRetailer,
} from "../../../apis/adminRetailer.apis";

type DragPayload = { retailerId: string; name: string };

const matchesQuery = (value: string | null | undefined, query: string) =>
  String(value || "")
    .toLowerCase()
    .includes(query);

const retailerMatches = (retailer: MappedRetailer, query: string) =>
  !query ||
  matchesQuery(retailer.name, query) ||
  matchesQuery(retailer.mobile, query) ||
  matchesQuery(retailer.retailerId, query);

const RetailerRow = ({
  retailer,
  saving,
  selected,
  distributors,
  currentDistributorId,
  onSelect,
  onView,
  onAssign,
}: {
  retailer: MappedRetailer;
  saving: boolean;
  selected: boolean;
  distributors: DistributorNode[];
  currentDistributorId: string | null;
  onSelect: () => void;
  onView: () => void;
  onAssign: (distributorId: string | null) => void;
}) => (
  <div
    draggable={!saving}
    onDragStart={(e) => {
      e.dataTransfer.setData(
        "application/x-retailer",
        JSON.stringify({ retailerId: retailer.id, name: retailer.name })
      );
      e.dataTransfer.effectAllowed = "move";
    }}
    onClick={onSelect}
    className={`rounded-xl border bg-white p-3 shadow-sm transition ${
      selected
        ? "border-[#315bd1] ring-2 ring-[#315bd1]/15"
        : "border-slate-200 hover:border-[#315bd1]/50 hover:shadow"
    } ${saving ? "opacity-70" : "cursor-pointer"}`}
  >
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-semibold text-slate-800">{retailer.name}</p>
          <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700">
            Retailer
          </span>
        </div>
        <p className="mt-0.5 truncate text-xs text-slate-500">
          {retailer.mobile || "No mobile"}
          {retailer.retailerId ? ` • ${retailer.retailerId}` : ""}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {saving && <Loader2 className="h-4 w-4 animate-spin text-[#315bd1]" />}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onView();
          }}
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-[#eef2ff] hover:text-[#315bd1]"
          title="View retailer"
        >
          <Eye className="h-4 w-4" />
        </button>
      </div>
    </div>

    <div className="mt-2 flex flex-col gap-2 sm:flex-row" onClick={(e) => e.stopPropagation()}>
      <select
        value={currentDistributorId ?? ""}
        disabled={saving}
        onChange={(e) => onAssign(e.target.value || null)}
        className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-medium text-slate-700 outline-none focus:border-[#315bd1]"
      >
        <option value="">Unassigned</option>
        {distributors.map((distributor) => (
          <option key={distributor.id} value={distributor.id}>
            {distributor.name}
          </option>
        ))}
      </select>
      {currentDistributorId && (
        <button
          type="button"
          disabled={saving}
          onClick={() => onAssign(null)}
          className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
        >
          <Unlink className="h-3.5 w-3.5" />
          Unassign
        </button>
      )}
    </div>
  </div>
);

const DropZone = ({
  dropKey,
  isDragOver,
  onDragOver,
  onDragLeave,
  onDrop,
  className = "",
  children,
}: {
  dropKey: string;
  isDragOver: boolean;
  onDragOver: (e: DragEvent<HTMLDivElement>) => void;
  onDragLeave: () => void;
  onDrop: (e: DragEvent<HTMLDivElement>) => void;
  className?: string;
  children: ReactNode;
}) => (
  <div
    onDragOver={onDragOver}
    onDragLeave={onDragLeave}
    onDrop={onDrop}
    data-drop-key={dropKey}
    className={`rounded-2xl border-2 border-dashed transition ${
      isDragOver ? "border-[#315bd1] bg-[#eef2ff]/70" : "border-slate-200 bg-slate-50/70"
    } ${className}`}
  >
    {children}
  </div>
);

export default function AdminDistributorMapping() {
  const navigate = useNavigate();
  const [data, setData] = useState<DistributorMappingResponse>({ distributors: [], unassigned: [] });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selectedRetailerId, setSelectedRetailerId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const load = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    try {
      const res = await getDistributorMapping();
      setData(res || { distributors: [], unassigned: [] });
    } catch (err) {
      showToast("error", err, "Failed to load distributor mapping.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const query = search.trim().toLowerCase();

  const assignedCount = useMemo(
    () => data.distributors.reduce((sum, distributor) => sum + distributor.retailers.length, 0),
    [data.distributors]
  );

  const retailerIndex = useMemo(() => {
    const map = new Map<string, { retailer: MappedRetailer; distributorId: string | null }>();
    data.unassigned.forEach((retailer) => {
      map.set(retailer.id, { retailer, distributorId: null });
    });
    data.distributors.forEach((distributor) => {
      distributor.retailers.forEach((retailer) => {
        map.set(retailer.id, { retailer, distributorId: distributor.id });
      });
    });
    return map;
  }, [data]);

  const selected = selectedRetailerId ? retailerIndex.get(selectedRetailerId) || null : null;

  const filteredUnassigned = useMemo(
    () => data.unassigned.filter((retailer) => retailerMatches(retailer, query)),
    [data.unassigned, query]
  );

  const filteredDistributors = useMemo(() => {
    return data.distributors
      .map((distributor) => {
        const distributorHit =
          !query ||
          matchesQuery(distributor.name, query) ||
          matchesQuery(distributor.mobile, query) ||
          matchesQuery(distributor.distributorId, query);
        const retailers = distributorHit
          ? distributor.retailers
          : distributor.retailers.filter((retailer) => retailerMatches(retailer, query));
        return { ...distributor, retailers, visible: distributorHit || retailers.length > 0 };
      })
      .filter((distributor) => distributor.visible);
  }, [data.distributors, query]);

  const moveRetailer = async (retailerId: string, distributorId: string | null) => {
    const current = retailerIndex.get(retailerId);
    if (current && current.distributorId === distributorId) return;

    setSaving(retailerId);
    try {
      await assignRetailerToDistributorApi(retailerId, distributorId);
      showToast("success", distributorId ? "Retailer assigned to distributor." : "Retailer unassigned.");
      setSelectedRetailerId(retailerId);
      await load(false);
    } catch (err) {
      showToast("error", err, "Failed to update mapping.");
    } finally {
      setSaving(null);
    }
  };

  const zoneProps = (distributorId: string | null) => {
    const key = distributorId ?? "__unassigned";
    return {
      dropKey: key,
      isDragOver: dragOverKey === key,
      onDragOver: (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setDragOverKey(key);
      },
      onDragLeave: () => setDragOverKey((cur) => (cur === key ? null : cur)),
      onDrop: (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setDragOverKey(null);
        const raw = e.dataTransfer.getData("application/x-retailer");
        if (!raw) return;
        try {
          const payload = JSON.parse(raw) as DragPayload;
          void moveRetailer(payload.retailerId, distributorId);
        } catch {
          /* ignore malformed payload */
        }
      },
    };
  };

  const isDistributorExpanded = (id: string) => expandedIds[id] !== false;

  const toggleDistributor = (id: string) => {
    setExpandedIds((current) => ({ ...current, [id]: current[id] === false }));
  };

  return (
    <div className="mx-auto w-full space-y-5">
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#315bd1]">Management</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Distributor Mapping</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Search a retailer, then assign them from the dropdown. You can also drag a retailer onto a distributor.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Distributors</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{data.distributors.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Mapped retailers</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{assignedCount}</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Unassigned retailers</p>
          <p className="mt-1 text-2xl font-bold text-amber-800">{data.unassigned.length}</p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3">
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, mobile, or retailer ID"
            className="h-11 w-full bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="rounded-md p-1 text-slate-400 hover:bg-white hover:text-slate-600"
              title="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </section>

      {selected && (
        <section className="sticky top-3 z-10 rounded-2xl border border-[#315bd1]/20 bg-white p-4 shadow-md">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#315bd1]">Selected retailer</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">{selected.retailer.name}</p>
              <p className="text-xs text-slate-500">
                {selected.retailer.mobile}
                {selected.retailer.retailerId ? ` • ${selected.retailer.retailerId}` : ""}
                {selected.distributorId
                  ? ` • Assigned to ${data.distributors.find((d) => d.id === selected.distributorId)?.name || "distributor"}`
                  : " • Unassigned"}
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <select
                value={selected.distributorId ?? ""}
                disabled={saving === selected.retailer.id}
                onChange={(e) => void moveRetailer(selected.retailer.id, e.target.value || null)}
                className="h-10 min-w-[220px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700 outline-none focus:border-[#315bd1]"
              >
                <option value="">Unassigned</option>
                {data.distributors.map((distributor) => (
                  <option key={distributor.id} value={distributor.id}>
                    Assign to {distributor.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => navigate(`/admin/retailers/${selected.retailer.id}`)}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                View details
              </button>
              <button
                type="button"
                onClick={() => setSelectedRetailerId(null)}
                className="inline-flex h-10 items-center justify-center rounded-xl px-3 text-xs font-bold text-slate-500 hover:bg-slate-50"
              >
                Clear
              </button>
            </div>
          </div>
        </section>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-400">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading mapping...
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[minmax(280px,360px)_1fr]">
          <DropZone {...zoneProps(null)} className="border-amber-200 bg-amber-50/50 p-4">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                    <Store className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-amber-700">Retailer list</p>
                    <p className="text-sm font-bold text-slate-900">Unassigned retailers</p>
                  </div>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  These are retailers who are not mapped to any distributor.
                  {" "}
                  {filteredUnassigned.length} shown
                  {query ? ` of ${data.unassigned.length}` : ""}.
                </p>
              </div>
              <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                {data.unassigned.length}
              </span>
            </div>
            <div className="flex max-h-[70vh] flex-col gap-2 overflow-y-auto pr-1">
              {filteredUnassigned.length === 0 ? (
                <p className="rounded-xl bg-white px-3 py-8 text-center text-sm text-slate-400">
                  {query ? "No unassigned retailers match this search." : "No unassigned retailers."}
                </p>
              ) : (
                filteredUnassigned.map((retailer) => (
                  <RetailerRow
                    key={retailer.id}
                    retailer={retailer}
                    saving={saving === retailer.id}
                    selected={selectedRetailerId === retailer.id}
                    distributors={data.distributors}
                    currentDistributorId={null}
                    onSelect={() => setSelectedRetailerId(retailer.id)}
                    onView={() => navigate(`/admin/retailers/${retailer.id}`)}
                    onAssign={(distributorId) => void moveRetailer(retailer.id, distributorId)}
                  />
                ))
              )}
            </div>
          </DropZone>

          <div className="space-y-3">
            <div className="rounded-2xl border border-[#315bd1]/20 bg-[#eef2ff]/70 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-[#315bd1] shadow-sm">
                    <Users className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#315bd1]">Distributor list</p>
                    <p className="text-sm font-bold text-slate-900">Distributors and their mapped retailers</p>
                  </div>
                </div>
                <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#315bd1] shadow-sm">
                  {data.distributors.length}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Each card is a distributor. Retailers mapped under that distributor are listed below.
              </p>
            </div>

            {filteredDistributors.length === 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-400">
                {query ? "No distributors or mapped retailers match this search." : "No distributors found. Convert a retailer to distributor first."}
              </div>
            )}

            {filteredDistributors.map((distributor) => {
              const expanded = query ? true : isDistributorExpanded(distributor.id);
              return (
                <DropZone key={distributor.id} {...zoneProps(distributor.id)} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => toggleDistributor(distributor.id)}
                      className="flex min-w-0 flex-1 items-start gap-2 text-left"
                    >
                      {expanded ? (
                        <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                      ) : (
                        <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                      )}
                      <span className="min-w-0">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-sm font-bold text-slate-900">{distributor.name}</span>
                          <span className="shrink-0 rounded-full bg-[#eef2ff] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#315bd1]">
                            Distributor
                          </span>
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-slate-500">
                          {distributor.mobile || "No mobile"}
                          {distributor.distributorId ? ` • ${distributor.distributorId}` : ""}
                        </span>
                      </span>
                    </button>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="rounded-full bg-[#eef2ff] px-2.5 py-1 text-[11px] font-bold text-[#315bd1]">
                        {distributor.retailers.length} retailer{distributor.retailers.length === 1 ? "" : "s"}
                      </span>
                      <button
                        type="button"
                        onClick={() => navigate(`/admin/retailers/${distributor.id}`)}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white hover:text-[#315bd1]"
                        title="View distributor"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {expanded && (
                    <div className="mt-3 flex max-h-[420px] flex-col gap-2 overflow-y-auto pr-1">
                      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                        Retailers mapped to this distributor
                      </p>
                      {distributor.retailers.length === 0 ? (
                        <p className="rounded-xl bg-white px-3 py-6 text-center text-sm text-slate-400">
                          No retailers mapped yet. Drop a retailer here or assign one from Unassigned.
                        </p>
                      ) : (
                        distributor.retailers.map((retailer) => (
                          <RetailerRow
                            key={retailer.id}
                            retailer={retailer}
                            saving={saving === retailer.id}
                            selected={selectedRetailerId === retailer.id}
                            distributors={data.distributors}
                            currentDistributorId={distributor.id}
                            onSelect={() => setSelectedRetailerId(retailer.id)}
                            onView={() => navigate(`/admin/retailers/${retailer.id}`)}
                            onAssign={(distributorId) => void moveRetailer(retailer.id, distributorId)}
                          />
                        ))
                      )}
                    </div>
                  )}
                </DropZone>
              );
            })}
          </div>
        </div>
      )}

      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <Network className="h-3.5 w-3.5" /> Assignment updates immediately.
        </span>
        <span className="inline-flex items-center gap-1.5">
          <UserPlus className="h-3.5 w-3.5" /> Use the dropdown to assign without dragging.
        </span>
      </p>
    </div>
  );
}
