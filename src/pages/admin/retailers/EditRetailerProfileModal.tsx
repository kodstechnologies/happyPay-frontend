import { useEffect, useRef, useState } from "react";
import { X, Loader2, Building2, Search, Check, ChevronDown } from "lucide-react";
import { showToast } from "../../../utils/toast";
import { updateAdminRetailerProfile } from "../../../apis/adminRetailer.apis";
import {
  getBankMasterList,
  type BankMasterItem,
} from "../../../services/api/retailer/retailerAuthApi";
import type { AdminRetailer } from "../../../types/admin/retailer";

interface Props {
  retailer: AdminRetailer;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

interface BankRow {
  name?: string;
  bankMasterId?: string;
  bank_id?: string | number | null;
  bank_code?: string;
  ifscCode?: string;
  accountNumber?: string;
  confirmAccountNumber?: string;
  branchName?: string;
  isPrimary?: boolean;
}

// Searchable bank dropdown backed by the same BankMaster list the retailer
// bank-add flow uses (GET /api/v1/aeps/banks with auth fallback).
const BankDropdown = ({
  value,
  banks,
  loading,
  onSelect,
}: {
  value: string;
  banks: BankMasterItem[];
  loading: boolean;
  onSelect: (bank: BankMasterItem | null) => void;
}) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const filtered = banks.filter(
    (b) =>
      b.bankName.toLowerCase().includes(search.toLowerCase()) ||
      (b.iin || "").toLowerCase().includes(search.toLowerCase()) ||
      (b.bankId || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="relative" ref={ref}>
      <div
        onClick={() => !loading && setOpen((o) => !o)}
        className={`flex min-h-[38px] w-full cursor-pointer items-center gap-2 rounded-lg border bg-white px-3 py-2 text-sm transition ${
          open ? "border-[#315bd1] ring-1 ring-[#315bd1]" : "border-slate-300"
        }`}
      >
        <Building2 className="h-4 w-4 shrink-0 text-slate-400" />
        <span className={`flex-1 truncate ${value ? "text-slate-800" : "text-slate-400"}`}>
          {loading && banks.length === 0 ? "Loading banks..." : value || "Select bank..."}
        </span>
        {value && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(null);
            }}
            className="p-0.5 text-slate-400 hover:text-slate-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-[42px] z-50 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="border-b border-slate-100 bg-slate-50/70 p-2">
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
              <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search bank name..."
                className="w-full bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400"
                autoFocus
              />
            </div>
          </div>
          <div className="max-h-48 overflow-y-auto">
            {filtered.map((bank) => (
              <button
                key={bank._id}
                type="button"
                onClick={() => {
                  onSelect(bank);
                  setOpen(false);
                  setSearch("");
                }}
                className={`flex w-full items-center justify-between px-3.5 py-2 text-left text-xs font-medium transition ${
                  value === bank.bankName ? "bg-blue-50 font-bold text-[#315bd1]" : "text-slate-700 hover:bg-slate-50"
                }`}
              >
                <span className="truncate">{bank.bankName}</span>
                {value === bank.bankName && <Check className="h-3.5 w-3.5 shrink-0 text-[#315bd1]" />}
              </button>
            ))}
            {filtered.length === 0 && (
              <div className="p-3 text-center text-xs text-slate-400">No banks found</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const inputCls =
  "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#315bd1] focus:outline-none focus:ring-1 focus:ring-[#315bd1]";
const labelCls = "mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500";

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <label className={labelCls}>{label}</label>
    {children}
  </div>
);

export default function EditRetailerProfileModal({ retailer, open, onClose, onSaved }: Props) {
  const [saving, setSaving] = useState(false);

  // Personal
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [fullName, setFullName] = useState("");
  const [fatherName, setFatherName] = useState("");
  const [motherName, setMotherName] = useState("");
  const [gender, setGender] = useState("");
  const [maritalStatus, setMaritalStatus] = useState("");
  const [educationalQualification, setEducationalQualification] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [panNumber, setPanNumber] = useState("");
  const [gstNumber, setGstNumber] = useState("");
  const [aadhaarNumber, setAadhaarNumber] = useState("");

  // Shop
  const [shopName, setShopName] = useState("");
  const [shopAddress, setShopAddress] = useState("");
  const [shopCity, setShopCity] = useState("");
  const [shopState, setShopState] = useState("");
  const [shopPincode, setShopPincode] = useState("");
  const [shopCompleteAddress, setShopCompleteAddress] = useState("");

  // Banks
  const [banks, setBanks] = useState<BankRow[]>([]);
  const [bankMasterList, setBankMasterList] = useState<BankMasterItem[]>([]);
  const [loadingBanks, setLoadingBanks] = useState(false);

  useEffect(() => {
    if (!open) return;
    let ignore = false;
    const timer = setTimeout(() => {
      if (ignore) return;
      setLoadingBanks(true);
      getBankMasterList()
        .then((res) => {
          if (!ignore && res?.success && res.data) {
            setBankMasterList(res.data as BankMasterItem[]);
          }
        })
        .catch((err) => console.error("Failed to fetch bank master list:", err))
        .finally(() => {
          if (!ignore) setLoadingBanks(false);
        });
    }, 0);
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      const r = retailer as AdminRetailer & {
        firstName?: string;
        lastName?: string;
        motherName?: string;
        gstNumber?: string;
      };
      setFirstName(r.firstName || "");
    setLastName(r.lastName || "");
    setFullName(retailer.fullName || "");
    setFatherName(retailer.fatherName || "");
    setMotherName(r.motherName || "");
    setGender(retailer.gender || "");
    setMaritalStatus(retailer.maritalStatus || "");
    setEducationalQualification(retailer.educationalQualification || "");
    setEmail(retailer.email || "");
    setMobile(retailer.mobile || "");
    setDateOfBirth(retailer.dateOfBirth ? String(retailer.dateOfBirth).slice(0, 10) : "");
    setPanNumber(retailer.panNumber || "");
    setGstNumber(r.gstNumber || "");
    setAadhaarNumber(retailer.aadhaarNumber || "");

    setShopName(retailer.shop?.name || "");
    setShopAddress(retailer.shop?.address?.addressLine || "");
    setShopCity(retailer.shop?.address?.city || "");
    setShopState(retailer.shop?.address?.state || "");
    setShopPincode(retailer.shop?.address?.pincode || "");
    setShopCompleteAddress(retailer.shop?.completeAddress || "");

    setBanks(
      (retailer.banks || []).map((b) => ({
        name: b.name || "",
        bankMasterId: (b as { bankMasterId?: string }).bankMasterId,
        bank_id: (b as { bank_id?: string | number }).bank_id,
        bank_code: (b as { bank_code?: string }).bank_code,
        ifscCode: b.ifscCode || "",
        accountNumber: b.accountNumber || "",
        confirmAccountNumber: b.accountNumber || "",
        branchName: b.branchName || "",
        isPrimary: Boolean(b.isPrimary),
      }))
    );
    }, 0);
    return () => clearTimeout(timer);
  }, [open, retailer]);

  if (!open) return null;

  const updateBank = (idx: number, field: keyof BankRow, value: string | number | boolean | undefined) => {
    setBanks((prev) => prev.map((b, i) => (i === idx ? { ...b, [field]: value } : b)));
  };

  const handleBankSelect = (idx: number, bank: BankMasterItem | null) => {
    setBanks((prev) =>
      prev.map((b, i) =>
        i === idx
          ? bank
            ? {
                ...b,
                name: bank.bankName,
                bankMasterId: bank._id,
                bank_id: bank.bankId ?? bank.iin,
                bank_code: "",
              }
            : { ...b, name: "", bankMasterId: undefined, bank_id: undefined, bank_code: undefined }
          : b
      )
    );
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateAdminRetailerProfile(retailer.id, {
        firstName,
        lastName,
        fullName,
        fatherName,
        motherName,
        gender,
        maritalStatus,
        educationalQualification,
        email,
        mobile,
        dateOfBirth: dateOfBirth || null,
        panNumber,
        gstNumber,
        aadhaarNumber,
        shop: {
          name: shopName,
          completeAddress: shopCompleteAddress,
          address: {
            addressLine: shopAddress,
            city: shopCity,
            state: shopState,
            pincode: shopPincode,
          },
        },
        banks,
      });
      showToast("success", "Retailer profile updated successfully");
      onSaved();
      onClose();
    } catch (err) {
      showToast("error", err, "Failed to update retailer profile");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Edit Retailer Profile</h2>
            <p className="text-xs text-slate-500">{retailer.fullName || retailer.mobile}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* Personal Details */}
          <section>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#315bd1]">Personal Details</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="First Name"><input className={inputCls} value={firstName} onChange={(e) => setFirstName(e.target.value)} /></Field>
              <Field label="Last Name"><input className={inputCls} value={lastName} onChange={(e) => setLastName(e.target.value)} /></Field>
              <Field label="Full Name"><input className={inputCls} value={fullName} onChange={(e) => setFullName(e.target.value)} /></Field>
              <Field label="Father Name"><input className={inputCls} value={fatherName} onChange={(e) => setFatherName(e.target.value)} /></Field>
              <Field label="Mother Name"><input className={inputCls} value={motherName} onChange={(e) => setMotherName(e.target.value)} /></Field>
              <Field label="Gender">
                <select className={inputCls} value={gender} onChange={(e) => setGender(e.target.value)}>
                  <option value="">Select</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </Field>
              <Field label="Marital Status">
                <select className={inputCls} value={maritalStatus} onChange={(e) => setMaritalStatus(e.target.value)}>
                  <option value="">Select</option>
                  <option value="Single">Single</option>
                  <option value="Married">Married</option>
                  <option value="Widowed">Widowed</option>
                  <option value="Divorced">Divorced</option>
                </select>
              </Field>
              <Field label="Education"><input className={inputCls} value={educationalQualification} onChange={(e) => setEducationalQualification(e.target.value)} /></Field>
              <Field label="Date of Birth"><input type="date" className={inputCls} value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} /></Field>
              <Field label="Mobile"><input className={inputCls} value={mobile} onChange={(e) => setMobile(e.target.value)} /></Field>
              <Field label="Email"><input type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
              <Field label="PAN Number"><input className={inputCls} value={panNumber} onChange={(e) => setPanNumber(e.target.value.toUpperCase())} /></Field>
              <Field label="GST Number"><input className={inputCls} value={gstNumber} onChange={(e) => setGstNumber(e.target.value.toUpperCase())} /></Field>
              <Field label="Aadhaar Number"><input className={inputCls} value={aadhaarNumber} onChange={(e) => setAadhaarNumber(e.target.value)} /></Field>
            </div>
          </section>

