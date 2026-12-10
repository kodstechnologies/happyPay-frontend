import { useRef, useState, useEffect, useCallback, forwardRef, useImperativeHandle } from "react";
import {
  Mail,
  Store,
  Shapes,
  Building2,
  MapPin,
  CheckCircle2,
  Navigation,
  Camera,
  ChevronDown,
  FileBadge,
  Upload,
  Loader2,
  ShieldCheck,
  CreditCard,
  FileText,
} from "lucide-react";

import {
  sendRetailerEmailOtp,
  verifyRetailerEmailOtp,
  updateRetailerShopDetails,
  validatePincodeApi,
  fetchUpiStateListApi,
  fetchUpiDistrictApi,
  type CurrentRegistrationStepResult,
  type UpiState,
  type UpiDistrict,
} from "../../../../services/api/retailer/retailerAuthApi";

import { showToast } from "../../../../utils/toast";
import {
  getCategories,
  getPropertyTypes,
  getProofTypes,
  type MasterDataItem,
} from "../../../../services/api/masterData/masterDataApi";

export type ShopDetailsStepHandle = {
  submit: () => Promise<boolean>;
};

interface ApiErrorData {
  message?: string;
  msg?: string;
  error?: string;
  errors?: string[] | Record<string, string>;
  statusCode?: number;
  data?: {
    message?: string;
    msg?: string;
    errors?: string[];
  } | null;
}

interface ApiErrorResponse {
  response?: {
    status?: number;
    data?: string | ApiErrorData;
  };
  statusCode?: number;
  message?: string;
}

const getApiErrorMessage = (error: unknown, fallback: string): string => {
  if (typeof error === "object" && error !== null) {
    const apiError = error as ApiErrorResponse;
    const resData = apiError.response?.data;

    if (typeof resData === "string" && resData.trim()) {
      return resData;
    }

    if (typeof resData === "object" && resData !== null) {
      if (Array.isArray(resData.errors) && resData.errors.length > 0) {
        const firstErr = resData.errors[0];
        if (typeof firstErr === "string" && firstErr.trim()) {
          return firstErr;
        }
      }

      const msg = resData.message || resData.data?.message || resData.msg || resData.error;
      if (typeof msg === "string" && msg.trim()) {
        return msg;
      }

      if (Array.isArray(resData.data?.errors) && resData.data.errors.length > 0) {
        const firstErr = resData.data.errors[0];
        if (typeof firstErr === "string" && firstErr.trim()) {
          return firstErr;
        }
      }
    }

    if (
      typeof apiError.message === "string" &&
      apiError.message.trim() &&
      !apiError.message.toLowerCase().startsWith("request failed with status code")
    ) {
      return apiError.message;
    }
  }

  if (
    error instanceof Error &&
    error.message &&
    !error.message.toLowerCase().startsWith("request failed with status code")
  ) {
    return error.message;
  }

  return fallback;
};

type ShopDetailsStepProps = {
  userId?: string;
  distributorId?: string;
  onShopDetailsSaved?: () => void;
  initialData?: CurrentRegistrationStepResult | null;
};

