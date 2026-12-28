import axios from "axios";
import { getToken } from "../utils/auth";
import { getAdminToken, clearAdminSession } from "../utils/adminAuth";
import { logout } from "../utils/auth";
import { requestWalletBalanceRefresh } from "../utils/wallet";

const WALLET_AFFECTING_ROUTES = [
    "/api/v1/aeps/verify-tfa",
    "/api/v1/aeps/mini-statement",
    "/api/v1/aeps/cash-withdraw",
    "/api/v1/aeps/cash-deposit",
    "/api/v1/dmt/do-transaction",
    "/api/v1/dmt/verify-account",
    "/api/v1/bbps/pay-bill",
    "/api/v1/upi-cashpoint/confirm-payment",
    "/api/v1/wallet/settlement/payout",
    "/api/v1/wallet/settlement/retailer/transfer",
    "/api/v1/wallet/settlement/distributor/transfer",
    "/api/v1/payments/verify",
];

const notifyWalletChange = (url = "") => {
    if (typeof window === "undefined") return;
    if (WALLET_AFFECTING_ROUTES.includes(url) || /^\/api\/v1\/pricing\/[^/]+\/subscribe$/.test(url)) {
        requestWalletBalanceRefresh();
    }
};

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || "http://localhost:7000",
    headers: {
        "Content-Type": "application/json",
    },
});

api.interceptors.request.use(
    (config) => {
        const url = config.url || "";
        const isUrlAdmin =
            url.startsWith("/api/admin") ||
            url.startsWith("/api/v1/admin") ||
            url.startsWith("/api/v1/auth/admin") ||
            url.includes("/admin/") ||
            url.endsWith("/admin");

        const isPortalAdmin =
            typeof window !== "undefined" && window.location.pathname.startsWith("/admin");

        const isAdminRoute = isUrlAdmin || isPortalAdmin;

        // When making requests to an admin endpoint or from within the admin portal,
        // strictly use the admin token to prevent 403 token cross-contamination.
        const token = isAdminRoute ? getAdminToken() : (getToken() || getAdminToken());

        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        // Remove Content-Type header if FormData is being sent
        // This allows axios to automatically set the correct multipart/form-data boundary
        if (config.data instanceof FormData) {
            delete config.headers['Content-Type'];
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

api.interceptors.response.use(
    (response) => {
        notifyWalletChange(response.config?.url);
        return response;
    },
    (error) => {
        notifyWalletChange(error?.config?.url);
        const status = error?.response?.status;
        const url = error?.config?.url || "";
        const isUrlAdmin =
            url.startsWith("/api/admin") ||
            url.startsWith("/api/v1/admin") ||
            url.startsWith("/api/v1/auth/admin") ||
            url.includes("/admin/") ||
            url.endsWith("/admin");
        const isPortalAdmin =
            typeof window !== "undefined" && window.location.pathname.startsWith("/admin");

        // If an admin token expires or is invalid (401), clear session and redirect to /admin/login cleanly
        if (status === 401 && (isUrlAdmin || isPortalAdmin)) {
            clearAdminSession();
            if (typeof window !== "undefined" && !window.location.pathname.includes("/admin/login")) {
                window.location.href = "/admin/login";
            }
        }

        // If retailer/distributor is blocked/suspended (403), logout and redirect to login
        if (status === 403 && !isUrlAdmin && !isPortalAdmin) {
            const message = error?.response?.data?.message || "";
            if (error?.response?.data?.code === "SERVICE_DISABLED" && typeof window !== "undefined") {
                window.dispatchEvent(new Event("hp:service-disabled"));
            }
            if (message.toLowerCase().includes("blocked") || 
                message.toLowerCase().includes("suspended") ||
                message.toLowerCase().includes("inactive")) {
                logout();
                if (typeof window !== "undefined" && !window.location.pathname.includes("/retailer/login")) {
                    window.location.href = "/retailer/login";
                }
            }
        }

        // Extract error message from API response envelope
        const responseData = error?.response?.data;
        if (responseData?.message) {
            error.message = responseData.message;
            error.statusCode = responseData.statusCode || status;
        }

        return Promise.reject(error);
    }
);

export default api;