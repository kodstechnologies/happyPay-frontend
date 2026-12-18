import api from "../../../config/adminAxiosInstance";

export interface ApiErrorLogItem {
  _id: string;
  userId?: string | null;
  adminId?: string | null;
  userName?: string;
  userMobile?: string;
  userEmail?: string;
  role?: string;
  method: string;
  url: string;
  ip?: string;
  userAgent?: string;
  statusCode: number;
  errorMessage?: string;
  requestBody?: unknown;
  apiResponse?: unknown;
  providerResponse?: unknown;
  providerRoute?: string;
  providerUrl?: string;
  stack?: string;
  createdAt: string;
}

export interface ApiErrorLogPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiErrorLogsResponse {
  items: ApiErrorLogItem[];
  pagination: ApiErrorLogPagination;
}

export interface GetApiErrorLogsParams {
  page?: number;
  limit?: number;
  search?: string;
  statusCode?: number;
  role?: string;
  from?: string;
  to?: string;
}

export async function getApiErrorLogs(params: GetApiErrorLogsParams = {}): Promise<ApiErrorLogsResponse> {
  const res = await api.get("/api/v1/admin/api-logs", { params });
  const body = res.data;
  const items = Array.isArray(body?.data) ? body.data : [];
  const pag = body?.meta?.pagination || { page: 1, limit: params.limit || 20, total: items.length, totalPages: 1 };
  return { items, pagination: pag };
}

export async function getApiErrorLogById(id: string): Promise<ApiErrorLogItem | null> {
  const res = await api.get(`/api/v1/admin/api-logs/${id}`);
  return res.data?.data ?? null;
}
