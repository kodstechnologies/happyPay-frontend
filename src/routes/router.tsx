import { Navigate, type RouteObject } from "react-router-dom";
import ProtectedRoutes from "../components/auth/ProtectedRoutes";
import AppLayout from "../layout/full/AppLayout";
import BlankLayout from "../layout/blank/BlankLayout";
import RetailerLogin from "../pages/retailer/auth/RetailerLogin";
import RootRedirect from "../pages/retailer/auth/RootRedirect";
import RetailerRegister from "../pages/retailer/auth/Register";
import Dashboard from "../pages/Dasboard/Dashboard";
import RetailerKycPending from "../pages/retailer/auth/RetailerKYCPending";
import RetailerKycApproved from "../pages/retailer/auth/RetailerKYCApproved";

import ServiceAccessGuard from "../components/ServiceAccessGuard";
import Aeps from "../pages/retailer/aeps/Aeps";
import AadhaarPay from "../pages/retailer/aadhaar-pay/AadhaarPay";
import Dmt from "../pages/retailer/dmt/Dmt";
import Cms from "../pages/retailer/cms/Cms";
import UpiCashPoint from "../pages/retailer/upi-cash-point/UpiCashPoint";
import BBPS from "../pages/retailer/bbps/Bbps";
import DistributorDashboard from "../pages/distributor/DistributorDashboard";
import DistributorRetailerDetails from "../pages/distributor/DistributorRetailerDetails";
import SettlementToBank from "../pages/retailer/settlement/SettlementToBank";
import SettlementToRetailer from "../pages/retailer/settlement/SettlementToRetailer";
import SettlementToDistributor from "../pages/retailer/settlement/SettlementToDistributor";

// TRANSACTIONS
import Transactions from "../pages/history/Transactions"

// PROFILE
import Profile from "../pages/retailer/profile/Profile";
import ShopInformation from "../pages/retailer/profile/ShopInformation";
import BankDetails from "../pages/retailer/profile/BankDetails";
import Settlements from "../pages/retailer/profile/Settlements";
import SecuritySettings from "../pages/retailer/profile/SecuritySettings";
import HelpSupport from "../pages/retailer/profile/HelpSupport";
import RetailerCertificate from "../pages/retailer/profile/RetailerCertificate";
import Wallet from "../pages/retailer/wallet/Wallet";
import FundRequest from "../pages/retailer/fund-request/FundRequest";
import RetailerNotifications from "../pages/retailer/notifications/RetailerNotifications";
import RetailerPlans from "../pages/retailer/plans/RetailerPlans";
import AdminLogin from "../pages/admin/auth/AdminLogin";
import ForgotPassword from "../pages/admin/auth/ForgotPassword";
import ResetPassword from "../pages/admin/auth/ResetPassword";
import AdminProtectedRoute from "../components/admin/AdminProtectedRoute";
import AdminLayout from "../layout/full/AdminLayout";
import AdminDashboard from "../pages/admin/dashboard/AdminDashboard";
import AdminProfile from "../pages/admin/profile/AdminProfile";
import AdminSupport from "../pages/admin/support/AdminSupport";
import AdminRetailers from "../pages/admin/retailers/AdminRetailers";
import AdminRetailerDetails from "../pages/admin/retailers/AdminRetailerDetails";
import AdminAuditLogs from "../pages/admin/audit/AdminAuditLogs";
import AdminApiLogs from "../pages/admin/api-logs/AdminApiLogs";
import AdminAepsWithdrawals from "../pages/admin/aeps-withdrawals/AdminAepsWithdrawals";
import AdminAepsTfaLogs from "../pages/admin/aeps-tfa-logs/AdminAepsTfaLogs";
import AdminTransactions from "../pages/admin/transactions/AdminTransactions";
import AdminCustomers from "../pages/admin/customers/AdminCustomers";
import AdminCommissions from "../pages/admin/commissions/AdminCommissions";
import AdminCmsConfig from "../pages/admin/cms/AdminCmsConfig";
import AdminNotifications from "../pages/admin/notifications/AdminNotifications";
import AdminBanners from "../pages/admin/banners/AdminBanners";
import AdminPlanManagement from "../pages/admin/plan-management/AdminPlanManagement";
import BankApproval from "../pages/admin/bank-approval/BankApproval";
import AdminFundRequest from "../pages/admin/fund-request/AdminFundRequest";
import AdminWallet from "../pages/admin/wallet/AdminWallet";
import AdminDistributorMapping from "../pages/admin/distributor-mapping/AdminDistributorMapping";
import CreatePlan from "../pages/admin/plan-management/CreatePlan";
import EditPlan from "../pages/admin/plan-management/EditPlan";
import ViewPlanDetails from "../pages/admin/plan-management/ViewPlan Detailes";
import SendNotification from "../pages/admin/send-notification/SendNotification";
import AdminMasterData from "../pages/admin/master-data/AdminMasterData";
import AdminBankMaster from "../pages/admin/bank-master/AdminBankMaster";

