import { Gift, CheckCircle2, Wallet, X, ArrowRight, Sparkles } from "lucide-react";

export interface CashbackInfo {
  credited: boolean;
  amount: number;
  planId?: string | null;
  planName?: string | null;
  reason?: string | null;
  transactionId?: string | null;
  walletBalance?: number | null;
}

interface CashbackReceivedModalProps {
  open: boolean;
  cashback: CashbackInfo | null;
  serviceLabel?: string;
  onClose: () => void;
  onContinue?: () => void;
  continueLabel?: string;
}

const formatInr = (value: number) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const reasonMessage = (reason?: string | null) => {
  switch (reason) {
    case "already_credited_today":
      return "Cashback for this customer was already credited earlier today.";
    case "not_configured":
      return "No mini-statement cashback is configured on your current plan.";
    case "wallet_missing":
      return "Wallet not found, so cashback could not be credited.";
    case "credit_failed":
      return "Cashback credit failed. Please contact support if this continues.";
    default:
      return "Cashback was not credited for this transaction.";
  }
};

const CashbackReceivedModal = ({
  open,
  cashback,
  serviceLabel = "Mini Statement",
  onClose,
  onContinue,
  continueLabel = "View Statement",
}: CashbackReceivedModalProps) => {
  if (!open || !cashback) return null;

  const credited = Boolean(cashback.credited && cashback.amount > 0);
  const amountLabel = formatInr(cashback.amount);

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Close cashback dialog"
        className="absolute inset-0 cursor-default"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cashback-modal-title"
        className="relative z-10 w-full max-w-md overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-white/80 text-slate-500 shadow-sm transition hover:bg-white hover:text-slate-800"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        {credited ? (
          <>
            <div className="relative overflow-hidden bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-700 px-6 pb-8 pt-10 text-white">
              <div className="pointer-events-none absolute -right-8 -top-10 h-40 w-40 rounded-full bg-white/10" />
              <div className="pointer-events-none absolute -bottom-12 left-6 h-32 w-32 rounded-full bg-emerald-300/20" />

              <div className="relative flex flex-col items-center text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25 backdrop-blur-sm">
                  <Gift className="h-8 w-8 text-emerald-100" />
                </div>
                <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-50">
                  <Sparkles className="h-3.5 w-3.5" />
                  Cashback Credited
                </div>
                <h2 id="cashback-modal-title" className="mt-3 text-2xl font-extrabold tracking-tight">
                  You received {amountLabel}
                </h2>
                <p className="mt-1.5 max-w-xs text-sm text-emerald-50/90">
                  Plan cashback for {serviceLabel} has been added to your wallet.
                </p>
              </div>
            </div>

            <div className="space-y-3 px-5 py-5">
              <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 px-4 py-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                      Cashback Amount
                    </p>
                    <p className="mt-0.5 text-xl font-black text-emerald-800">{amountLabel}</p>
                  </div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 text-sm">
                {cashback.planName ? (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-500">Plan</span>
                    <span className="font-semibold text-slate-900">{cashback.planName}</span>
                  </div>
                ) : null}
                {cashback.transactionId ? (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-500">Txn ID</span>
                    <span className="font-mono text-xs font-semibold text-slate-800">
                      {cashback.transactionId}
                    </span>
                  </div>
                ) : null}
                {cashback.walletBalance != null ? (
                  <div className="flex items-center justify-between gap-3 border-t border-slate-200/80 pt-2.5">
                    <span className="inline-flex items-center gap-1.5 text-slate-500">
                      <Wallet className="h-3.5 w-3.5" />
                      Wallet balance
                    </span>
                    <span className="font-bold text-slate-900">
                      {formatInr(Number(cashback.walletBalance))}
                    </span>
                  </div>
                ) : null}
              </div>

              <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex h-11 flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (onContinue) onContinue();
                    else onClose();
                  }}
                  className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700"
                >
                  {continueLabel}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="bg-slate-900 px-6 pb-7 pt-10 text-white">
              <div className="flex flex-col items-center text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15">
                  <Wallet className="h-7 w-7 text-slate-200" />
                </div>
                <h2 id="cashback-modal-title" className="mt-4 text-xl font-bold tracking-tight">
                  No cashback this time
                </h2>
                <p className="mt-2 max-w-sm text-sm text-slate-300">
                  {reasonMessage(cashback.reason)}
                </p>
              </div>
            </div>

            <div className="space-y-3 px-5 py-5">
              {(cashback.planName || cashback.amount > 0) && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-sm">
                  {cashback.planName ? (
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-slate-500">Plan</span>
                      <span className="font-semibold text-slate-900">{cashback.planName}</span>
                    </div>
                  ) : null}
                  {cashback.amount > 0 ? (
                    <div className="mt-2 flex items-center justify-between gap-3">
                      <span className="text-slate-500">Configured amount</span>
                      <span className="font-semibold text-slate-900">{amountLabel}</span>
                    </div>
                  ) : null}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  if (onContinue) onContinue();
                  else onClose();
                }}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 text-sm font-bold text-white transition hover:bg-slate-800"
              >
                {continueLabel}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default CashbackReceivedModal;
