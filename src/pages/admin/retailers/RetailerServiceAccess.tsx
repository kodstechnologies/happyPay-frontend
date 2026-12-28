import { useState, type ReactNode } from "react";
import { ArrowRightLeft, Fingerprint, Loader2, ToggleRight } from "lucide-react";
import { updateAdminRetailerServiceAccess } from "../../../apis/adminRetailer.apis";
import { showToast } from "../../../utils/toast";
import {
  AEPS_SERVICES,
  SETTLEMENT_SERVICES,
  STANDALONE_SERVICES,
  normalizeServiceAccess,
  type ServiceAccess,
  type ServiceAccessPatch,
} from "../../../utils/serviceAccess";

interface RetailerServiceAccessProps {
  retailerId: string;
  serviceAccess?: ServiceAccess;
  onChange: (serviceAccess: ServiceAccess) => void;
}

const Toggle = ({
  label,
  checked,
  disabled,
  onToggle,
}: {
  label: string;
  checked: boolean;
  disabled: boolean;
  onToggle: () => void;
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={onToggle}
    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#315bd1]/40 disabled:cursor-wait disabled:opacity-60 ${
      checked ? "bg-[#315bd1]" : "bg-slate-300"
    }`}
  >
    <span
      className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
        checked ? "translate-x-5" : "translate-x-0.5"
      }`}
    />
  </button>
);

const StatusLabel = ({ enabled }: { enabled: boolean }) => (
  <span className={`text-xs font-semibold ${enabled ? "text-emerald-600" : "text-rose-600"}`}>
    {enabled ? "Enabled" : "Disabled"}
  </span>
);

const ServiceRow = ({
  label,
  enabled,
  saving,
  onToggle,
}: {
  label: string;
  enabled: boolean;
  saving: boolean;
  onToggle: () => void;
}) => (
  <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/60 px-4 py-3">
    <span className="text-sm font-semibold text-slate-700">{label}</span>
    <div className="flex items-center gap-3">
      <StatusLabel enabled={enabled} />
      <Toggle label={label} checked={enabled} disabled={saving} onToggle={onToggle} />
    </div>
  </div>
);

const ServiceGroup = ({
  title,
  icon,
  enabledCount,
  total,
  saving,
  onToggleAll,
  children,
}: {
  title: string;
  icon: ReactNode;
  enabledCount: number;
  total: number;
  saving: boolean;
  onToggleAll: () => void;
  children: ReactNode;
}) => (
  <section className="rounded-2xl border border-slate-200 bg-white p-5">
    <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#315bd1]/10 text-[#315bd1]">
          {icon}
        </div>
        <div>
          <h3 className="text-base font-bold text-slate-800">{title}</h3>
          <p className="text-xs text-slate-500">
            {enabledCount} of {total} enabled
          </p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-xs font-semibold text-slate-500">All {title}</span>
        <Toggle label={`All ${title}`} checked={enabledCount > 0} disabled={saving} onToggle={onToggleAll} />
      </div>
    </div>
    <div className="mt-4 space-y-2">{children}</div>
  </section>
);

export default function RetailerServiceAccess({
  retailerId,
  serviceAccess,
  onChange,
}: RetailerServiceAccessProps) {
  const [saving, setSaving] = useState(false);
  const access = normalizeServiceAccess(serviceAccess);

  const save = async (patch: ServiceAccessPatch, label: string, enabled: boolean) => {
    if (saving) return;
    setSaving(true);
    try {
      const result = await updateAdminRetailerServiceAccess(retailerId, patch);
      onChange(normalizeServiceAccess(result.serviceAccess));
      showToast("success", `${label} ${enabled ? "enabled" : "disabled"}`);
    } catch (err: unknown) {
      showToast("error", err, "Failed to update service access.");
    } finally {
      setSaving(false);
    }
  };

  const aepsEnabled = AEPS_SERVICES.filter(({ key }) => access.aeps[key]).length;
  const settlementEnabled = SETTLEMENT_SERVICES.filter(({ key }) => access.settlement[key]).length;

  return (
    <div className="mt-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-800">Service Access</h2>
          <p className="mt-1 text-sm text-slate-500">
            Enable or disable the services this account can use. Changes apply immediately.
          </p>
        </div>
        {saving && (
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Saving...
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ServiceGroup
          title="AEPS"
          icon={<Fingerprint className="h-5 w-5" />}
          enabledCount={aepsEnabled}
          total={AEPS_SERVICES.length}
          saving={saving}
          onToggleAll={() => {
            const next = aepsEnabled === 0;
            void save(
              {
                aeps: {
                  balanceEnquiry: next,
                  cashWithdrawal: next,
                  cashDeposit: next,
                  miniStatement: next,
                },
              },
              "AEPS",
              next
            );
          }}
        >
          {AEPS_SERVICES.map(({ key, label }) => (
            <ServiceRow
              key={key}
              label={label}
              enabled={access.aeps[key]}
              saving={saving}
              onToggle={() =>
                void save({ aeps: { [key]: !access.aeps[key] } }, `AEPS ${label}`, !access.aeps[key])
              }
            />
          ))}
        </ServiceGroup>

        <ServiceGroup
          title="Settlement"
          icon={<ArrowRightLeft className="h-5 w-5" />}
          enabledCount={settlementEnabled}
          total={SETTLEMENT_SERVICES.length}
          saving={saving}
          onToggleAll={() => {
            const next = settlementEnabled === 0;
            void save(
              { settlement: { bank: next, retailer: next, distributor: next } },
              "Settlement",
              next
            );
          }}
        >
          {SETTLEMENT_SERVICES.map(({ key, label }) => (
            <ServiceRow
              key={key}
              label={label}
              enabled={access.settlement[key]}
              saving={saving}
              onToggle={() =>
                void save(
                  { settlement: { [key]: !access.settlement[key] } },
                  label,
                  !access.settlement[key]
                )
              }
            />
          ))}
        </ServiceGroup>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#315bd1]/10 text-[#315bd1]">
            <ToggleRight className="h-5 w-5" />
          </div>
          <h3 className="text-base font-bold text-slate-800">Other Services</h3>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-2 lg:grid-cols-2">
          {STANDALONE_SERVICES.map(({ key, label }) => (
            <ServiceRow
              key={key}
              label={label}
              enabled={access[key]}
              saving={saving}
              onToggle={() => void save({ [key]: !access[key] }, label, !access[key])}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
