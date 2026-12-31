import { useState } from "react";
import { Building2 } from "lucide-react";

export const DEFAULT_BANK_LOGO_URL = "/bank-logos/default-bank.png";

interface BankLogoProps {
  logoUrl?: string | null;
  bankName?: string;
  size?: number;
  className?: string;
}

/**
 * Renders a bank's logo image. If the bank has no logo, or the image fails
 * to load, the default bank-building icon is used.
 */
export default function BankLogo({ logoUrl, bankName, size = 24, className = "" }: BankLogoProps) {
  const requestedSrc = logoUrl?.trim() || "";
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const defaultFailed = failedSrc === DEFAULT_BANK_LOGO_URL;
  const useDefault = !requestedSrc || failedSrc === requestedSrc || defaultFailed;
  const src = useDefault ? DEFAULT_BANK_LOGO_URL : requestedSrc;
  const style = { width: size, height: size };

  if (!defaultFailed) {
    return (
      <img
        src={src}
        alt={bankName || "Bank logo"}
        style={style}
        className={`shrink-0 rounded object-contain ${className}`}
        onError={() => setFailedSrc(src)}
        loading="lazy"
      />
    );
  }

  return (
    <div
      style={style}
      className={`flex shrink-0 items-center justify-center rounded bg-slate-100 text-slate-400 ${className}`}
      title={bankName}
    >
      <Building2 style={{ width: size * 0.6, height: size * 0.6 }} />
    </div>
  );
}
