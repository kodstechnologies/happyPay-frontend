/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import { getFCMToken } from "../../../config/firebase";
import { useNavigate, useSearchParams } from "react-router-dom";
import { showToast } from "../../../utils/toast";
import { loginRetailerWithPassword, sendForgotPasswordOtp, verifyForgotPasswordOtp, resetPasswordWithToken } from "../../../services/api/retailer/retailerAuthApi";
import { setTokens } from "../../../services/auth/token";
import { logout, getPendingStepIndex } from "../../../utils/auth";
import { useAuth } from "../../../context/AuthContext";
import {
  ArrowRight,
  ShieldCheck,
  Smartphone,
  LockKeyhole,
  Eye,
  EyeOff,
} from "lucide-react";


const RetailerLogin = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [searchParams] = useSearchParams();
  const queryMobile = searchParams.get("mobile");

  const [mobile, setMobile] = useState(() => (queryMobile ? queryMobile.replace(/\D/g, "").slice(0, 10) : ""));
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");

  // Forgot password flow
  const [view, setView] = useState<"login" | "forgot">("login");
  const [forgotStep, setForgotStep] = useState<1 | 2>(1);
  const [otp, setOtp] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [forgotSuccess, setForgotSuccess] = useState("");

  const getDeviceId = () => {
    const existing = localStorage.getItem("retailerDeviceId");
    if (existing) return existing;

    const deviceId = crypto.randomUUID();
    localStorage.setItem("retailerDeviceId", deviceId);
    return deviceId;
  };

  const handleIncompleteRegistration = (data: any) => {
    const currentRegistrationStep = data?.currentRegistrationStep;
    const userData = data?.user;
    const resolvedUserId = data?.userId || userData?.id || userData?._id || userData?.userId;

    if (resolvedUserId) {
      localStorage.setItem("retailerUserId", resolvedUserId);
    }
    localStorage.setItem("pendingRetailerMobile", mobile);

    const stepIndex = getPendingStepIndex(currentRegistrationStep);
    navigate(
      `/retailer/register?step=${stepIndex}${resolvedUserId ? `&userId=${resolvedUserId}` : ""}`,
      { replace: true }
    );
  };

  const handleMobileChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const value = event.target.value
      .replace(/\D/g, "")
      .slice(0, 10);

    setMobile(value);
    setError("");
  };

  // ============================================================
  // LOGIN (mobile + password)
  // ============================================================

  const handleLogin = async () => {
    setError("");

    if (mobile.length !== 10) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (!password) {
      setError("Please enter your password.");
      return;
    }

    try {
      setSubmitting(true);

      let fcmToken = null;
      try {
        fcmToken = await getFCMToken();
        if (fcmToken) {
          localStorage.setItem("fcmToken", fcmToken);
        }
      } catch (e) {
        console.warn("Failed to get FCM token", e);
      }

      const effectiveFcmToken = fcmToken || localStorage.getItem("fcmToken") || null;

      const response = await loginRetailerWithPassword({
        mobile,
        password,
        fcmToken: effectiveFcmToken,
        deviceId: getDeviceId(),
        platform: "web",
        deviceName: navigator.platform || "Web browser",
      });

      const { accessToken, refreshToken, user, role } = response.data;
      setTokens(accessToken, refreshToken);
      localStorage.setItem("token", accessToken);
      localStorage.setItem("role", "retailer");
      const userRoles = Array.isArray(user?.roles) ? user.roles : [];
      const resolvedRoleName =
        role?.name ||
        (userRoles.includes("distributor") ? "distributor" : userRoles[0]);
      if (resolvedRoleName) {
        localStorage.setItem("userRole", resolvedRoleName);
      }
      login(user as any);

      // Check if registration is in progress
      const isRegistrationComplete =
        String(user?.registrationStatus || "").toUpperCase() === "COMPLETED" ||
        String(user?.currentRegistrationStep || "").toUpperCase() === "SUBMITTED";

      if (!isRegistrationComplete) {
        handleIncompleteRegistration({
          currentRegistrationStep: user?.currentRegistrationStep,
          userId: user?.id,
          user,
        });
        return;
      }

      // If registration is complete, route based on admin approval
      const isApproved = String(user?.adminApproved || "").toLowerCase() === "approved";
      if (isApproved) {
        navigate("/retailer", { replace: true });
      } else {
        navigate("/retailer/kyc-pending", { replace: true });
      }
    } catch (err: any) {
      const apiMessage = err?.response?.data?.message || err?.message;
      setError(apiMessage || "An error occurred during login");
      showToast("error", apiMessage || "Login failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  // ============================================================
  // FORGOT PASSWORD
  // ============================================================

  const handleSendForgotOtp = async () => {
    setError("");
    setForgotSuccess("");
    if (mobile.length !== 10) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }
    try {
      setSubmitting(true);
      await sendForgotPasswordOtp(mobile);
      setForgotStep(2);
      setForgotSuccess("OTP sent to your registered mobile number.");
      showToast("success", "OTP sent successfully.");
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || "Failed to send OTP";
      setError(msg);
      showToast("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyForgotOtp = async () => {
    setError("");
    setForgotSuccess("");
    if (!otp.trim()) {
      setError("Please enter the OTP sent to your mobile.");
      return;
    }
    try {
      setSubmitting(true);
      const res = await verifyForgotPasswordOtp({ mobile, otp: otp.trim() });
      const token = res.data?.resetToken || "";
      if (!token) throw new Error("Reset token not received");
      setResetToken(token);
      setForgotSuccess("OTP verified. Now set your new password.");
      showToast("success", "OTP verified successfully.");
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || "OTP verification failed";
      setError(msg);
      showToast("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async () => {
    setError("");
    setForgotSuccess("");
    if (!otp.trim()) {
      setError("Please enter the OTP sent to your mobile.");
      return;
    }
    if (!resetToken) {
      setError("Please verify the OTP first.");
      return;
    }
    if (newPassword.length < 8 || !/(?=.*[a-zA-Z])(?=.*\d)/.test(newPassword)) {
      setError("Password must be at least 8 characters with a letter and a number.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError("Passwords do not match.");
      return;
    }
    try {
      setSubmitting(true);
      await resetPasswordWithToken({ mobile, resetToken, newPassword });
      setForgotSuccess("Password reset successful! Please login with your new password.");
      showToast("success", "Password reset successful!");
      setTimeout(() => {
        setView("login");
        setForgotStep(1);
        setOtp("");
        setNewPassword("");
        setConfirmNewPassword("");
        setForgotSuccess("");
        setPassword("");
      }, 1500);
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || "Failed to reset password";
      setError(msg);
      showToast("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const openForgot = () => {
    setView("forgot");
    setForgotStep(1);
    setOtp("");
    setResetToken("");
    setNewPassword("");
    setConfirmNewPassword("");
    setError("");
    setForgotSuccess("");
  };

  const backToLogin = () => {
    setView("login");
    setForgotStep(1);
    setOtp("");
    setResetToken("");
    setNewPassword("");
    setConfirmNewPassword("");
    setError("");
    setForgotSuccess("");
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto flex min-h-[calc(100vh-48px)] w-full max-w-[1180px] items-center justify-center">
        <div className="w-full overflow-hidden rounded-[24px] border border-white bg-white shadow-[0_24px_60px_rgba(15,23,42,0.12)]">
          <div className="grid h-[560px] lg:grid-cols-[0.9fr_1.1fr]">
            {/* LEFT — LOGIN FORM */}
            <section className="flex flex-col items-center justify-center px-6 py-6 sm:px-10 lg:px-14 xl:px-20 overflow-y-auto custom-scrollbar">
              <div className="w-full max-w-[430px] my-auto">
                {/* BRAND */}
                <div className="mb-10 flex items-center gap-3">
                  <img src="/happy-favicon.jpeg" alt="Happy Pay Logo" className="h-12 w-auto object-contain" />
                </div>

                {/* HEADER */}
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full border border-[#dce4f8] bg-[#f3f6ff] px-3 py-1.5">
                    <LockKeyhole className="h-4 w-4 text-[#7c3aed]" />
                    <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#7c3aed]">
                      Secure Retailer Access
                    </span>
                  </div>

                  <h1 className="mt-5 text-[34px] font-bold leading-tight tracking-[-0.035em] text-[#172033] sm:text-[38px]">
                    Welcome back
                  </h1>

                  <p className="mt-3 max-w-[410px] text-[14px] leading-6 text-[#737c8c]">
                    Sign in with the mobile number and password of your HappyPay retailer account.
                  </p>
                </div>

                {/* ERROR */}
                {error && (
                  <div className="mt-6 flex items-start gap-3 rounded-2xl border border-[#f0cccc] bg-[#fff5f5] px-4 py-3.5">
                    <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#c84f4f]" />
                    <p className="text-[13px] leading-5 text-[#c84f4f]">
                      {error}
                    </p>
                  </div>
                )}

                {/* SUCCESS */}
                {forgotSuccess && !error && (
                  <div className="mt-6 flex items-start gap-3 rounded-2xl border border-[#b9e8d4] bg-[#f4fcf8] px-4 py-3.5">
                    <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#08a77e]" />
                    <p className="text-[13px] leading-5 text-[#08a77e]">
                      {forgotSuccess}
                    </p>
                  </div>
                )}

                {/* MOBILE */}
                <div className="mt-8">
                  <label
                    htmlFor="retailer-login-mobile"
                    className="mb-2.5 block text-[13px] font-semibold text-[#172033]"
                  >
                    Mobile Number
                  </label>

                  <div className="relative">
                    <Smartphone className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#8992a3]" />

                    <span className="pointer-events-none absolute left-[52px] top-1/2 -translate-y-1/2">
                      <span className="border-r border-[#d9dde5] pr-3 text-[14px] font-semibold text-[#687286]">
                        +91
                      </span>
                    </span>

                    <input
                      id="retailer-login-mobile"
                      type="tel"
                      value={mobile}
                      onChange={handleMobileChange}
                      placeholder="Enter registered mobile number"
                      maxLength={10}
                      inputMode="numeric"
                      autoComplete="tel"
                      className="h-[58px] w-full rounded-2xl border border-[#dfe3e9] bg-[#fafbfd] pl-[105px] pr-4 text-[15px] font-medium text-[#172033] outline-none transition placeholder:text-[#a1a8b5] hover:border-[#c5cad4] focus:border-[#7c3aed] focus:ring-4 focus:ring-[#7c3aed]/10"
                    />
                  </div>
                </div>

                {/* PASSWORD (login only) */}
                {view === "login" && (
                <div className="mt-5">
                  <div className="mb-2.5 flex items-center justify-between">
                    <label
                      htmlFor="retailer-login-password"
                      className="text-[13px] font-semibold text-[#172033]"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={openForgot}
                      className="text-[12px] font-semibold text-[#7c3aed] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>

                  <div className="relative">
                    <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#8992a3]" />

                    <input
                      id="retailer-login-password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => { setPassword(e.target.value); setError(""); }}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      className="h-[58px] w-full rounded-2xl border border-[#dfe3e9] bg-[#fafbfd] pl-12 pr-16 text-[15px] font-medium text-[#172033] outline-none transition placeholder:text-[#a1a8b5] hover:border-[#c5cad4] focus:border-[#7c3aed] focus:ring-4 focus:ring-[#7c3aed]/10"
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-[12px] font-semibold text-[#7c3aed] hover:underline"
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>
                )}

                {/* FORGOT — STEP 1: send OTP */}
                {view === "forgot" && forgotStep === 1 && (
                  <button
                    type="button"
                    onClick={handleSendForgotOtp}
                    disabled={submitting}
                    className="mt-7 flex h-[58px] w-full items-center justify-center gap-2 rounded-2xl bg-[#7c3aed] text-[14px] font-bold text-white shadow-[0_12px_26px_rgba(49,91,209,0.22)] transition hover:bg-[#294fb8] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {submitting ? "Sending OTP..." : "Send OTP to Mobile"}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}

                {/* FORGOT — STEP 2: OTP + new password */}
                {view === "forgot" && forgotStep === 2 && (
                  <div className="mt-5 space-y-5">
                    <div>
                      <label htmlFor="forgot-otp" className="mb-2.5 block text-[13px] font-semibold text-[#172033]">
                        OTP sent to +91 {mobile}
                      </label>
                      <input
                        id="forgot-otp"
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={otp}
                        onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 4))}
                        placeholder="Enter 4-digit OTP"
                        className="h-[58px] w-full rounded-2xl border border-[#dfe3e9] bg-[#fafbfd] px-4 text-center text-[19px] font-bold tracking-[0.5em] text-[#172033] outline-none transition placeholder:text-[11px] placeholder:tracking-normal focus:border-[#7c3aed] focus:ring-4 focus:ring-[#7c3aed]/10"
                      />
                      {!resetToken && (
                        <button
                          type="button"
                          onClick={handleVerifyForgotOtp}
                          disabled={submitting || otp.length !== 4}
                          className="mt-3 flex h-12 w-full items-center justify-center rounded-2xl border border-[#7c3aed] bg-white text-[13px] font-bold text-[#7c3aed] transition hover:bg-[#f6f3ff] disabled:opacity-50"
                        >
                          {submitting ? "Verifying..." : "Verify OTP"}
                        </button>
                      )}
                      {resetToken && (
                        <p className="mt-2 text-center text-[11px] font-bold text-emerald-600">OTP verified ✓</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="forgot-new-password" className="mb-2.5 block text-[13px] font-semibold text-[#172033]">
                        New Password
                      </label>
                      <div className="relative">
                        <input
                          id="forgot-new-password"
                          type={showNewPassword ? "text" : "password"}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Min 8 chars, letter + number"
                          autoComplete="new-password"
                          className="h-[58px] w-full rounded-2xl border border-[#dfe3e9] bg-[#fafbfd] px-4 pr-12 text-[15px] font-medium text-[#172033] outline-none transition placeholder:text-[#a1a8b5] focus:border-[#7c3aed] focus:ring-4 focus:ring-[#7c3aed]/10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((v) => !v)}
                          className="absolute right-4 top-1/2 -translate-y-1/2 text-[#697386] hover:text-[#172033]"
                          tabIndex={-1}
                        >
                          {showNewPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label htmlFor="forgot-confirm-password" className="mb-2.5 block text-[13px] font-semibold text-[#172033]">
                        Confirm New Password
                      </label>
                      <div className="relative">
                        <input
                          id="forgot-confirm-password"
                          type={showConfirmNewPassword ? "text" : "password"}
                          value={confirmNewPassword}
                          onChange={(e) => setConfirmNewPassword(e.target.value)}
                          placeholder="Re-enter new password"
                          autoComplete="new-password"
                          className="h-[58px] w-full rounded-2xl border border-[#dfe3e9] bg-[#fafbfd] px-4 pr-12 text-[15px] font-medium text-[#172033] outline-none transition placeholder:text-[#a1a8b5] focus:border-[#7c3aed] focus:ring-4 focus:ring-[#7c3aed]/10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmNewPassword((v) => !v)}
                          className="absolute right-4 top-1/2 -translate-y-1/2 text-[#697386] hover:text-[#172033]"
                          tabIndex={-1}
                        >
                          {showConfirmNewPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                        </button>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleResetPassword}
                      disabled={submitting || !resetToken}
                      className="flex h-[58px] w-full items-center justify-center gap-2 rounded-2xl bg-[#08ae82] text-[14px] font-bold text-white shadow-[0_12px_26px_rgba(8,174,130,0.22)] transition hover:bg-[#079b74] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      {submitting ? "Resetting..." : "Reset Password"}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleSendForgotOtp}
                      disabled={submitting}
                      className="w-full text-center text-[12px] font-semibold text-[#7c3aed] hover:underline disabled:opacity-60"
                    >
                      Resend OTP
                    </button>
                  </div>
                )}

                {/* PRIMARY ACTION (login only) */}
                {view === "login" && (
                <button
                  type="button"
                  onClick={handleLogin}
                  disabled={submitting}
                  className="mt-7 flex h-[58px] w-full items-center justify-center gap-2 rounded-2xl bg-[#7c3aed] text-[14px] font-bold text-white shadow-[0_12px_26px_rgba(49,91,209,0.22)] transition hover:bg-[#294fb8] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {submitting ? "Please wait..." : "Login to Retailer Portal"}
                  <ArrowRight className="h-4 w-4" />
                </button>
                )}

                {/* BACK TO LOGIN (forgot only) */}
                {view === "forgot" && (
                  <button
                    type="button"
                    onClick={backToLogin}
                    className="mt-5 w-full text-center text-[13px] font-bold text-[#7c3aed] hover:underline"
                  >
                    ← Back to Login
                  </button>
                )}

                {/* REGISTER (login only) */}
                {view === "login" && (
                <div className="mt-7 text-center">
                  <p className="text-[12px] text-[#737c8c]">
                    Don't have a HappyPay retailer account?
                  </p>

                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      navigate("/retailer/register");
                    }}
                    className="mt-1.5 text-[13px] font-bold text-[#7c3aed] hover:underline"
                  >
                    Register as a Retailer/ Distributor
                  </button>
                </div>
                )}

                {/* SECURITY */}
                <div className="mt-8 border-t border-[#edf0f4] pt-5">
                  <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[10px] text-[#8992a3]">
                    <span className="flex items-center gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#7c3aed]" />
                      Secure password authentication
                    </span>

                    <span className="text-[#d2d5db]">•</span>

                    <span className="flex items-center gap-1.5">
                      <LockKeyhole className="h-3.5 w-3.5 text-[#7c3aed]" />
                      Protected access
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* RIGHT — BRAND PANEL */}
            <section className="relative hidden w-full items-center justify-center bg-white lg:flex">
              <img src="/happy-favicon.jpeg" alt="Happy Pay Logo" className="w-[80%] max-w-sm object-contain" />
            </section>
          </div>
        </div>

        <p className="fixed bottom-3 left-0 right-0 text-center text-[10px] text-[#8992a3]">
          © {new Date().getFullYear()} HappyPay · Retailer Portal
        </p>
      </div>
    </div>
  );
};

export default RetailerLogin;
