import api from "../../../config/axiosInstance";
import type { AxiosResponse } from "axios";
import type { ServiceAccess } from "../../../utils/serviceAccess";

interface ApiEnvelope<T, M = unknown> {
  success: boolean;
  statusCode: number;
  message: string;
  data: T;
  meta?: M | null;
}

const unwrap = <T, M = unknown>(response: AxiosResponse<ApiEnvelope<T, M>>) => response.data;

export interface WalletLockInfo {
  isWalletLocked: boolean;
  reason: string | null;
  lockedAt: string | null;
}

export interface RetailerLoginResult {
  user: {
    id: string;
    _id?: string;
    fullName?: string;
    email?: string;
    mobile: string;
    status: string;
    registrationStatus?: string;
    currentRegistrationStep?: string;
    kycStatus?: string;
    adminApproved?: boolean | string;
    outletId?: string;
    roles: string[];
    permissions: string[];
    AepsEkyc?: AepsEkycData | null;
    walletLock?: WalletLockInfo | null;
  };
  accessToken: string;
  refreshToken: string;
  role?: {
    name: string;
  };
}
export interface SendOtpResult {
  message: string;
}

export interface RegisterUser {
  id?: string;
  _id: string;
  registrationStatus: string;
  currentRegistrationStep: string;
  panNumber?: string;
  panDocument?: string;
  mobile: string;
  isMobileVerified: boolean;
  isEmailVerified: boolean;
  aadhaarConsent: boolean;
  aadhaarVerified: boolean;
  eKYCStatus: string;
  adminApproved: string;
  reasonOfRejection: string | null;
  documentReviews: Record<string, unknown>;
  roles: string[];
  permissions: string[];
  status: string;
  isActive: boolean;
  banks: unknown[];
  createdAt: string;
  updatedAt: string;
  __v: number;
}

export interface VerifyOtpResult {
  user: RegisterUser;
}




export function sendRetailerRegisterOtp(mobile: string, role?: string, password?: string, confirmPassword?: string) {
  return api.post<ApiEnvelope<SendOtpResult>>("/api/v1/otp/send", { mobile, role, password, confirmPassword }).then(unwrap);
}

export function resendRetailerRegisterOtp(mobile: string, role?: string, password?: string, confirmPassword?: string) {
  return api.post<ApiEnvelope<SendOtpResult>>("/api/v1/otp/resend", { mobile, role, password, confirmPassword }).then(unwrap);
}

// ============================================================
// VERIFY OTP (mobile + otp)
// ============================================================

export function verifyRetailerRegisterOtp(payload: {
  mobile: string;
  otp: string;
  distributorId?: string;
}) {
  return api.post<ApiEnvelope<VerifyOtpResult>>("/api/v1/otp/verify", payload).then(unwrap);
}


//============================================================


export interface SendEmailOtpResult {
  email: string;
  expiresAt: string;
}

export interface VerifyEmailOtpResult {
  userId: string;
  email: string;
  verified: boolean;
  isEmailVerified: boolean;
  emailVerified: boolean;
  verifiedAt: string;
}

// ============================================================
// GET CURRENT REGISTRATION STEP
// ============================================================



export interface ShopAddress {
  addressLine: string | null;
  city: string | null;
  state: string | null;
  stateCode?: string | null;
  pincode: string | null;
  districtName?: string | null;
  districtCode?: string | null;
}

export interface ShopLocation {
  latitude: number | null;
  longitude: number | null;
}

export interface RegistrationShopDetails {
  name: string | null;
  category: string | { _id: string; name: string } | null;
  propertyType: string | { _id: string; name: string } | null;
  address: ShopAddress;
  completeAddress: string | null;
  location: ShopLocation;
}