          {/* Shop Details */}
          <section>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#315bd1]">Shop Details</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Shop Name"><input className={inputCls} value={shopName} onChange={(e) => setShopName(e.target.value)} /></Field>
              <Field label="Address Line"><input className={inputCls} value={shopAddress} onChange={(e) => setShopAddress(e.target.value)} /></Field>
              <Field label="City"><input className={inputCls} value={shopCity} onChange={(e) => setShopCity(e.target.value)} /></Field>
              <Field label="State"><input className={inputCls} value={shopState} onChange={(e) => setShopState(e.target.value)} /></Field>
              <Field label="Pincode"><input className={inputCls} value={shopPincode} onChange={(e) => setShopPincode(e.target.value)} /></Field>
              <Field label="Complete Address"><input className={inputCls} value={shopCompleteAddress} onChange={(e) => setShopCompleteAddress(e.target.value)} /></Field>
            </div>
          </section>

          {/* Bank Accounts */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#315bd1]">Bank Accounts</h3>
              <button
                type="button"
                onClick={() => setBanks((prev) => [...prev, { isPrimary: prev.length === 0 }])}
                className="rounded-lg border border-[#315bd1] bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#315bd1] hover:bg-[#315bd1] hover:text-white"
              >
                + Add Bank
              </button>
            </div>
            {banks.length === 0 && <p className="text-xs text-slate-400">No bank accounts. Click "Add Bank" to add one.</p>}
            <div className="space-y-3">
              {banks.map((bank, idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                      <input
                        type="checkbox"
                        checked={Boolean(bank.isPrimary)}
                        onChange={(e) => {
                          setBanks((prev) =>
                            prev.map((b, i) => ({ ...b, isPrimary: i === idx ? e.target.checked : e.target.checked ? false : b.isPrimary }))
                          );
                        }}
                      />
                      Primary Account
                    </label>
                    <button
                      type="button"
                      onClick={() => setBanks((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-xs font-semibold text-rose-500 hover:text-rose-700"
                    >
                      Remove
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <Field label="Bank Name *">
                      <BankDropdown
                        value={bank.name || ""}
                        banks={bankMasterList}
                        loading={loadingBanks}
                        onSelect={(b) => handleBankSelect(idx, b)}
                      />
                    </Field>
                    <Field label="Account Number *">
                      <input
                        className={inputCls}
                        value={bank.accountNumber || ""}
                        onChange={(e) => {
                          const v = e.target.value.replace(/\D/g, "").slice(0, 18);
                          updateBank(idx, "accountNumber", v);
                        }}
                        placeholder="Account number"
                        inputMode="numeric"
                      />
                    </Field>
                    <Field label="Confirm Account Number *">
                      <input
                        className={inputCls}
                        value={bank.confirmAccountNumber || ""}
                        onChange={(e) => {
                          const v = e.target.value.replace(/\D/g, "").slice(0, 18);
                          updateBank(idx, "confirmAccountNumber", v);
                        }}
                        placeholder="Re-enter account number"
                        inputMode="numeric"
                      />
                    </Field>
                    <Field label="IFSC Code *">
                      <input
                        className={`${inputCls} uppercase`}
                        value={bank.ifscCode || ""}
                        onChange={(e) => updateBank(idx, "ifscCode", e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11))}
                        placeholder="e.g. HDFC0001234"
                        maxLength={11}
                      />
                    </Field>
                    <Field label="Branch Name">
                      <input className={inputCls} value={bank.branchName || ""} onChange={(e) => updateBank(idx, "branchName", e.target.value)} placeholder="Branch" />
                    </Field>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-100 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#315bd1] px-6 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#274bbd] disabled:opacity-50"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}
