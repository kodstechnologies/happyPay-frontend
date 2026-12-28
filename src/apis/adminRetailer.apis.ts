import api from "../config/axiosInstance";
import type {
  AdminRetailer,
  RetailerListFilters,
  AdminTransactionFilters,
  AdminTransactionListResponse,
  AepsTfaLogListResponse,
  SubRetailerFilters,
  SubRetailerListResponse,
} from "../types/admin/retailer";
import type { AxiosResponse } from "axios";
import { lockUserWalletApi, unlockUserWalletApi } from "./walletLock.apis";
import type { ServiceAccess, ServiceAccessPatch } from "../utils/serviceAccess";

interface Envelope<T> {
  data: T;
  message?: string;
}

const unwrap = <T,>(response: AxiosResponse<Envelope<T>>) => response.data.data;

interface RetailerList {
  items: AdminRetailer[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export function getAdminRetailers(filters: RetailerListFilters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  return api.get<Envelope<RetailerList>>(`/api/admin/retailers?${params.toString()}`).then(unwrap);
}

export function getAdminDistributors(filters: Omit<RetailerListFilters, "role"> = {}) {
  return getAdminRetailers({ ...filters, role: "distributor" });
}

export function getAdminRetailer(id: string) {
  return api.get<Envelope<AdminRetailer>>(`/api/admin/retailers/${id}`).then(unwrap);
}

/**
 * PUT /api/admin/retailers/:id
 * Updates editable retailer profile fields (name, contact, shop, bank, etc.).
 */
export function updateAdminRetailerProfile(id: string, payload: Record<string, unknown>) {
  return api.put<Envelope<AdminRetailer>>(`/api/admin/retailers/${id}`, payload).then(unwrap);
}

export function updateAdminRetailerKyc(
  id: string,
  status: "approved" | "rejected",
  reason?: string
) {
  return api.put<Envelope<{ id: string; kycStatus: string; kycRejectionReason?: string }>>(
    `/api/admin/retailers/${id}/kyc`,
    { status, reason }
  ).then(unwrap);
}

/**
 * GET /api/admin/retailers/:id/transactions
 * Fetches paginated & filtered transactions for a retailer from the admin portal.
 */
export function getAdminRetailerTransactions(
  id: string,
  filters: AdminTransactionFilters = {}
) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "" && value !== "ALL") {
      params.set(key, String(value));
    }
  });
  const queryString = params.toString();
  const endpoint = `/api/admin/retailers/${id}/transactions${
    queryString ? `?${queryString}` : ""
  }`;
  return api.get<Envelope<AdminTransactionListResponse>>(endpoint).then(unwrap);
}

/**
 * GET /api/admin/retailers/:id/sub-retailers
 * Fetches paginated sub-retailers under a distributor with transaction volume stats.
 */
export function getAdminDistributorSubRetailers(
  id: string,
  filters: SubRetailerFilters = {}
) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "") {
      params.set(key, String(value));
    }
  });
  const queryString = params.toString();
  const endpoint = `/api/admin/retailers/${id}/sub-retailers${
    queryString ? `?${queryString}` : ""
  }`;
  return api.get<Envelope<SubRetailerListResponse>>(endpoint).then(unwrap);
}

/**
 * PATCH /api/admin/retailers/:id/service-access
 * Enables or disables services for a retailer or distributor.
 */
export function updateAdminRetailerServiceAccess(id: string, serviceAccess: ServiceAccessPatch) {
  return api
    .patch<Envelope<{ id: string; serviceAccess: ServiceAccess }>>(
      `/api/admin/retailers/${id}/service-access`,
      { serviceAccess }
    )
    .then(unwrap);
}

/**
 * PATCH /api/admin/retailers/:id/status
 * Updates a retailer's status (approved, blocked, rejected, active, suspended).
 */
export function updateAdminRetailerAccountStatus(
  id: string,
  status: "active" | "suspended" | "blocked" | "approved" | "rejected" | "pending",
  reason?: string
) {
  return api.patch<Envelope<{ id: string; status: string; adminApproved: string }>>(
    `/api/admin/retailers/${id}/status`,
    { status, reason }
  ).then(unwrap);
}

export interface ReviewRetailerDocumentParams {
  retailerId: string;
  documentField: string;
  action: "approve" | "reject";
  reason?: string;
}

/**
 * PATCH /api/v1/auth/admin/retailers/:retailerId/documents/review
 * Unified API to review (approve or reject) any retailer document.
 * Performs action dynamically based on document type and action.
 */