export interface CurrentRegistrationStepResult {
  userId: string;
  mobile: string;
  email: string;
  registrationStatus: string;
  currentRegistrationStep: number | string;
  isMobileVerified: boolean;
  isEmailVerified: boolean;
  outletId: string | null;
  adminApproved: boolean | string;
  eKYCStatus: string;
  filledData: {
    panNumber: string | null;
    panDocument: string | null;
    shop: RegistrationShopDetails | null;
    shopInsidePhoto: string | null;
    shopOutsidePhoto: string | null;
    shopLocationPhoto: string | null;
    businessProofType: string | { _id: string; name: string } | null;
    businessProofDocument: string | null;
    firstName?: string | null;
    middleName?: string | null;
    fullName?: string | null;
    name?: string | null;
    lastName?: string | null;
    fatherName?: string | null;
    motherName?: string | null;
    selfie: string | null;
    gender: string | null;
    maritalStatus: string | null;
    educationalQualification: string | null;
    dateOfBirth?: string | null;
    dob?: string | null;
    aadhaarNumber: string | null;
    aadhaarDocument: string | null;
    aadhaarConsent: boolean;
    aadhaarMobileLinked?: boolean;
    aadhaarVerified: boolean;
    banks: unknown[];
    primaryBank?: {
      bankName?: string;
      bank_id?: string | number;
      bank_code?: string;
      ifscCode?: string;
      accountNumber?: string;
      isPrimary?: boolean;
    } | null;
  };
  completedSteps?: {
    account: boolean;
    shopDetails: boolean;
    about: boolean;
    aadhaarDetails: boolean;
    bankDetails: boolean;
    submitted: boolean;
  };
}




export function sendRetailerEmailOtp(payload: {
  userId?: string;
  email: string;
}) {
  return api.patch<ApiEnvelope<SendEmailOtpResult>>("/api/v1/email-otp/send", payload).then(unwrap);
}



export function verifyRetailerEmailOtp(payload: {
  userId?: string;
  email: string;
  otp: string;
}) {
  return api.patch<ApiEnvelope<VerifyEmailOtpResult>>("/api/v1/email-otp/verify", payload).then(unwrap);
}

// ============================================================
// GET CURRENT REGISTRATION STEP
// ============================================================

export function getCurrentRegistrationStep(payload: {
  userId?: string;
  mobile?: string;
}) {
  return api.post<ApiEnvelope<CurrentRegistrationStepResult>>("/api/v1/auth/registration/current-step", payload).then(unwrap);
}

// ============================================================
// SHOP DETAILS (FormData)
// ============================================================

export interface UpdateShopDetailsResult {
  id: string;
  mobile: string;
  isMobileVerified: boolean;
  email: string;
  isEmailVerified: boolean;
  fullName: string;
  panNumber: string;
  panDocument: string;
  shopName: string;
  shopCategory: string;
  propertyType: string;
  shopAddress: string;
  latitude: number;
  longitude: number;
  city: string;
  state: string;
  pincode: string;
  shopInsidePhoto: string;
  shopOutsidePhoto: string;
  shopLocationPhoto: string;
  businessProof: string;
  businessProofDocument: string;
  registrationStatus: string;
  currentRegistrationStep: string;
}

export interface UpdateShopDetailsPayload {
  userId: string;
  panNumber: string;
  shopName: string;
  shopCategory: string;
  propertyType: string;
  address: string;
  city: string;
  state: string;
  stateCode?: string;
  pincode: string;
  districtName?: string;
  districtCode?: string;
  latitude?: number | null;
  longitude?: number | null;
  businessProofType: string;
  shopInsidePhoto?: File | string | null;
  shopOutsidePhoto?: File | string | null;
  shopLocationPhoto?: File | string | null;
  businessProofDocument?: File | string | null;
  panDocument?: File | string | null;
  distributorId?: string;
}