const ShopDetailsStep = forwardRef<ShopDetailsStepHandle, ShopDetailsStepProps>(
  ({ userId: userIdProp, distributorId, onShopDetailsSaved, initialData }, ref) => {
  // Fall back to localStorage so the step works even if the prop wasn't passed
  const userId = userIdProp || localStorage.getItem("retailerUserId") || undefined;
  const insideShopInputRef = useRef<HTMLInputElement | null>(null);
  const outsideShopInputRef = useRef<HTMLInputElement | null>(null);
  const shopLocationInputRef = useRef<HTMLInputElement | null>(null);
  const businessProofInputRef = useRef<HTMLInputElement | null>(null);
  const panInputRef = useRef<HTMLInputElement | null>(null);

  // -------- Email OTP phase --------
  const [email, setEmail] = useState(initialData?.email || "");
  const [emailOtp, setEmailOtp] = useState("");
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailVerified, setEmailVerified] = useState(initialData?.isEmailVerified || false);
  const [sendingEmailOtp, setSendingEmailOtp] = useState(false);
  const [verifyingEmailOtp, setVerifyingEmailOtp] = useState(false);
  const [emailOtpError, setEmailOtpError] = useState("");

  // -------- Shop details phase --------
  const [shopName, setShopName] = useState("");
  const [category, setCategory] = useState("");
  const [propertyType, setPropertyType] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");           // selected state name (for display / submit)
  const [stateCode, setStateCode] = useState("");   // selected state code (for district API)
  const [districtName, setDistrictName] = useState("");
  const [districtCode, setDistrictCode] = useState("");
  const [pincode, setPincode] = useState("");
  const [pincodeLoading, setPincodeLoading] = useState(false);
  const [pincodeError, setPincodeError] = useState("");
  const [pincodeValid, setPincodeValid] = useState(false);
  const [pincodeInfo, setPincodeInfo] = useState<{ state?: string; city?: string; district?: string } | null>(null);

  // State / District dropdown data
  const [stateList, setStateList] = useState<UpiState[]>([]);
  const [districtList, setDistrictList] = useState<UpiDistrict[]>([]);
  const [statesLoading, setStatesLoading] = useState(false);
  const [districtsLoading, setDistrictsLoading] = useState(false);
  const [statePage, setStatePage] = useState(1);
  const [stateTotalPages, setStateTotalPages] = useState(1);
  const [stateHasMore, setStateHasMore] = useState(false);
  const [districtPage, setDistrictPage] = useState(1);
  const [districtHasMore, setDistrictHasMore] = useState(false);
  const [districtDropdownOpen, setDistrictDropdownOpen] = useState(false);

  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);

  const [businessProof, setBusinessProof] = useState("");
  const [businessProofFile, setBusinessProofFile] = useState<File | null>(null);
  const [insideShopFile, setInsideShopFile] = useState<File | null>(null);
  const [outsideShopFile, setOutsideShopFile] = useState<File | null>(null);
  const [shopLocationFile, setShopLocationFile] = useState<File | null>(null);
  const [pan, setPan] = useState("");
  const [panFile, setPanFile] = useState<File | null>(null);

  // File upload error states
  const [panFileError, setPanFileError] = useState("");
  const [insideShopFileError, setInsideShopFileError] = useState("");
  const [outsideShopFileError, setOutsideShopFileError] = useState("");
  const [shopLocationFileError, setShopLocationFileError] = useState("");
  const [businessProofFileError, setBusinessProofFileError] = useState("");

  // -------- Existing uploaded files from previous step/session --------
  const [existingPanDoc, setExistingPanDoc] = useState<string | null>(null);
  const [existingInsideShop, setExistingInsideShop] = useState<string | null>(null);
  const [existingOutsideShop, setExistingOutsideShop] = useState<string | null>(null);
  const [existingShopLocation, setExistingShopLocation] = useState<string | null>(null);
  const [existingBusinessProof, setExistingBusinessProof] = useState<string | null>(null);

  // -------- Master data --------
  const [categories, setCategories] = useState<MasterDataItem[]>([]);
  const [propertyTypes, setPropertyTypes] = useState<MasterDataItem[]>([]);
  const [proofTypes, setProofTypes] = useState<MasterDataItem[]>([]);
  const [masterDataLoading, setMasterDataLoading] = useState(true);

  const [submitting, setSubmitting] = useState(false);

  // File size validation (5 MB limit)
  const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB in bytes

  const validateFileSize = (file: File): boolean => {
    if (file.size > MAX_FILE_SIZE) {
      return false;
    }
    return true;
  };

  // ========================================
  // POPULATE FROM INITIAL DATA
  // ========================================
  useEffect(() => {
    if (!initialData) return;

    const fd = initialData.filledData;
    if (fd) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (fd.panNumber) setPan(fd.panNumber);
       
      if (fd.panDocument) setExistingPanDoc(fd.panDocument);

      if (fd.shop) {
         
        if (fd.shop.name) setShopName(fd.shop.name);

        const catVal = fd.shop.category;
        if (catVal) {
           
          setCategory(typeof catVal === "object" ? catVal._id : catVal);
        }

        const propVal = fd.shop.propertyType;
        if (propVal) {
           
          setPropertyType(typeof propVal === "object" ? propVal._id : propVal);
        }

        const addr = fd.shop.completeAddress || fd.shop.address?.addressLine;
        if (addr) {
           
          setAddress(addr);
        }

        if (fd.shop.address?.city) {
           
          setCity(fd.shop.address.city);
        }
        if (fd.shop.address?.state) {
           
          setState(fd.shop.address.state);
        }
        if (fd.shop.address?.stateCode) {
           
          setStateCode(fd.shop.address.stateCode);
        }
        if (fd.shop.address?.districtName) {
           
          setDistrictName(fd.shop.address.districtName);
        }
        if (fd.shop.address?.districtCode) {
           
          setDistrictCode(fd.shop.address.districtCode);
        }
        if (fd.shop.address?.pincode) {
           
          setPincode(fd.shop.address.pincode);
        }

        if (fd.shop.location?.latitude != null) {
           
          setLatitude(fd.shop.location.latitude);
        }
        if (fd.shop.location?.longitude != null) {
           
          setLongitude(fd.shop.location.longitude);
        }
      }

      if (fd.shopInsidePhoto) {
         
        setExistingInsideShop(fd.shopInsidePhoto);
      }
      if (fd.shopOutsidePhoto) {
         
        setExistingOutsideShop(fd.shopOutsidePhoto);
      }
      if (fd.shopLocationPhoto) {
         
        setExistingShopLocation(fd.shopLocationPhoto);
      }

      const proofVal = fd.businessProofType;
      if (proofVal) {
         
        setBusinessProof(typeof proofVal === "object" ? proofVal._id : proofVal);
      }
      if (fd.businessProofDocument) {
         
        setExistingBusinessProof(fd.businessProofDocument);
      }
    }
  }, [initialData]);

  // Load state list on mount
  useEffect(() => {
    const loadStatesOnMount = async () => {
      setStatesLoading(true);
      console.log("Fetching state list page: 1");
      try {
        const res = await fetchUpiStateListApi();
        console.log("State list API response:", res);

        // The backend returns { data: { data: [...], pagination: {...} } }
        // after unwrap, we get { success, statusCode, message, data: { data: [...], pagination: {...} } }
        let raw: unknown = res.data;
        let pagination = null;

        // Extract the states array from the nested structure
        if (raw && typeof raw === "object" && "data" in raw) {
          const dataObj = (raw as Record<string, unknown>).data;
          if (dataObj && typeof dataObj === "object" && "data" in dataObj) {
            raw = (dataObj as Record<string, unknown>).data;
            // Extract pagination info if available
            if (dataObj && typeof dataObj === "object" && "pagination" in dataObj) {
              pagination = (dataObj as Record<string, unknown>).pagination;
            }
          } else {
            raw = dataObj;
          }
        }

        // Map API response fields (description, code) to expected interface (stateName, stateCode)
        if (Array.isArray(raw)) {
          const mappedStates = (raw as Array<{ description: string; code: string }>).map((item) => ({
            stateCode: item.code,
            stateName: item.description,
          }));
          console.log("Setting state list with mapped array:", mappedStates);
          setStateList(mappedStates);

          // Update pagination info
          if (pagination && typeof pagination === "object") {
            const pag = pagination as Record<string, unknown>;
            setStateTotalPages(Number(pag.totalPages) || 1);
            setStateHasMore(Boolean(pag.hasNextPage));
          }
        } else if (raw && typeof raw === "object") {
          // Some providers return { states: [...] } or { data: [...] }
          const nested = (raw as Record<string, unknown>).states ||
            (raw as Record<string, unknown>).data ||
            (raw as Record<string, unknown>).stateList;
          if (Array.isArray(nested)) {
            const mappedStates = (nested as Array<{ description: string; code: string }>).map((item) => ({
              stateCode: item.code,
              stateName: item.description,
            }));
            console.log("Setting state list with mapped nested array:", mappedStates);
            setStateList(mappedStates);

            // Update pagination info
            if (pagination && typeof pagination === "object") {
              const pag = pagination as Record<string, unknown>;
              setStateTotalPages(Number(pag.totalPages) || 1);
              setStateHasMore(Boolean(pag.hasNextPage));
            }
          }
        }
      } catch (err) {
        console.error("Error fetching state list:", err);
        /* silently ignore — user can still type */
      } finally {
        setStatesLoading(false);
      }
    };

    loadStatesOnMount();
  }, []);

  // Load districts when state and stateCode are populated from initial data
  useEffect(() => {
    if (state && stateCode && districtList.length === 0) {
      const loadDistrictsForInitialData = async () => {
        setDistrictsLoading(true);
        try {
          const res = await fetchUpiDistrictApi(stateCode);
          console.log("District API response for initial data:", res);

          let raw: unknown = res.data;
          let pagination = null;

          if (raw && typeof raw === "object" && "data" in raw) {
            const dataObj = (raw as Record<string, unknown>).data;
            if (dataObj && typeof dataObj === "object" && "data" in dataObj) {
              raw = (dataObj as Record<string, unknown>).data;
              if (dataObj && typeof dataObj === "object" && "pagination" in dataObj) {
                pagination = (dataObj as Record<string, unknown>).pagination;
              }
            } else {
              raw = dataObj;
            }
          }

          if (Array.isArray(raw)) {
            const mappedDistricts = (raw as Array<{ description: string; code: string }>).map((item) => ({
              districtCode: item.code,
              districtName: item.description,
            }));
            console.log("Setting district list with mapped array:", mappedDistricts);
            setDistrictList(mappedDistricts);

            if (pagination && typeof pagination === "object") {
              const pag = pagination as Record<string, unknown>;
              setDistrictHasMore(Boolean(pag.hasNextPage));
            }
          } else if (raw && typeof raw === "object") {
            const nested = (raw as Record<string, unknown>).districts ||
              (raw as Record<string, unknown>).data ||
              (raw as Record<string, unknown>).districtList;
            if (Array.isArray(nested)) {
              const mappedDistricts = (nested as Array<{ description: string; code: string }>).map((item) => ({
                districtCode: item.code,
                districtName: item.description,
              }));
              console.log("Setting district list with mapped nested array:", mappedDistricts);
              setDistrictList(mappedDistricts);

              if (pagination && typeof pagination === "object") {
                const pag = pagination as Record<string, unknown>;
                setDistrictHasMore(Boolean(pag.hasNextPage));
              }
            }
          }
        } catch (err) {
          console.error("Error fetching district list for initial data:", err);
        } finally {
          setDistrictsLoading(false);
        }
      };

      loadDistrictsForInitialData();
    }
  }, [state, stateCode, districtList.length]);

  // Load state list function for pagination
  const loadStates = useCallback((page: number = 1, append: boolean = false) => {
    setStatesLoading(true);
    console.log("Fetching state list page:", page);
    fetchUpiStateListApi()
      .then((res) => {
        console.log("State list API response:", res);

        let raw: unknown = res.data;
        let pagination = null;

        if (raw && typeof raw === "object" && "data" in raw) {
          const dataObj = (raw as Record<string, unknown>).data;
          if (dataObj && typeof dataObj === "object" && "data" in dataObj) {
            raw = (dataObj as Record<string, unknown>).data;
            if (dataObj && typeof dataObj === "object" && "pagination" in dataObj) {
              pagination = (dataObj as Record<string, unknown>).pagination;
            }
          } else {
            raw = dataObj;
          }
        }

        if (Array.isArray(raw)) {
          const mappedStates = (raw as Array<{ description: string; code: string }>).map((item) => ({
            stateCode: item.code,
            stateName: item.description,
          }));
          console.log("Setting state list with mapped array:", mappedStates);

          if (append) {
            setStateList((prev) => [...prev, ...mappedStates]);
          } else {
            setStateList(mappedStates);
          }

          if (pagination && typeof pagination === "object") {
            const pag = pagination as Record<string, unknown>;
            setStateTotalPages(Number(pag.totalPages) || 1);
            setStateHasMore(Boolean(pag.hasNextPage));
          }
        } else if (raw && typeof raw === "object") {
          const nested = (raw as Record<string, unknown>).states ||
            (raw as Record<string, unknown>).data ||
            (raw as Record<string, unknown>).stateList;
          if (Array.isArray(nested)) {
            const mappedStates = (nested as Array<{ description: string; code: string }>).map((item) => ({
              stateCode: item.code,
              stateName: item.description,
            }));
            console.log("Setting state list with mapped nested array:", mappedStates);

            if (append) {
              setStateList((prev) => [...prev, ...mappedStates]);
            } else {
              setStateList(mappedStates);
            }

            if (pagination && typeof pagination === "object") {
              const pag = pagination as Record<string, unknown>;
              setStateTotalPages(Number(pag.totalPages) || 1);
              setStateHasMore(Boolean(pag.hasNextPage));
            }
          }
        }
      })
      .catch((err) => {
        console.error("Error fetching state list:", err);
      })
      .finally(() => setStatesLoading(false));
  }, []);

  // Validate initial pincode asynchronously (only for validity check, no auto-fill)
  useEffect(() => {
    const pin = initialData?.filledData?.shop?.address?.pincode;
    if (pin && pin.length === 6) {
      let isMounted = true;
      validatePincodeApi(pin)
        .then((res) => {
          if (isMounted && res.data?.isValid) {
            setPincodeValid(true);
          }
        })
        .catch(() => { });
      return () => { isMounted = false; };
    }
  }, [initialData?.filledData?.shop?.address?.pincode]);

  // ========================================
  // FETCH MASTER DATA ON COMPONENT MOUNT
  // ========================================
  useEffect(() => {
    const fetchMasterData = async () => {
      try {
        const [categoriesRes, propertyTypesRes, proofTypesRes] = await Promise.all([
          getCategories({ activeOnly: true }),
          getPropertyTypes({ activeOnly: true }),
          getProofTypes({ activeOnly: true }),
        ]);
        console.log("================", categories, propertyType, proofTypes)
        // Treat anything except an explicit false as active (missing field = active per DB default)
        const isItemActive = (item: MasterDataItem) =>
          String(item.isActive).toLowerCase() !== "false";
        setCategories(categoriesRes.filter(isItemActive));
        setPropertyTypes(propertyTypesRes.filter(isItemActive));
        setProofTypes(proofTypesRes.filter(isItemActive));
      } catch (err: unknown) {
        console.error("Error fetching master data:", err);
        const msg = getApiErrorMessage(err, "Failed to load form options. Please refresh the page.");
        showToast("error", msg);
      } finally {
        setMasterDataLoading(false);
      }
    };

    fetchMasterData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ==========================================================
  // EMAIL OTP — send
  // ==========================================================
  const handleSendEmailOtp = async () => {
    setEmailOtpError("");
    if (!userId) {
      const msg = "User not registered. Please complete step 1.";
      showToast("error", msg);
      return;
    }
    if (!email.trim()) {
      const msg = "Please enter your email.";
      showToast("error", msg);
      return;
    }

    setSendingEmailOtp(true);
    try {
      const payload: { userId?: string; email: string } = { email: email.trim() };
      if (userId) {
        payload.userId = userId;
      }
      const res = await sendRetailerEmailOtp(payload);
      setEmailOtpSent(true);
      showToast("success", res?.message || "OTP sent to your email!");
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, "Failed to send email OTP");
      showToast("error", msg);
    } finally {
      setSendingEmailOtp(false);
    }
  };

  // ==========================================================
  // EMAIL OTP — verify
  // ==========================================================
  const handleVerifyEmailOtp = async () => {
    setEmailOtpError("");
    if (!userId) {
      const msg = "User not registered.";
      setEmailOtpError(msg);
      showToast("error", msg);
      return;
    }
    if (!emailOtp.trim()) {
      const msg = "Please enter the OTP.";
      setEmailOtpError(msg);
      showToast("error", msg);
      return;
    }
    if (emailOtp.length !== 4 && emailOtp.length !== 6) {
      const msg = "Please enter a valid OTP.";
      setEmailOtpError(msg);
      showToast("error", msg);
      return;
    }

    setVerifyingEmailOtp(true);
    try {
      const payload: { userId?: string; email: string; otp: string } = {
        email: email.trim(),
        otp: emailOtp.trim(),
      };
      if (userId) {
        payload.userId = userId;
      }
      const res = await verifyRetailerEmailOtp(payload);
      setEmailVerified(true);
      setEmailOtpError("");
      showToast("success", res?.message || "Email verified successfully");
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, "Email verification failed");
      setEmailOtpError(msg);
      showToast("error", msg);
    } finally {
      setVerifyingEmailOtp(false);
    }
  };

  // ==========================================================
  // SHOP LOCATION
  // ==========================================================
  const handleLocation = () => {
    if (!navigator.geolocation) {
      showToast("error", "Geolocation not supported by this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude);
        setLongitude(pos.coords.longitude);
      },
      (err) => showToast("error", "Location error: " + err.message),
    );
  };

  // ==========================================================
  // FILE HANDLERS
  // ==========================================================
  const handleBusinessProofUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const f = e.target.files?.[0];
    if (f) {
      if (validateFileSize(f)) {
        setBusinessProofFile(f);
        setBusinessProofFileError("");
      } else {
        const sizeInMB = (f.size / (1024 * 1024)).toFixed(2);
        setBusinessProofFileError(`File size (${sizeInMB} MB) exceeds 5 MB limit`);
      }
    }
  };
  const handleInsideShopUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      if (validateFileSize(f)) {
        setInsideShopFile(f);
        setInsideShopFileError("");
      } else {
        const sizeInMB = (f.size / (1024 * 1024)).toFixed(2);
        setInsideShopFileError(`File size (${sizeInMB} MB) exceeds 5 MB limit`);
      }
    }
  };
  const handleOutsideShopUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      if (validateFileSize(f)) {
        setOutsideShopFile(f);
        setOutsideShopFileError("");
      } else {
        const sizeInMB = (f.size / (1024 * 1024)).toFixed(2);
        setOutsideShopFileError(`File size (${sizeInMB} MB) exceeds 5 MB limit`);
      }
    }
  };
  const handleShopLocationUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      if (validateFileSize(f)) {
        setShopLocationFile(f);
        setShopLocationFileError("");
      } else {
        const sizeInMB = (f.size / (1024 * 1024)).toFixed(2);
        setShopLocationFileError(`File size (${sizeInMB} MB) exceeds 5 MB limit`);
      }
    }
  };

  const handlePanUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      if (validateFileSize(f)) {
        setPanFile(f);
        setPanFileError("");
      } else {
        const sizeInMB = (f.size / (1024 * 1024)).toFixed(2);
        setPanFileError(`File size (${sizeInMB} MB) exceeds 5 MB limit`);
      }
    }
  };

  const handlePanChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 10);
    setPan(value);
  };

  const handlePincodeChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, "").slice(0, 6);
    setPincode(value);

    if (value.length < 6) {
      setPincodeValid(false);
      setPincodeError("");
      setPincodeInfo(null);
      return;
    }

    // Validate and auto-fill city
    if (value.length === 6) {
      setPincodeLoading(true);
      setPincodeError("");
      try {
        const res = await validatePincodeApi(value);
        if (res.data?.isValid) {
          setPincodeValid(true);
          setPincodeError("");
          setPincodeInfo({
            state: res.data.state || undefined,
            city: res.data.city || undefined,
            district: res.data.district || undefined,
          });
          // Auto-fill city from pincode validation
          if (res.data.city) {
            setCity(res.data.city);
          }
        } else {
          setPincodeValid(false);
          setPincodeError(res.message || "Invalid pincode. No records found.");
          setPincodeInfo(null);
        }
      } catch (err: unknown) {
        setPincodeValid(false);
        const msg = getApiErrorMessage(err, "Invalid postal pincode");
        setPincodeError(msg);
        setPincodeInfo(null);
      } finally {
        setPincodeLoading(false);
      }
    }
  };

  // When state selection changes: load districts
  const handleStateChange = async (selectedCode: string) => {
    setStateCode(selectedCode);
    // Resolve display name from list
    const found = stateList.find((s) => s.stateCode === selectedCode);
    setState(found?.stateName || selectedCode);
    // Reset district
    setDistrictName("");
    setDistrictCode("");
    setDistrictList([]);
    setDistrictPage(1);
    setDistrictHasMore(false);

    if (!selectedCode) return;
    setDistrictsLoading(true);
    try {
      const res = await fetchUpiDistrictApi(selectedCode);
      console.log("District API response:", res);

      // The backend returns { data: { data: [...], pagination: {...} } }
      // after unwrap, we get { success, statusCode, message, data: { data: [...], pagination: {...} } }
      let raw: unknown = res.data;
      let pagination = null;

      // Extract the districts array from the nested structure
      if (raw && typeof raw === "object" && "data" in raw) {
        const dataObj = (raw as Record<string, unknown>).data;
        if (dataObj && typeof dataObj === "object" && "data" in dataObj) {
          raw = (dataObj as Record<string, unknown>).data;
          // Extract pagination info if available
          if (dataObj && typeof dataObj === "object" && "pagination" in dataObj) {
            pagination = (dataObj as Record<string, unknown>).pagination;
          }
        } else {
          raw = dataObj;
        }
      }

      // Map API response fields (description, code) to expected interface (districtName, districtCode)
      if (Array.isArray(raw)) {
        const mappedDistricts = (raw as Array<{ description: string; code: string }>).map((item) => ({
          districtCode: item.code,
          districtName: item.description,
        }));
        console.log("Setting district list with mapped array:", mappedDistricts);
        setDistrictList(mappedDistricts);

        // Update pagination info
        if (pagination && typeof pagination === "object") {
          const pag = pagination as Record<string, unknown>;
          setDistrictHasMore(Boolean(pag.hasNextPage));
        }
      } else if (raw && typeof raw === "object") {
        const nested = (raw as Record<string, unknown>).districts ||
          (raw as Record<string, unknown>).data ||
          (raw as Record<string, unknown>).districtList;
        if (Array.isArray(nested)) {
          const mappedDistricts = (nested as Array<{ description: string; code: string }>).map((item) => ({
            districtCode: item.code,
            districtName: item.description,
          }));
          console.log("Setting district list with mapped nested array:", mappedDistricts);
          setDistrictList(mappedDistricts);

          // Update pagination info
          if (pagination && typeof pagination === "object") {
            const pag = pagination as Record<string, unknown>;
            setDistrictHasMore(Boolean(pag.hasNextPage));
          }
        }
      }
    } catch {
      showToast("error", "Failed to load district list");
    } finally {
      setDistrictsLoading(false);
    }
  };

  // Load more districts (next page)
  const loadMoreDistricts = useCallback(async () => {
    if (!stateCode || districtsLoading || !districtHasMore) return;
    const nextPage = districtPage + 1;
    setDistrictsLoading(true);
    try {
      const res = await fetchUpiDistrictApi(stateCode, nextPage);
      console.log("District API response:", res);

      let raw: unknown = res.data;
      let pagination = null;

      if (raw && typeof raw === "object" && "data" in raw) {
        const dataObj = (raw as Record<string, unknown>).data;
        if (dataObj && typeof dataObj === "object" && "data" in dataObj) {
          raw = (dataObj as Record<string, unknown>).data;
          if (dataObj && typeof dataObj === "object" && "pagination" in dataObj) {
            pagination = (dataObj as Record<string, unknown>).pagination;
          }
        } else {
          raw = dataObj;
        }
      }

      const extractDistricts = (list: unknown): UpiDistrict[] => {
        if (!Array.isArray(list)) return [];
        return (list as Array<{ description?: string; code?: string; districtName?: string; districtCode?: string }>)
          .map((item) => ({
            districtCode: item.districtCode ?? item.code ?? "",
            districtName: item.districtName ?? item.description ?? "",
          }))
          .filter((d) => d.districtCode || d.districtName);
      };

      const applyPage = (list: unknown) => {
        const mappedDistricts = extractDistricts(list);
        setDistrictList((prev) => {
          const seen = new Set(prev.map((d) => d.districtCode));
          const fresh = mappedDistricts.filter((d) => !seen.has(d.districtCode));
          return fresh.length ? [...prev, ...fresh] : prev;
        });
        setDistrictPage(nextPage);

        if (pagination && typeof pagination === "object") {
          const pag = pagination as Record<string, unknown>;
          setDistrictHasMore(Boolean(pag.hasNextPage));
        } else if (mappedDistricts.length === 0) {
          setDistrictHasMore(false);
        }
      };

      if (Array.isArray(raw)) {
        applyPage(raw);
      } else if (raw && typeof raw === "object") {
        const nested = (raw as Record<string, unknown>).districts ||
          (raw as Record<string, unknown>).data ||
          (raw as Record<string, unknown>).districtList;
        applyPage(nested);
      }
    } catch {
      showToast("error", "Failed to load more districts");
    } finally {
      setDistrictsLoading(false);
    }
  }, [stateCode, districtsLoading, districtHasMore, districtPage]);

  // Infinite scroll handler for the district dropdown
  const handleDistrictScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 48) {
      void loadMoreDistricts();
    }
  };

  // When district selection changes
  const handleDistrictChange = (selectedCode: string) => {
    setDistrictCode(selectedCode);
    const found = districtList.find((d) => d.districtCode === selectedCode);
    setDistrictName(found?.districtName || selectedCode);
  };

  // ==========================================================
  // SUBMIT FULL SHOP DETAILS
  // ==========================================================
  const handleSubmit = async (): Promise<boolean> => {
    if (!userId) {
      showToast("error", "User not registered.");
      return false;
    }
    if (!emailVerified) {
      showToast("error", "Please verify your email first.");
      return false;
    }
    if (!pan) {
      showToast("error", "PAN number is required.");
      return false;
    }
    if (!panFile && !existingPanDoc) {
      showToast("error", "PAN document is required.");
      return false;
    }
    if (!shopName.trim()) {
      showToast("error", "Shop name is required.");
      return false;
    }
    if (!category) {
      showToast("error", "Shop category is required.");
      return false;
    }
    if (!propertyType) {
      showToast("error", "Property type is required.");
      return false;
    }
    if (!address.trim()) {
      showToast("error", "Shop address is required.");
      return false;
    }
    if (!city.trim()) {
      showToast("error", "City is required.");
      return false;
    }
    if (!state.trim()) {
      showToast("error", "State is required.");
      return false;
    }
    if (!pincode.trim()) {
      showToast("error", "Pincode is required.");
      return false;
    }
    if (pincode.length !== 6) {
      showToast("error", "Pincode must be exactly 6 digits.");
      return false;
    }
    if (pincodeError) {
      showToast("error", pincodeError);
      return false;
    }
    if (!businessProof) {
      showToast("error", "Business proof type is required.");
      return false;
    }
    if (!businessProofFile && !existingBusinessProof) {
      showToast("error", "Business proof document is required.");
      return false;
    }
    if (!insideShopFile && !existingInsideShop) {
      showToast("error", "Inside shop photo is required.");
      return false;
    }
    if (!outsideShopFile && !existingOutsideShop) {
      showToast("error", "Outside shop photo is required.");
      return false;
    }
    if (!shopLocationFile && !existingShopLocation) {
      showToast("error", "Shop location photo is required.");
      return false;
    }
    if (latitude == null || isNaN(latitude)) {
      showToast("error", "Latitude is required.");
      return false;
    }
    if (longitude == null || isNaN(longitude)) {
      showToast("error", "Longitude is required.");
      return false;
    }
    if (latitude < -90 || latitude > 90) {
      showToast("error", "Latitude must be between -90 and 90.");
      return false;
    }
    if (longitude < -180 || longitude > 180) {
      showToast("error", "Longitude must be between -180 and 180.");
      return false;
    }

    setSubmitting(true);
    try {
      await updateRetailerShopDetails({
        userId,
        panNumber: pan,
        shopName,
        shopCategory: category,
        propertyType,
        address,
        city,
        state,
        stateCode,
        pincode,
        districtName,
        districtCode,
        latitude,
        longitude,
        businessProofType: businessProof,
        shopInsidePhoto: insideShopFile || existingInsideShop,
        shopOutsidePhoto: outsideShopFile || existingOutsideShop,
        shopLocationPhoto: shopLocationFile || existingShopLocation,
        businessProofDocument: businessProofFile || existingBusinessProof,
        panDocument: panFile || existingPanDoc,
        distributorId,
      });

      onShopDetailsSaved?.();
      return true;
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, "Failed to save shop details");
      showToast("error", msg);
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  useImperativeHandle(ref, () => ({
    submit: handleSubmit,
  }));

  // ==========================================================
  // RENDER
  // ==========================================================

  // Show loading while master data is being fetched
  if (masterDataLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-[#7c3aed]" />
        <p className="mt-3 text-sm text-[#737c8c]">Loading form options...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* =====================================================
          EMAIL ID
      ===================================================== */}
      <div>
        <label
          htmlFor="shop-email"
          className="mb-2.5 block text-[14px] font-semibold text-[#172033]"
        >
          Email ID <span className="text-red-500">*</span>
        </label>
        <div className="relative">
          <Mail
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#8992a3]"
            strokeWidth={2}
          />
          <input
            id="shop-email"
            name="email"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setEmailOtpSent(false);
              setEmailVerified(false);
              setEmailOtp("");
            }}
            disabled={emailVerified}
            placeholder="Enter email address"
            className={`h-[54px] w-full rounded-xl border bg-[#fafbfd] pl-12 pr-5 text-[14px] font-medium text-[#172033] outline-none transition-all placeholder:text-[#a1a8b5] focus:border-[#7c3aed] focus:bg-white focus:ring-4 focus:ring-[#7c3aed]/10 ${emailVerified
              ? "cursor-not-allowed border-[#b9e8d4] bg-[#f4fcf8]"
              : email
                ? "border-[#7c3aed]"
                : "border-[#dfe3e9]"
              }`}
          />
        </div>
      </div>

      {/* =====================================================
          SEND EMAIL OTP
      ===================================================== */}
      {!emailVerified && (
        <button
          type="button"
          onClick={handleSendEmailOtp}
          disabled={sendingEmailOtp || !email.trim() || !userId}
          className={`flex h-[52px] w-full items-center justify-center gap-3 rounded-xl border text-[14px] font-semibold transition-all disabled:opacity-50 ${emailOtpSent
            ? "border-[#b9e8d4] bg-[#f3fcf8] text-[#08a77e]"
            : "border-[#c7d2ee] bg-white text-[#7c3aed] shadow-sm hover:border-[#7c3aed] hover:bg-[#f3f6ff]"
            }`}
        >
          {sendingEmailOtp ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : emailOtpSent ? (
            <CheckCircle2 className="h-5 w-5" strokeWidth={2.2} />
          ) : (
            <Mail className="h-5 w-5" strokeWidth={2} />
          )}
          {sendingEmailOtp
            ? "SENDING..."
            : emailOtpSent
              ? "RESEND EMAIL OTP"
              : "SEND EMAIL OTP"}
        </button>
      )}

      {/* =====================================================
          VERIFY EMAIL OTP
      ===================================================== */}
      {emailOtpSent && !emailVerified && (
        <div className="rounded-2xl border border-[#e1e5ec] bg-[#fafbfd] p-5">
          <p className="text-[14px] font-semibold text-[#172033]">
            Enter email OTP
          </p>
          <p className="mt-1 text-[12px] text-[#8992a3]">
            Enter the OTP sent to {email}
          </p>
          <input
            type="text"
            value={emailOtp}
            onChange={(e) => {
              setEmailOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
              setEmailOtpError("");
            }}
            placeholder="Enter OTP"
            maxLength={6}
            inputMode="numeric"
            className={`mt-3 h-[54px] w-full rounded-xl border bg-white px-4 text-center text-[18px] font-bold tracking-[0.4em] text-[#172033] outline-none transition-all ${emailOtpError
              ? "border-[#d85b5b] focus:border-[#d85b5b] focus:ring-4 focus:ring-[#d85b5b]/10"
              : "border-[#dfe3e9] focus:border-[#7c3aed] focus:ring-4 focus:ring-[#7c3aed]/10"
              }`}
          />
          {emailOtpError && (
            <p className="mt-2 text-center text-[13px] font-semibold text-[#d85b5b]">
              {emailOtpError}
            </p>
          )}
          <button
            type="button"
            onClick={handleVerifyEmailOtp}
            disabled={verifyingEmailOtp || !emailOtp}
            className="mt-3 flex h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#10a88a] text-[13px] font-bold text-white transition hover:bg-[#0d8a70] disabled:opacity-50"
          >
            {verifyingEmailOtp ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <CheckCircle2 className="h-5 w-5" strokeWidth={2.2} />
            )}
            {verifyingEmailOtp ? "VERIFYING..." : "VERIFY EMAIL OTP"}
          </button>
        </div>
      )}

      {emailVerified && (
        <div className="flex items-center gap-2 rounded-xl border border-[#cce9dc] bg-[#f2fbf7] px-4 py-3">
          <CheckCircle2 className="h-4 w-4 text-[#08a77e]" strokeWidth={2.2} />
          <p className="text-[13px] font-semibold text-[#087b5d]">
            Email verified successfully
          </p>
        </div>
      )}

      {/* =====================================================
          SHOP FIELDS — only enabled once email is verified
      ===================================================== */}
      <fieldset
        disabled={!emailVerified}
        className={emailVerified ? "" : "pointer-events-none opacity-50"}
      >
        {/* PAN Number + PAN Document */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="shop-pan"
              className="mb-2.5 block text-[14px] font-semibold text-[#172033]"
            >
              PAN Number <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <CreditCard
                className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#8992a3]"
                strokeWidth={2}
              />
              <input
                id="shop-pan"
                name="panNumber"
                type="text"
                value={pan}
                onChange={handlePanChange}
                placeholder="Enter PAN number"
                maxLength={10}
                autoComplete="off"
                className={`h-[54px] w-full rounded-xl border bg-[#fafbfd] pl-12 pr-5 text-[14px] font-semibold uppercase tracking-[0.04em] text-[#172033] outline-none transition-all placeholder:normal-case placeholder:tracking-normal placeholder:text-[#a1a8b5] focus:border-[#7c3aed] focus:bg-white focus:ring-4 focus:ring-[#7c3aed]/10 ${pan ? "border-[#7c3aed]" : "border-[#dfe3e9]"
                  }`}
              />
            </div>
            <p className="mt-2 text-[12px] leading-5 text-[#9299a7]">
              Enter your 10-character PAN number. Maximum file size: 5 MB.
            </p>
          </div>

          <div>
            <label className="mb-2.5 block text-[14px] font-semibold text-[#172033]">
              PAN Document <span className="text-red-500">*</span>
            </label>
            <input
              ref={panInputRef}
              type="file"
              accept="image/*,.pdf"
              name="panDocument"
              onChange={handlePanUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => panInputRef.current?.click()}
              className={`group flex h-[54px] w-full items-center justify-between gap-3 rounded-xl border px-4 text-left transition ${panFileError
                ? "border-[#d85b5b] bg-[#fef2f2]"
                : "border-[#dfe1e6] bg-[#fafbfd] hover:border-[#7c3aed] hover:bg-[#f7f9ff]"
                }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                {panFile || existingPanDoc ? (
                  <CheckCircle2
                    className="h-5 w-5 shrink-0 text-[#08ae82]"
                    strokeWidth={2}
                  />
                ) : (
                  <FileText
                    className="h-5 w-5 shrink-0 text-[#7c3aed]"
                    strokeWidth={2}
                  />
                )}
                <p className={`truncate text-[14px] font-medium ${panFileError ? "text-[#d85b5b]" : "text-[#172033]"}`}>
                  {panFileError || (panFile ? panFile.name : existingPanDoc ? "PAN Document uploaded (Click to replace)" : "Upload PAN Document")}
                </p>
              </div>
              <Upload
                className="h-4.5 w-4.5 shrink-0 text-[#7c3aed] transition group-hover:scale-105"
                strokeWidth={2.3}
              />
            </button>
            {panFileError && (
              <p className="mt-1.5 text-[12px] font-medium text-[#d85b5b]">
                {panFileError}
              </p>
            )}
          </div>
        </div>

        {/* Shop Name */}
        <div>
          <label
            htmlFor="shop-name"
            className="mb-2.5 block text-[14px] font-semibold text-[#172033]"
          >
            Shop Name <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <Store
              className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#8992a3]"
              strokeWidth={2}
            />
            <input
              id="shop-name"
              name="shopName"
              type="text"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder="Enter shop name"
              className={`h-[54px] w-full rounded-xl border bg-[#fafbfd] pl-12 pr-5 text-[14px] font-medium text-[#172033] outline-none transition-all focus:border-[#7c3aed] focus:bg-white focus:ring-4 focus:ring-[#7c3aed]/10 ${shopName ? "border-[#7c3aed]" : "border-[#dfe3e9]"
                }`}
            />
          </div>
        </div>

        {/* Category + Property Type */}
        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <SelectField
            label="Shop Category"
            name="shopCategory"
            value={category}
            onChange={setCategory}
            icon={<Shapes />}
            options={categories}
            required
          />
          <SelectField
            label="Property Type"
            name="propertyType"
            value={propertyType}
            onChange={setPropertyType}
            icon={<Building2 />}
            options={propertyTypes}
            required
          />
        </div>

        {/* Address */}
        <div className="mt-5">
          <label
            htmlFor="shop-address"
            className="mb-2.5 block text-[14px] font-semibold text-[#172033]"
          >
            Complete Shop Address <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <MapPin
              className="pointer-events-none absolute left-4 top-4 h-5 w-5 text-[#8992a3]"
              strokeWidth={2}
            />
            <textarea
              id="shop-address"
              name="shopAddress"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              rows={3}
              placeholder="Enter complete shop address"
              className={`min-h-[100px] w-full resize-none rounded-xl border bg-[#fafbfd] px-5 py-3 pl-12 text-[14px] leading-6 text-[#172033] outline-none transition-all focus:border-[#7c3aed] focus:bg-white focus:ring-4 focus:ring-[#7c3aed]/10 ${address ? "border-[#7c3aed]" : "border-[#dfe3e9]"
                }`}
            />
          </div>
        </div>

        {/* City + State + Pincode */}
        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-3">
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <label
                htmlFor="shop-pincode"
                className="block text-[14px] font-semibold text-[#172033]"
              >
                Pincode <span className="text-red-500">*</span>
              </label>
              {pincodeInfo?.state && (
                <span className="text-[11px] font-semibold text-[#7c3aed]">
                  {pincodeInfo.city ? `${pincodeInfo.city}, ` : ""}{pincodeInfo.state}
                </span>
              )}
            </div>
            <div className="relative">
              <input
                id="shop-pincode"
                name="pincode"
                type="text"
                value={pincode}
                onChange={handlePincodeChange}
                placeholder="Enter 6-digit pincode"
                maxLength={6}
                inputMode="numeric"
                className={`h-[54px] w-full rounded-xl border bg-[#fafbfd] px-5 pr-12 text-[14px] font-medium outline-none transition-all focus:bg-white ${pincodeError
                  ? "border-[#d85b5b] focus:border-[#d85b5b] focus:ring-4 focus:ring-[#d85b5b]/10"
                  : pincodeValid
                    ? "border-[#08ae82] focus:border-[#08ae82] focus:ring-4 focus:ring-[#08ae82]/10"
                    : pincode
                      ? "border-[#7c3aed] focus:border-[#7c3aed] focus:ring-4 focus:ring-[#7c3aed]/10"
                      : "border-[#dfe3e9] focus:border-[#7c3aed] focus:ring-4 focus:ring-[#7c3aed]/10"
                  }`}
              />
              <div className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2">
                {pincodeLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin text-[#7c3aed]" />
                ) : pincodeValid ? (
                  <CheckCircle2 className="h-5 w-5 text-[#08ae82]" strokeWidth={2.2} />
                ) : null}
              </div>
            </div>
            {pincodeError && (
              <p className="mt-1.5 text-[12px] font-medium text-[#d85b5b]">
                {pincodeError}
              </p>
            )}
            {pincodeValid && (
              <p className="mt-1.5 text-[12px] font-medium text-[#08ae82]">
                ✓ Valid pincode
              </p>
            )}
          </div>
          <div>
            <label className="mb-2.5 block text-[14px] font-semibold text-[#172033]">
              City <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Enter city"
              className={`h-[54px] w-full rounded-xl border bg-[#fafbfd] px-5 text-[14px] font-medium outline-none focus:border-[#7c3aed] focus:bg-white ${city ? "border-[#7c3aed]" : "border-[#dfe3e9]"
                }`}
            />
          </div>
          <div>
            <label className="mb-2.5 block text-[14px] font-semibold text-[#172033]">
              State <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <select
                value={stateCode}
                onChange={(e) => handleStateChange(e.target.value)}
                disabled={statesLoading}
                className={`h-[54px] w-full appearance-none rounded-xl border bg-[#fafbfd] px-5 pr-11 text-[14px] font-medium outline-none transition-all focus:border-[#7c3aed] focus:bg-white focus:ring-4 focus:ring-[#7c3aed]/10 ${stateCode ? "border-[#7c3aed]" : "border-[#dfe3e9]"
                  }`}
              >
                <option value="" disabled className="text-[#a1a8b5]">
                  Select state
                </option>
                {stateList.map((s) => (
                  <option key={s.stateCode} value={s.stateCode} className="text-[#172033]">
                    {s.stateName}
                  </option>
                ))}
              </select>
              <div className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2">
                {statesLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin text-[#7c3aed]" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-[#697386]" strokeWidth={2.2} />
                )}
              </div>
            </div>
            {stateHasMore && statePage < stateTotalPages && (
              <button
                type="button"
                onClick={() => {
                  const nextPage = statePage + 1;
                  setStatePage(nextPage);
                  loadStates(nextPage, true);
                }}
                disabled={statesLoading}
                className="mt-2 text-[12px] font-semibold text-[#7c3aed] hover:text-[#5b4bc7] disabled:opacity-50 flex items-center gap-1"
              >
                {statesLoading ? (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Loading...
                  </>
                ) : (
                  <>
                    Load more states ({stateList.length} loaded)
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* District */}
        <div className="mt-5">
          <label className="mb-2.5 block text-[14px] font-semibold text-[#172033]">
            District <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <button
              type="button"
              onClick={() => setDistrictDropdownOpen((o) => !o)}
              disabled={districtsLoading || !stateCode}
              className={`flex h-[54px] w-full items-center justify-between rounded-xl border bg-[#fafbfd] px-5 pr-11 text-left text-[14px] font-medium outline-none transition-all focus:border-[#7c3aed] focus:bg-white focus:ring-4 focus:ring-[#7c3aed]/10 ${districtCode ? "border-[#7c3aed] text-[#172033]" : "border-[#dfe3e9] text-[#a1a8b5]"
                } disabled:opacity-60`}
            >
              <span className="truncate">
                {districtName || (stateCode ? "Select district" : "Select state first")}
              </span>
            </button>
            <div className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2">
              {districtsLoading ? (
                <Loader2 className="h-5 w-5 animate-spin text-[#7c3aed]" />
              ) : (
                <ChevronDown className={`h-4 w-4 text-[#697386] transition-transform ${districtDropdownOpen ? "rotate-180" : ""}`} strokeWidth={2.2} />
              )}
            </div>

            {districtDropdownOpen && (
              <>
                {/* Click-away backdrop */}
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setDistrictDropdownOpen(false)}
                />
                <div
                  onScroll={handleDistrictScroll}
                  className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg"
                >
                  {districtList.length === 0 && !districtsLoading && (
                    <p className="px-4 py-3 text-xs text-slate-400">
                      {stateCode ? "No districts found" : "Select state first"}
                    </p>
                  )}
                  {districtList.map((d) => (
                    <button
                      key={d.districtCode}
                      type="button"
                      onClick={() => {
                        handleDistrictChange(d.districtCode);
                        setDistrictDropdownOpen(false);
                      }}
                      className={`block w-full px-4 py-2.5 text-left text-[13px] font-medium transition hover:bg-[#f3f6ff] ${
                        districtCode === d.districtCode
                          ? "bg-[#eef2ff] text-[#315bd1]"
                          : "text-[#172033]"
                      }`}
                    >
                      {d.districtName}
                    </button>
                  ))}
                  {districtsLoading && (
                    <p className="flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#7c3aed]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading districts...
                    </p>
                  )}
                  {!districtsLoading && districtHasMore && districtList.length > 0 && (
                    <p className="px-4 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Scroll down to load more
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Shop Location (lat/lng input fields) */}
        <div className="mt-5 space-y-3">
          <div className="flex items-center justify-between">
            <label className="block text-[14px] font-semibold text-[#172033]">
              Shop Location (Coordinates) <span className="text-red-500">*</span>
            </label>
            <button
              type="button"
              onClick={handleLocation}
              className="flex items-center gap-1.5 text-xs font-semibold text-[#7c3aed] hover:text-[#6d28d9] transition"
            >
              <Navigation className="h-3.5 w-3.5" />
              <span>Detect via GPS</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="shop-latitude"
                className="mb-1.5 block text-xs font-semibold text-slate-600"
              >
                Latitude (-90 to 90)
              </label>
              <div className="relative">
                <input
                  id="shop-latitude"
                  type="number"
                  step="any"
                  placeholder="e.g. 28.6139"
                  value={latitude ?? ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    setLatitude(val === "" ? null : parseFloat(val));
                  }}
                  className={`h-[54px] w-full rounded-xl border bg-[#fafbfd] px-5 pr-10 text-[14px] font-medium outline-none transition focus:bg-white focus:border-[#7c3aed] focus:ring-4 focus:ring-[#7c3aed]/10 ${latitude != null && (latitude < -90 || latitude > 90)
                    ? "border-[#d85b5b]"
                    : latitude != null
                      ? "border-[#08ae82]"
                      : "border-[#dfe3e9]"
                    }`}
                />
                <div className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                  <MapPin className="h-4 w-4" />
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="shop-longitude"
                className="mb-1.5 block text-xs font-semibold text-slate-600"
              >
                Longitude (-180 to 180)
              </label>
              <div className="relative">
                <input
                  id="shop-longitude"
                  type="number"
                  step="any"
                  placeholder="e.g. 77.2090"
                  value={longitude ?? ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    setLongitude(val === "" ? null : parseFloat(val));
                  }}
                  className={`h-[54px] w-full rounded-xl border bg-[#fafbfd] px-5 pr-10 text-[14px] font-medium outline-none transition focus:bg-white focus:border-[#7c3aed] focus:ring-4 focus:ring-[#7c3aed]/10 ${longitude != null && (longitude < -180 || longitude > 180)
                    ? "border-[#d85b5b]"
                    : longitude != null
                      ? "border-[#08ae82]"
                      : "border-[#dfe3e9]"
                    }`}
                />
                <div className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                  <MapPin className="h-4 w-4" />
                </div>
              </div>
            </div>
          </div>

          {latitude != null && longitude != null && (
            <p className="text-xs font-medium text-[#08ae82] flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Coordinates: {latitude.toFixed(6)}, {longitude.toFixed(6)}</span>
            </p>
          )}
        </div>

        {/* Photos */}
        <PhotoUpload
          label="Inside Shop Photo"
          description="Take a photo of yourself inside the shop. Max size: 5 MB."
          file={insideShopFile}
          existingUrl={existingInsideShop}
          inputRef={insideShopInputRef}
          onChange={handleInsideShopUpload}
          required
          error={insideShopFileError}
        />
        <PhotoUpload
          label="Outside Shop Photo"
          description="Take a clear photo of the shop exterior. Max size: 5 MB."
          file={outsideShopFile}
          existingUrl={existingOutsideShop}
          inputRef={outsideShopInputRef}
          onChange={handleOutsideShopUpload}
          required
          error={outsideShopFileError}
        />
        <PhotoUpload
          label="Shop Location Photo"
          description="Capture a photo showing the shop location. Max size: 5 MB."
          file={shopLocationFile}
          existingUrl={existingShopLocation}
          inputRef={shopLocationInputRef}
          onChange={handleShopLocationUpload}
          required
          error={shopLocationFileError}
        />

        {/* Business Proof Type */}
        <div className="mt-5">
          <label className="mb-2 block text-sm font-semibold text-[#172033]">
            Address / Business Proof <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <FileBadge
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8992a3]"
              strokeWidth={2}
            />
            <select
              name="businessProof"
              value={businessProof}
              onChange={(e) => setBusinessProof(e.target.value)}
              className={`h-[52px] w-full appearance-none rounded-xl border bg-[#fafbfd] pl-11 pr-12 text-sm font-medium outline-none focus:border-[#7c3aed] focus:bg-white text-black ${businessProof
                ? "border-[#7c3aed]"
                : "border-[#dfe1e6]"
                }`}
            >
              <option value="" disabled>
                Select proof type
              </option>
              {proofTypes.map((opt) => (
                <option key={opt._id} value={opt._id}>
                  {opt.name}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#697386]"
              strokeWidth={2.2}
            />
          </div>
        </div>

        {/* Business Proof Upload */}
        <PhotoUpload
          label="Business Proof Document"
          description="Upload the selected business/address proof. Max size: 5 MB."
          file={businessProofFile}
          existingUrl={existingBusinessProof}
          inputRef={businessProofInputRef}
          onChange={handleBusinessProofUpload}
          accept="image/*,.pdf"
          required
          error={businessProofFileError}
        />

        {/* Submitting indicator */}
        {submitting && (
          <div className="flex items-center justify-center gap-2 text-[12px] text-[#7c3aed]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Saving shop details...
          </div>
        )}
      </fieldset>

      <div className="flex items-center justify-center gap-2 pt-1 text-[11px] text-[#9aa1ae]">
        <ShieldCheck className="h-3.5 w-3.5 text-[#7c3aed]" strokeWidth={2} />
        <span>Your details are securely processed.</span>
      </div>
    </div>
  );
});

