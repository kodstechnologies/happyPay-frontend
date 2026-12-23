const BALANCE_KEYS = [
  "availableBalance",
  "available_balance",
  "availBalance",
  "avail_balance",
  "avlBal",
  "avl_balance",
  "AVL_BAL",
  "avlamnt",
  "avlAmount",
  "AVLAMNT",
  "balance",
  "balanceamount",
  "balanceAmount",
  "bankBalance",
  "bank_balance",
  "accountBalance",
  "accBalance",
  "acc_balance",
  "ledgerBalance",
  "bal",
  "balAmt",
] as const;

const NESTED_KEYS = ["data", "provider", "details"] as const;

const parseBalanceValue = (raw: unknown): number | null => {
  if (raw === undefined || raw === null || raw === "") return null;
  const numeric = Number(String(raw).replace(/,/g, "").trim());
  return Number.isFinite(numeric) ? numeric : null;
};

const readBalanceFromRecord = (record: Record<string, unknown>): number | null => {
  for (const key of BALANCE_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(record, key)) continue;
    const parsed = parseBalanceValue(record[key]);
    if (parsed !== null) return parsed;
  }
  return null;
};

/**
 * Returns the customer account available balance only when the AEPS
 * provider/API payload actually includes it. Missing values stay null
 * so the UI can hide the balance instead of showing ₹0.00.
 * Retailer wallet balances are ignored.
 */
export const extractReturnedAccountBalance = (
  source: unknown,
  depth = 0
): number | null => {
  if (!source || typeof source !== "object" || depth > 3) return null;

  const record = source as Record<string, unknown>;
  const direct = readBalanceFromRecord(record);
  if (direct !== null) return direct;

  for (const nestedKey of NESTED_KEYS) {
    const nested = record[nestedKey];
    const nestedBalance = extractReturnedAccountBalance(nested, depth + 1);
    if (nestedBalance !== null) return nestedBalance;
  }

  return null;
};

export const formatAccountBalance = (balance: number): string =>
  balance.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