export function updateRetailerShopDetails(payload: UpdateShopDetailsPayload) {
  const fd = new FormData();
  fd.append("userId", payload.userId);
  fd.append("panNumber", payload.panNumber);
  fd.append("shopName", payload.shopName);
  fd.append("shopCategory", payload.shopCategory);
  fd.append("propertyType", payload.propertyType);
  fd.append("address", payload.address);
  fd.append("city", payload.city);
  fd.append("state", payload.state);
  if (payload.stateCode) fd.append("stateCode", payload.stateCode);
  fd.append("pincode", payload.pincode);
  if (payload.districtName) fd.append("districtName", payload.districtName);
  if (payload.districtCode) fd.append("districtCode", payload.districtCode);
  if (payload.latitude != null) fd.append("latitude", String(payload.latitude));
  if (payload.longitude != null)
    fd.append("longitude", String(payload.longitude));
  fd.append("businessProofType", payload.businessProofType);
  if (payload.distributorId) fd.append("distributorId", payload.distributorId);

  if (payload.shopInsidePhoto)
    fd.append("shopInsidePhoto", payload.shopInsidePhoto);
  if (payload.shopOutsidePhoto)
    fd.append("shopOutsidePhoto", payload.shopOutsidePhoto);
  if (payload.shopLocationPhoto)
    fd.append("shopLocationPhoto", payload.shopLocationPhoto);
  if (payload.businessProofDocument)
    fd.append("businessProofDocument", payload.businessProofDocument);
  if (payload.panDocument)
    fd.append("panDocument", payload.panDocument);

  // Debug: Log FormData contents
  console.log("FormData being sent:");
  for (const [key, value] of fd.entries()) {
    console.log(`${key}:`, value instanceof File ? `File: ${value.name} (${value.size} bytes)` : value);
  }

  return api.patch<ApiEnvelope<UpdateShopDetailsResult>>("/api/v1/auth/registration/shop-details", fd).then(unwrap);
}


// ============================================================
// UPDATE ABOUT (personal info)
// ============================================================

export interface UpdateAboutResult {
  id: string;
  mobile: string;
  isMobileVerified: boolean;
  email: string;
  isEmailVerified: boolean;
  fullName: string;
  gender: string;
  panNumber: string;
  aadhaarNumber: string | null;
  dateOfBirth: string | null;
  fullAddress: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  shopName: string;
  shopCategory: string;
  propertyType: string;
  shopAddress: string;
  latitude: number | null;
  longitude: number | null;
  selfie: string | null;
  maritalStatus: string | null;
  educationalQualification: string | null;
  panDocument: string;
  fatherName: string | null;
  motherName: string | null;
  aadhaarDocument: string | null;
  shopInsidePhoto: string | null;
  shopOutsidePhoto: string | null;
  shopLocationPhoto: string | null;
  businessProof: string | null;
  businessProofDocument: string | null;
  banks: unknown[];
  primaryBank: unknown | null;
  outletId: string | null;
  adminApproved: string;
  reasonOfRejection: string | null;
  documentReviews: Record<string, unknown>;
  registrationStatus: string;
  currentRegistrationStep: string;
}

export interface UpdateAboutPayload {
  userId: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  dateOfBirth: string;
  gender: "M" | "F" | "T";   // ← narrowed
  maritalStatus: string;
  educationalQualification: string;
  fatherName?: string;
  motherName?: string;
  selfie?: File | string | null;

}

export function updateRetailerAboutDetails(payload: UpdateAboutPayload) {
  const fd = new FormData();
  fd.append("userId", payload.userId);
  fd.append("firstName", payload.firstName);
  fd.append("middleName", payload.middleName ?? "");
  fd.append("lastName", payload.lastName);
  fd.append("dateOfBirth", payload.dateOfBirth);
  fd.append("gender", payload.gender);
  fd.append("maritalStatus", payload.maritalStatus);
  fd.append("educationalQualification", payload.educationalQualification);
  fd.append("fatherName", payload.fatherName ?? "");
  fd.append("motherName", payload.motherName ?? "");
  if (payload.selfie) fd.append("selfie", payload.selfie);

  return api.patch<ApiEnvelope<UpdateAboutResult>>("/api/v1/auth/registration/about", fd).then(unwrap);
}





//=======================================================================================

export function sendRetailerLoginOtp(mobile: string) {
  return api.post<ApiEnvelope<{ mobile: string; expiresInSeconds: number }>>("/api/v1/auth/retailer/login/send-otp", { mobile }).then(unwrap);
}