export function reviewAdminRetailerDocument({
  retailerId,
  documentField,
  action,
  reason,
}: ReviewRetailerDocumentParams) {
  return api.patch<Envelope<unknown>>(
    `/api/v1/auth/admin/retailers/${retailerId}/documents/review`,
    {
      documentField,
      action,
      reason,
    }
  ).then(unwrap);
}

/**
 * Approves an individual document for a retailer (delegates to reviewAdminRetailerDocument).
 */
export function approveAdminRetailerDocument(
  retailerId: string,
  documentField: string
) {
  return reviewAdminRetailerDocument({
    retailerId,
    documentField,
    action: "approve",
  });
}

/**
 * Rejects an individual document for a retailer with a reason (delegates to reviewAdminRetailerDocument).
 */
export function rejectAdminRetailerDocument(
  retailerId: string,
  documentField: string,
  reasonOfRejection: string
) {
  return reviewAdminRetailerDocument({
    retailerId,
    documentField,
    action: "reject",
    reason: reasonOfRejection,
  });
}

export function getAllAdminTransactions(
  filters: AdminTransactionFilters = {}
) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "" && value !== "ALL") {
      params.set(key, String(value));
    }
  });
  const queryString = params.toString();
  const endpoint = `/api/admin/transactions${
    queryString ? `?${queryString}` : ""
  }`;
  return api.get<Envelope<AdminTransactionListResponse>>(endpoint).then(unwrap);
}

/**
 * GET /api/admin/aeps/cash-withdrawals
 * Paginated AEPS cash withdrawal transactions across all retailers,
 * including the raw provider response.
 */
export function getAepsCashWithdrawals(
  filters: Omit<AdminTransactionFilters, "service" | "type"> = {}
) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "" && value !== "ALL") {
      params.set(key, String(value));
    }
  });
  const queryString = params.toString();
  const endpoint = `/api/admin/aeps/cash-withdrawals${
    queryString ? `?${queryString}` : ""
  }`;
  return api.get<Envelope<AdminTransactionListResponse>>(endpoint).then(unwrap);
}

/**
 * GET /api/admin/aeps/tfa-logs
 * Paginated AEPS TFA (2FA) verification logs across all retailers,
 * including raw provider request payload and response.
 */
export function getAepsTfaLogs(
  filters: Omit<AdminTransactionFilters, "service" | "type"> = {}
) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "" && value !== "ALL") {
      params.set(key, String(value));
    }
  });
  const queryString = params.toString();
  const endpoint = `/api/admin/aeps/tfa-logs${
    queryString ? `?${queryString}` : ""
  }`;
  return api.get<Envelope<AepsTfaLogListResponse>>(endpoint).then(unwrap);
}

/**
 * PATCH /api/v1/auth/admin/retailers/:retailerId/convert-distributor
 * Converts a retailer to a distributor by adding the distributor role.
 */
export function convertRetailerToDistributor(retailerId: string) {
  return api.patch<Envelope<{ id: string; roles: string[] }>>(
    `/api/v1/auth/admin/retailers/${retailerId}/convert-distributor`
  ).then(unwrap);
}

/**
 * Lock retailer wallet (admin action)
 */
export function lockRetailerWallet(userId: string, reason: string, adminNotes?: string) {
  return lockUserWalletApi({ userId, reason, adminNotes });
}

/**
 * Unlock retailer wallet (admin action)
 */
export function unlockRetailerWallet(userId: string, adminNotes?: string) {
  return unlockUserWalletApi({ userId, adminNotes });
}

// ── Distributor ↔ Retailer Mapping ──────────────────────────────────────────

export interface MappedRetailer {
  id: string;
  name: string;
  mobile: string;
  retailerId?: string | null;
}

export interface DistributorNode extends MappedRetailer {
  distributorId?: string | null;
  retailers: MappedRetailer[];
}

export interface DistributorMappingResponse {
  distributors: DistributorNode[];
  unassigned: MappedRetailer[];
}

export function getDistributorMapping() {
  return api
    .get<Envelope<DistributorMappingResponse>>("/api/admin/distributor-mapping")
    .then(unwrap);
}

export function assignRetailerToDistributorApi(
  retailerId: string,
  distributorId: string | null
) {
  return api
    .put<Envelope<{ retailerId: string; distributorId: string | null }>>(
      `/api/admin/distributor-mapping/${retailerId}`,
      { distributorId }
    )
    .then(unwrap);
}

export function deleteAdminRetailer(id: string) {
  return api
    .delete<Envelope<{ deleted: boolean; id: string }>>(`/api/admin/retailers/${id}`)
    .then(unwrap);
}
