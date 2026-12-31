import { useEffect, useState, useCallback, useRef } from "react";
import { showToast } from "../../../utils/toast";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleUserRound,
  LockKeyhole,
  MessageSquare,
  Phone,
  Plus,
  Printer,
  RefreshCw,
  ChevronDown,
  Send,
  ShieldCheck,
  Wallet,
  Fingerprint,
  Trash2,
  X,
  Loader2,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { getAuthUser } from "../../../context/AuthContext";
import OtpInput from "../../../components/common/OtpInput";
import { getWalletBalanceApi } from "../../../apis/wallet.apis";
import { mfs110Service } from "../../../services/bimetric/mfs110.service";
import { rdService, type ActiveDevice } from "../../../utils/rdService";
import { getDeviceInfo } from "../../../apis/bioKyc";
import { extractBiometricData } from "../../../utils/biometric";
import { readEkycPrompt } from "../../../services/api/retailer/aepsApi";
import {
  loginRemitterApi,
  lookupDmtCustomerMobileApi,
  registerRemitterApi,
  verifyRemitterOtpApi,
  remitterEkycApi,
  fetchBeneficiariesApi,
  verifyAccountApi,
  verifyBeneficiaryApi,
  type VerifyBeneficiaryPayload,
  addBeneficiaryApi,
  deleteBeneficiaryApi,
  verifyDeleteBeneficiaryOtpApi,
  generateTransactionOtpApi,
  executeTransactionApi,
  getBanksApi
} from "../../../apis/dmt.apis";
import { getGeolocationCoordinates } from "../../../utils/geolocation";

type Screen =
  | "transfer-details"
  | "otp"
  | "customer-details"
  | "add-beneficiary"
  | "verify-beneficiary"
  | "send-money"
  | "success";

interface Bank {
  name: string;
  code: string;
  ifsc: string;
  logoUrl?: string | null;
  bank_id?: number | string;
  iin?: string;
}

interface Beneficiary {
  id: number | string;
  beneficiaryId: number | string;
  name: string;
  initials: string;
  bank: string;
  bankName?: string;
  accountNumber: string;
  ifsc: string;
  mobile?: string;
}

const getApiErrorMessage = (error: unknown, fallback: string): string => {
  if (typeof error !== "object" || error === null || !("response" in error)) {
    return fallback;
  }

  const response = error.response;
  if (typeof response !== "object" || response === null || !("data" in response)) {
    return fallback;
  }

  const data = response.data;
  if (
    typeof data === "object" &&
    data !== null &&
    "message" in data &&
    typeof data.message === "string"
  ) {
    return data.message;
  }

  return fallback;
};

const generateClientTxnId = (prefix = "EKYC"): string => {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
};

/* =========================
   DEFAULT BANK IFSC MAPPING & FALLBACKS
========================= */

const defaultBankIfscMap: Record<string, string> = {
  "state bank of india": "SBIN0000001",
  "punjab national bank": "PUNB0000001",
  "bank of baroda": "BARB0000001",
  "bank of india": "BKID0000001",
  "union bank of india": "UBIN0000001",
  "canara bank": "CNRB0000001",
  "hdfc bank": "HDFC0000001",
  "icici bank": "ICIC0000001",
  "axis bank": "UTIB0000001",
  "kotak mahindra bank": "KKBK0000001",
  "indian bank": "IDIB0000001",
  "indian overseas bank": "IOBA0000001",
  "central bank of india": "CBIN0000001",
  "uco bank": "UCBA0000001",
  "bank of maharashtra": "MAHB0000001",
  "yes bank": "YESB0000001",
  "indusind bank": "INDB0000001",
  "idbi bank": "IBKL0000001",
  "federal bank": "FDRL0000001",
  "rbl bank": "RATN0000001",
  "bandhan bank": "BDBL0000001",
  "india post payments bank": "IPOS0000001",
  "airtel payments bank": "AIRP0000001",
  "paytm payments bank": "PYTM0000001",
  "fino payments bank": "FINO0000001",
  "aryavart bank": "BARB0ARYAVR",
  "uttar pradesh gramin bank": "PUNB0MBGB06",
};

const getDefaultIfscForBank = (bankName: string): string => {
  const normalized = (bankName || "").trim().toLowerCase();
  for (const [key, ifsc] of Object.entries(defaultBankIfscMap)) {
    if (normalized.includes(key) || key.includes(normalized)) {
      return ifsc;
    }
  }
  // Standard fallback pattern: First 4 uppercase letters followed by 0000001
  const cleanCode = bankName.replace(/[^A-Za-z]/g, "").slice(0, 4).toUpperCase();
  return cleanCode.length === 4 ? `${cleanCode}0000001` : "SBIN0000001";
};