export function resendRetailerLoginOtp(mobile: string) {
  return api.post<ApiEnvelope<{ mobile: string; expiresInSeconds: number }>>(
    "/api/v1/auth/retailer/login/resend-otp",
    { mobile }
  ).then(unwrap);
}

// ============================================================
// UPDATE AADHAAR DETAILS
// ============================================================

export interface UpdateAadhaarResult {
  id: string;
  mobile: string;
  isMobileVerified: boolean;
  email: string;
  isEmailVerified: boolean;
  fullName: string;
  gender: string;
  panNumber: string;
  aadhaarNumber: string;
  aadhaarDocument: string;
  aadhaarConsent: boolean;
  aadhaarMobileLinked: boolean;
  aadhaarVerified: boolean;
  dateOfBirth: string | null;
  fullAddress: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  shopName: string;
  shopCategory: string;
  propertyType: string;
  shopAddress: string;
  latitude: number | null;
  longitude: number | null;
  selfie: string | null;
  maritalStatus: string | null;
  educationalQualification: string | null;
  panDocument: string;
  fatherName: string | null;
  motherName: string | null;
  shopInsidePhoto: string | null;
  shopOutsidePhoto: string | null;
  shopLocationPhoto: string | null;
  businessProof: string | null;
  businessProofDocument: string | null;
  banks: unknown[];
  primaryBank: unknown | null;
  outletId: string | null;
  adminApproved: string;
  reasonOfRejection: string | null;
  documentReviews: Record<string, unknown>;
  registrationStatus: string;
  currentRegistrationStep: string;
}

export interface UpdateAadhaarPayload {
  userId: string;
  aadhaarNumber: string;
  aadhaarDocument?: File | string | null;
  aadhaarConsent: boolean;
  isAdharConsentGiven: boolean;
  aadhaarMobileLinked: boolean;
}

export function updateRetailerAadhaarDetails(payload: UpdateAadhaarPayload) {
  const fd = new FormData();
  fd.append("userId", payload.userId);
  fd.append("aadhaarNumber", payload.aadhaarNumber);
  if (payload.aadhaarDocument) fd.append("aadhaarDocument", payload.aadhaarDocument);
  fd.append("aadhaarConsent", String(payload.aadhaarConsent));
  fd.append("isAdharConsentGiven", String(payload.isAdharConsentGiven));
  fd.append("aadhaarMobileLinked", String(payload.aadhaarMobileLinked));

  return api.patch<ApiEnvelope<UpdateAadhaarResult>>("/api/v1/auth/registration/adhaar-details", fd).then(unwrap);
}

// ============================================================
// UPDATE BANK DETAILS
// ============================================================

export interface UpdateBankDetailsResult {
  id: string;
  accessToken?: string;
  refreshToken?: string;
  token?: string;
  user?: RetailerUser;
  mobile: string;
  isMobileVerified: boolean;
  email: string;
  isEmailVerified: boolean;
  fullName: string;
  gender: string;
  panNumber: string;
  aadhaarNumber: string | null;
  dateOfBirth: string | null;
  fullAddress: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  shopName: string;
  shopCategory: string;
  propertyType: string;
  shopAddress: string;
  latitude: number | null;
  longitude: number | null;
  selfie: string | null;
  maritalStatus: string | null;
  educationalQualification: string | null;
  panDocument: string;
  fatherName: string | null;
  motherName: string | null;
  aadhaarDocument: string | null;
  shopInsidePhoto: string | null;
  shopOutsidePhoto: string | null;
  shopLocationPhoto: string | null;
  businessProof: string | null;
  businessProofDocument: string | null;
  banks: unknown[];
  primaryBank: unknown | null;
  outletId: string;
  adminApproved: string;
  reasonOfRejection: string | null;
  documentReviews: Record<string, unknown>;
  registrationStatus: string;
  currentRegistrationStep: string;
}

export interface UpdateBankDetailsPayload {
  userId: string;
  bankName: string;
  bank_code?: string;
  ifscCode: string;
  accountNumber: string;
  fcmToken?: string | null;
  deviceId?: string | null;
  platform?: string | null;
  deviceName?: string | null;
  distributorId?: string;
  bankMasterId?: string;
}

