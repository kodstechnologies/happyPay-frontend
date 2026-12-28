export interface ServiceAccess {
  aeps: {
    balanceEnquiry: boolean;
    cashWithdrawal: boolean;
    cashDeposit: boolean;
    miniStatement: boolean;
  };
  bbps: boolean;
  dmt: boolean;
  cms: boolean;
  upiCashpoint: boolean;
  settlement: {
    bank: boolean;
    retailer: boolean;
    distributor: boolean;
  };
}

export type AepsServiceKey = keyof ServiceAccess["aeps"];
export type SettlementServiceKey = keyof ServiceAccess["settlement"];
export type StandaloneServiceKey = "bbps" | "dmt" | "cms" | "upiCashpoint";

export type ServiceKey =
  | `aeps.${AepsServiceKey}`
  | `settlement.${SettlementServiceKey}`
  | StandaloneServiceKey;

export type ServiceRouteKey = ServiceKey | "aeps" | "settlement";

export type ServiceAccessPatch = Partial<Record<StandaloneServiceKey, boolean>> & {
  aeps?: Partial<ServiceAccess["aeps"]>;
  settlement?: Partial<ServiceAccess["settlement"]>;
};

export const AEPS_SERVICES: { key: AepsServiceKey; label: string }[] = [
  { key: "balanceEnquiry", label: "Balance Enquiry" },
  { key: "cashWithdrawal", label: "Cash Withdrawal" },
  { key: "cashDeposit", label: "Cash Deposit" },
  { key: "miniStatement", label: "Mini Statement" },
];

export const SETTLEMENT_SERVICES: { key: SettlementServiceKey; label: string }[] = [
  { key: "bank", label: "Transfer to Bank" },
  { key: "retailer", label: "Retailer to Retailer" },
  { key: "distributor", label: "Transfer to Distributor" },
];

export const STANDALONE_SERVICES: { key: StandaloneServiceKey; label: string }[] = [
  { key: "bbps", label: "BBPS" },
  { key: "dmt", label: "DMT" },
  { key: "cms", label: "CMS" },
  { key: "upiCashpoint", label: "UPI Cash Point" },
];

export const normalizeServiceAccess = (value?: ServiceAccessPatch | null): ServiceAccess => ({
  aeps: {
    balanceEnquiry: value?.aeps?.balanceEnquiry !== false,
    cashWithdrawal: value?.aeps?.cashWithdrawal !== false,
    cashDeposit: value?.aeps?.cashDeposit !== false,
    miniStatement: value?.aeps?.miniStatement !== false,
  },
  bbps: value?.bbps !== false,
  dmt: value?.dmt !== false,
  cms: value?.cms !== false,
  upiCashpoint: value?.upiCashpoint !== false,
  settlement: {
    bank: value?.settlement?.bank !== false,
    retailer: value?.settlement?.retailer !== false,
    distributor: value?.settlement?.distributor !== false,
  },
});

export const isServiceEnabled = (
  value: ServiceAccessPatch | null | undefined,
  key: ServiceRouteKey
): boolean => {
  const access = normalizeServiceAccess(value);
  if (key === "aeps") return Object.values(access.aeps).some(Boolean);
  if (key === "settlement") return Object.values(access.settlement).some(Boolean);
  if (key.startsWith("aeps.")) return access.aeps[key.slice(5) as AepsServiceKey];
  if (key.startsWith("settlement.")) {
    return access.settlement[key.slice(11) as SettlementServiceKey];
  }
  return access[key as StandaloneServiceKey];
};

export const SERVICE_ROUTE_KEYS: Record<string, ServiceRouteKey> = {
  "/retailer/aeps": "aeps",
  "/retailer/dmt": "dmt",
  "/retailer/cms": "cms",
  "/retailer/bbps": "bbps",
  "/retailer/upi-cash-point": "upiCashpoint",
  "/retailer/settlement/bank": "settlement.bank",
  "/retailer/settlement/retailer": "settlement.retailer",
  "/retailer/settlement/distributor": "settlement.distributor",
};

export const isServiceRouteEnabled = (
  value: ServiceAccessPatch | null | undefined,
  path: string
): boolean => {
  const key = SERVICE_ROUTE_KEYS[path];
  return key ? isServiceEnabled(value, key) : true;
};
