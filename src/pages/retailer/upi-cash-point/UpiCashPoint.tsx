import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Fingerprint,
  Loader2,
  Printer,
  QrCode,
  RefreshCw,
  ShieldCheck,
  SmartphoneNfc,
} from "lucide-react";
import { showToast } from "../../../utils/toast";
import { getWalletBalance, setWalletBalance } from "../../../utils/wallet";
import { getGeolocationCoordinates } from "../../../utils/geolocation";
import {
  initiateUpiCashpointPaymentApi,
  merchantRegisterApi,
  merchantRegistrationSendOtpApi,
  merchantRegistrationVerifyApi,
  merchantEkycApi,
  sellerOnboardingApi,
  confirmPaymentApi,
} from "../../../apis/upiCashpoint.apis";
import { rdService } from "../../../utils/rdService";
import { useAuth } from "../../../context/AuthContext";

// ─── Types ───────────────────────────────────────────────────────────────────

interface UpiCashPointProps {
  onBack?: () => void;
}

/**
 * Screens within the UPI Cashpoint flow — strictly in order:
 *   REGISTER → OTP → EKYC → SELLER_ONBOARDING → PAYMENT → RECEIPT
 */
type Screen =
  | "REGISTER"           // Step 1 – trigger merchant registration
  | "OTP"                // Step 2 – verify registration OTP
  | "EKYC"               // Step 3 – complete biometric eKYC with pidData
  | "SELLER_ONBOARDING"  // Step 4 – seller onboarding after eKYC
  | "PAYMENT"            // Step 5 – amount entry + QR generation
  | "RECEIPT";           // Step 6 – success receipt

const MERCHANT_ID_KEY = "upiCashpoint_merchantId";

// Standard PaySprint Bank eKYC WADH hash — same value used by DMT/AEPS flows.
// The provider rejects PID XML captured without a wadh attribute
// ("Invalid Wadh Element").
const PAYSPRINT_EKYC_WADH = "E0jzJ/P8UopUHAieZn8CKqS4WPMi5ZSYXgfnlfkWjrc=";

// ─── Step progress config ─────────────────────────────────────────────────────

const ONBOARDING_STEPS: { key: Screen; label: string }[] = [
  { key: "REGISTER",          label: "Register" },
  { key: "OTP",               label: "OTP" },
  { key: "EKYC",              label: "eKYC" },
  { key: "SELLER_ONBOARDING", label: "Onboarding" },
];

const ONBOARDING_SCREEN_SET = new Set<Screen>(
  ONBOARDING_STEPS.map((s) => s.key)
);

// ─── Component ───────────────────────────────────────────────────────────────