export function updateRetailerBankDetails(payload: UpdateBankDetailsPayload) {
  return api.patch<ApiEnvelope<UpdateBankDetailsResult>>("/api/v1/auth/registration/bank-details", payload).then(unwrap);
}

// ============================================================
// GET BANK LIST
// ============================================================

export interface Bank {
  id: number;
  bank_id: number;
  name: string;
  logoUrl?: string | null;
  iin: string;
  aeps_enabled: number;
  aadhaarpay_enabled: number;
  aeps_failure_rate: string;
  aadhaarpay_failure_rate: string;
  created_at: string;
  updated_at: string;
}

export interface BankListMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export function getBankList(page?: number, limit?: number) {
  const params: { page?: number; limit?: number } = {};
  if (page) params.page = page;
  if (limit) params.limit = limit;

  return api.get<ApiEnvelope<Bank[]>>("/api/v1/aeps/banks", { params }).then(unwrap).catch(() => api.get<ApiEnvelope<Bank[]>>("/api/v1/auth/banks", { params }).then(unwrap));
}

export interface SettlementBank {
  description: string;
  code: string;
  logoUrl?: string | null;
}

export function getSettlementBankList(page?: number, limit?: number, search?: string) {
  const params: { page?: number; limit?: number; search?: string } = {};
  if (page) params.page = page;
  if (limit) params.limit = limit;
  if (search) params.search = search;

  return api.get<ApiEnvelope<SettlementBank[]>>("/api/v1/wallet/banklist", { params }).then(unwrap);
}

export interface BankMasterItem {
  _id: string;
  bankName: string;
  logoUrl?: string | null;
  iin: string | null;
  bankId: string | null;
  payoutEnabled: boolean;
}

export function getBankMasterList() {
  return api.get<ApiEnvelope<BankMasterItem[]>>("/api/v1/banks").then(unwrap);
}

export function getRetailerAadhaarAndMobile(userId: string) {
  return api.post<
    ApiEnvelope<{
      aadhaarNumber: string | null;
      mobile: string | null;
    }>
  >("/api/v1/auth/retailer/aadhaar-mobile", { userId }).then(unwrap);
}

export function verifyRetailerLoginOtp(payload: {
  mobile: string;
  otp: string;
  fcmToken?: string | null;
  deviceId?: string;
  platform?: string;
  deviceName?: string;
}) {
  return api.post<ApiEnvelope<RetailerLoginResult>>("/api/v1/auth/retailer/login/verify-otp", payload).then(unwrap);
}

export function loginRetailerWithPassword(payload: {
  mobile: string;
  password: string;
  fcmToken?: string | null;
  deviceId?: string;
  platform?: string;
  deviceName?: string;
}) {
  return api.post<ApiEnvelope<RetailerLoginResult>>("/api/v1/auth/retailer/login-with-password", payload).then(unwrap);
}

export function sendForgotPasswordOtp(mobile: string) {
  return api.post<ApiEnvelope<{ mobile: string; expiresInSeconds: number }>>("/api/v1/auth/retailer/forgot-password/send-otp", { mobile }).then(unwrap);
}

export function verifyForgotPasswordOtp(payload: {
  mobile: string;
  otp: string;
}) {
  return api.post<ApiEnvelope<{ mobile: string; resetToken: string }>>("/api/v1/auth/retailer/forgot-password/verify-otp", payload).then(unwrap);
}

export function resetPasswordWithToken(payload: {
  mobile: string;
  resetToken: string;
  newPassword: string;
}) {
  return api.post<ApiEnvelope<{ mobile: string; message: string }>>("/api/v1/auth/retailer/forgot-password/reset", payload).then(unwrap);
}

export interface AepsEkycData {
  outletId: string | null;
  referenceKey: string | null;
  pidOptionWadh?: string | null;
  eKYCStatus: string | null;
  eKYCRejectionReason?: string | null;
}

export interface UpiEkycData {
  merchantId: string | null;
  eKYCStatus: string | null;
  eKYCRejectionReason?: string | null;
  otpVerified?: boolean;
  sellerOnboarded?: boolean;
}

