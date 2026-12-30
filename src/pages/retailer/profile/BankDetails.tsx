import { showToast } from "../../../utils/toast";
import { useRef, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  LoaderCircle,
  Save,
  ShieldCheck,
  Upload,
  User,
  WalletCards,
  XCircle,
  Search,
} from "lucide-react";

import {
  getRetailerProfile,
  updateRetailerProfile,
} from "../../../services/api/retailer/retailerProfileApi";
import { getSettlementBankList, type SettlementBank } from "../../../services/api/retailer/retailerAuthApi";
import BankLogo from "../../../components/common/BankLogo";
import type { RetailerFullProfile, RetailerBank, PendingRetailerBank } from "../../../types/retailer/profile";

const ACCOUNT_TYPES = [
  "Current Account",
  "Savings Account",
  "Overdraft Account",
];

const BANKS_PER_PAGE = 50;

export default function BankDetails() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Profile and Loading state
  const [profile, setProfile] = useState<RetailerFullProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  // Track whether the retailer just submitted a bank (shows pending approval banner)
  const [bankJustSubmitted, setBankJustSubmitted] = useState(false);

  // Bank list options & pagination
  const [availableBanks, setAvailableBanks] = useState<SettlementBank[]>([]);
  const [bankSearch, setBankSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingMoreBanks, setLoadingMoreBanks] = useState(false);

  // Form State
  const [bankName, setBankName] = useState("");
  const [bank_id, setBankId] = useState<string | number | undefined>(undefined);
  const [accountHolder, setAccountHolder] = useState("");
  const [accountType, setAccountType] = useState("Current Account");
  const [ifsc, setIfsc] = useState("");
  const [branchName, setBranchName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [confirmAccountNumber, setConfirmAccountNumber] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofFileName, setProofFileName] = useState<string>("");

  // Dropdown UI
  const [openDropdown, setOpenDropdown] = useState<"bank" | "accountType" | null>(null);

  useEffect(() => {
    let ignore = false;

    Promise.allSettled([getRetailerProfile(), getSettlementBankList(1, BANKS_PER_PAGE)])
      .then(([profileRes, bankListRes]) => {
        if (ignore) return;

        if (profileRes.status === "fulfilled" && profileRes.value?.data) {
          const prof = profileRes.value.data;
          setProfile(prof);

          const primaryBank: RetailerBank | null =
            prof.primaryBank || prof.banks?.[0] || null;

          if (primaryBank) {
            setBankName(primaryBank.name || "");
            setBankId(primaryBank.bank_code || primaryBank.bank_id);
            setIfsc(primaryBank.ifscCode || "");
            setAccountNumber(primaryBank.accountNumber || "");
            setConfirmAccountNumber(primaryBank.accountNumber || "");
            setBranchName(primaryBank.branchName || "");
          }

          setAccountHolder(prof.fullName || "");
        }

        if (bankListRes.status === "fulfilled" && bankListRes.value?.data) {
          setAvailableBanks(bankListRes.value.data);
          const meta = bankListRes.value?.meta as unknown as { totalPages?: number } | undefined;
          if (meta?.totalPages) {
            setTotalPages(meta.totalPages);
          }
        }
      })
      .catch((err: unknown) => {
        if (!ignore) {
          console.error("Failed to load retailer bank details:", err);
          showToast("error", err, "Failed to load bank details.");
        }
      })
      .finally(() => {
        if (!ignore) {
          setIsLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, []);

  const handleLoadMoreBanks = async () => {
    if (currentPage >= totalPages || loadingMoreBanks) return;
    setLoadingMoreBanks(true);
    try {
      const nextPage = currentPage + 1;
      const res = await getSettlementBankList(nextPage, BANKS_PER_PAGE);
      if (res && res.data) {
        setAvailableBanks((prev) => {
          const existingIds = new Set(prev.map((b) => b.code));
          const newItems = res.data.filter((b) => !existingIds.has(b.code));
          return [...prev, ...newItems];
        });
        setCurrentPage(nextPage);
        const meta = res?.meta as unknown as { totalPages?: number } | undefined;
        if (meta?.totalPages) {
          setTotalPages(meta.totalPages);
        }
      }
    } catch (err) {
      console.error("Failed to load more banks:", err);
    } finally {
      setLoadingMoreBanks(false);
    }
  };

  // Active primary bank reference
  const currentBank: RetailerBank | null =
    profile?.primaryBank || profile?.banks?.[0] || null;

  // Mask account number
  const maskedAccountNumber = currentBank?.accountNumber
    ? currentBank.accountNumber.length >= 4
      ? `•••• •••• •••• ${currentBank.accountNumber.slice(-4)}`
      : currentBank.accountNumber
    : "Not Registered";

  // Filtered banks for search
  const filteredBanks = availableBanks.filter((b) =>
    b.description.toLowerCase().includes(bankSearch.toLowerCase()) ||
    b.code.toLowerCase().includes(bankSearch.toLowerCase())
  );

  // Form handlers
  const handleBankSelect = (bank: SettlementBank) => {
    setBankName(bank.description);
    setBankId(bank.code);
    setOpenDropdown(null);
    setBankSearch("");
    
  };

  const handleAccountTypeSelect = (type: string) => {
    setAccountType(type);
    setOpenDropdown(null);
    
  };

  const handleIfscChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\s/g, "").toUpperCase().slice(0, 11);
    setIfsc(value);
    
  };

  const handleAccountNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, "");
    setAccountNumber(value);
    
  };

  const handleConfirmAccountNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, "");
    setConfirmAccountNumber(value);
    
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      showToast("error", "File size cannot exceed 10 MB.");
      return;
    }

    setProofFile(file);
    setProofFileName(file.name);
    
  };

  // Validation
  const validateForm = () => {
    if (!bankName.trim()) {
      showToast("error", "Please select or enter a bank name.");
      return false;
    }

    if (!accountHolder.trim()) {
      showToast("error", "Please enter the account holder name.");
      return false;
    }

    if (ifsc.trim().length !== 11) {
      showToast("error", "IFSC code must be exactly 11 characters.");
      return false;
    }

    if (accountNumber.trim().length < 8) {
      showToast("error", "Please enter a valid account number.");
      return false;
    }

    if (accountNumber !== confirmAccountNumber) {
      showToast("error", "Account numbers do not match.");
      return false;
    }

    return true;
  };

  // Real Save Handler
  const handleSave = async () => {
    if (isSaving) return;
    
    setOpenDropdown(null);

    if (!validateForm()) return;

    try {
      setIsSaving(true);

      let payload: FormData | Record<string, unknown>;

      const effectiveBankCode =
        bank_id !== undefined && bank_id !== null && bank_id !== ""
          ? String(bank_id)
          : availableBanks.find((b) => b.description.toLowerCase() === bankName.trim().toLowerCase())?.code;

      if (proofFile) {
        const formData = new FormData();
        formData.append("bankName", bankName.trim());
        if (effectiveBankCode) {
          formData.append("bank_code", String(effectiveBankCode));
        }
        formData.append("accountNumber", accountNumber.trim());
        formData.append("ifscCode", ifsc.trim().toUpperCase());
        formData.append("branchName", branchName.trim());
        formData.append("businessProofDocument", proofFile);
        payload = formData;
      } else {
        payload = {
          bankName: bankName.trim(),
          bank_code: effectiveBankCode ? String(effectiveBankCode) : undefined,
          accountNumber: accountNumber.trim(),
          ifscCode: ifsc.trim().toUpperCase(),
          branchName: branchName.trim(),
        };
      }

      const res = await updateRetailerProfile<RetailerFullProfile>(payload);

      if (res && (res.success || res.data)) {
        // Use returned canonical profile directly (Option 3), with fallback to getRetailerProfile
        let prof: RetailerFullProfile | null = res.data?.id ? res.data : null;
        if (!prof) {
          const profileRes = await getRetailerProfile();
          prof = profileRes?.data || null;
        }

        if (prof) {
          setProfile(prof);
          const updatedPrimary = prof.primaryBank || prof.banks?.[0];
          if (updatedPrimary) {
            setBankName(updatedPrimary.name || "");
            setBankId(updatedPrimary.bank_id);
            setIfsc(updatedPrimary.ifscCode || "");
            setAccountNumber(updatedPrimary.accountNumber || "");
            setConfirmAccountNumber(updatedPrimary.accountNumber || "");
            setBranchName(updatedPrimary.branchName || "");
          }
        }
        setBankJustSubmitted(true);
        showToast("success", "Bank details submitted! Pending admin approval before activation.");
      } else {
        throw new Error("Failed to update bank details.");
      }
    } catch (err: unknown) {
      console.error("Save bank details failed:", err);
      showToast("error", err, "Failed to update bank details. Please check the information and try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="px-4 pb-8 sm:px-6">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.pdf"
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="mx-auto w-full max-w-5xl">
        {/* Header */}
        <header className="mb-5 flex min-h-14 items-center justify-between rounded-2xl border border-white/80 bg-white/90 px-4 py-3 shadow-[0_8px_24px_-18px_rgba(15,23,42,0.4)] backdrop-blur-md">
          <button
            type="button"
            onClick={() => navigate("/retailer/profile")}
            disabled={isSaving}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[#172033] transition hover:bg-slate-100 disabled:opacity-50"
            aria-label="Go back to Profile"
          >
            <ArrowLeft size={22} />
          </button>

          <div>
            <h1 className="text-base font-bold text-[#172033] text-center">
              Bank Details & Settlement Payout
            </h1>
            <p className="text-[11px] text-slate-500 text-center">
              Manage your registered primary bank account for wallet payouts
            </p>
          </div>

          <div className="w-9" />
        </header>


        {isLoading ? (
          <div className="space-y-4">
            <div className="h-44 w-full animate-pulse rounded-2xl bg-slate-200" />
            <div className="h-80 w-full animate-pulse rounded-2xl bg-slate-200" />
          </div>
        ) : (
          <main className="space-y-6">
            {/* ==================================================
                MANAGE BANK SECTION: PRIMARY BANK CARD
            ================================================== */}
            <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#7c3aed] to-[#5b21b6] p-5 text-white shadow-lg sm:p-6">
              <div className="absolute -right-12 -top-12 h-44 w-44 rounded-full bg-white/10 blur-2xl pointer-events-none" />

              <div className="relative z-10">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-sm border border-white/20">
                      <Building2 size={26} className="text-white" />
                    </div>

                    <div className="min-w-0">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-white/70">
                        Primary Settlement Bank
                      </span>
                      <h2 className="text-base font-bold text-white truncate">
                        {currentBank?.name || "No Bank Registered"}
                      </h2>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 rounded-full bg-emerald-500/30 px-3 py-1 text-xs font-semibold text-emerald-200 border border-emerald-400/40 backdrop-blur-sm">
                    <Check size={14} />
                    <span>{currentBank ? "Active Payout" : "Setup Required"}</span>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3 border-t border-white/15 pt-4">
                  <div>
                    <span className="text-[11px] text-white/70 block">Account Number</span>
                    <p className="font-mono text-sm font-bold tracking-wider text-white">
                      {maskedAccountNumber}
                    </p>
                  </div>

                  <div>
                    <span className="text-[11px] text-white/70 block">Account Holder</span>
                    <p className="text-sm font-bold text-white truncate">
                      {profile?.fullName || accountHolder || "—"}
                    </p>
                  </div>

                  <div className="sm:text-right">
                    <span className="text-[11px] text-white/70 block">IFSC Code</span>
                    <p className="font-mono text-sm font-bold text-white">
                      {currentBank?.ifscCode || "—"}
                    </p>
                  </div>
                </div>

                {currentBank?.branchName && (
                  <div className="mt-2 text-xs text-white/80">
                    <span className="text-white/60">Branch: </span>
                    {currentBank.branchName}
                  </div>
                )}
              </div>
            </section>

            {/* Penny Drop Verification Banner */}
            <section className="flex items-start gap-3.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-slate-700">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
                <ShieldCheck size={22} />
              </div>

              <div className="text-xs">
                <h3 className="font-bold text-emerald-900">
                  Automated Settlement Payout Active
                </h3>
                <p className="mt-0.5 leading-relaxed text-slate-600">
                  Your registered bank account is synced with your Happy Pay merchant wallet for daily automated payouts and AEPS/DMT settlements.
                </p>
              </div>
            </section>

            {/* ── Pending approval banner (shown right after submission) ── */}
            {bankJustSubmitted && (
              <section className="flex items-start gap-3.5 rounded-2xl border border-amber-300 bg-amber-50 p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
                  <Clock size={22} />
                </div>
                <div className="text-xs">
                  <h3 className="font-bold text-amber-900">Pending Admin Approval</h3>
                  <p className="mt-0.5 leading-relaxed text-amber-800">
                    Your bank account has been submitted and is awaiting approval from the HappyPay admin team. You will be notified once it is reviewed.
                  </p>
                </div>
              </section>
            )}

            {/* ── Pending banks list (from profile) ── */}
            {(profile?.pendingBanks ?? []).length > 0 && (
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="mb-3 text-sm font-bold text-slate-800">Pending Bank Accounts</h3>
                <div className="space-y-3">
                  {(profile!.pendingBanks as PendingRetailerBank[]).map((bank) => (
                    <div
                      key={bank._id ?? bank.accountNumber}
                      className={`flex items-center justify-between gap-4 rounded-xl border p-4 ${
                        bank.approvalStatus === "rejected"
                          ? "border-rose-200 bg-rose-50"
                          : "border-amber-200 bg-amber-50"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-900 truncate">{bank.name}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                          •••• {bank.accountNumber.slice(-4)} &nbsp;·&nbsp; {bank.ifscCode}
                        </p>
                        {bank.approvalStatus === "rejected" && bank.rejectionReason && (
                          <p className="mt-1 text-[11px] font-semibold text-rose-700">
                            Rejected: {bank.rejectionReason}
                          </p>
                        )}
                      </div>
                      <span
                        className={`shrink-0 flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${
                          bank.approvalStatus === "rejected"
                            ? "bg-rose-100 text-rose-700"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {bank.approvalStatus === "rejected" ? (
                          <><XCircle size={12} /> Rejected</>
                        ) : (
                          <><Clock size={12} /> Pending</>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* ==================================================
                EDIT BANK SECTION: SYNCHRONIZED FORM
            ================================================== */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="flex flex-col gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Edit & Update Settlement Account
                  </h2>
                  <p className="text-xs text-slate-500">
                    Modify bank account details or register a new payout account
                  </p>
                </div>

                <span className="w-fit rounded-lg bg-purple-50 px-2.5 py-1 text-xs font-semibold text-[#7c3aed]">
                  Live Database Sync
                </span>
              </div>

              {/* Bank Name Dropdown */}
              <div className="mt-5">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Bank Name *
                </label>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenDropdown(openDropdown === "bank" ? null : "bank")
                    }
                    disabled={isSaving}
                    className={`flex min-h-11 w-full items-center gap-3 rounded-xl border bg-slate-50/70 px-4 text-left transition ${
                      openDropdown === "bank"
                        ? "border-[#7c3aed] ring-1 ring-[#7c3aed]"
                        : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <Building2 size={20} className="shrink-0 text-slate-400" />
                    <span className="flex-1 text-xs font-semibold text-slate-800">
                      {bankName || "Select your bank"}
                    </span>
                    <ChevronDown
                      size={18}
                      className={`shrink-0 text-slate-500 transition-transform ${
                        openDropdown === "bank" ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {openDropdown === "bank" && (
                    <div className="absolute left-0 right-0 top-[52px] z-40 max-h-[300px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                      {/* Search in bank list */}
                      <div className="border-b border-slate-100 p-2.5">
                        <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-1.5 border border-slate-200">
                          <Search size={14} className="text-slate-400" />
                          <input
                            type="text"
                            value={bankSearch}
                            onChange={(e) => setBankSearch(e.target.value)}
                            placeholder="Search bank name..."
                            className="w-full bg-transparent text-xs text-slate-800 outline-none"
                            autoFocus
                          />
                        </div>
                      </div>

                      <div className="max-h-[220px] overflow-y-auto">
                        {filteredBanks.map((bank) => (
                          <button
                            key={bank.code || bank.description}
                            type="button"
                            onClick={() => handleBankSelect(bank)}
                            className={`flex w-full items-center justify-between px-4 py-2.5 text-left text-xs font-medium transition ${
                              bankName === bank.description
                                ? "bg-purple-50 text-[#7c3aed] font-bold"
                                : "text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <BankLogo logoUrl={bank.logoUrl} bankName={bank.description} size={18} />
                              {bank.description}
                            </span>
                            {bankName === bank.description && <Check size={16} className="text-[#7c3aed]" />}
                          </button>
                        ))}

                        {filteredBanks.length === 0 && (
                          <div className="p-4 text-center text-xs text-slate-400">
                            No bank found. You can enter custom bank name below.
                          </div>
                        )}

                        {currentPage < totalPages && (
                          <div className="border-t border-slate-100 p-2 text-center bg-slate-50/50">
                            <button
                              type="button"
                              onClick={handleLoadMoreBanks}
                              disabled={loadingMoreBanks}
                              className="inline-flex items-center justify-center gap-1.5 w-full py-1 text-xs font-bold text-[#7c3aed] hover:underline disabled:opacity-50"
                            >
                              {loadingMoreBanks ? (
                                <>
                                  <LoaderCircle size={14} className="animate-spin" />
                                  <span>Loading more banks...</span>
                                </>
                              ) : (
                                <>
                                  <ChevronDown size={14} />
                                  <span>Load more banks ({availableBanks.length} loaded · Page {currentPage}/{totalPages})</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Account Holder Name */}
              <div className="mt-4">
                <label
                  htmlFor="account-holder"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Account Holder Name *
                </label>

                <div className="flex min-h-11 items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 transition focus-within:border-[#7c3aed] focus-within:ring-1 focus-within:ring-[#7c3aed]">
                  <User size={20} className="shrink-0 text-slate-400" />
                  <input
                    id="account-holder"
                    type="text"
                    value={accountHolder}
                    onChange={(e) => setAccountHolder(e.target.value)}
                    className="w-full bg-transparent text-xs font-semibold text-slate-800 outline-none"
                    placeholder="Enter registered account holder name"
                  />
                </div>
              </div>

              {/* Account Type & IFSC */}
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* Account Type */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Account Type
                  </label>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenDropdown(
                          openDropdown === "accountType" ? null : "accountType"
                        )
                      }
                      disabled={isSaving}
                      className="flex min-h-11 w-full items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 text-left transition hover:border-slate-300"
                    >
                      <WalletCards size={20} className="shrink-0 text-slate-400" />
                      <span className="flex-1 text-xs font-semibold text-slate-800">
                        {accountType}
                      </span>
                      <ChevronDown
                        size={18}
                        className={`shrink-0 text-slate-500 transition-transform ${
                          openDropdown === "accountType" ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    {openDropdown === "accountType" && (
                      <div className="absolute left-0 right-0 top-[52px] z-40 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                        {ACCOUNT_TYPES.map((type) => (
                          <button
                            key={type}
                            type="button"
                            onClick={() => handleAccountTypeSelect(type)}
                            className={`flex w-full items-center justify-between px-4 py-2.5 text-left text-xs font-medium transition ${
                              accountType === type
                                ? "bg-purple-50 text-[#7c3aed] font-bold"
                                : "text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            <span>{type}</span>
                            {accountType === type && (
                              <Check size={16} className="text-[#7c3aed]" />
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* IFSC Code */}
                <div>
                  <label
                    htmlFor="ifsc"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    IFSC Code *
                  </label>

                  <div className="flex min-h-11 items-center rounded-xl border border-slate-200 bg-slate-50/70 px-4 transition focus-within:border-[#7c3aed] focus-within:ring-1 focus-within:ring-[#7c3aed]">
                    <input
                      id="ifsc"
                      type="text"
                      value={ifsc}
                      maxLength={11}
                      onChange={handleIfscChange}
                      className="w-full bg-transparent font-mono text-xs font-semibold uppercase text-slate-800 outline-none"
                      placeholder="e.g. SBIN0001234"
                    />
                  </div>
                </div>
              </div>

              {/* Branch Name */}
              <div className="mt-4">
                <label
                  htmlFor="branch-name"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Branch Name
                </label>

                <div className="flex min-h-11 items-center rounded-xl border border-slate-200 bg-slate-50/70 px-4 transition focus-within:border-[#7c3aed] focus-within:ring-1 focus-within:ring-[#7c3aed]">
                  <input
                    id="branch-name"
                    type="text"
                    value={branchName}
                    onChange={(e) => setBranchName(e.target.value)}
                    className="w-full bg-transparent text-xs font-semibold text-slate-800 outline-none"
                    placeholder="Enter branch name or city"
                  />
                </div>
              </div>

              {/* Account Number & Confirm Account Number */}
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* Account Number */}
                <div>
                  <label
                    htmlFor="account-number"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Account Number *
                  </label>

                  <div className="flex min-h-11 items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 transition focus-within:border-[#7c3aed] focus-within:ring-1 focus-within:ring-[#7c3aed]">
                    <WalletCards size={20} className="shrink-0 text-slate-400" />
                    <input
                      id="account-number"
                      type="text"
                      inputMode="numeric"
                      value={accountNumber}
                      maxLength={20}
                      onChange={handleAccountNumberChange}
                      className="w-full bg-transparent font-mono text-xs font-semibold text-slate-800 outline-none"
                      placeholder="Enter account number"
                    />
                  </div>
                </div>

                {/* Confirm Account Number */}
                <div>
                  <label
                    htmlFor="confirm-account-number"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Confirm Account Number *
                  </label>

                  <div
                    className={`flex min-h-11 items-center gap-3 rounded-xl border px-4 transition ${
                      confirmAccountNumber.length === 0
                        ? "border-slate-200 bg-slate-50/70"
                        : confirmAccountNumber === accountNumber
                        ? "border-emerald-400 bg-emerald-50/40"
                        : "border-rose-400 bg-rose-50/40"
                    }`}
                  >
                    <CheckCircle2
                      size={20}
                      className={
                        confirmAccountNumber.length === 0
                          ? "shrink-0 text-slate-400"
                          : confirmAccountNumber === accountNumber
                          ? "shrink-0 text-emerald-500"
                          : "shrink-0 text-rose-500"
                      }
                    />
                    <input
                      id="confirm-account-number"
                      type="text"
                      inputMode="numeric"
                      value={confirmAccountNumber}
                      maxLength={20}
                      onChange={handleConfirmAccountNumberChange}
                      className="w-full bg-transparent font-mono text-xs font-semibold text-slate-800 outline-none"
                      placeholder="Re-enter account number"
                    />
                  </div>

                  {confirmAccountNumber.length > 0 &&
                    confirmAccountNumber === accountNumber && (
                      <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                        <Check size={14} /> Account numbers match
                      </p>
                    )}

                  {confirmAccountNumber.length > 0 &&
                    confirmAccountNumber !== accountNumber && (
                      <p className="mt-1 text-[11px] font-semibold text-rose-600">
      showToast("error", "Account numbers do not match.");
                      </p>
                    )}
                </div>
              </div>

              {/* Bank Account Proof Upload */}
              <div className="mt-5 border-t border-slate-100 pt-5">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Bank Account Proof (Optional)
                </label>
                <p className="text-[11px] text-slate-500 mb-3">
                  Upload a copy of cancelled cheque or bank passbook (JPG, PNG, PDF up to 10MB)
                </p>

                <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-[#7c3aed]">
                    <FileText size={22} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-800 truncate">
                      {proofFileName || "No new file selected"}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {proofFile
                        ? `${(proofFile.size / 1024 / 1024).toFixed(2)} MB`
                        : "Upload cancelled cheque or passbook"}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isSaving}
                    className="flex items-center gap-1.5 rounded-xl bg-[#7c3aed] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#6d28d9] disabled:opacity-50"
                  >
                    <Upload size={14} />
                    <span>Choose</span>
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <div className="mt-7 flex items-center justify-end gap-3 border-t border-slate-100 pt-5">
                <button
                  type="button"
                  onClick={() => navigate("/retailer/profile")}
                  disabled={isSaving}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleSave}
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#7c3aed] px-6 py-2.5 text-xs font-semibold text-white shadow-md hover:bg-[#6d28d9] disabled:opacity-50 transition"
                >
                  {isSaving ? (
                    <>
                      <LoaderCircle size={16} className="animate-spin" />
                      <span>Saving & Synchronizing...</span>
                    </>
                  ) : (
                    <>
                      <Save size={16} />
                      <span>Save & Update Bank Account</span>
                    </>
                  )}
                </button>
              </div>
            </section>
          </main>
        )}
      </div>
    </div>
  );
}