ShopDetailsStep.displayName = "ShopDetailsStep";

/* ============================================================
   SelectField
============================================================ */
const SelectField = ({
  label,
  name,
  value,
  onChange,
  icon,
  options,
  required = false,
}: {
  label: string;
  name?: string;
  value: string;
  onChange: (v: string) => void;
  icon: React.ReactNode;
  options: MasterDataItem[];
  required?: boolean;
}) => (
  <div>
    <label className="mb-2.5 block text-[14px] font-semibold text-[#172033]">
      {label} {required && <span className="text-red-500">*</span>}
    </label>
    <div className="relative">
      <span className="pointer-events-none absolute left-4 top-1/2 z-10 -translate-y-1/2 text-[#8992a3] [&>svg]:h-5 [&>svg]:w-5">
        {icon}
      </span>
      <select
        name={name}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`h-[54px] w-full appearance-none rounded-xl border bg-[#fafbfd] pl-12 pr-11 text-[14px] font-medium text-[#172033] outline-none transition-all focus:border-[#7c3aed] focus:bg-white focus:ring-4 focus:ring-[#7c3aed]/10 ${value ? "border-[#7c3aed]" : "border-[#dfe3e9]"
          }`}
      >
        <option value="" disabled>
          Select {label.toLowerCase()}
        </option>
        {options.map((o) => (
          <option key={o._id} value={o._id}>
            {o.name}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#697386]"
        strokeWidth={2}
      />
    </div>
  </div>
);

/* ============================================================
   PhotoUpload
============================================================ */
const PhotoUpload = ({
  label,
  description,
  file,
  existingUrl,
  inputRef,
  onChange,
  accept = "image/*",
  required = false,
  error = "",
}: {
  label: string;
  description: string;
  file: File | null;
  existingUrl?: string | null;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  accept?: string;
  required?: boolean;
  error?: string;
}) => {
  const isUploaded = !!file || !!existingUrl;
  const displayText = file ? file.name : existingUrl ? "Document uploaded (Click to replace)" : description;

  return (
    <>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className={`group mt-5 flex w-full items-center gap-4 rounded-xl border px-4 py-4 text-left transition ${error
          ? "border-[#d85b5b] bg-[#fef2f2]"
          : isUploaded
            ? "border-[#b9e8da] bg-[#f4fcf9]"
            : "border-[#dfe1e6] bg-[#fafbfd] hover:border-[#7c3aed] hover:bg-[#f7f9ff]"
          }`}
      >
        <div className={`flex h-12 w-14 shrink-0 items-center justify-center rounded-xl ${error ? "bg-[#fee2e2]" : "bg-[#e7f8f3]"}`}>
          {isUploaded ? (
            <CheckCircle2 className="h-5 w-5 text-[#08ae82]" strokeWidth={2.3} />
          ) : (
            <Camera className="h-5 w-5 text-[#08ae82]" strokeWidth={2.2} />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold text-[#172033]">{label} {required && <span className="text-red-500">*</span>}</h3>
          <p
            className={`mt-1 truncate text-sm ${error ? "text-[#d85b5b]" : isUploaded ? "font-medium text-[#08ae82]" : "text-[#8992a3]"
              }`}
          >
            {error || displayText}
          </p>
        </div>
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${error ? "bg-[#fee2e2]" : "bg-[#e7f8f3]"}`}>
          <Upload className="h-4.5 w-4.5 text-[#08ae82]" strokeWidth={2.4} />
        </div>
      </button>
      {error && (
        <p className="mt-1.5 text-[12px] font-medium text-[#d85b5b]">
          {error}
        </p>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={onChange}
        className="hidden"
      />
    </>
  );
};

export default ShopDetailsStep;