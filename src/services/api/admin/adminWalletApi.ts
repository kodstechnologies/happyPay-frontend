import api from "../../../config/adminAxiosInstance";
import type { AxiosResponse } from "axios";

interface ApiEnvelope<T> {
  success: boolean;
  statusCode: number;
  message: string;
  data: T;
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    totalPages?: number;
  };
}

const unwrap = <T,>(response: AxiosResponse<ApiEnvelope<T>>) => response.data;

export interface AdminWalletBalance {
  walletId: string;
  adminId: string;
  balance: number;
  holdBalance: number;
  availableBalance: number;
  currency: string;
  status: string;
}

export interface AdminWalletDebitPayload {
  retailerId: string;
  amount: number;
  reason: string;
}

export interface AdminWalletDebitResult {
  id: string;
  retailerTransactionId: string;
  adminTransactionId: string;
  amount: number;
  reason: string;
  retailer: {
    id: string;
    fullName: string;
    mobile: string;
    shopName: string;
    balanceBefore: number;
    balanceAfter: number;
  };
  admin: {
    id: string;
    name: string;
    balanceBefore: number;
    balanceAfter: number;
  };
  date: string;
}

export interface AdminWalletTransaction {
  id: string;
  type: "credit" | "debit" | string;
  amount: number;
  balanceBefore?: number;
  balanceAfter?: number;
  status: string;
  description?: string;
  payee?: {
    name?: string;
    mobile?: string;
    shopName?: string;
  } | null;
  createdAt: string;
}

export function getAdminWalletBalance() {
  return api
    .get<ApiEnvelope<AdminWalletBalance>>("/api/v1/admin/wallet/balance")
    .then(unwrap);
}

export function debitRetailerToAdminWallet(payload: AdminWalletDebitPayload) {
  return api
    .post<ApiEnvelope<AdminWalletDebitResult>>("/api/v1/admin/wallet/debit-retailer", payload)
    .then(unwrap);
}

export function getAdminWalletTransactions(params?: { page?: number; limit?: number }) {
  return api
    .get<ApiEnvelope<AdminWalletTransaction[]>>("/api/v1/admin/wallet/transactions", {
      params,
    })
    .then(unwrap);
}
