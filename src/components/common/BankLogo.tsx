import { useState } from "react";
import { Building2 } from "lucide-react";

interface BankLogoProps {
  logoUrl?: string | null;
  bankName?: string;
  size?: number;
  className?: string;
}

/**
 * Renders a bank's logo image with a graceful fallback:
 * bank initials avatar -> generic building icon.
 */
export default function BankLogo({ logoUrl, bankName, size = 24, className = "" }: BankLogoProps) {
  const [failed, setFailed] = useState(false);

  const initials = (bankName || "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

  const style = { width: size, height: size };

  if (logoUrl && !failed) {
    return (
      <img
        src={logoUrl}
        alt={bankName || "Bank logo"}
        style={style}
        className={`shrink-0 rounded object-contain ${className}`}
        onError={() => setFailed(true)}
        loading="lazy"
      />
    );
  }

  if (initials) {
    return (
      <div
        style={{ ...style, fontSize: size * 0.4 }}
        className={`flex shrink-0 items-center justify-center rounded bg-slate-200 font-bold text-slate-600 ${className}`}
        title={bankName}
      >
        {initials}
      </div>
    );
  }

  return (
    <div
      style={style}
      className={`flex shrink-0 items-center justify-center rounded bg-slate-100 text-slate-400 ${className}`}
    >
      <Building2 style={{ width: size * 0.6, height: size * 0.6 }} />
    </div>
  );
}
