import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { showToast } from "../../../utils/toast";
import { Network, RefreshCw, UserPlus, Unlink, Loader2, Eye } from "lucide-react";
import {
  getDistributorMapping,
  assignRetailerToDistributorApi,
  type DistributorMappingResponse,
  type DistributorNode,
  type MappedRetailer,
} from "../../../apis/adminRetailer.apis";

type DragPayload = { retailerId: string; name: string };

// ─── Presentational components (declared outside render) ─────────────────────

const RetailerChip = ({ r, saving, onView }: { r: MappedRetailer; saving: boolean; onView?: () => void }) => (
  <div
    draggable
    onDragStart={(e) => {
      e.dataTransfer.setData("application/x-retailer", JSON.stringify({ retailerId: r.id, name: r.name }));
      e.dataTransfer.effectAllowed = "move";
    }}
    className="flex cursor-grab items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs shadow-sm hover:border-[#315bd1] hover:shadow"
    title="Drag to reassign"
  >
    <div className="min-w-0">
      <p className="truncate font-semibold text-slate-800">{r.name}</p>
      <p className="truncate text-[10px] text-slate-400">
        {r.mobile}
        {r.retailerId ? ` • ${r.retailerId}` : ""}
      </p>
    </div>
    <div className="flex shrink-0 items-center gap-1">
      {onView && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onView();
          }}
          className="rounded-md p-1 text-slate-400 transition hover:bg-[#eef2ff] hover:text-[#315bd1]"
          title="View retailer"
        >
          <Eye className="h-3.5 w-3.5" />
        </button>
      )}
      {saving && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#315bd1]" />}
    </div>
  </div>
);

interface DropZoneProps {
  dropKey: string;
  label: string;
  isDragOver: boolean;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent) => void;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

const DropZone = ({ dropKey, label, isDragOver, onDragOver, onDragLeave, onDrop, headerAction, children }: DropZoneProps) => (
  <div
    onDragOver={onDragOver}
    onDragLeave={onDragLeave}
    onDrop={onDrop}
    className={`rounded-2xl border-2 border-dashed p-3 transition ${isDragOver ? "border-[#315bd1] bg-[#eef2ff]/60" : "border-slate-200 bg-slate-50/60"}`}
    data-drop-key={dropKey}
  >
    <div className="mb-2 flex items-center justify-between gap-2">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      {headerAction}
    </div>
    <div className="flex flex-col gap-1.5">{children}</div>
  </div>
);

// ─── Page ────────────────────────────────────────────────────────────────────

export default function AdminDistributorMapping() {
  const navigate = useNavigate();
  const [data, setData] = useState<DistributorMappingResponse>({ distributors: [], unassigned: [] });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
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

  const moveRetailer = async (retailerId: string, distributorId: string | null) => {
    setSaving(retailerId);
    try {
      await assignRetailerToDistributorApi(retailerId, distributorId);
      showToast("success", distributorId ? "Retailer assigned to distributor." : "Retailer unassigned.");
      await load();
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
      onDragOver: (e: React.DragEvent) => {
        e.preventDefault();
        setDragOverKey(key);
      },
      onDragLeave: () => setDragOverKey((cur) => (cur === key ? null : cur)),
      onDrop: (e: React.DragEvent) => {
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

  return (
    <div className="mx-auto w-full space-y-6">
      <section className="flex items-center justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#315bd1]">Management</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Distributor Mapping</h1>
          <p className="mt-1 text-xs text-slate-500">
            Drag a retailer onto a distributor to assign or reassign. Drop on "Unassigned" to remove.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </section>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-400">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading mapping...
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Unassigned retailers */}
          <DropZone {...zoneProps(null)} label={`Unassigned Retailers (${data.unassigned.length})`}>
            {data.unassigned.length === 0 && (
              <p className="py-6 text-center text-xs text-slate-400">No unassigned retailers</p>
            )}
            {data.unassigned.map((r) => (
              <RetailerChip
                key={r.id}
                r={r}
                saving={saving === r.id}
                onView={() => navigate(`/admin/retailers/${r.id}`)}
              />
            ))}
          </DropZone>

          {/* Distributors */}
          <div className="space-y-3">
            {data.distributors.length === 0 && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-400">
                No distributors found. Convert a retailer to distributor first.
              </div>
            )}
            {data.distributors.map((d: DistributorNode) => (
              <DropZone
                key={d.id}
                {...zoneProps(d.id)}
                label={`${d.name} • ${d.retailers.length} retailer(s)`}
                headerAction={
                  <button
                    type="button"
                    onClick={() => navigate(`/admin/retailers/${d.id}`)}
                    className="rounded-md p-1 text-slate-400 transition hover:bg-[#eef2ff] hover:text-[#315bd1]"
                    title="View distributor"
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </button>
                }
              >
                {d.retailers.length === 0 && (
                  <p className="py-4 text-center text-xs text-slate-400">Drop retailers here</p>
                )}
                {d.retailers.map((r) => (
                  <RetailerChip
                    key={r.id}
                    r={r}
                    saving={saving === r.id}
                    onView={() => navigate(`/admin/retailers/${r.id}`)}
                  />
                ))}
              </DropZone>
            ))}
          </div>
        </div>
      )}

      <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
        <Network className="h-3.5 w-3.5" /> Reassignment updates the retailer's distributor instantly.
        <UserPlus className="ml-2 h-3.5 w-3.5" /> <Unlink className="h-3.5 w-3.5" />
      </p>
    </div>
  );
}
