import api from "../config/axiosInstance";

export interface PayeeInfo {
  name?: string;
  mobile?: string;
  shopName?: string;
  bankName?: string;
  aadharNumber?: string;
  accountNumber?: string;
  ifscCode?: string;
  accountHolderName?: string;
}

export interface CommissionBreakdown {
  retailerCommission?: number;
  distributorCommission?: number;
  adminCommission?: number;
  providerCharge?: number;
  totalChargesDeducted?: number;
  totalCommission?: number;
  retailerTds?: number;
  retailerGst?: number;
  retailerNetCommission?: number;
  distributorTds?: number;
  distributorGst?: number;
  distributorNetCommission?: number;
}

export interface TransactionItem {
  _id: string;
  wallet?: string;
  type: "credit" | "debit" | string;
  transactionId?: string;

  referenceKey?: string;
  referenceId?: string;
  razorpay_order_id?: string | null;

  razorpay_payment_id?: string | null;
  amount: number;
  balanceBefore?: number;
  balanceAfter?: number;
  payee?: PayeeInfo;
  service: "AEPS" | "DMT" | "UPI" | "CMS" | "BBPS" | "RAZORPAY" | "PAYOUT" | "MANUAL" | "COMMISSION" | string;

  status: "pending" | "success" | "failed" | "reversed" | string;
  description?: string;
  commissionEarned?: number;
  charges?: number;
  commissionBreakdown?: CommissionBreakdown;

  createdAt: string;
  updatedAt: string;
}

export interface PaginationInfo {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface GetTransactionsParams {
  page?: number;
  limit?: number;
  service?: string;
  status?: string;
  type?: string;
  search?: string;
  startDate?: string;
  endDate?: string;
  excludeCommission?: boolean;
}

export interface TransactionListResponse {
  success: boolean;
  message: string;
  data: {
    transactions: TransactionItem[];
    pagination: PaginationInfo;
  };
}

/**
 * Fetch paginated & filtered transactions for authenticated retailer
 */
export const getTransactionsApi = async (
  params: GetTransactionsParams = {}
): Promise<TransactionListResponse> => {
  const response = await api.get<TransactionListResponse>("/api/v1/transactions", {
    params,
  });
  return response.data;
};

export interface CommissionItem {
  _id: string;
  transactionId?: string;
  sourceTransactionId?: string;
  service: string;
  commissionType: "retailer" | "distributor";
  transactionAmount?: number | null;
  description?: string;
  payee?: PayeeInfo;
  status: string;
  createdAt: string;
  gross: number;
  tds: number;
  gst: number;
  net: number;
}

export interface CommissionSummary {
  gross: number;
  tds: number;
  gst: number;
  net: number;
}

export interface CommissionListResponse {
  success: boolean;
  message: string;
  data: {
    commissions: CommissionItem[];
    summary: CommissionSummary;
    pagination: PaginationInfo;
  };
}

/**
 * Fetch paginated & filtered commission history for the authenticated user
 */
export const getCommissionsApi = async (
  params: Omit<GetTransactionsParams, "type" | "excludeCommission"> = {}
): Promise<CommissionListResponse> => {
  const response = await api.get<CommissionListResponse>("/api/v1/transactions/commissions", {
    params,
  });
  return response.data;
};