import Fingerprint from "../pages/dev/fingerPrint";

const Router: RouteObject[] = [
  // ADMIN AUTH
  {
    path: "/admin/login",
    element: <BlankLayout />,
    children: [
      {
        index: true,
        element: <AdminLogin />,
      },
    
    ],
  },
  {
    path: "/finger-print",
    element: <Fingerprint />,
  },
  {
    path: "/admin/forgot-password",
    element: <BlankLayout />,
    children: [{ index: true, element: <ForgotPassword /> }],
  },

  {
    path: "/admin/reset-password",
    element: <BlankLayout />,
    children: [{ index: true, element: <ResetPassword /> }],
  },

  // ADMIN DASHBOARD
  {
    path: "/admin",
    element: <AdminProtectedRoute />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          { index: true, element: <Navigate to="dashboard" replace /> },
          { path: "dashboard", element: <AdminDashboard /> },
          { path: "retailers", element: <AdminRetailers /> },
          { path: "retailers/:id", element: <AdminRetailerDetails /> },
          { path: "transactions", element: <AdminTransactions /> },
          { path: "customers", element: <AdminCustomers /> },
          { path: "commissions", element: <AdminCommissions /> },
          { path: "banners", element: <AdminBanners /> },
          { path: "cms", element: <AdminCmsConfig /> },
          { path: "master-data", element: <AdminMasterData /> },
          { path: "profile", element: <AdminProfile /> },
          { path: "support", element: <AdminSupport /> },
          { path: "audit-logs", element: <AdminAuditLogs /> },
          { path: "api-logs", element: <AdminApiLogs /> },
          { path: "aeps-withdrawals", element: <AdminAepsWithdrawals /> },
          { path: "aeps-tfa-logs", element: <AdminAepsTfaLogs /> },
          { path: "notifications", element: <AdminNotifications /> },
          { path: "send-notification", element: <SendNotification /> },
          { path: "plan-management", element: <AdminPlanManagement /> },
          { path: "bank-approvals", element: <BankApproval /> },
          { path: "bank-master", element: <AdminBankMaster /> },
          { path: "fund-requests", element: <AdminFundRequest /> },
          { path: "wallet", element: <AdminWallet /> },
          { path: "distributor-mapping", element: <AdminDistributorMapping /> },
          { path: "plan-management/create", element: <CreatePlan /> },
          { path: "plan-management/view/:id", element: <ViewPlanDetails /> },
          { path: "plan-management/edit/:id", element: <EditPlan /> },
        ],
      },
    ],
  },

  // RETAILER
  {
    path: "/retailer",
    element: <ProtectedRoutes />,
    children: [
      {
        element: <AppLayout />,
        children: [
          {
            index: true,
            element: <Dashboard />,
          },

          // AEPS
          {
            path: "aeps",
            element: (
              <ServiceAccessGuard service="aeps" label="AEPS">
                <Aeps />
              </ServiceAccessGuard>
            ),
          },

          // AADHAAR PAY
          {
            path: "aadhaar-pay",
            element: <AadhaarPay />,
          },

          // DMT
          {
            path: "dmt",
            element: (
              <ServiceAccessGuard service="dmt" label="DMT">
                <Dmt />
              </ServiceAccessGuard>
            ),
          },

          // CMS
          {
            path: "cms",
            element: (
              <ServiceAccessGuard service="cms" label="CMS">
                <Cms />
              </ServiceAccessGuard>
            ),
          },

          // UPI CASH POINT
          {
            path: "upi-cash-point",
            element: (
              <ServiceAccessGuard service="upiCashpoint" label="UPI Cash Point">
                <UpiCashPoint />
              </ServiceAccessGuard>
            ),
          },
          {
            path: "bbps",
            element: (
              <ServiceAccessGuard service="bbps" label="BBPS">
                <BBPS />
              </ServiceAccessGuard>
            ),
          },


          // SETTLEMENT SUB-ROUTES
          {
            path: "settlement/bank",
            element: (
              <ServiceAccessGuard service="settlement.bank" label="Transfer to Bank">
                <SettlementToBank />
              </ServiceAccessGuard>
            ),
          },
          {
            path: "settlement/retailer",
            element: (
              <ServiceAccessGuard service="settlement.retailer" label="Retailer to Retailer">
                <SettlementToRetailer />
              </ServiceAccessGuard>
            ),
          },
          {
            path: "settlement/distributor",
            element: (
              <ServiceAccessGuard service="settlement.distributor" label="Transfer to Distributor">
                <SettlementToDistributor />
              </ServiceAccessGuard>
            ),
          },

          // TRANSACTIONS
          {
            path: "transactions",
            element: <Transactions />,
          },

          {
            path: "wallet",
            element: <Wallet />,
          },

          {
            path: "fund-request",
            element: <FundRequest />,
          },

          {
            path: "distributor",
            element: <DistributorDashboard />,
          },
          {
            path: "distributor/retailers/:id",
            element: <DistributorRetailerDetails />,
          },

          // PROFILE
          {
            path: "profile",
            element: <Profile />,
          },

          // SHOP INFORMATION
          {
            path: "profile/shop",
            element: <ShopInformation />,
          },

          // BANK DETAILS
          {
            path: "profile/bank",
            element: <BankDetails />,
          },

          // SETTLEMENTS
          {
            path: "profile/settlements",
            element: <Settlements />,
          },

          // SECURITY SETTINGS
          {
            path: "profile/security",
            element: <SecuritySettings />,
          },

          // HELP & SUPPORT
          {
            path: "profile/support",
            element: <HelpSupport />,
          },

          // RETAILER CERTIFICATE
          {
            path: "certificate",
            element: <RetailerCertificate />,
          },

          // NOTIFICATIONS
          {
            path: "notifications",
            element: <RetailerNotifications />,
          },

          // PLANS
          {
            path: "plans",
            element: <RetailerPlans />,
          },
        ],
      },
    ],
  },

  // ROOT — smart session verify & redirect
  {
    path: "/",
    element: <BlankLayout />,
    children: [
      {
        index: true,
        element: <RootRedirect />,
      },
    ],
  },

  // RETAILER LOGIN
  {
    path: "/retailer/login",
    element: <BlankLayout />,
    children: [
      {
        index: true,
        element: <RetailerLogin />,
      },
    ],
  },

  // RETAILER REGISTER
  {
    path: "/retailer/register",
    element: <BlankLayout />,
    children: [
      {
        index: true,
        element: <RetailerRegister />,
      },
    ],
  },

  // KYC PENDING
  {
    path: "/retailer/kyc-pending",
    element: <BlankLayout />,
    children: [
      {
        index: true,
        element: <RetailerKycPending />,
      },
    ],
  },

  // KYC APPROVED
  {
    path: "/retailer/kyc-approved",
    element: <BlankLayout />,
    children: [
      {
        index: true,
        element: <RetailerKycApproved />,
      },
    ],
  },

];

export default Router;