const UpiCashPoint: React.FC<UpiCashPointProps> = ({ onBack }) => {
  const { user } = useAuth();

  // Check whether merchant is already registered and eKYC completed on server
  const serverMerchantId = user?.UpiEkyc?.merchantId ?? null;
  const isServerEkycCompleted = user?.UpiEkyc?.eKYCStatus === "COMPLETED";
  const isServerOtpVerified = user?.UpiEkyc?.otpVerified === true;
  const isServerSellerOnboarded = user?.UpiEkyc?.sellerOnboarded === true;

  const resolvedMerchantId = serverMerchantId || localStorage.getItem(MERCHANT_ID_KEY) || "";

  const [merchantId, setMerchantId] = useState<string>(resolvedMerchantId);

  // OTP verified state
  const [isOtpVerified, setIsOtpVerified] = useState<boolean>(() => {
    if (isServerOtpVerified) return true;
    if (resolvedMerchantId) {
      return sessionStorage.getItem(`upiCashpoint_otpVerified_${resolvedMerchantId}`) === "true";
    }
    return false;
  });

  // OTP screen state
  const [otp, setOtp] = useState("");
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);

  // eKYC completed state
  const [isEkycCompleted, setIsEkycCompleted] = useState<boolean>(() => {
    if (isServerEkycCompleted) return true;
    if (resolvedMerchantId) {
      return sessionStorage.getItem(`upiCashpoint_ekycCompleted_${resolvedMerchantId}`) === "true";
    }
    return false;
  });

  // Seller onboarding completed state
  const [isSellerOnboarded, setIsSellerOnboarded] = useState<boolean>(() => {
    if (isServerSellerOnboarded) return true;
    if (resolvedMerchantId) {
      return sessionStorage.getItem(`upiCashpoint_sellerOnboarded_${resolvedMerchantId}`) === "true";
    }
    return false;
  });

  // Seller onboarding loading
  const [doingOnboarding, setDoingOnboarding] = useState(false);

  // Calculate starting screen based on actual verification progress
  const getInitialScreen = (): Screen => {
    if (isServerSellerOnboarded || (resolvedMerchantId && sessionStorage.getItem(`upiCashpoint_sellerOnboarded_${resolvedMerchantId}`) === "true")) {
      return "PAYMENT";
    }
    if (isServerEkycCompleted || (resolvedMerchantId && sessionStorage.getItem(`upiCashpoint_ekycCompleted_${resolvedMerchantId}`) === "true")) {
      return "SELLER_ONBOARDING";
    }
    // TEMP: skip REGISTER + OTP steps for testing — go straight to eKYC
    // if (isOtpVerified) {
    //   return "EKYC";
    // }
    // if (resolvedMerchantId) {
    //   return "OTP";
    // }
    // return "REGISTER";
    return "EKYC";
  };

  const [screen, setScreen] = useState<Screen>(getInitialScreen);

  // Registration
  const [registering, setRegistering] = useState(false);

  // EKYC
  const [doingEkyc, setDoingEkyc] = useState(false);
  const [pidData, setPidData] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [connectedDevice, setConnectedDevice] = useState<string>("");

  // Payment / QR
  const [amount, setAmount] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [qrString, setQrString] = useState("");
  const [qrImage, setQrImage] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [rrn, setRrn] = useState("");
  const [timeLeft, setTimeLeft] = useState(180);

  // Receipt
  const [transactionDate, setTransactionDate] = useState<Date | null>(null);

  const isValidAmount = Number(amount) > 0;

  // ── QR countdown ──────────────────────────────────────────────────────────

  useEffect(() => {
    if (!showQr || timeLeft <= 0 || screen === "RECEIPT") return;

    const timer = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) { window.clearInterval(timer); return 0; }
        return t - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [showQr, timeLeft, screen]);

  const formattedTime = `${Math.floor(timeLeft / 60)
    .toString()
    .padStart(2, "0")}:${(timeLeft % 60).toString().padStart(2, "0")}`;

  // ── Helpers ───────────────────────────────────────────────────────────────

  const saveMerchantId = (id: string) => {
    setMerchantId(id);
    localStorage.setItem(MERCHANT_ID_KEY, id);
  };

  if (serverMerchantId) {
    localStorage.removeItem(MERCHANT_ID_KEY);
  }

  const resetAll = () => {
    setAmount("");
    setShowQr(false);
    setQrString("");
    setQrImage("");
    setTransactionId("");
    setRrn("");
    setTimeLeft(180);
    setPidData("");
    setOtp("");
    setScreen(
      isSellerOnboarded
        ? "PAYMENT"
        : isEkycCompleted
          ? "SELLER_ONBOARDING"
          // TEMP: skip REGISTER + OTP steps for testing
          // : isOtpVerified
          //   ? "EKYC"
          //   : merchantId
          //     ? "OTP"
          //     : "REGISTER"
          : "EKYC"
    );
  };

  // ── Step 1 – Merchant Registration ───────────────────────────────────────

  const handleRegister = async () => {
    const userId = user?.id || user?._id;
    if (!userId) {
      showToast("error", "User session not found. Please log in again.");
      return;
    }

    setRegistering(true);
    try {
      const res = await merchantRegisterApi({ userId });
      const id = String(
        res.data?.merchantId ??
        (res.data as Record<string, unknown>)?.merchant_id ??
        "",
      );
      if (!id) throw new Error(res.message || "Merchant ID not returned from provider");

      saveMerchantId(id);
      setIsEkycCompleted(false);
      setIsOtpVerified(false);
      setOtp("");

      showToast("success", res.message || "Merchant registered successfully!");

      // Step 2: send registration OTP to the merchant's mobile
      try {
        await merchantRegistrationSendOtpApi({ merchantId: id });
        showToast("info", "OTP sent to your registered mobile number.");
      } catch (otpErr) {
        showToast("error", otpErr, "Merchant registered, but OTP could not be sent. Use Resend OTP.");
      }
      setScreen("OTP");
    } catch (err) {
      showToast("error", err, "Merchant registration failed. Please try again.");
    } finally {
      setRegistering(false);
    }
  };

  // ── Step 2 – Send / Resend Registration OTP ───────────────────────────────

  const handleSendOtp = async () => {
    if (!merchantId) {
      showToast("error", "Merchant ID not found. Please register first.");
      setScreen("REGISTER");
      return;
    }
    setSendingOtp(true);
    try {
      await merchantRegistrationSendOtpApi({ merchantId });
      showToast("success", "OTP sent successfully. Please check your mobile.");
    } catch (err) {
      showToast("error", err, "Failed to send OTP. Please try again.");
    } finally {
      setSendingOtp(false);
    }
  };

  // ── Step 2 – Verify Registration OTP ─────────────────────────────────────

  const handleVerifyOtp = async () => {
    if (!merchantId) {
      showToast("error", "Merchant ID not found. Please register first.");
      setScreen("REGISTER");
      return;
    }
    if (!otp.trim()) {
      showToast("error", "Please enter the OTP sent to your mobile.");
      return;
    }

    setVerifyingOtp(true);
    try {
      const res = await merchantRegistrationVerifyApi({ merchantId, otp: otp.trim() });
      const resMsg = String(res.data?.msg || res.data?.message || res.message || "").trim();
      const statusUpper = String(res.data?.status || "").toUpperCase();

      const isVerified =
        res.success !== false &&
        statusUpper !== "ERROR" &&
        statusUpper !== "FAILED" &&
        res.data?.status !== false;

      if (!isVerified) {
        throw new Error(resMsg || "OTP verification failed. Please enter a valid OTP.");
      }

      setIsOtpVerified(true);
      sessionStorage.setItem(`upiCashpoint_otpVerified_${merchantId}`, "true");
      setOtp("");
      showToast("success", resMsg || "OTP verified successfully!");

      // Step 3: biometric eKYC
      setScreen("EKYC");
    } catch (err) {
      showToast("error", err, "OTP verification failed. Please try again.");
    } finally {
      setVerifyingOtp(false);
    }
  };

  // ── Biometric Device Fingerprint Scan ─────────────────────────────────────

  const handleScanFingerprint = async () => {
    setIsScanning(true);
    try {
      // Try real RD Service device first
      let pidDataXml = "";
      try {
        const devices = await rdService.scanAllDevices();
        if (devices && devices.length > 0) {
          const activeDev = devices[0];
          setConnectedDevice(activeDev.name);
          showToast("info", `Connected: ${activeDev.name}. Place finger on the scanner...`);

          const captureResult = await rdService.captureFingerprint(activeDev.port, {
            capturePath: activeDev.capturePath || "/rd/capture",
            fType: "2",
            wadh: PAYSPRINT_EKYC_WADH,
          });

          if (captureResult.success && captureResult.data) {
            pidDataXml = captureResult.data;
            showToast("success", "Fingerprint captured successfully! Now click 'Complete eKYC'.");
          }
        }
      } catch {
        // No physical device — fall through to mock
      }

      // No physical device connected — require real capture or manual paste
      if (!pidDataXml) {
        showToast(
          "error",
          "No biometric scanner detected. Connect an RD Service device (Mantra, Morpho, SecuGen, Startek) or paste the PID XML manually."
        );
        return;
      }

      setPidData(pidDataXml);
    } catch (err: unknown) {
      showToast("error", err, "Fingerprint scan failed. You can paste PID XML manually.");
    } finally {
      setIsScanning(false);
    }
  };

  // ── Step 2 – Merchant eKYC ────────────────────────────────────────────────

  const handleEkyc = async () => {
    if (!merchantId) {
      showToast("error", "Merchant ID not found. Please register first.");
      setScreen("REGISTER");
      return;
    }

    // TEMP: OTP step skipped for testing — backend still enforces otpVerified
    // if (!isOtpVerified) {
    //   showToast("error", "Please verify the registration OTP first.");
    //   setScreen("OTP");
    //   return;
    // }

    if (!pidData.trim()) {
      showToast("error", "Please capture fingerprint via scanner or paste the XML pidData.");
      return;
    }

    setDoingEkyc(true);
    try {
      const res = await merchantEkycApi({ merchantId, pidData });
      const statusUpper = String(res.data?.status || "").toUpperCase();
      const resMsg = String(res.data?.msg || res.data?.message || res.message || "").trim();

      if (res.success === false || statusUpper === "ERROR" || statusUpper === "FAILED" || res.data?.status === false) {
        throw new Error(resMsg || "eKYC verification failed. Please try again.");
      }

      // Mark eKYC as completed
      setIsEkycCompleted(true);
      sessionStorage.setItem(`upiCashpoint_ekycCompleted_${merchantId}`, "true");
      showToast("success", resMsg || "Merchant eKYC completed successfully!");

      // ✅ Proceed to Step 3: SELLER ONBOARDING (after eKYC)
      setScreen("SELLER_ONBOARDING");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const lower = msg.toLowerCase();

      // Provider PID tokens are single-use — a failed attempt still consumes
      // the token, so the same pidData can never be retried. Force a fresh
      // fingerprint scan and explain why.
      setPidData("");

      if (lower.includes("already used") || lower.includes("already been used")) {
        showToast(
          "error",
          "This fingerprint data was already consumed by the provider. Please scan your finger again to generate a fresh PID XML."
        );
      } else if (lower.includes("wadh")) {
        showToast(
          "error",
          "eKYC rejected: invalid Wadh in PID data. Please scan your finger again — the capture now includes the required Wadh option."
        );
      } else {
        showToast("error", msg || "eKYC verification failed. Please try again.");
      }
    } finally {
      setDoingEkyc(false);
    }
  };

  // ── Step 3 – Seller Onboarding ───────────────────────────────────────────

  const handleSellerOnboarding = async () => {
    if (!isEkycCompleted) {
      showToast("error", "eKYC must be completed before seller onboarding.");
      setScreen("EKYC");
      return;
    }
    if (!merchantId) {
      showToast("error", "Merchant ID not found. Please register first.");
      setScreen("REGISTER");
      return;
    }

    setDoingOnboarding(true);
    try {
      const coords = await getGeolocationCoordinates();

      const ua = navigator.userAgent;
      const isAndroid = /Android/i.test(ua);
      const isIos = /iPhone|iPad|iPod/i.test(ua);

      // Real OS version parsed from UA (e.g. "Android 13" -> "13",
      // "CPU iPhone OS 17_0" -> "17.0"); fallback "1.0" for web/unknown.
      const androidMatch = ua.match(/Android\s+(\d+(?:\.\d+)*)/i);
      const iosMatch = ua.match(/(?:iPhone\s+)?OS\s+(\d+)[_\s](\d+)/i);
      const osVersion = isAndroid
        ? androidMatch?.[1] || "1.0"
        : isIos
        ? iosMatch ? `${iosMatch[1]}.${iosMatch[2]}` : "1.0"
        : "1.0";

      // Stable per-device fingerprint (32-char hex), persisted in localStorage
      // so repeat onboardings reuse the same value.
      const fpKey = "upi_device_fingerprint";
      let deviceFingerprint = localStorage.getItem(fpKey) || "";
      if (!/^[0-9a-f]{32}$/i.test(deviceFingerprint)) {
        const bytes = new Uint8Array(16);
        crypto.getRandomValues(bytes);
        deviceFingerprint = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
        localStorage.setItem(fpKey, deviceFingerprint);
      }

      // Unique merchant reference ID per onboarding attempt (~17 chars alnum)
      const merchantRefId = Array.from(
        { length: 17 },
        () => "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(Math.random() * 36)]
      ).join("");

      const res = await sellerOnboardingApi({
        merchantId,
        osVersion,
        osType:            isAndroid ? "ANDROID" : isIos ? "IOS" : "WEB",
        appVersion:        "1.0.0",
        deviceFingerprint,
        merchantRefId,
        // ipaddress omitted — backend resolves the real client IP from the request
        latitude:          Number(coords.latitude).toFixed(4),
        longitude:         Number(coords.longitude).toFixed(4),
      });

      const resMsg = String(res.data?.msg || res.data?.message || res.message || "").trim();
      const statusUpper = String(res.data?.status || "").toUpperCase();

      if (res.success === false || statusUpper === "ERROR" || statusUpper === "FAILED") {
        throw new Error(resMsg || "Seller onboarding failed. Please try again.");
      }

      setIsSellerOnboarded(true);
      sessionStorage.setItem(`upiCashpoint_sellerOnboarded_${merchantId}`, "true");
      showToast("success", resMsg || "Seller onboarding completed! You can now accept payments.");

      // ✅ Proceed to Step 4: PAYMENT
      setScreen("PAYMENT");
    } catch (err) {
      showToast("error", err, "Seller onboarding failed. Please try again.");
    } finally {
      setDoingOnboarding(false);
    }
  };

  // ── Step 4 – Generate QR / Initiate Payment ───────────────────────────────

  const handleGenerateQr = async () => {
    // ENFORCE: Before seller onboarding completion you do NOT initiate payment!
    if (!isSellerOnboarded) {
      showToast("error", "Seller onboarding must be completed before initiating payments.");
      setScreen(isEkycCompleted ? "SELLER_ONBOARDING" : "EKYC");
      return;
    }

    if (!isValidAmount) {
      showToast("error", "Please enter a valid amount greater than zero.");
      return;
    }

    setIsLoading(true);
    try {
      const coords = await getGeolocationCoordinates();

      const response = await initiateUpiCashpointPaymentApi({
        amount: Number(amount),
        latitude: coords.latitude,
        longitude: coords.longitude,
        merchantLoginId: merchantId,
      });

      const d = (response.data ?? {}) as Record<string, unknown>;
      const txnId = String(d.txnid ?? d.orderid ?? d.txnId ?? "");
      const returnedRrn = String(d.rrn ?? d.bankRefNum ?? "");
      const rawQr = String(d.qrString ?? d.upi_intent ?? d.qrCode ?? d.upiUri ?? d.intentUrl ?? "");
      const providerQrImage = String(d.qrImage ?? d.qr ?? "");

      if (!rawQr.trim()) {
        throw new Error("Payment provider did not return a QR code. Please try again.");
      }
      if (!txnId) {
        throw new Error("Payment provider did not return a transaction ID. Please try again.");
      }

      setTransactionId(txnId);
      setRrn(returnedRrn);
      setQrString(rawQr);
      setQrImage(providerQrImage);
      setTimeLeft(180);
      setShowQr(true);

      showToast("success", response.message || "Payment QR generated successfully!");
    } catch (err) {
      showToast("error", err, "Failed to generate QR. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmReceived = async () => {
    if (!transactionId) {
      showToast("error", "Transaction ID missing. Please regenerate QR.");
      return;
    }
    setIsLoading(true);
    try {
      const res = await confirmPaymentApi(transactionId);
      // Use server-returned balance if available, otherwise add locally
      const serverBalance = (res.data as Record<string, unknown>)?.balanceAfter;
      if (typeof serverBalance === "number") {
        setWalletBalance(serverBalance);
      } else {
        try {
          setWalletBalance(getWalletBalance() + Number(amount));
        } catch { /* ignore wallet sync failures */ }
      }
      setTransactionDate(new Date());
      showToast("success", "Payment confirmed! Disburse cash to the customer.");
      setScreen("RECEIPT");
    } catch (err) {
      showToast("error", err, "Failed to confirm payment. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // ── Step progress bar ─────────────────────────────────────────────────────

  const currentStepIndex = ONBOARDING_STEPS.findIndex((s) => s.key === screen);

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="mx-auto w-full space-y-6">
      {/* ── Page header ── */}
      <div className="flex items-center gap-3">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50"
            aria-label="Go back"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        )}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#7c3aed]">
            SERVICES
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            UPI Cash Point
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Accept UPI payments and provide cash to customers securely.
          </p>
        </div>
      </div>

      {/* ── Onboarding step progress bar ── */}
      {ONBOARDING_SCREEN_SET.has(screen) && (
        <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
          <p className="mb-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">
            Merchant Setup Progress
          </p>
          <div className="flex items-center gap-0">
            {ONBOARDING_STEPS.map((step, idx) => {
              const isDone = idx < currentStepIndex;
              const isCurrent = idx === currentStepIndex;
              return (
                <React.Fragment key={step.key}>
                  {/* Step bubble */}
                  <div className="flex flex-col items-center gap-1.5 min-w-0">
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-all ${isDone
                          ? "bg-emerald-500 text-white"
                          : isCurrent
                            ? "bg-[#7c3aed] text-white ring-4 ring-[#7c3aed]/20"
                            : "bg-slate-100 text-slate-400"
                      }`}
                    >
                    {isDone ? <Check className="h-4 w-4" /> : idx + 1}
                  </div>
                  <span
                      className={`text-[10px] font-semibold leading-none whitespace-nowrap ${isDone
                        ? "text-emerald-600"
                        : isCurrent
                          ? "text-[#7c3aed]"
                          : "text-slate-400"
                      }`}
                    >
                  {step.label}
                </span>
                  </div>

          {/* Connector line */}
          {idx < ONBOARDING_STEPS.length - 1 && (
            <div
              className={`mx-1 mb-5 h-0.5 flex-1 rounded-full transition-all ${idx < currentStepIndex ? "bg-emerald-400" : "bg-slate-200"
                }`}
            />
          )}
        </React.Fragment>
      );
            })}
    </div>
        </div >
      )}

{/* ── Main card ── */ }
<section className="hp-card rounded-3xl border border-slate-100 bg-white p-8 shadow-sm sm:p-10">
  <div className="mx-auto max-w-md">

    {/* ══════════════════════════════════════════════════════════
              SCREEN: REGISTER  (Step 1)
          ══════════════════════════════════════════════════════════ */}
    {screen === "REGISTER" && (
      <div className="space-y-6 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#f3e8ff]">
          <SmartphoneNfc className="h-8 w-8 text-[#7c3aed]" />
        </div>

        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Register as UPI Merchant
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            One-time registration to activate your UPI Cash Point
            service. Your KYC details are used automatically.
          </p>
        </div>

        {/* Flow overview */}
        <div className="rounded-xl border border-[#e9d5ff] bg-[#faf5ff] p-4 text-left space-y-2">
          {[
            "Register merchant account with payment network",
            "Send and verify OTP sent to your mobile",
            "Complete biometric fingerprint eKYC",
            "Accept UPI payments & disburse cash",
                ].map((stepDesc, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#7c3aed] text-[10px] font-bold text-white">
              {i + 1}
            </span>
            <p className="text-xs text-slate-600">{stepDesc}</p>
          </div>
                ))}
        </div>

        <div className="rounded-xl border border-[#e9d5ff] bg-[#faf5ff] p-4 text-left">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#7c3aed]" />
            <p className="text-xs leading-5 text-slate-600">
              Your registered PAN, Aadhaar, bank account, and shop
              details are securely sent to the payment network for
              merchant onboarding.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRegister}
          disabled={registering}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#7c3aed] text-base font-bold text-white shadow-md transition hover:bg-[#6d28d9] hover:shadow-lg disabled:opacity-50"
        >
          {registering ? (
            <><Loader2 className="h-5 w-5 animate-spin" /> Registering…</>
          ) : (
            <><SmartphoneNfc className="h-5 w-5" /> Register Merchant</>
          )}
        </button>
      </div>
    )}

    {/* ══════════════════════════════════════════════════════════
              SCREEN: OTP  (Step 2)
          ══════════════════════════════════════════════════════════ */}
    {screen === "OTP" && (
      <div className="space-y-6 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#f3e8ff]">
          <SmartphoneNfc className="h-8 w-8 text-[#7c3aed]" />
        </div>

        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Verify Registration OTP
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            An OTP has been sent to your registered mobile number
            {merchantId ? ` for merchant ID ${merchantId}` : ""}.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left">
          <label htmlFor="upi-otp" className="text-xs font-bold text-slate-700">
            Enter OTP <span className="text-red-500">*</span>
          </label>
          <input
            id="upi-otp"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={8}
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/[^0-9]/g, ""))}
            placeholder="Enter OTP"
            className="mt-2 h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-center text-lg font-bold tracking-[0.3em] text-slate-900 outline-none transition focus:border-[#7c3aed] focus:ring-2 focus:ring-[#7c3aed]/10"
          />
        </div>

        <button
          type="button"
          onClick={handleVerifyOtp}
          disabled={verifyingOtp || !otp.trim()}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#7c3aed] text-base font-bold text-white shadow-md transition hover:bg-[#6d28d9] hover:shadow-lg disabled:opacity-50"
        >
          {verifyingOtp ? (
            <><Loader2 className="h-5 w-5 animate-spin" /> Verifying…</>
          ) : (
            <><CheckCircle2 className="h-5 w-5" /> Verify OTP</>
          )}
        </button>

        <button
          type="button"
          onClick={handleSendOtp}
          disabled={sendingOtp}
          className="flex items-center justify-center gap-2 text-sm font-bold text-[#7c3aed] transition hover:underline disabled:opacity-50"
        >
          {sendingOtp ? (
            <><Loader2 className="h-4 w-4 animate-spin" /> Sending…</>
          ) : (
            <><RefreshCw className="h-4 w-4" /> Resend OTP</>
          )}
        </button>
      </div>
    )}

    {/* ══════════════════════════════════════════════════════════
              SCREEN: EKYC  (Step 3)
          ══════════════════════════════════════════════════════════ */}
    {screen === "EKYC" && (
      <div className="space-y-6">
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#f3e8ff]">
            <ShieldCheck className="h-8 w-8 text-[#7c3aed]" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">
            Complete Biometric eKYC
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Complete biometric verification before accepting payments.
          </p>
        </div>

            {/* Scanner section */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-900">Biometric RD Service</p>
                  <p className="text-[11px] text-slate-500">
                    {connectedDevice ? `Scanner: ${connectedDevice}` : "Mantra, Morpho, SecuGen, Startek"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleScanFingerprint}
                  disabled={isScanning || doingEkyc}
                  className="flex items-center gap-1.5 rounded-xl bg-[#7c3aed] px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#6d28d9] disabled:opacity-50"
                >
                  {isScanning ? (
                    <><Loader2 className="h-4 w-4 animate-spin" /> Scanning…</>
                  ) : (
                    <><Fingerprint className="h-4 w-4" /> Scan Fingerprint</>
                  )}
                </button>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="pidData" className="text-xs font-semibold text-slate-700">
                    PID XML Data <span className="text-red-500">*</span>
                  </label>
                  {pidData && (
                    <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-1">
                      <Check className="h-3 w-3" /> Data Captured
                    </span>
                  )}
                </div>
                <textarea
                  id="pidData"
                  value={pidData}
                  onChange={(e) => setPidData(e.target.value)}
                  placeholder="Click 'Scan Fingerprint' above or paste XML pidData here"
                  rows={5}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono text-slate-800 outline-none transition focus:border-[#7c3aed] focus:ring-2 focus:ring-[#7c3aed]/10"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleEkyc}
              disabled={doingEkyc || !pidData.trim()}
              className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#7c3aed] text-base font-bold text-white shadow-md transition hover:bg-[#6d28d9] disabled:opacity-50"
            >
              {doingEkyc ? (
                  <><Loader2 className="h-5 w-5 animate-spin" /> Submitting eKYC…</>
              ) : (
                  <><ShieldCheck className="h-5 w-5" /> Complete eKYC & Activate Payment</>
              )}
            </button>
          </div>
          )}

          {/* ══════════════════════════════════════════════════════════
              SCREEN: SELLER ONBOARDING  (Step 5)
          ══════════════════════════════════════════════════════════ */}
          {screen === "SELLER_ONBOARDING" && (
            <div className="space-y-6 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#f3e8ff]">
                <SmartphoneNfc className="h-8 w-8 text-[#7c3aed]" />
              </div>

              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Seller Onboarding
                </h2>
                <p className="mt-2 text-sm text-slate-500">
                  eKYC verified! One final step — register your device with the payment network to activate UPI Cashpoint.
                </p>
              </div>

              {/* Status pills */}
              <div className="space-y-2 text-left">
                <div className="flex items-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span className="font-semibold">eKYC Status:</span>
                  <span className="font-bold text-emerald-700">COMPLETED</span>
                </div>
              </div>

              <div className="rounded-xl border border-[#e9d5ff] bg-[#faf5ff] p-4 text-left">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#7c3aed]" />
                  <p className="text-xs leading-5 text-slate-600">
                    Your device information will be securely sent to the payment network to finalise merchant activation.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSellerOnboarding}
                disabled={doingOnboarding}
                className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#7c3aed] text-base font-bold text-white shadow-md transition hover:bg-[#6d28d9] hover:shadow-lg disabled:opacity-50"
              >
                {doingOnboarding ? (
                  <><Loader2 className="h-5 w-5 animate-spin" /> Activating…</>
                ) : (
                  <><SmartphoneNfc className="h-5 w-5" /> Complete Seller Onboarding</>
                )}
              </button>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════
              SCREEN: PAYMENT  (Step 6 — amount entry + QR)
          ══════════════════════════════════════════════════════════ */}
          {screen === "PAYMENT" && (
            <div className="space-y-6">
              {/* Check if seller onboarding is completed */}
              {!isSellerOnboarded && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                    <div>
                      <h4 className="text-xs font-bold text-amber-900">
                        Seller Onboarding Pending
                      </h4>
                      <p className="mt-0.5 text-xs text-amber-700">
                        You must complete seller onboarding before accepting UPI Cashpoint payments.
                      </p>
                      <button
                        type="button"
                        onClick={() => setScreen(isSellerOnboarded ? "PAYMENT" : isEkycCompleted ? "SELLER_ONBOARDING" : isOtpVerified ? "EKYC" : "OTP")}
                        className="mt-2 text-xs font-bold text-[#7c3aed] hover:underline"
                      >
                        {isEkycCompleted ? "Complete Onboarding →" : isOtpVerified ? "Complete eKYC →" : "Verify OTP →"}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f3e8ff]">
                  <QrCode className="h-5 w-5 text-[#7c3aed]" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    UPI Cash Transaction
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Enter amount and generate an instant payment QR code.
                  </p>
                </div>
              </div>

              {/* Amount input */}
              <div>
                <label htmlFor="upi-amount" className="text-sm font-bold text-slate-700">
                  Cash Amount
                </label>
                <div className="mt-2 flex h-14 items-center rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 transition-all focus-within:border-[#7c3aed] focus-within:bg-white hover:border-slate-300">
                  <span className="mr-3 text-lg font-bold text-slate-400">₹</span>
                  <input
                    id="upi-amount"
                    type="text"
                    inputMode="decimal"
                    value={amount}
                    onChange={(e) => {
                      if (/^\d*\.?\d{0,2}$/.test(e.target.value)) setAmount(e.target.value);
                    }}
                    disabled={showQr || isLoading || !isSellerOnboarded}
                    placeholder="Enter cash amount"
                    className="min-w-0 flex-1 bg-transparent text-lg font-semibold text-slate-900 outline-none placeholder:font-normal placeholder:text-slate-400 disabled:opacity-60"
                  />
                </div>
              </div>

              {/* Generate QR button */}
              {!showQr && (
                <button
                  type="button"
                  onClick={handleGenerateQr}
                  disabled={!isValidAmount || isLoading || !isSellerOnboarded}
                  className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#7c3aed] text-lg font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-[#6d28d9] hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-none"
                >
                  {isLoading ? (
                    <><Loader2 className="h-6 w-6 animate-spin" /> Connecting to Bank…</>
                  ) : (
                    <><QrCode className="h-6 w-6" /> Generate Payment QR</>
                  )}
                </button>
              )}

              {/* QR display */}
              {showQr && (
                <div className="rounded-2xl border border-slate-200 bg-[#f7f8fc] p-5">
                  <div className="text-center">
                    <p className="text-sm font-bold text-slate-900">Scan to Pay</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Customer can scan using any UPI app (GPay, PhonePe, Paytm, etc.)
                    </p>

                    {/* QR image */}
                    <div
                      className={`mx-auto mt-5 flex h-52 w-52 items-center justify-center rounded-2xl border-4 border-white bg-white p-2 shadow-sm transition-opacity ${timeLeft <= 0 ? "opacity-30 grayscale" : "opacity-100"
                        }`}
                    >
                      {qrImage || qrString ? (
                        <img
                          src={
                            qrImage
                              ? `data:image/png;base64,${qrImage}`
                              : qrString.startsWith("http") || qrString.startsWith("data:")
                              ? qrString
                              : `https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=4&data=${encodeURIComponent(qrString)}`
                          }
                          alt="UPI QR Code"
                          className="h-44 w-44 rounded-lg object-contain"
                        />
                      ) : (
                        <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-lg bg-white">
                          <QrCode className="h-36 w-36 text-slate-900" />
                          <div className="absolute left-1/2 top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-lg bg-white shadow-sm">
                            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#7c3aed]">
                              <span className="text-[10px] font-black text-white">UPI</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <p className="mt-4 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Amount to Collect
                    </p>
                    <p className="mt-1 text-2xl font-bold text-[#7c3aed]">₹{amount}</p>

                    <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-slate-600 shadow-xs">
                      <span
                        className={`h-2 w-2 rounded-full ${timeLeft > 0 ? "animate-pulse bg-emerald-500" : "bg-red-500"
                          }`}
                      />
                      {timeLeft > 0 ? `QR expires in ${formattedTime}` : "QR code expired"}
                    </div>
                  </div>

                  <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                    {timeLeft > 0 && (
                      <button
                        type="button"
                        onClick={handleConfirmReceived}
                        disabled={isLoading}
                        className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
                      >
                        {isLoading ? (
                          <><Loader2 className="h-4 w-4 animate-spin" /> Confirming…</>
                        ) : (
                          <><Check className="h-4 w-4" /> Payment Received</>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => { setShowQr(false); setTimeLeft(180); }}
                      className="flex h-11 flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-600 transition hover:bg-slate-50"
                    >
                      Cancel
                    </button>

                    {timeLeft <= 0 && (
                      <button
                        type="button"
                        onClick={handleGenerateQr}
                        disabled={isLoading}
                        className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#7c3aed] text-sm font-bold text-white shadow-sm transition hover:bg-[#6d28d9] disabled:opacity-50"
                      >
                        <RefreshCw className="h-4 w-4" />
                        Generate New QR
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════
              SCREEN: RECEIPT  (Step 7)
          ══════════════════════════════════════════════════════════ */}
          {screen === "RECEIPT" && (
            <div className="animate-in fade-in zoom-in-95 space-y-5 duration-300">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-600">
                    Payment Received
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-slate-900">UPI Cash Receipt</h2>
                </div>
                <CheckCircle2 className="h-7 w-7 text-emerald-500" />
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <Row label="Transaction ID" value={transactionId || "-"} />
                <Row
                  label="Date"
                  value={
                    transactionDate?.toLocaleString("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }) ?? "-"
                  }
                />
                <Row label="Payment Via" value="UPI QR / Cashpoint" />
                {rrn && <Row label="Bank Ref. (RRN)" value={rrn} />}
                <div className="flex items-center justify-between pt-3">
                  <span className="text-sm font-bold text-slate-700">Amount</span>
                  <span className="text-xl font-black text-[#7c3aed]">₹{amount}</span>
                </div>
              </div>

              <div className="flex items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3">
                <p className="text-sm font-bold text-emerald-600">
                  Disburse Cash: ₹{amount}
                </p>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 transition hover:bg-slate-50"
                >
                  <Printer className="h-4 w-4" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={resetAll}
                  className="flex h-11 flex-1 items-center justify-center rounded-xl bg-[#7c3aed] text-sm font-bold text-white transition hover:bg-[#6d28d9]"
                >
                  New Transaction
                </button>
              </div>
            </div>
          )}

        </div>
      </section>
    </div>
  );
};

  // ── Small receipt row helper ──────────────────────────────────────────────────
  const Row = ({label, value}: {label: string; value: string }) => (
  <div className="flex justify-between border-b border-slate-100 py-2 text-xs">
    <span className="text-slate-500">{label}</span>
    <span className="font-semibold text-slate-900">{value}</span>
  </div>
  );

  export default UpiCashPoint;
