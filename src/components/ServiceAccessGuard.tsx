import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { isServiceEnabled, type ServiceRouteKey } from "../utils/serviceAccess";

interface ServiceAccessGuardProps {
  service: ServiceRouteKey;
  label: string;
  children: ReactNode;
}

export default function ServiceAccessGuard({ service, label, children }: ServiceAccessGuardProps) {
  const { user } = useAuth();

  if (isServiceEnabled(user?.serviceAccess, service)) {
    return <>{children}</>;
  }

  return (
    <div className="mx-auto mt-10 max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-600">
        <Lock className="h-6 w-6" />
      </div>
      <h1 className="mt-4 text-lg font-bold text-slate-800">{label} is disabled</h1>
      <p className="mt-2 text-sm text-slate-500">
        {label} is disabled for your account. Please contact support.
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <Link
          to="/retailer"
          className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Dashboard
        </Link>
        <Link
          to="/retailer/profile/support"
          className="rounded-xl bg-[#7c3aed] px-4 py-2 text-sm font-semibold text-white hover:bg-[#6d28d9]"
        >
          Contact Support
        </Link>
      </div>
    </div>
  );
}