const Dmt = () => {
  const navigate = useNavigate();

  /* =========================
     SCREEN
  ========================= */

  const [screen, setScreen] =
    useState<Screen>("transfer-details");

  /* =========================
     TRANSFER DETAILS
  ========================= */

  const [customerMobile, setCustomerMobile] = useState("");
  const [aadhaarNumber, setAadhaarNumber] = useState("");
  const mobileAutoFilledRef = useRef(false);
  const customerMobileRef = useRef("");
  const [mobileLookupStatus, setMobileLookupStatus] = useState<
    "idle" | "loading" | "found" | "not-found"
  >("idle");
  const [isFetchingCustomer, setIsFetchingCustomer] = useState(false);
  const [continueStatus, setContinueStatus] = useState<string>("");
  const [activeReferenceKey, setActiveReferenceKey] = useState<string>(() => {
    return sessionStorage.getItem("dmt_remitter_ref_key") || "";
  });
  const referenceKeyRef = useRef<string>(
    sessionStorage.getItem("dmt_remitter_ref_key") || ""
  );

  const saveReferenceKey = (key: string) => {
    if (key && typeof key === "string" && key.trim()) {
      const cleanKey = key.trim();
      referenceKeyRef.current = cleanKey;
      setActiveReferenceKey(cleanKey);
      sessionStorage.setItem("dmt_remitter_ref_key", cleanKey);
      console.log("[DMT] Stored active session referenceKey:", cleanKey);
    }
  };

  const [activeWadh, setActiveWadh] = useState<string>(() => {
    return sessionStorage.getItem("dmt_remitter_wadh") || "";
  });
  const wadhRef = useRef<string>(
    sessionStorage.getItem("dmt_remitter_wadh") || ""
  );

  const saveWadh = (wadh: string) => {
    if (wadh && typeof wadh === "string" && wadh.trim()) {
      const cleanWadh = wadh.trim();
      wadhRef.current = cleanWadh;
      setActiveWadh(cleanWadh);
      sessionStorage.setItem("dmt_remitter_wadh", cleanWadh);
      console.log("[DMT] Stored active session WADH:", cleanWadh);
    }
  };

  /* =========================
     OTP
  ========================= */

  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpTimer, setOtpTimer] = useState(30);
  const [isVerifyingOtp, setIsVerifyingOtp] =
    useState(false);

  /* =========================
     BENEFICIARIES
  ========================= */

  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);

  const [selectedBeneficiary, setSelectedBeneficiary] =
    useState<Beneficiary | null>(null);

  const fetchBeneficiariesList = async () => {
    try {
      const res = await fetchBeneficiariesApi({ mobile: customerMobile });
      if (res?.success || res?.status) {
        const rawData = res.data?.data || res.data;
        const list = Array.isArray(rawData?.beneficiary)
          ? rawData.beneficiary
          : Array.isArray(rawData?.beneficiaries)
            ? rawData.beneficiaries
            : Array.isArray(rawData)
              ? rawData
              : Array.isArray(res.data?.beneficiary)
                ? res.data.beneficiary
                : Array.isArray(res.data?.beneficiaries)
                  ? res.data.beneficiaries
                  : [];

        // Map to Beneficiary type
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const mapped = list.map((b: any) => {
          const beneId = b.beneficiaryId || b.bene_id || b.id || "";
          const beneName = b.bene_name || b.name || "Unknown";
          const bankVal = String(b.bank || b.bankname || b.bank_name || b.bankName || "Bank").trim();
          return {
            id: beneId,
            beneficiaryId: beneId,
            name: beneName,
            initials: getInitials(beneName),
            bank: bankVal,
            bankName: bankVal,
            accountNumber: b.account || b.account_number || b.accountNumber || "",
            ifsc: b.ifsc || "",
            mobile: b.beneficiaryMobile || b.mobile || customerMobile || "",
          };
        });
        setBeneficiaries(mapped);
      }
    } catch {
      console.error("Failed to fetch beneficiaries");
    }
  };

  /* =========================
     ADD BENEFICIARY
  ========================= */

  const [beneficiaryName, setBeneficiaryName] = useState("");
  const [beneficiaryMobile, setBeneficiaryMobile] = useState("");
  const [beneficiaryBank, setBeneficiaryBank] = useState<Bank | null>(null);
  const [beneficiaryIfsc, setBeneficiaryIfsc] = useState("");
  const [beneficiaryAccount, setBeneficiaryAccount] = useState("");
  const [verifyAccount, setVerifyAccount] = useState(false);
  const [isVerifyingAccount, setIsVerifyingAccount] = useState(false);
  const [accountVerified, setAccountVerified] = useState(false);

  /* Verify Beneficiary OTP State */
  const [pendingVerifyBeneficiary, setPendingVerifyBeneficiary] = useState<{
    outletid: string;
    referenceKey: string;
    beneficiaryId: string;
    remitterMobile: string;
    beneficiaryMobile?: string;
    name: string;
    accountNumber: string;
    bankName: string;
    ifsc: string;
  } | null>(null);
  const [beneficiaryVerifyOtp, setBeneficiaryVerifyOtp] = useState<string>("");
  const [isVerifyingBeneficiaryOtp, setIsVerifyingBeneficiaryOtp] = useState<boolean>(false);
  const [isAddingBeneficiary, setIsAddingBeneficiary] = useState<boolean>(false);

  /* Delete Beneficiary State */
  const [deletingBeneficiary, setDeletingBeneficiary] = useState<Beneficiary | null>(null);
  const [deleteOtp, setDeleteOtp] = useState<string>("");
  const [deleteReferenceKey, setDeleteReferenceKey] = useState<string>("");
  const [txnReferenceKey, setTxnReferenceKey] = useState<string>("");
  const txnReferenceKeyRef = useRef<string>("");
  const [isInitiatingDelete, setIsInitiatingDelete] = useState<boolean>(false);
  const [isVerifyingDeleteOtp, setIsVerifyingDeleteOtp] = useState<boolean>(false);
  const [showDeleteModal, setShowDeleteModal] = useState<boolean>(false);

  /* Remitter eKYC & Biometric State */
  const [isRemitterEkycDone, setIsRemitterEkycDone] = useState<boolean>(true);
  const [showDoKycModal, setShowDoKycModal] = useState<boolean>(false);
  const [isCapturingBiometric, setIsCapturingBiometric] = useState<boolean>(false);
  const [kycStep, setKycStep] = useState<string>("Ready to scan fingerprint.");
  const [kycError, setKycError] = useState<string>("");

  /* Biometric Device States (Matching AEPS) */
  const [availableDevices, setAvailableDevices] = useState<(ActiveDevice & {
    model?: string;
    serialNumber?: string;
    detailedInfo?: string;
  })[]>([]);
  const [selectedDevicePort, setSelectedDevicePort] = useState<number | null>(null);
  const [selectedDeviceName, setSelectedDeviceName] = useState<string>("Scanning...");
  const [isScanningDevices, setIsScanningDevices] = useState<boolean>(false);
  const [isDeviceDropdownOpen, setIsDeviceDropdownOpen] = useState<boolean>(false);

  const handleScanDevices = useCallback(async () => {
    setIsScanningDevices(true);
    setSelectedDeviceName("Scanning...");
    try {
      console.log("[DMT eKYC] Starting Biometric Device Scan...");
      const devices = await rdService.scanAllDevices();
      const enhancedDevices = await Promise.all(
        devices.map(async (device) => {
          try {
            const deviceInfoResponse = await getDeviceInfo(device.port);
            const deviceInfo = deviceInfoResponse.data;
            let enhancedName = device.name;
            let deviceModel = "";
            let serialNumber = "";
            if (typeof deviceInfo === "string") {
              const modelMatch = deviceInfo.match(/mi="([^"]+)"/i);
              if (modelMatch) {
                deviceModel = modelMatch[1];
                enhancedName = `${deviceModel}`;
              }
              const serialMatch = deviceInfo.match(/ci="([^"]+)"/i);
              if (serialMatch) {
                serialNumber = serialMatch[1];
              }
            }
            return {
              ...device,
              name: enhancedName || device.name,
              model: deviceModel,
              serialNumber: serialNumber,
              detailedInfo: deviceInfo,
            };
          } catch {
            return device;
          }
        })
      );

      setAvailableDevices(enhancedDevices);

      if (enhancedDevices.length > 0) {
        setSelectedDevicePort(enhancedDevices[0].port);
        setSelectedDeviceName(enhancedDevices[0].name);
        console.log(`[DMT eKYC] Found ${enhancedDevices.length} device(s), active:`, enhancedDevices[0].name);
      } else {
        setSelectedDevicePort(null);
        setSelectedDeviceName("No device found");
      }
    } catch (err) {
      console.error("[DMT eKYC] Device scan error:", err);
      setSelectedDevicePort(null);
      setSelectedDeviceName("Scan failed");
    } finally {
      setIsScanningDevices(false);
    }
  }, []);

  /* Dynamic Bank List from /api/v1/auth/banks (API only) */
  const [liveBanks, setLiveBanks] = useState<Bank[]>([]);
  const [isLoadingBanks, setIsLoadingBanks] = useState<boolean>(false);

  /* =========================
     SEND MONEY
  ========================= */

  const [sendAmount, setSendAmount] = useState("");

  const [transferMode, setTransferMode] = useState<
    "IMPS" | "NEFT"
  >("IMPS");

  const [isProcessingTransfer, setIsProcessingTransfer] =
    useState(false);

  /* Transaction OTP */
  const [transactionOtp, setTransactionOtp] = useState<string>("");
  const [isSendingTxnOtp, setIsSendingTxnOtp] = useState<boolean>(false);
  const [txnOtpTimer, setTxnOtpTimer] = useState<number>(0);
  const [showTxnOtpModal, setShowTxnOtpModal] = useState<boolean>(false);

  useEffect(() => {
    if (txnOtpTimer <= 0) return;

    const timer = setInterval(() => {
      setTxnOtpTimer((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [txnOtpTimer]);

  /* =========================
     SUCCESS
  ========================= */

  const [transactionId, setTransactionId] =
    useState("");

  /* =========================
     LIVE DATA
  ========================= */

  const [availableBalance, setAvailableBalance] = useState<number>(0);
  const [customerName, setCustomerName] = useState("VERIFIED SENDER");

  const fetchWallet = useCallback(async () => {
    try {
      const res = await getWalletBalanceApi();
      if (res?.data?.availableBalance !== undefined) {
        setAvailableBalance(res.data.availableBalance);
      } else if (res?.data?.balance !== undefined) {
        setAvailableBalance(res.data.balance);
      }
    } catch {
      // Fallback
    }
  }, []);

  const fetchAllBanks = useCallback(async () => {
    setIsLoadingBanks(true);
    try {
      const res = await getBanksApi({ page: 1, limit: 500 });
      const rawList = Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.data?.data)
          ? res.data.data
          : [];

      if (rawList.length > 0) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const mappedBanks: Bank[] = rawList.map((item: any) => {
          const bankName = String(item.name || item.bank_name || "Unknown Bank").trim();
          const ifscCode = item.ifsc || getDefaultIfscForBank(bankName);
          const bankCode = String(item.bank_id || item.iin || bankName).trim();
          return {
            name: bankName,
            code: bankCode,
            ifsc: ifscCode,
            bank_id: item.bank_id,
            iin: item.iin,
          };
        });

        // Sort alphabetically by name for a clean UI
        mappedBanks.sort((a, b) => a.name.localeCompare(b.name));
        setLiveBanks(mappedBanks);
        console.log(`[DMT] Successfully loaded ${mappedBanks.length} banks from /api/v1/auth/banks`);
      } else {
        setLiveBanks([]);
      }
    } catch (err) {
      console.error("[DMT] Failed to fetch bank list from API:", err);
      setLiveBanks([]);
    } finally {
      setIsLoadingBanks(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchWallet();
    fetchAllBanks();

  }, [fetchWallet, fetchAllBanks]);

  /* =========================
     HELPERS
  ========================= */

  const formatMobile = (value: string) => {
    return value.replace(/\D/g, "").slice(0, 10);
  };

  const formatAmount = (value: string) => {
    return value.replace(/\D/g, "");
  };

  const getInitials = (name: string) => {
    const parts = name.trim().split(/\s+/);

    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }

    return `${parts[0][0]}${parts[parts.length - 1][0]
      }`.toUpperCase();
  };

  /* =========================
     TOTAL PAYABLE CALCULATION
  ========================= */

  const numericSendAmount = Number(sendAmount) || 0;

  const totalPayable = numericSendAmount;

  /* =========================
     OTP TIMER
  ========================= */

  useEffect(() => {
    if (!otpSent || otpTimer <= 0) {
      return;
    }

    const timer = setInterval(() => {
      setOtpTimer((previous) => previous - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [otpSent, otpTimer]);

  /* =========================
     TRANSFER VALIDATION
  ========================= */

  const isTransferDetailsValid =
    customerMobile.length === 10 &&
    aadhaarNumber.length === 12;

  /* =========================
     TRANSFER INPUT
  ========================= */

  const handleCustomerMobileChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const nextMobile = formatMobile(event.target.value);
    mobileAutoFilledRef.current = false;
    customerMobileRef.current = nextMobile;
    setCustomerMobile(nextMobile);
    if (mobileLookupStatus === "found") {
      setMobileLookupStatus("idle");
    }
  };

  const handleAadhaarChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const nextAadhaar = event.target.value.replace(/\D/g, "").slice(0, 12);
    setAadhaarNumber(nextAadhaar);

    if (nextAadhaar.length !== 12) {
      setMobileLookupStatus("idle");
      if (mobileAutoFilledRef.current) {
        customerMobileRef.current = "";
        setCustomerMobile("");
        mobileAutoFilledRef.current = false;
      }
    }
  };

  useEffect(() => {
    customerMobileRef.current = customerMobile;
  }, [customerMobile]);

  useEffect(() => {
    if (aadhaarNumber.length !== 12) {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setMobileLookupStatus("loading");
      try {
        const response = await lookupDmtCustomerMobileApi(aadhaarNumber);
        if (cancelled) return;

        const fetchedMobile = String(response.data?.mobile || "")
          .replace(/\D/g, "")
          .slice(0, 10);

        if (response.data?.found && fetchedMobile.length === 10) {
          const typedMobile = customerMobileRef.current;
          if (!typedMobile || mobileAutoFilledRef.current) {
            customerMobileRef.current = fetchedMobile;
            setCustomerMobile(fetchedMobile);
            mobileAutoFilledRef.current = true;
          }
          setMobileLookupStatus("found");
          return;
        }

        if (mobileAutoFilledRef.current) {
          customerMobileRef.current = "";
          setCustomerMobile("");
          mobileAutoFilledRef.current = false;
        }
        setMobileLookupStatus("not-found");
      } catch (error) {
        if (cancelled) return;
        console.error("Failed to fetch DMT customer mobile:", error);
        setMobileLookupStatus("idle");
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [aadhaarNumber]);

  /* =========================
     CONTINUE
  ========================= */

  const handleContinue = async () => {
    if (!isTransferDetailsValid) {
      return;
    }

    setIsFetchingCustomer(true);
    setContinueStatus("Verifying remitter...");

    try {
      // Single unified call: backend checks remitter, and automatically registers internally if not found
      const res = await loginRemitterApi({
        mobile: customerMobile,
        aadhaar: aadhaarNumber,
      });

      const resData = res?.data;
      const msg = String(resData?.msg || res?.message || "").toLowerCase();

      // Check if backend detected new remitter and initiated registration
      const isNewRegistration =
        resData?.isNewRegistration ||
        msg.includes("otp sent") ||
        msg.includes("registration initiated") ||
        (resData?.referenceKey && !resData?.name && !resData?.remitterName);

      if (isNewRegistration) {
        // Capture dynamic session reference key and WADH (if present)
        const prompt = readEkycPrompt(res);
        const refKey =
          prompt.referenceKey ||
          resData?.referenceKey ||
          resData?.data?.referenceKey ||
          res?.referenceKey ||
          "";

        if (refKey) {
          saveReferenceKey(refKey);
        }
        if (prompt.pidOptionWadh) {
          saveWadh(prompt.pidOptionWadh);
        }

        showToast("info", res?.message || "New remitter detected. OTP sent to mobile number.");
        setOtp("");
        setOtpSent(true);
        setOtpTimer(30);
        setScreen("otp");
        return;
      }

      // Existing verified remitter -> Skip registration
      setIsRemitterEkycDone(true);
      showToast("success", res?.message || "Remitter verified successfully");
      const firstName = String(resData?.data?.firstName || "").trim();
      const lastName = String(resData?.data?.lastName || "").trim();
      const fullName = `${firstName} ${lastName}`.trim();
      setCustomerName(fullName || "VERIFIED SENDER");
      const nextRefKey = String(resData?.data?.referenceKey || "").trim();
      if (nextRefKey) {
        saveReferenceKey(nextRefKey);
      }
      await fetchBeneficiariesList();
      setScreen("customer-details");
    } catch (err: unknown) {
      showToast("error", err, "Failed to verify or register remitter");
    } finally {
      setIsFetchingCustomer(false);
      setContinueStatus("");
    }
  };

  /* =========================
     OTP INPUT
  ========================= */

  /* =========================
     VERIFY OTP
  ========================= */

  const handleVerifyOtp = async () => {
    if (otp.length !== 6) {
      return;
    }

    setIsVerifyingOtp(true);

    try {
      // Prioritize synchronous ref, fallback to state, fallback to sessionStorage
      const currentRefKey =
        referenceKeyRef.current ||
        activeReferenceKey ||
        sessionStorage.getItem("dmt_remitter_ref_key") ||
        "";

      console.log("[DMT] Verifying OTP with referenceKey:", currentRefKey);

      // Pass valid actual OTP and valid session referenceKey
      const res = await verifyRemitterOtpApi({
        mobile: customerMobile,
        otp: otp.trim(),
        referenceKey: currentRefKey,
      });

      if (res?.success || res?.status) {
        const prompt = readEkycPrompt(res);
        const nextKey =
          prompt.referenceKey ||
          res?.data?.referenceKey ||
          res?.referenceKey ||
          "";
        if (nextKey) {
          saveReferenceKey(nextKey);
        }
        if (prompt.pidOptionWadh) {
          saveWadh(prompt.pidOptionWadh);
        }

        const msg = String(res?.data?.msg || res?.message || "").toLowerCase();
        if (msg.includes("kyc")) {
          setIsRemitterEkycDone(false);
        } else {
          setIsRemitterEkycDone(true);
        }

        showToast("success", res?.message || "Remitter registered and verified successfully!");
        setCustomerName(res?.data?.name || res?.data?.remitterName || "VERIFIED SENDER");
        await fetchBeneficiariesList();
        setScreen("customer-details");
      } else {
        showToast("error", res?.message || "Invalid OTP. Please enter the correct OTP.");
      }
    } catch (err: unknown) {
      showToast("error", err, "Failed to verify OTP.");
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  /* =========================
     RESEND OTP
  ========================= */

  const handleResendOtp = async () => {
    if (otpTimer > 0) {
      return;
    }

    const currentRefKey =
      referenceKeyRef.current ||
      activeReferenceKey ||
      sessionStorage.getItem("dmt_remitter_ref_key") ||
      "";

    try {
      const regRes = await registerRemitterApi({
        mobile: customerMobile,
        aadhaar: aadhaarNumber,
        ...(currentRefKey ? { referenceKey: currentRefKey } : {}),
      });
      if (regRes?.success !== false) {
        const prompt = readEkycPrompt(regRes);
        const nextKey = prompt.referenceKey || regRes?.data?.referenceKey || currentRefKey;
        if (nextKey) {
          saveReferenceKey(nextKey);
        }
        if (prompt.pidOptionWadh) {
          saveWadh(prompt.pidOptionWadh);
        }
        showToast("success", regRes?.message || "OTP resent successfully!");
        setOtp("");
        setOtpTimer(30);
        setOtpSent(true);
      } else {
        showToast("error", regRes?.message || "Failed to resend OTP");
      }
    } catch (err: unknown) {
      showToast("error", err, "Failed to resend OTP");
    }
  };

  /* =========================
     BACK
  ========================= */

  const handleBack = () => {
    switch (screen) {
      case "transfer-details":
        navigate("/retailer");
        break;

      case "otp":
        setOtp("");
        setOtpSent(false);
        setScreen("transfer-details");
        break;

      case "customer-details":
        setScreen("otp");
        break;

      case "add-beneficiary":
        resetBeneficiaryForm();
        setScreen("customer-details");
        break;

      case "verify-beneficiary":
        setScreen("add-beneficiary");
        break;

      case "send-money":
        setSendAmount("");
        setScreen("customer-details");
        break;

      case "success":
        setScreen("send-money");
        break;
    }
  };

  /* =========================
     RESET BENEFICIARY
  ========================= */

  const resetBeneficiaryForm = () => {
    setBeneficiaryName("");
    setBeneficiaryMobile("");
    setBeneficiaryBank(null);
    setBeneficiaryIfsc("");
    setBeneficiaryAccount("");
    setVerifyAccount(false);
    setIsVerifyingAccount(false);
    setAccountVerified(false);
    setPendingVerifyBeneficiary(null);
    setBeneficiaryVerifyOtp("");
    setIsAddingBeneficiary(false);
  };

  /* =========================
     OPEN ADD BENEFICIARY
  ========================= */

  const handleOpenAddBeneficiary = () => {
    resetBeneficiaryForm();
    setScreen("add-beneficiary");
  };

  /* =========================
     ACCOUNT VERIFICATION
  ========================= */

  const canVerifyAccount =
    beneficiaryName.trim().length > 0 &&
    beneficiaryBank !== null &&
    beneficiaryIfsc.trim().length === 11 &&
    beneficiaryAccount.length >= 8;

  const handleVerifyAccountChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const checked = event.target.checked;

    if (!checked) {
      setVerifyAccount(false);
      setAccountVerified(false);
      return;
    }

    if (!canVerifyAccount) {
      return;
    }

    setVerifyAccount(true);
    setAccountVerified(false);
    setIsVerifyingAccount(true);

    try {
      // Obtain geolocation (fallback gracefully if blocked)
      const coords = await getGeolocationCoordinates();

      // Generate random unique client transaction ID
      const clientTxnId = `TXN_${Date.now()}_${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
      const effectiveIfsc = (beneficiaryIfsc || beneficiaryBank?.ifsc || "").toUpperCase();

      const res = await verifyAccountApi({
        txnid: clientTxnId,
        accountNumber: beneficiaryAccount.trim(),
        bankIfsc: effectiveIfsc,
        latitude: coords.latitude,
        longitude: coords.longitude,
      });

      if (res?.success || res?.status) {
        showToast("success", res?.message || "Account verified successfully!");
        setAccountVerified(true);
        const beneName = res?.data?.bene_name || res?.data?.data?.bene_name || res?.data?.beneficiaryName || res?.data?.name;
        if (beneName) {
          setBeneficiaryName(beneName); // Auto-fill fetched verified name
        }
      } else {
        setVerifyAccount(false);
        showToast("error", res?.message || "Account verification failed");
      }
    } catch (err: unknown) {
      setVerifyAccount(false);
      showToast("error", err, "Failed to verify account");
    } finally {
      setIsVerifyingAccount(false);
    }
  };

  /* =========================
     ADD BENEFICIARY
  ========================= */

  const canAddBeneficiary =
    beneficiaryName.trim().length > 0 &&
    /^[6-9]\d{9}$/.test(beneficiaryMobile.trim()) &&
    beneficiaryBank !== null &&
    beneficiaryIfsc.trim().length === 11 &&
    beneficiaryAccount.length >= 8 &&
    (!verifyAccount || accountVerified); // Verification is optional but if checked it must pass

  const handleAddBeneficiary = async () => {
    if (!canAddBeneficiary || !beneficiaryBank) {
      return;
    }

    if (!/^[6-9]\d{9}$/.test(beneficiaryMobile.trim())) {
      showToast("error", "Please enter a valid 10-digit mobile number for beneficiary");
      return;
    }

    setIsAddingBeneficiary(true);
    try {
      const effectiveIfsc = (beneficiaryIfsc || beneficiaryBank.ifsc).toUpperCase();
      const storedUser = getAuthUser();
      const effectiveOutletId = String(storedUser?.outletId || storedUser?.AepsEkyc?.outletId || "748399");
      const effectiveBankId = String(beneficiaryBank.bank_id || beneficiaryBank.code || "");

      const payload = {
        bankId: effectiveBankId,
        outletid: effectiveOutletId,
        name: beneficiaryName.trim(),
        ifsc: effectiveIfsc,
        accountNumber: beneficiaryAccount.trim(),
        beneficiaryMobile: beneficiaryMobile.trim(),
        remitterMobile: customerMobile.trim(),
      };
      const res = await addBeneficiaryApi(payload);
      if (res?.success || res?.status) {
        const beneId = String(res?.data?.beneficiaryId || res?.beneficiaryId || "");
        const refKey = String(res?.data?.referenceKey || res?.referenceKey || "");

        setPendingVerifyBeneficiary({
          outletid: effectiveOutletId,
          referenceKey: refKey,
          beneficiaryId: beneId,
          remitterMobile: customerMobile.trim(),
          beneficiaryMobile: beneficiaryMobile.trim(),
          name: beneficiaryName.trim(),
          accountNumber: beneficiaryAccount.trim(),
          bankName: beneficiaryBank.name,
          ifsc: effectiveIfsc,
        });
        setBeneficiaryVerifyOtp("");
        showToast("success", res?.data?.msg || res?.message || "OTP sent to verify beneficiary");
        setScreen("verify-beneficiary");
      } else {
        showToast("error", res?.message || "Failed to add beneficiary");
      }
    } catch (err: unknown) {
      showToast("error", err, "Failed to add beneficiary");
    } finally {
      setIsAddingBeneficiary(false);
    }
  };

  /* =========================
     VERIFY BENEFICIARY (OTP)
  ========================= */

  const handleVerifyBeneficiaryOtp = async () => {
    if (!pendingVerifyBeneficiary || beneficiaryVerifyOtp.length !== 6) {
      showToast("error", "Please enter a valid 6-digit OTP");
      return;
    }

    setIsVerifyingBeneficiaryOtp(true);
    try {
      const payload: VerifyBeneficiaryPayload = {
        outletid: pendingVerifyBeneficiary.outletid,
        referenceKey: pendingVerifyBeneficiary.referenceKey,
        beneficiaryId: pendingVerifyBeneficiary.beneficiaryId,
        otp: beneficiaryVerifyOtp.trim(),
        remitterMobile: pendingVerifyBeneficiary.remitterMobile,
      };

      const res = await verifyBeneficiaryApi(payload);
      if (res?.success || res?.status) {
        showToast("success", res?.message || "Beneficiary verified and added successfully!");
        await fetchBeneficiariesList();
        resetBeneficiaryForm();
        setScreen("customer-details");
      } else {
        showToast("error", res?.message || "Failed to verify beneficiary OTP");
      }
    } catch (err: unknown) {
      showToast("error", err, "Failed to verify beneficiary OTP");
    } finally {
      setIsVerifyingBeneficiaryOtp(false);
    }
  };

  /* =========================
     DELETE BENEFICIARY
  ========================= */

  const handleInitiateDeleteBeneficiary = async (beneficiary: Beneficiary) => {
    const targetBeneficiaryId = beneficiary.beneficiaryId || beneficiary.id;
    if (!targetBeneficiaryId) {
      showToast("error", "Beneficiary ID (beneficiaryId) is missing");
      return;
    }

    setDeletingBeneficiary(beneficiary);
    setDeleteOtp("");
    setDeleteReferenceKey("");
    setIsInitiatingDelete(true);

    try {
      const storedUser = getAuthUser();
      const effectiveOutletId = String(storedUser?.outletId || storedUser?.AepsEkyc?.outletId || "748399");

      const res = await deleteBeneficiaryApi({
        beneficiaryId: targetBeneficiaryId,
        outletid: effectiveOutletId,
        remitterMobile: customerMobile.trim(),
      });

      if (res?.success !== false && res?.status !== "FAILED") {
        const receivedRefKey =
          res?.data?.referenceKey ||
          res?.referenceKey ||
          res?.data?.data?.referenceKey ||
          res?.data?.refKey ||
          res?.refKey ||
          "";
        if (receivedRefKey) {
          setDeleteReferenceKey(receivedRefKey);
        }
        showToast("info", res?.message || res?.msg || "OTP sent to customer mobile to confirm beneficiary deletion.");
        setShowDeleteModal(true);
      } else {
        showToast("error", res?.message || res?.msg || "Failed to initiate beneficiary deletion");
      }
    } catch (err: unknown) {
      showToast("error", err, "Failed to initiate beneficiary deletion");
    } finally {
      setIsInitiatingDelete(false);
    }
  };

  const handleConfirmDeleteBeneficiary = async () => {
    const targetBeneficiaryId = deletingBeneficiary?.beneficiaryId || deletingBeneficiary?.id;
    if (!deletingBeneficiary || !targetBeneficiaryId || deleteOtp.length !== 6) {
      showToast("error", "Please enter the 6-digit OTP");
      return;
    }

    setIsVerifyingDeleteOtp(true);

    try {
      const storedUser = getAuthUser();
      const effectiveOutletId = String(storedUser?.outletId || storedUser?.AepsEkyc?.outletId || "748399");
      const currentRefKey =
        deleteReferenceKey ||
        activeReferenceKey ||
        referenceKeyRef.current ||
        sessionStorage.getItem("dmt_remitter_ref_key") ||
        "";

      const res = await verifyDeleteBeneficiaryOtpApi({
        beneficiaryId: targetBeneficiaryId,
        outletid: effectiveOutletId,
        remitterMobile: customerMobile.trim(),
        referenceKey: currentRefKey,
        otp: deleteOtp.trim(),
      });

      if (res?.success || res?.status === "SUCCESS" || res?.status === true) {
        showToast("success", res?.message || res?.msg || "Beneficiary deleted successfully!");
        setShowDeleteModal(false);
        setDeletingBeneficiary(null);
        setDeleteOtp("");
        setDeleteReferenceKey("");
        await fetchBeneficiariesList();
      } else {
        showToast("error", res?.message || res?.msg || "Failed to verify delete OTP");
      }
    } catch (err: unknown) {
      showToast("error", err, "Failed to delete beneficiary");
    } finally {
      setIsVerifyingDeleteOtp(false);
    }
  };

  /* =========================
     REMITTER BIOMETRIC EKYC
  ========================= */

  const handleCaptureBiometricAndDoKyc = async () => {
    setKycError("");

    const targetPort = selectedDevicePort || (availableDevices.length > 0 ? availableDevices[0].port : null);

    if (!targetPort) {
      const errorMsg = "Please connect a biometric device and click Scan.";
      setKycError(errorMsg);
      showToast("error", errorMsg);
      return;
    }

    setIsCapturingBiometric(true);
    setKycStep(`Initializing ${selectedDeviceName}...`);

    try {
      // 1. Capture fingerprint from RD service using session WADH (matching Dashboard eKYC & AEPS)
      setKycStep(`Please place finger on ${selectedDeviceName} scanner...`);
      // Standard PaySprint Bank Pipe WADH hash (Bank 6 / AEPS / eKYC standard)
      const PAYSPRINT_BANK6_WADH = "E0jzJ/P8UopUHAieZn8CKqS4WPMi5ZSYXgfnlfkWjrc=";
      const currentWadh =
        wadhRef.current ||
        activeWadh ||
        sessionStorage.getItem("dmt_remitter_wadh") ||
        PAYSPRINT_BANK6_WADH;
      console.log(`[DMT] Capturing fingerprint on port ${targetPort} with WADH:`, currentWadh);

      // Try primary capture using selected port via rdService (with fType="2" and dynamic capturePath)
      let rawCaptureXml: string | null = null;
      const activeDevice = availableDevices.find((d) => d.port === targetPort);
      const captureResult = await rdService.captureFingerprint(targetPort, {
        wadh: currentWadh,
        fType: "2", // ISO 19794-2 standard card format required by bank provider
        capturePath: activeDevice?.capturePath || "/rd/capture",
      });

      if (captureResult.success && captureResult.data) {
        rawCaptureXml = captureResult.data;
      } else {
        // Fallback to mfs110Service if device was Mantra or proxy configured
        console.warn("[DMT] rdService capture returned issue, attempting mfs110Service fallback...", captureResult.message);
        const mfsCapture = await mfs110Service.capture(currentWadh, "", "2");
        if (mfsCapture.success && mfsCapture.data) {
          rawCaptureXml = mfsCapture.data;
        } else {
          const errorMsg = captureResult.message || mfsCapture.message || "Fingerprint capture failed. Please check device connection.";
          setKycError(errorMsg);
          setKycStep("Capture failed.");
          showToast("error", errorMsg);
          return;
        }
      }

      setKycStep("Fingerprint captured. Parsing biometric data...");
      console.log("[DMT] Raw biometric capture data parsed successfully");

      // 2. Parse PID XML using reusable extractBiometricData utility
      const biometricData = extractBiometricData(rawCaptureXml);

      if (biometricData.errCode && biometricData.errCode !== "0") {
        const errorMsg = `Device error (${biometricData.errCode}): ${biometricData.errInfo || "Failed to capture fingerprint"}`;
        setKycError(errorMsg);
        setKycStep("Device error.");
        showToast("error", errorMsg);
        return;
      }

      const qScore = parseInt(biometricData.qScore || "0", 10);
      if (qScore > 0 && qScore < 40) {
        showToast("warning", `Fingerprint quality is low (${qScore}%). If eKYC fails, please reposition finger firmly.`);
      }

      // 3. Geolocation
      setKycStep("Acquiring location coordinates...");
      const coords = await getGeolocationCoordinates();

      // 4. Generate unique txnid
      const clientTxnId = generateClientTxnId("EKYC");
      const currentRefKey =
        referenceKeyRef.current ||
        activeReferenceKey ||
        sessionStorage.getItem("dmt_remitter_ref_key") ||
        "";

      setKycStep("Submitting remitter eKYC to bank provider...");

      const storedUser = getAuthUser();
      const effectiveOutletId = String(storedUser?.outletId || storedUser?.AepsEkyc?.outletId || "620409");

      // 5. Call remitterEkycApi
      const res = await remitterEkycApi({
        mobile: customerMobile,
        outletid: effectiveOutletId,
        referenceKey: currentRefKey,
        latitude: coords.latitude,
        longitude: coords.longitude,
        txnid: clientTxnId,
        ci: biometricData.ci,
        hmac: biometricData.hmac,
        Piddata: biometricData.Piddata,
        ts: biometricData.ts,
        dpId: biometricData.dpId,
        dc: biometricData.dc,
        mi: biometricData.mi,
        mc: biometricData.mc,
        rdsVer: biometricData.rdsVer,
        rdsId: biometricData.rdsId,
        sessionKey: biometricData.sessionKey,
        srno: biometricData.srno,
      });

      const isSuccessMsg = (msg: unknown) =>
        typeof msg === "string" && /successful|success/i.test(msg);

      if (
        res?.success ||
        res?.status === "SUCCESS" ||
        res?.status === true ||
        isSuccessMsg(res?.message) ||
        isSuccessMsg(res?.data?.msg) ||
        isSuccessMsg(res?.msg)
      ) {
        showToast("success", res?.message || res?.data?.msg || res?.msg || "Remitter eKYC completed successfully!");
        setIsRemitterEkycDone(true);
        setShowDoKycModal(false);
        setKycError("");
      } else {
        const errorMsg = res?.message || res?.data?.msg || res?.msg || "eKYC verification failed";
        setKycError(errorMsg);
        showToast("error", errorMsg);
      }
    } catch (err: unknown) {
      const errorMsg = getApiErrorMessage(err, "Failed to perform remitter eKYC");
      if (/successful|success/i.test(errorMsg)) {
        showToast("success", errorMsg);
        setIsRemitterEkycDone(true);
        setShowDoKycModal(false);
        setKycError("");
      } else {
        setKycError(errorMsg);
        showToast("error", errorMsg);
      }
    } finally {
      setIsCapturingBiometric(false);
    }
  };

  /* =========================
     SEND TO BENEFICIARY
  ========================= */

  const handleSendToBeneficiary = (
    beneficiary: Beneficiary
  ) => {
    /*
     * IMPORTANT:
     *
     * Clicking SEND now opens the
     * Send Money Transfer screen.
     */

    setSelectedBeneficiary(beneficiary);

    setSendAmount("");

    setTransferMode("IMPS");

    setTransactionOtp("");
    setTxnOtpTimer(0);
    setTxnReferenceKey("");
    txnReferenceKeyRef.current = "";
    setShowTxnOtpModal(false);

    setScreen("send-money");
  };

  /* =========================
     SEND MONEY VALIDATION & OTP
  ========================= */

  const handleSendTransactionOtp = async () => {
    if (!customerMobile || numericSendAmount <= 0) {
      showToast("error", "Please enter a valid transfer amount.");
      return;
    }

    const targetBeneId = selectedBeneficiary?.beneficiaryId || selectedBeneficiary?.id;
    if (!targetBeneId) {
      showToast("error", "Beneficiary is required");
      return;
    }

    const storedUser = getAuthUser();
    const effectiveOutletId = String(storedUser?.outletId || storedUser?.AepsEkyc?.outletId || "748399");
    const effectiveRefKey =
      activeReferenceKey ||
      referenceKeyRef.current ||
      sessionStorage.getItem("dmt_remitter_ref_key") ||
      storedUser?.referenceKey ||
      "";

    setIsSendingTxnOtp(true);

    try {
      const res = await generateTransactionOtpApi({
        referenceKey: effectiveRefKey,
        amount: numericSendAmount,
        beneficiaryId: targetBeneId,
        outletid: effectiveOutletId,
        remitterMobile: customerMobile.trim(),
      });

      if (res?.success !== false && res?.status !== "FAILED") {
        const returnedRefKey = res?.data?.referenceKey;
        if (returnedRefKey && typeof returnedRefKey === "string") {
          setTxnReferenceKey(returnedRefKey.trim());
          txnReferenceKeyRef.current = returnedRefKey.trim();
        }
        showToast("success", res?.message || res?.msg || "Transaction OTP sent to customer mobile successfully.");
        setTxnOtpTimer(60);
        setShowTxnOtpModal(true);
      } else {
        showToast("error", res?.message || res?.msg || "Failed to generate transaction OTP");
      }
    } catch (err: unknown) {
      showToast("error", err, "Failed to send transaction OTP");
    } finally {
      setIsSendingTxnOtp(false);
    }
  };

  const canTransfer =
    numericSendAmount > 0 &&
    numericSendAmount <= availableBalance;

  /* =========================
     INITIATE TRANSFER (SEND OTP)
  ========================= */

  const handleInitiateTransfer = async () => {
    if (!selectedBeneficiary) {
      showToast("error", "Please select a beneficiary.");
      return;
    }

    if (numericSendAmount <= 0) {
      showToast("error", "Please enter a valid transfer amount.");
      return;
    }

    if (numericSendAmount > availableBalance) {
      showToast("error", "Amount cannot exceed available wallet balance.");
      return;
    }

    setTransactionOtp("");
    await handleSendTransactionOtp();
  };

  /* =========================
     CONFIRM TRANSFER WITH OTP
  ========================= */

  const handleConfirmTransferWithOtp = async () => {
    if (!selectedBeneficiary) {
      return;
    }

    if (!transactionOtp.trim() || transactionOtp.trim().length < 4) {
      showToast("error", "Please enter a valid OTP (at least 4 digits).");
      return;
    }

    setIsProcessingTransfer(true);

    try {
      const storedUser = getAuthUser();
      const effectiveOutletId = String(storedUser?.outletId || storedUser?.AepsEkyc?.outletId || "748399");
      const effectiveRefKey =
        txnReferenceKeyRef.current ||
        txnReferenceKey ||
        activeReferenceKey ||
        referenceKeyRef.current ||
        sessionStorage.getItem("dmt_remitter_ref_key") ||
        storedUser?.referenceKey ||
        "";

      const coords = await getGeolocationCoordinates();

      const clientTxnId = generateClientTxnId("DMT");

      const payload = {
        latitude: coords.latitude,
        longitude: coords.longitude,
        txnid: clientTxnId,
        amount: numericSendAmount,
        mode: transferMode,
        ifsc: selectedBeneficiary.ifsc.trim(),
        referenceKey: effectiveRefKey,
        account: selectedBeneficiary.accountNumber.trim(),
        remitterMobile: customerMobile.trim(),
        outletid: effectiveOutletId,
        otp: transactionOtp.trim(),
      };

      const res = await executeTransactionApi(payload);

      const isSuccess = res?.success !== false && res?.status !== false && res?.status !== "FAILED";

      if (!isSuccess) {
        showToast("error", res?.message || res?.msg || "Transfer failed");
        return;
      }

      const txnId = res?.data?.txnid || res?.data?.reference_id || clientTxnId;
      setTransactionId(txnId);
      setShowTxnOtpModal(false);
      setTransactionOtp("");
      fetchWallet();
      setScreen("success");
      showToast("success", "Transfer completed successfully!");
    } catch (err: unknown) {
      showToast("error", err, "Failed to execute DMT transfer");
    } finally {
      setIsProcessingTransfer(false);
    }
  };

  /* =========================
     NEW TRANSACTION
  ========================= */

  const handleAnotherTransaction = () => {
    setCustomerMobile("");
    setSendAmount("");
    setOtp("");
    setOtpSent(false);
    setOtpTimer(30);

    setTransactionOtp("");
    setTxnOtpTimer(0);
    setTxnReferenceKey("");
    txnReferenceKeyRef.current = "";
    setShowTxnOtpModal(false);

    setSelectedBeneficiary(null);

    setSendAmount("");
    setTransferMode("IMPS");

    setTransactionId("");

    setScreen("transfer-details");
  };

  /* =========================
     PAGE HEADER
  ========================= */

  const PageHeader = ({
    title,
  }: {
    title: string;
  }) => {
    return (
      <div className="hp-page-head mx-auto w-full">
        <button
          type="button"
          onClick={handleBack}
          className="hp-back"
          aria-label="Go back"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
            Money transfer
          </p>
          <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
            {title}
          </h1>
        </div>
      </div>
    );
  };

  /* =========================
     TRANSFER DETAILS SCREEN
  ========================= */

  const renderTransferDetails = () => {
    return (
      <div className="">
        <main className="mt-4">
          <div className="mx-auto w-full space-y-4">
            <section className="min-h-[126px] overflow-hidden rounded-[16px] border border-[#f4d6dc] bg-white p-4 text-[#172033] shadow-[0_12px_28px_-18px_rgba(15,23,42,0.14)] sm:p-5">
              <div className="flex h-full flex-col gap-3 md:flex-row md:items-center md:gap-4">
                <div className="flex min-w-0 items-center gap-4 md:w-[29%] md:shrink-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#fdebed]">
                    <Send className="h-5 w-5 text-[#7c3aed]" />
                  </div>

                  <div className="min-w-0">
                    <h1 className="text-lg font-bold text-[#172033] sm:text-xl">
                      DMT
                    </h1>

                    <p className="mt-0.5 text-[11px] leading-4 text-[#555b67] sm:text-xs">
                      Send money securely to any bank account
                    </p>
                  </div>
                </div>

                <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div className="rounded-xl bg-[#fff0f2] p-2.5 sm:p-3">
                    <Wallet className="h-5 w-5 text-[#7c3aed]" />

                    <p className="mt-1 text-[10px] text-[#a65360] sm:text-[11px]">
                      Available Balance
                    </p>

                    <p className="mt-0.5 text-base font-bold text-[#172033] sm:text-lg">
                      ₹{availableBalance.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#fff0f2] p-2.5 sm:p-3">
                    <Send className="h-5 w-5 text-[#7c3aed]" />

                    <p className="mt-1 text-[10px] text-[#a65360] sm:text-[11px]">
                      Transfer Type
                    </p>

                    <p className="mt-0.5 text-base font-bold text-[#172033] sm:text-lg">
                      IMPS / NEFT
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#fff0f2] p-2.5 sm:p-3">
                    <ShieldCheck className="h-5 w-5 text-[#7c3aed]" />

                    <p className="mt-1 text-[10px] text-[#a65360] sm:text-[11px]">
                      Security
                    </p>

                    <p className="mt-0.5 text-base font-bold text-[#172033] sm:text-lg">
                      OTP Protected
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <section className="hp-card mt-4 rounded-[16px] p-4 sm:p-5">
              <h2 className="text-base font-bold text-slate-900">
                Transfer Details
              </h2>

              <p className="mt-1.5 text-sm text-[#50627d]">
                Enter the customer's mobile number and
                transfer amount.
              </p>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {/* Mobile */}
                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#183153]">
                    Customer Mobile Number
                  </label>

                  <div className="flex min-h-[48px] items-center gap-3 rounded-xl border border-slate-200 px-3.5 focus-within:border-[#172033] focus-within:ring-2 focus-within:ring-[#172033]/10">
                    <Phone className="h-5 w-5 text-[#9aa5b5]" />

                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={10}
                      value={customerMobile}
                      onChange={
                        handleCustomerMobileChange
                      }
                      placeholder="Enter 10-digit mobile number"
                      className="w-full bg-transparent text-base outline-none"
                    />
                    {mobileLookupStatus === "loading" && (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#7c3aed]" />
                    )}
                  </div>

                  {customerMobile.length > 0 &&
                    customerMobile.length !== 10 && (
                      <p className="mt-2 text-sm text-purple-500">
                        Enter a valid 10-digit mobile number.
                      </p>
                    )}
                  {mobileLookupStatus === "loading" && (
                    <p className="mt-2 text-sm text-slate-500">
                      Looking up the mobile linked with this Aadhaar...
                    </p>
                  )}
                  {mobileLookupStatus === "found" && (
                    <p className="mt-2 text-sm text-emerald-600">
                      Mobile filled from this remitter's saved record. You can edit it.
                    </p>
                  )}
                  {mobileLookupStatus === "not-found" &&
                    customerMobile.length === 0 && (
                      <p className="mt-2 text-sm text-slate-500">
                        No saved mobile found for this Aadhaar. Enter the customer's mobile.
                      </p>
                    )}
                </div>

                {/* Aadhaar */}
                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#183153]">
                    Remitter Aadhaar Number
                  </label>

                  <div className="flex min-h-[48px] items-center gap-3 rounded-xl border border-slate-200 px-3.5 focus-within:border-[#172033] focus-within:ring-2 focus-within:ring-[#172033]/10">
                    <Fingerprint className="h-5 w-5 text-[#9aa5b5]" />

                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={12}
                      value={aadhaarNumber}
                      onChange={handleAadhaarChange}
                      placeholder="Enter 12-digit Aadhaar number"
                      className="w-full bg-transparent text-base outline-none"
                    />
                  </div>

                  {aadhaarNumber.length > 0 &&
                    aadhaarNumber.length !== 12 && (
                      <p className="mt-2 text-sm text-purple-500">
                        Enter a valid 12-digit Aadhaar number.
                      </p>
                    )}
                </div>
              </div>

              <div className="mt-4 flex items-start gap-3 rounded-xl bg-[#f3f4f6] p-3.5">
                <LockKeyhole className="h-5 w-5 shrink-0 text-[#172033]" />

                <div>
                  <h3 className="font-semibold text-[#183153]">
                    Secure Money Transfer
                  </h3>

                  <p className="mt-1 text-xs text-[#50627d]">
                    If the remitter is not registered, they will be registered using their Aadhaar and Mobile number.
                  </p>
                </div>
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={handleContinue}
                  disabled={!isTransferDetailsValid || isFetchingCustomer}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#7c3aed] px-5 text-sm font-bold text-white transition hover:bg-[#c90026] disabled:cursor-not-allowed disabled:bg-[#b8bec9] sm:w-auto w-full"
                >
                  {isFetchingCustomer ? (
                    <>
                      <RefreshCw className="h-5 w-5 animate-spin" />
                      <span>{continueStatus || "Verifying..."}</span>
                    </>
                  ) : (
                    <>Continue <ArrowRight className="h-5 w-5" /></>
                  )}
                </button>
              </div>
            </section>
          </div>
        </main>
      </div>
    );
  };

  /* =========================
     OTP SCREEN
  ========================= */

  const renderOtpVerification = () => {
    return (
      <div className="">
        <PageHeader title="OTP Verification" />

        <main className="mx-auto mt-3 flex flex-col items-center py-4 text-center sm:py-6">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#eef1f5]">
            <MessageSquare className="h-9 w-9 fill-[#172033] text-[#172033]" />
          </div>

          <h2 className="mt-5 text-xl font-bold text-[#172033] sm:text-2xl">
            Enter Verification Code
          </h2>

          <p className="mt-2 text-sm text-[#555b67] sm:text-base">
            OTP has been sent to{" "}
            <span className="font-medium">
              +91 {customerMobile}
            </span>
          </p>

          <div className="mt-5 w-full max-w-sm">
            <OtpInput
              value={otp}
              onChange={(value) => {
                setOtp(value);
              }}
              length={6}
              disabled={isVerifyingOtp}
            />
          </div>

          <div className="mt-6 text-base text-[#555b67]">
            {otpTimer > 0 ? (
              <>
                Resend OTP in{" "}
                <span className="font-bold text-[#172033]">
                  00:{String(otpTimer).padStart(2, "0")}
                </span>
              </>
            ) : (
              <button
                type="button"
                onClick={handleResendOtp}
                className="font-semibold text-[#172033]"
              >
                Resend OTP
              </button>
            )}
          </div>

          <p className="mt-4 text-xs text-slate-400">
            Please enter the 6-digit OTP sent to the customer's mobile number.
          </p>

          <button
            type="button"
            onClick={handleVerifyOtp}
            disabled={
              otp.length !== 6 ||
              isVerifyingOtp
            }
            className="mt-10 flex min-h-[52px] w-full max-w-[560px] items-center justify-center rounded-xl bg-[#7c3aed] text-base font-bold text-white transition hover:bg-[#c90026] disabled:cursor-not-allowed disabled:bg-[#b8bec9]"
          >
            {isVerifyingOtp
              ? "VERIFYING..."
              : "VERIFY OTP"}
          </button>
        </main>
      </div>
    );
  };

  /* =========================
     ADD BENEFICIARY
  ========================= */

  const renderAddBeneficiary = () => {
    return (
      <div className="">
        <main className="mx-auto mt-4 max-w-[760px]">
          <section className="rounded-[16px] border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={handleBack}
                className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-slate-100"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>

              <div>
                <h2 className="text-base font-bold text-slate-900 sm:text-2xl">
                  Add Beneficiary
                </h2>

                <p className="mt-1 text-xs text-[#50627d]">
                  Enter the beneficiary bank account details.
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {/* Name */}
              <div>
                <label className="mb-2 block font-semibold text-[#183153]">
                  Beneficiary Name
                </label>

                <input
                  type="text"
                  value={beneficiaryName}
                  onChange={(event) => {
                    setBeneficiaryName(
                      event.target.value
                    );
                    setVerifyAccount(false);
                    setAccountVerified(false);
                  }}
                  placeholder="Enter beneficiary name"
                  className="h-12 w-full rounded-xl border border-slate-200 px-4 outline-none focus:border-[#172033]"
                />
              </div>

              {/* Beneficiary Mobile */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label className="block font-semibold text-[#183153]">
                    Beneficiary Mobile Number
                  </label>
                  <span className="text-[11px] text-slate-400">10 digits</span>
                </div>

                <div className="flex h-12 items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 focus-within:border-[#172033]">
                  <Phone className="h-5 w-5 text-[#9aa5b5]" />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    value={beneficiaryMobile}
                    onChange={(event) => {
                      setBeneficiaryMobile(formatMobile(event.target.value));
                    }}
                    placeholder="Enter 10-digit mobile number"
                    className="w-full bg-transparent text-base outline-none"
                  />
                </div>

                {beneficiaryMobile.length > 0 &&
                  (!/^[6-9]/.test(beneficiaryMobile) || beneficiaryMobile.length !== 10) && (
                    <p className="mt-1 text-xs text-purple-600">
                      Enter a valid 10-digit Indian mobile number.
                    </p>
                  )}
              </div>

              {/* Bank */}
              <div>
                <label className="mb-2 block font-semibold text-[#183153]">
                  Bank Name {isLoadingBanks && <span className="text-xs text-slate-400 font-normal">(Loading banks...)</span>}
                </label>

                <select
                  value={beneficiaryBank?.code || ""}
                  disabled={isLoadingBanks || liveBanks.length === 0}
                  onChange={(event) => {
                    const selectedCode = event.target.value;
                    const bank =
                      liveBanks.find((item) => item.code === selectedCode) || null;

                    setBeneficiaryBank(bank);
                    if (bank) {
                      setBeneficiaryIfsc(bank.ifsc);
                    } else {
                      setBeneficiaryIfsc("");
                    }
                    setVerifyAccount(false);
                    setAccountVerified(false);
                  }}
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none focus:border-[#172033]"
                >
                  <option value="">
                    {isLoadingBanks
                      ? "Loading bank list..."
                      : liveBanks.length === 0
                        ? "No banks available"
                        : "Select Bank"}
                  </option>

                  {liveBanks.map((bank) => (
                    <option
                      key={bank.code}
                      value={bank.code}
                    >
                      {bank.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Account */}
              <div>
                <label className="mb-2 block font-semibold text-[#183153]">
                  Account Number
                </label>

                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={20}
                  value={beneficiaryAccount}
                  onChange={(event) => {
                    setBeneficiaryAccount(
                      event.target.value.replace(
                        /\D/g,
                        ""
                      )
                    );

                    setVerifyAccount(false);
                    setAccountVerified(false);
                  }}
                  placeholder="Enter account number"
                  className="h-12 w-full rounded-xl border border-slate-200 px-4 outline-none focus:border-[#172033]"
                />
              </div>

              {/* IFSC */}
              <div className="md:col-span-2">
                <div className="mb-2 flex items-center justify-between">
                  <label className="block font-semibold text-[#183153]">
                    IFSC Code
                  </label>
                  <span className="text-[11px] text-slate-400">11 characters</span>
                </div>

                <input
                  type="text"
                  maxLength={11}
                  value={beneficiaryIfsc}
                  onChange={(event) => {
                    const val = event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11);
                    setBeneficiaryIfsc(val);
                    setVerifyAccount(false);
                    setAccountVerified(false);
                  }}
                  placeholder="e.g. SBIN0001234"
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 uppercase outline-none focus:border-[#172033]"
                />
              </div>
            </div>

            {/* Verify */}
            <div className="mt-4 rounded-xl border border-[#e1e4e9] bg-[#f5f6f8] p-4">
              <label
                className={`flex items-start gap-4 ${canVerifyAccount
                  ? "cursor-pointer"
                  : "cursor-not-allowed"
                  }`}
              >
                <input
                  type="checkbox"
                  checked={verifyAccount}
                  disabled={
                    !canVerifyAccount ||
                    isVerifyingAccount
                  }
                  onChange={
                    handleVerifyAccountChange
                  }
                  className="mt-1 h-5 w-5 accent-[#172033]"
                />

                <div>
                  <p className="font-semibold text-[#183153]">
                    Verify this account
                  </p>

                  <p className="mt-1 text-xs text-[#50627d]">
                    Verify the beneficiary account before
                    adding it.
                  </p>

                  {!canVerifyAccount && (
                    <p className="mt-2 text-xs text-[#8a94a6]">
                      Fill in all required details first.
                    </p>
                  )}

                  {isVerifyingAccount && (
                    <p className="mt-2 text-sm font-medium text-[#172033]">
                      Verifying account...
                    </p>
                  )}

                  {accountVerified && (
                    <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-[#0aa875]">
                      <Check className="h-4 w-4" />
                      Account verified successfully
                    </p>
                  )}
                </div>
              </label>
            </div>

            {/* Add */}
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={handleAddBeneficiary}
                disabled={!canAddBeneficiary || isAddingBeneficiary}
                className="flex min-h-[46px] items-center gap-2.5 rounded-xl bg-[#7c3aed] px-5 text-sm font-bold text-white transition hover:bg-[#6d28d9] disabled:cursor-not-allowed disabled:bg-[#b8bec9]"
              >
                <Plus className="h-5 w-5" />
                {isAddingBeneficiary ? "Adding Beneficiary..." : "Add Beneficiary"}
              </button>
            </div>
          </section>
        </main>
      </div>
    );
  };

  /* =========================
     VERIFY BENEFICIARY (OTP)
  ========================= */

  const renderVerifyBeneficiary = () => {
    return (
      <div className="">
        <main className="mx-auto mt-4 max-w-[760px]">
          <section className="rounded-[16px] border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={handleBack}
                className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-slate-100"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>

              <div>
                <h2 className="text-base font-bold text-slate-900 sm:text-2xl">
                  Verify Beneficiary OTP
                </h2>

                <p className="mt-1 text-xs text-[#50627d]">
                  Enter the OTP sent to customer mobile to complete beneficiary verification.
                </p>
              </div>
            </div>

            {/* Beneficiary Details Summary Card */}
            {pendingVerifyBeneficiary && (
              <div className="mt-6 rounded-xl border border-slate-200 bg-[#f8fafc] p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <span className="text-xs text-[#64748b]">Beneficiary Name</span>
                    <p className="font-semibold text-[#172033]">{pendingVerifyBeneficiary.name}</p>
                  </div>
                  <div>
                    <span className="text-xs text-[#64748b]">Beneficiary Mobile</span>
                    <p className="font-semibold text-[#172033]">+91 {pendingVerifyBeneficiary.beneficiaryMobile || "N/A"}</p>
                  </div>
                  <div>
                    <span className="text-xs text-[#64748b]">Account Number</span>
                    <p className="font-semibold text-[#172033]">{pendingVerifyBeneficiary.accountNumber}</p>
                  </div>
                  <div>
                    <span className="text-xs text-[#64748b]">Bank Name</span>
                    <p className="font-semibold text-[#172033]">{pendingVerifyBeneficiary.bankName || "Bank"}</p>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-xs text-[#64748b]">IFSC Code</span>
                    <p className="font-semibold text-[#172033]">{pendingVerifyBeneficiary.ifsc}</p>
                  </div>
                </div>
              </div>
            )}

            <div className="mx-auto mt-6 flex max-w-sm flex-col items-center text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#eef1f5]">
                <MessageSquare className="h-9 w-9 fill-[#172033] text-[#172033]" />
              </div>

              <h3 className="mt-4 text-lg font-bold text-[#172033]">
                Enter Verification Code
              </h3>

              <p className="mt-1 text-xs text-[#555b67]">
                OTP has been sent to customer mobile{" "}
                <span className="font-semibold text-[#172033]">
                  +91 {pendingVerifyBeneficiary?.remitterMobile || customerMobile}
                </span>
              </p>

              <div className="mt-5 w-full">
                <OtpInput
                  value={beneficiaryVerifyOtp}
                  onChange={(val) => setBeneficiaryVerifyOtp(val)}
                  length={6}
                  disabled={isVerifyingBeneficiaryOtp}
                />
              </div>

              <button
                type="button"
                onClick={handleVerifyBeneficiaryOtp}
                disabled={beneficiaryVerifyOtp.length !== 6 || isVerifyingBeneficiaryOtp}
                className="mt-8 flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#7c3aed] text-sm font-bold text-white transition hover:bg-[#6d28d9] disabled:cursor-not-allowed disabled:bg-[#b8bec9]"
              >
                {isVerifyingBeneficiaryOtp ? "VERIFYING BENEFICIARY..." : "VERIFY BENEFICIARY"}
              </button>
            </div>
          </section>
        </main>
      </div>
    );
  };

  /* =========================
     CUSTOMER DETAILS
  ========================= */

  const renderCustomerDetails = () => {
    return (
      <div className="">
        <PageHeader title="Customer Details" />

        <main className="mx-auto mt-4 ">
          {/* Customer Card */}
          <section className="rounded-[16px] border border-[#f6d6dc] bg-white p-4 shadow-md sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#fde9ee] text-base font-bold text-[#7c3aed] sm:h-14 sm:w-14">
                  {getInitials(customerName)}
                </div>

                <div>
                  <h2 className="text-lg font-bold text-[#172033] sm:text-xl">
                    {customerName}
                  </h2>

                  <p className="mt-1 text-sm text-[#64748b]">
                    +91 {customerMobile}
                  </p>
                </div>
              </div>

              {isRemitterEkycDone ? (
                <div className="flex w-fit items-center gap-2 rounded-xl bg-[#09b878] px-3.5 py-2.5 text-xs font-bold text-white">
                  <Check className="h-4 w-4" />
                  eKYC Verified
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setKycError("");
                    setKycStep("Ready to scan fingerprint.");
                    setShowDoKycModal(true);
                    handleScanDevices();
                  }}
                  className="flex w-fit items-center gap-2 rounded-xl bg-[#7c3aed] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#6d28d9]"
                >
                  <Fingerprint className="h-4 w-4" />
                  Do KYC
                </button>
              )}
            </div>

            <div className="my-4 h-px bg-[#f6d6dc]" />

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="rounded-xl bg-[#fff0f3] px-4 py-3 sm:flex-1">
                <p className="text-sm text-[#b45b6b]">
                  Available Balance
                </p>

                <p className="mt-1 text-lg font-bold text-[#172033]">
                  ₹{availableBalance.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </p>
              </div>

              <button
                type="button"
                onClick={handleOpenAddBeneficiary}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#7c3aed] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#c90026]"
              >
                <Plus className="h-5 w-5" />

                Add Beneficiary
              </button>
            </div>
          </section>

          {/* Heading */}
          <div className="mt-5 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 sm:text-2xl">
              List of Beneficiaries
            </h2>

            <span className="text-sm text-[#555b67] sm:text-base">
              {beneficiaries.length} Saved
            </span>
          </div>

          {/* List */}
          <div className="mt-3 space-y-2.5">
            {beneficiaries.map((beneficiary) => (
              <div
                key={beneficiary.id}
                className="rounded-[16px] border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div className="flex h-12 w-14 shrink-0 items-center justify-center rounded-full bg-[#f0f2f5] font-bold text-[#172033] sm:h-14 sm:w-14">
                      {beneficiary.initials}
                    </div>

                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-slate-900">
                        {beneficiary.name}
                      </h3>

                      <p className="mt-0.5 text-sm font-medium text-[#555b67]">
                        {beneficiary?.bank}
                      </p>

                      <p className="mt-0.5 text-xs text-[#555b67] sm:text-sm">
                        A/C: {beneficiary.accountNumber}

                        <span className="mx-2">
                          •
                        </span>

                        IFSC: {beneficiary.ifsc}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      title="Delete Beneficiary"
                      onClick={() => handleInitiateDeleteBeneficiary(beneficiary)}
                      disabled={isInitiatingDelete}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-rose-500 hover:bg-rose-50 hover:border-rose-300 transition"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleSendToBeneficiary(
                          beneficiary
                        )
                      }
                      className="flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-[#7c3aed] px-4 text-sm font-bold text-white shadow-sm hover:bg-[#c90026] transition"
                    >
                      <Send className="h-4 w-4" />
                      Send
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {selectedBeneficiary && (
            <div className="mt-6 flex items-start gap-4 rounded-2xl bg-[#f3f4f6] p-5">
              <CircleUserRound className="h-6 w-6 text-[#172033]" />

              <div>
                <p className="font-semibold text-[#183153]">
                  Beneficiary Selected
                </p>

                <p className="mt-1 text-xs text-[#50627d]">
                  {selectedBeneficiary.name}
                </p>
              </div>
            </div>
          )}

          {/* Delete Beneficiary OTP Modal */}
          {showDeleteModal && deletingBeneficiary && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
              <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-base font-bold text-slate-900">
                    Confirm Beneficiary Deletion
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setShowDeleteModal(false);
                      setDeletingBeneficiary(null);
                      setDeleteOtp("");
                      setDeleteReferenceKey("");
                    }}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="mt-4">
                  <p className="text-sm text-slate-600">
                    Are you sure you want to delete beneficiary{" "}
                    <span className="font-bold text-slate-900">
                      {deletingBeneficiary.name}
                    </span>{" "}
                    (A/C: {deletingBeneficiary.accountNumber})?
                  </p>
                  <p className="mt-2 text-xs text-slate-500">
                    Enter the 6-digit OTP sent to customer mobile{" "}
                    <span className="font-semibold text-slate-700">
                      +91 {customerMobile}
                    </span>:
                  </p>

                  <div className="mt-4 flex justify-center">
                    <OtpInput
                      value={deleteOtp}
                      onChange={(val) => setDeleteOtp(val)}
                      length={6}
                      disabled={isVerifyingDeleteOtp}
                    />
                  </div>

                  <div className="mt-6 flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setShowDeleteModal(false);
                        setDeletingBeneficiary(null);
                        setDeleteOtp("");
                        setDeleteReferenceKey("");
                      }}
                      className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={deleteOtp.length !== 6 || isVerifyingDeleteOtp}
                      onClick={handleConfirmDeleteBeneficiary}
                      className="rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                    >
                      {isVerifyingDeleteOtp ? "Deleting..." : "Delete Beneficiary"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Do KYC Biometric Modal */}
          {showDoKycModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
              <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-100 text-[#7c3aed]">
                      <Fingerprint className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900">Remitter Biometric eKYC</h3>
                      <p className="text-[11px] text-slate-500">Biometric RD Service Verification</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isCapturingBiometric}
                    onClick={() => {
                      if (!isCapturingBiometric) {
                        setShowDoKycModal(false);
                        setKycError("");
                      }
                    }}
                    className="text-slate-400 hover:text-slate-600 disabled:opacity-50"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="mt-4">
                  <div className="rounded-xl border border-slate-100 bg-[#f8fafc] p-3 text-xs">
                    <div className="flex justify-between py-1">
                      <span className="text-slate-500">Remitter Name:</span>
                      <span className="font-semibold text-slate-900">{customerName}</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-slate-500">Mobile Number:</span>
                      <span className="font-semibold text-slate-900">+91 {customerMobile}</span>
                    </div>
                    {aadhaarNumber && (
                      <div className="flex justify-between py-1">
                        <span className="text-slate-500">Aadhaar Number:</span>
                        <span className="font-semibold text-slate-900">
                          XXXX-XXXX-{aadhaarNumber.slice(-4)}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Connected Biometric Device Selector (AEPS Reference) */}
                  <div className="mt-4">
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-slate-700">
                        Select Biometric Device
                      </label>
                      <span className="rounded-full bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-700">
                        ✓ USB / OTG
                      </span>
                    </div>

                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => !isScanningDevices && setIsDeviceDropdownOpen(!isDeviceDropdownOpen)}
                        disabled={isCapturingBiometric}
                        className="flex w-full items-center justify-between rounded-xl border border-purple-100 bg-white p-3 transition-all hover:border-purple-300 disabled:opacity-60"
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-[#7c3aed]">
                            <Fingerprint className={`h-5 w-5 ${isScanningDevices ? 'animate-pulse' : ''}`} />
                          </div>
                          <div className="text-left">
                            <h4 className="text-sm font-bold text-[#171717]">{selectedDeviceName}</h4>
                            <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-[#087f5b]">
                              <span className={`h-2 w-2 rounded-full ${availableDevices.length > 0 ? 'bg-[#20a873]' : isScanningDevices ? 'bg-amber-500' : 'bg-red-500'}`} />
                              {availableDevices.length > 0 ? "Ready · RD Service Active" : isScanningDevices ? "Searching devices..." : "No Device Found"}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleScanDevices();
                            }}
                            disabled={isScanningDevices || isCapturingBiometric}
                            className="flex items-center gap-1 rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1 text-xs font-medium text-purple-700 hover:bg-purple-100 disabled:opacity-50"
                            title="Scan for connected devices"
                          >
                            <RefreshCw className={`h-3 w-3 transition-transform ${isScanningDevices ? "animate-spin" : ""}`} />
                            Scan
                          </button>
                          <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${isDeviceDropdownOpen ? "rotate-180" : ""}`} />
                        </div>
                      </button>

                      {isDeviceDropdownOpen && availableDevices.length > 0 && (
                        <div className="absolute left-0 right-0 mt-2 z-20 overflow-hidden rounded-xl border border-slate-100 bg-white shadow-xl max-h-48 overflow-y-auto">
                          {availableDevices.map((device) => (
                            <button
                              key={device.port}
                              type="button"
                              onClick={() => {
                                setSelectedDevicePort(device.port);
                                setSelectedDeviceName(device.name);
                                setIsDeviceDropdownOpen(false);
                              }}
                              className={`w-full border-b border-slate-50 px-3.5 py-2.5 text-left text-xs transition-colors last:border-0 hover:bg-slate-50 ${selectedDevicePort === device.port ? "bg-purple-50/70 font-bold text-purple-700" : "font-medium text-slate-700"
                                }`}
                            >
                              <div className="flex flex-col gap-0.5">
                                <div className="font-semibold text-slate-800">{device.name}</div>
                                <div className="text-[10px] text-slate-500">
                                  Port: {device.port}
                                  {device.model && ` • Model: ${device.model}`}
                                  {device.serialNumber && ` • S/N: ${device.serialNumber.slice(0, 8)}...`}
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Fingerprint Scanner Visual */}
                  <div className="my-5 flex flex-col items-center text-center">
                    <div
                      className={`relative flex h-20 w-20 items-center justify-center rounded-full transition-all duration-300 ${isCapturingBiometric
                        ? "bg-purple-100 text-[#7c3aed] ring-4 ring-purple-200 animate-pulse"
                        : "bg-slate-100 text-slate-600"
                        }`}
                    >
                      <Fingerprint className="h-10 w-10" />
                    </div>

                    <p className="mt-3 text-xs font-medium text-slate-600">
                      {kycStep}
                    </p>

                    {kycError && (
                      <div className="mt-3 rounded-lg bg-rose-50 p-2.5 text-xs text-rose-600 border border-rose-100">
                        {kycError}
                      </div>
                    )}
                  </div>

                  <div className="mt-5 flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      disabled={isCapturingBiometric}
                      onClick={() => {
                        setShowDoKycModal(false);
                        setKycError("");
                      }}
                      className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={isCapturingBiometric || isScanningDevices}
                      onClick={handleCaptureBiometricAndDoKyc}
                      className="flex items-center gap-2 rounded-xl bg-[#7c3aed] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#6d28d9] disabled:opacity-50"
                    >
                      <Fingerprint className="h-4 w-4" />
                      {isCapturingBiometric ? "Capturing..." : "Scan Fingerprint"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    );
  };

  /* =========================
     SEND MONEY TRANSFER
  ========================= */

  const renderSendMoney = () => {
    if (!selectedBeneficiary) {
      return null;
    }

    return (
      <div className="">
        <PageHeader title="Send Money Transfer" />

        <main className="mx-auto w-full mt-4 ">
          {/* Beneficiary Card */}
          <section className="rounded-[18px] border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#f0f2f5] font-bold text-[#172033]">
                {selectedBeneficiary.initials}
              </div>

              <div className="min-w-0 flex-1">
                <h2 className="text-base font-bold text-slate-900">
                  {selectedBeneficiary.name}
                </h2>

                <p className="mt-1 text-base font-semibold text-slate-900">
                  {selectedBeneficiary.bank || selectedBeneficiary.bankName}
                </p>

                <p className="mt-1 text-sm text-[#555b67]">
                  A/C: {selectedBeneficiary.accountNumber}
                  <span className="mx-2">•</span>
                  IFSC: {selectedBeneficiary.ifsc}
                </p>
              </div>

              <span className="rounded-xl bg-[#e5f8ef] px-4 py-2 text-sm font-semibold text-[#16a36d]">
                Active
              </span>
            </div>
          </section>

          {/* Enter Amount */}
          <section className="mt-6">
            <label className="mb-2 block text-base font-bold text-[#172033]">
              Enter Amount
            </label>

            <div className="flex h-[54px] items-center rounded-xl border-2 border-[#172033] bg-white px-5">
              <span className="mr-3 text-xl font-medium text-[#172033]">
                ₹
              </span>

              <input
                type="text"
                inputMode="numeric"
                value={sendAmount}
                onChange={(event) => {
                  setSendAmount(
                    formatAmount(
                      event.target.value
                    )
                  );
                }}
                placeholder="1500"
                className="w-full bg-transparent text-base font-bold text-[#172033] outline-none placeholder:text-slate-400"
              />
            </div>

            <p className="mt-2 text-sm text-[#555b67]">
              Available Balance: ₹
              {availableBalance.toFixed(2)}
            </p>

            {numericSendAmount >
              availableBalance && (
                <p className="mt-2 text-sm font-medium text-purple-500">
                  Amount cannot exceed available balance.
                </p>
              )}
          </section>

          {/* Transfer Mode */}
          <section className="mt-7">
            <h3 className="text-base font-bold text-[#172033]">
              Transfer Mode
            </h3>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {/* IMPS */}
              <button
                type="button"
                onClick={() =>
                  setTransferMode("IMPS")
                }
                className={`rounded-xl border p-4 text-center transition ${transferMode === "IMPS"
                  ? "border-[#7c3aed] bg-[#7c3aed] text-white shadow-lg"
                  : "border-slate-200 bg-white text-[#172033]"
                  }`}
              >
                <p className="text-lg font-bold">
                  IMPS
                </p>

                <p
                  className={`mt-1 text-sm ${transferMode === "IMPS"
                    ? "text-white/80"
                    : "text-[#555b67]"
                    }`}
                >
                  Instant • 24x7
                </p>
              </button>

              {/* NEFT */}
              <button
                type="button"
                onClick={() =>
                  setTransferMode("NEFT")
                }
                className={`rounded-xl border p-4 text-center transition ${transferMode === "NEFT"
                  ? "border-[#7c3aed] bg-[#7c3aed] text-white shadow-lg"
                  : "border-slate-200 bg-white text-[#172033]"
                  }`}
              >
                <p className="text-lg font-bold">
                  NEFT
                </p>

                <p
                  className={`mt-1 text-sm ${transferMode === "NEFT"
                    ? "text-white/80"
                    : "text-[#555b67]"
                    }`}
                >
                  Batch • Mon–Sat
                </p>
              </button>
            </div>
          </section>

          {/* Summary */}
          {numericSendAmount > 0 && (
            <section className="mt-6 rounded-[18px] border border-slate-200 bg-white p-5 sm:p-6">
              <div className="space-y-4 text-lg">
                <div className="flex items-center justify-between">
                  <span className="text-[#555b67]">
                    Transfer Amount
                  </span>

                  <span className="font-bold text-[#172033]">
                    ₹
                    {numericSendAmount.toFixed(2)}
                  </span>
                </div>

                <div className="border-t border-slate-200 pt-5">
                  <div className="flex items-center justify-between">
                    <span className="text-base font-bold text-[#172033]">
                      Total Payable
                    </span>

                    <span className="text-base font-bold text-[#172033]">
                      ₹{totalPayable.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Transfer Now */}
          <button
            type="button"
            onClick={handleInitiateTransfer}
            disabled={!canTransfer || isSendingTxnOtp || isProcessingTransfer}
            className="mt-6 flex min-h-[52px] w-full items-center justify-center rounded-xl bg-[#7c3aed] text-base font-bold text-white shadow-md transition hover:bg-[#6d28d9] disabled:cursor-not-allowed disabled:bg-[#b8bec9]"
          >
            {isSendingTxnOtp ? (
              <div className="flex items-center gap-3">
                <span className="h-6 w-6 animate-spin rounded-full border-3 border-white/30 border-t-white" />
                SENDING OTP...
              </div>
            ) : isProcessingTransfer ? (
              <div className="flex items-center gap-3">
                <span className="h-6 w-6 animate-spin rounded-full border-3 border-white/30 border-t-white" />
                PROCESSING...
              </div>
            ) : (
              "TRANSFER NOW"
            )}
          </button>

          {/* Save */}
          {/* <button
            type="button"
            className="mt-4 flex min-h-[50px] w-full items-center justify-center rounded-xl border-2 border-[#cbd0d8] bg-transparent text-base font-bold text-[#172033] transition hover:bg-white"
          >
            SAVE
          </button> */}

          {/* Transaction OTP Verification Modal */}
          {showTxnOtpModal && selectedBeneficiary && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
              <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-100 text-[#7c3aed]">
                      <ShieldCheck className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900">Authorize Money Transfer</h3>
                      <p className="text-[11px] text-slate-500">Transaction Verification</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isProcessingTransfer}
                    onClick={() => {
                      if (!isProcessingTransfer) {
                        setShowTxnOtpModal(false);
                      }
                    }}
                    className="text-slate-400 hover:text-slate-600 disabled:opacity-50"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="mt-4">
                  <div className="rounded-xl border border-slate-100 bg-[#f8fafc] p-3 text-xs space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Beneficiary:</span>
                      <span className="font-semibold text-slate-900">{selectedBeneficiary.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Account:</span>
                      <span className="font-semibold text-slate-900">{selectedBeneficiary.accountNumber} ({selectedBeneficiary.bank || selectedBeneficiary.bankName})</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Amount:</span>
                      <span className="font-bold text-[#7c3aed]">₹{numericSendAmount.toFixed(2)} ({transferMode})</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Customer Mobile:</span>
                      <span className="font-semibold text-slate-900">+91 {customerMobile}</span>
                    </div>
                  </div>

                  <p className="mt-4 text-xs text-slate-600">
                    Enter the OTP sent to customer mobile <span className="font-bold text-slate-900">+91 {customerMobile}</span> to authorize this transfer:
                  </p>

                  <div className="mt-3 flex justify-center">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={8}
                      autoFocus
                      value={transactionOtp}
                      onChange={(e) => setTransactionOtp(e.target.value.replace(/\D/g, "").slice(0, 8))}
                      placeholder="Enter OTP"
                      disabled={isProcessingTransfer}
                      className="h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-center text-lg font-bold tracking-widest text-slate-900 outline-none focus:border-[#7c3aed] focus:ring-2 focus:ring-[#7c3aed]/20"
                    />
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                    <span>Didn't receive OTP?</span>
                    {txnOtpTimer > 0 ? (
                      <span className="font-semibold text-slate-600">
                        Resend in {txnOtpTimer}s
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={isSendingTxnOtp || isProcessingTransfer}
                        onClick={handleSendTransactionOtp}
                        className="font-bold text-[#7c3aed] hover:underline disabled:opacity-50"
                      >
                        {isSendingTxnOtp ? "Sending..." : "Resend OTP"}
                      </button>
                    )}
                  </div>

                  <div className="mt-6 flex items-center justify-end gap-3">
                    <button
                      type="button"
                      disabled={isProcessingTransfer}
                      onClick={() => setShowTxnOtpModal(false)}
                      className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={transactionOtp.trim().length < 4 || isProcessingTransfer}
                      onClick={handleConfirmTransferWithOtp}
                      className="rounded-xl bg-[#7c3aed] px-5 py-2.5 text-xs font-bold text-white shadow-md hover:bg-[#6d28d9] disabled:cursor-not-allowed disabled:bg-[#b8bec9]"
                    >
                      {isProcessingTransfer ? (
                        <div className="flex items-center gap-2">
                          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                          Processing...
                        </div>
                      ) : (
                        "Confirm & Transfer"
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    );
  };

  /* =========================
     SUCCESS SCREEN
  ========================= */

  const renderSuccess = () => {
    if (!selectedBeneficiary) {
      return null;
    }

    return (
      <div className="receipt-print-area">
        <main className="mx-auto mt-4 max-w-[760px]">
          {/* Success Icon */}
          <div className="flex flex-col items-center text-center">
            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-[#dff7ed]">
              <Check className="h-12 w-12 text-[#13ae6e]" />
            </div>

            <h1 className="mt-5 text-2xl font-bold text-[#12a968] sm:text-2xl">
              Transfer Successful!
            </h1>

            <p className="mt-1.5 text-sm text-[#555b67]">
              Money transferred to{" "}
              <span className="font-medium">
                {selectedBeneficiary.name}
              </span>
            </p>
          </div>

          {/* Receipt */}
          <section className="mt-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            {/* Amount */}
            <div className="text-center">
              <p className="text-base font-bold text-[#172033]">
                ₹{numericSendAmount.toFixed(2)}
              </p>

              <span className="mt-4 inline-flex rounded-xl bg-[#e4f8ef] px-5 py-2 text-sm font-bold tracking-widest text-[#12a968]">
                SUCCESS
              </span>
            </div>

            <div className="my-7 h-px bg-slate-200" />

            {/* Transaction ID */}
            <div className="space-y-4 text-sm sm:text-base">
              <div className="flex items-start justify-between gap-3">
                <span className="text-[#555b67]">
                  Transaction ID
                </span>

                <span className="text-right font-bold text-[#172033]">
                  {transactionId}
                </span>
              </div>

              <div className="flex items-start justify-between gap-3">
                <span className="text-[#555b67]">
                  Beneficiary
                </span>

                <span className="text-right font-semibold text-[#172033]">
                  {selectedBeneficiary.name}
                </span>
              </div>

              <div className="flex items-start justify-between gap-3">
                <span className="text-[#555b67]">
                  Bank Name
                </span>

                <span className="text-right font-semibold text-[#172033]">
                  {selectedBeneficiary.bank || selectedBeneficiary.bankName}
                </span>
              </div>

              <div className="flex items-start justify-between gap-3">
                <span className="text-[#555b67]">
                  Account Number
                </span>

                <span className="text-right font-semibold text-[#172033]">
                  {selectedBeneficiary.accountNumber}
                </span>
              </div>

              <div className="flex items-start justify-between gap-3">
                <span className="text-[#555b67]">
                  IFSC Code
                </span>

                <span className="text-right font-semibold text-[#172033]">
                  {selectedBeneficiary.ifsc}
                </span>
              </div>

              <div className="flex items-start justify-between gap-3">
                <span className="text-[#555b67]">
                  Transfer Mode
                </span>

                <span className="text-right font-semibold text-[#172033]">
                  {transferMode}
                </span>
              </div>

              <div className="flex items-start justify-between gap-3">
                <span className="text-[#555b67]">
                  Total Deducted
                </span>

                <span className="text-right font-bold text-[#172033]">
                  ₹{totalPayable.toFixed(2)}
                </span>
              </div>
            </div>
          </section>

          {/* Print Receipt */}
          <button
            type="button"
            onClick={() => window.print()}
            className="receipt-no-print mt-5 flex min-h-[52px] w-full items-center justify-center gap-3 rounded-xl border-2 border-[#cbd0d8] bg-transparent text-base font-bold text-[#172033] transition hover:bg-white"
          >
            <Printer className="h-5 w-5" />

            PRINT RECEIPT
          </button>

          {/* Another Transaction */}
          <button
            type="button"
            onClick={handleAnotherTransaction}
            className="receipt-no-print mt-4 flex min-h-[50px] w-full items-center justify-center gap-3 rounded-xl bg-[#7c3aed] text-base font-bold text-white shadow-md transition hover:bg-[#c90026]"
          >
            <RefreshCw className="h-5 w-5" />

            ANOTHER TRANSACTION
          </button>
        </main>
      </div>
    );
  };

  /* =========================
     MAIN RENDER
  ========================= */

  return (
    <>
      {screen === "transfer-details" &&
        renderTransferDetails()}

      {screen === "otp" &&
        renderOtpVerification()}

      {screen === "customer-details" &&
        renderCustomerDetails()}

      {screen === "add-beneficiary" &&
        renderAddBeneficiary()}

      {screen === "verify-beneficiary" &&
        renderVerifyBeneficiary()}

      {screen === "send-money" &&
        renderSendMoney()}

      {screen === "success" &&
        renderSuccess()}
    </>
  );
};

export default Dmt;