export interface RetailerUser {
  id: string;
  _id: string;
  mobile: string;
  email: string | null;
  firstName: string | null;
  middleName?: string | null;
  lastName: string | null;
  fullName: string | null;
  registrationStatus: string;
  currentRegistrationStep: string;
  adminApproved: string;
  kycStatus: string;
  outletId: string | null;
  referenceKey: string | null;
  eKYCStatus: string | null;
  AepsEkyc: AepsEkycData | null;
  UpiEkyc: UpiEkycData | null;
  roles: string[];
  permissions: string[];
  isMobileVerified: boolean;
  isEmailVerified: boolean;
  status: string;
  isActive: boolean;
  isMpinSet?: boolean;
  walletLock?: WalletLockInfo | null;
  serviceAccess?: ServiceAccess;
  role?: {
    name: string;
  };
}

export function getAuthenticatedRetailer() {
  return api.get<ApiEnvelope<RetailerUser>>("/api/v1/auth/retailer/auth/me").then(unwrap);
}

export function logoutRetailerApi(payload: {
  refreshToken?: string | null;
  deviceId?: string | null;
}) {
  return api.post<ApiEnvelope<null>>("/api/v1/auth/retailer/logout", payload).then(unwrap);
}

// ============================================================
// PINCODE VALIDATION
// ============================================================

export interface PincodeValidationData {
  isValid: boolean;
  city?: string | null;
  district?: string | null;
  state?: string | null;
  postOffices?: string[];
  message?: string;
  isFallback?: boolean;
}

export function validatePincodeApi(pincode: string) {
  return api.get<ApiEnvelope<PincodeValidationData>>(`/api/v1/auth/pincode/validate/${encodeURIComponent(pincode)}`).then(unwrap);
}

// ============================================================
// UPI STATE & DISTRICT LOOKUP
// ============================================================

export interface UpiState {
  stateCode: string;
  stateName: string;
  [key: string]: unknown;
}

export interface UpiDistrict {
  districtCode: string;
  districtName: string;
  [key: string]: unknown;
}

export function fetchUpiStateListApi() {
  return api.post<ApiEnvelope<UpiState[] | Record<string, unknown>>>("/api/v1/upi-cashpoint/state-list", { page: 1, limit: 100 }).then(unwrap);
}

export function fetchUpiDistrictApi(stateCode: string, page = 1, limit = 50) {
  return api.post<ApiEnvelope<UpiDistrict[] | Record<string, unknown>>>("/api/v1/upi-cashpoint/district", { stateCode, page, limit }).then(unwrap);
}

// ============================================================
// DOWNLINE RETAILERS (DISTRIBUTOR NETWORK)
// ============================================================

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface DownlineRetailer {
  id: string;
  name: string;
  mobile: string;
  email: string;
  shopName: string;
  panNumber?: string;
  status: "Pending" | "Approved" | "Active" | "Blocked" | "Suspended" | "Rejected";
  rawStatus: string;
  adminApproved: string;
  registrationStatus?: string | null;
  currentRegistrationStep?: string | null;
  registeredAt: string;
}

export interface RetailerFullProfile {
  id: string;
  mobile: string;
  isMobileVerified?: boolean;
  email?: string;
  isEmailVerified?: boolean;
  registrationStatus?: string;
  currentRegistrationStep?: string;
  fullName: string;
  fatherName?: string;
  motherName?: string;
  gender?: string;
  maritalStatus?: string;
  educationalQualification?: string;
  dateOfBirth?: string;
  panNumber?: string;
  panDocument?: string;
  aadhaarNumber?: string;
  aadhaarDocument?: { front?: string; back?: string };
  selfie?: string;
  shop?: {
    name?: string;
    category?: { _id?: string; name?: string } | string;
    propertyType?: { _id?: string; name?: string } | string;
    address?: { addressLine?: string; city?: string; state?: string; pincode?: string } | string;
    completeAddress?: string;
    location?: { type?: string; coordinates?: number[] };
  };
  shopInsidePhoto?: string;
  shopOutsidePhoto?: string;
  shopLocationPhoto?: string;
  businessProofType?: { _id?: string; name?: string } | string;
  businessProofDocument?: string;
  banks?: Array<{
    _id?: string;
    id?: string;
    name?: string;
    bankName?: string;
    accountNumber?: string;
    ifscCode?: string;
    accountHolderName?: string;
    isPrimary?: boolean;
    isVerified?: boolean;
  }>;
  primaryBank?: {
    _id?: string;
    id?: string;
    name?: string;
    bankName?: string;
    accountNumber?: string;
    ifscCode?: string;
    accountHolderName?: string;
    isPrimary?: boolean;
    isVerified?: boolean;
  } | null;
  outletId?: string | null;
  eKYCStatus?: string | null;
  referenceKey?: string | null;
  kycStatus?: string;
  kycRejectionReason?: string;
  adminApproved?: string;
  reasonOfRejection?: string;
  status: string;
  isActive?: boolean;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export function getDownlineRetailersApi(params?: {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  adminApproved?: string;
}) {
  const queryParams: { page?: number; limit?: number; search?: string; status?: string; adminApproved?: string } = {};
  if (params?.page) queryParams.page = params.page;
  if (params?.limit) queryParams.limit = params.limit;
  if (params?.search) queryParams.search = params.search;
  if (params?.status) queryParams.status = params.status;
  if (params?.adminApproved) queryParams.adminApproved = params.adminApproved;

  return api.get<ApiEnvelope<DownlineRetailer[], PaginationMeta>>("/api/v1/auth/retailer/downline-retailers", { params: queryParams }).then(unwrap);
}

export function getDownlineRetailerDetailsApi(
  retailerId: string
) {
  return api.get<ApiEnvelope<RetailerFullProfile>>(`/api/v1/auth/retailer/downline-retailers/${retailerId}`).then(unwrap);
}

export interface DownlineTransaction {
  id: string;
  _id?: string;
  date?: string;
  createdAt?: string;
  service: string;
  amount: number;
  status: string;
  type?: string;
  narration?: string;
}

export function getDownlineRetailerTransactionsApi(
  retailerId: string,
  params?: {
    page?: number;
    limit?: number;
    service?: string;
    status?: string;
    search?: string;
  }
) {
  const queryParams: { page?: number; limit?: number; service?: string; status?: string; search?: string } = {};
  if (params?.page) queryParams.page = params.page;
  if (params?.limit) queryParams.limit = params.limit;
  if (params?.service && params.service !== "All" && params.service !== "all") queryParams.service = params.service;
  if (params?.status && params.status !== "All" && params.status !== "all") queryParams.status = params.status;
  if (params?.search) queryParams.search = params.search;

  return api.get<ApiEnvelope<DownlineTransaction[], PaginationMeta>>(`/api/v1/auth/retailer/downline-retailers/${retailerId}/transactions`, { params: queryParams }).then(unwrap);
}

export interface DistributorCommissionEntry {
  id: string;
  _id?: string;
  transactionId?: string;
  service?: string;
  amount?: number;
  status?: string;
  type?: string;
  createdAt?: string;
  commissionBreakdown?: {
    distributorCommission?: number;
    distributorTds?: number;
    distributorGst?: number;
    distributorNetCommission?: number;
  };
}

export interface DistributorCommissionTotals {
  gross: number;
  tds: number;
  gst: number;
  net: number;
}

export interface DistributorCommissionsResponse {
  transactions: DistributorCommissionEntry[];
  totalCommission: DistributorCommissionTotals;
}

export function getDownlineRetailerCommissionsApi(
  retailerId: string,
  params?: {
    page?: number;
    limit?: number;
  }
) {
  const queryParams: { page?: number; limit?: number } = {};
  if (params?.page) queryParams.page = params.page;
  if (params?.limit) queryParams.limit = params.limit;

  return api.get<ApiEnvelope<DistributorCommissionsResponse, PaginationMeta>>(`/api/v1/auth/retailer/downline-retailers/${retailerId}/commissions`, { params: queryParams }).then(unwrap);
}


