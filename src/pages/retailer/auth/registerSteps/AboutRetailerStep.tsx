import {
  useRef,
  useState,
  forwardRef,
  useImperativeHandle,
} from "react";
import {
  UserRound,
  Camera,
  UsersRound,
  Heart,
  GraduationCap,
  Check,
  ChevronDown,
  CalendarDays,
  Loader2,
  ShieldCheck,
} from "lucide-react";

import { showToast } from "../../../../utils/toast";
import {
  updateRetailerAboutDetails,
  type CurrentRegistrationStepResult,
} from "../../../../services/api/retailer/retailerAuthApi";

export type AboutRetailerStepHandle = {
  submit: () => Promise<boolean>;
};

type AboutRetailerStepProps = {
  userId?: string;
  initialData?: CurrentRegistrationStepResult["filledData"] | null;
};

const GENDER_TO_CODE: Record<string, "M" | "F" | "T"> = {
  Male: "M",
  Female: "F",
  Other: "T",
};

const AboutRetailerStep = forwardRef<
  AboutRetailerStepHandle,
  AboutRetailerStepProps
>(({ userId: userIdProp, initialData }, ref) => {
  const userId =
    userIdProp || localStorage.getItem("retailerUserId") || undefined;

  const selfieInputRef = useRef<HTMLInputElement | null>(null);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [selfie, setSelfie] = useState<File | null>(null);
  const [existingSelfie, setExistingSelfie] = useState<string | null>(null);
  const [selfieError, setSelfieError] = useState("");
  const [gender, setGender] = useState("");
  const [maritalStatus, setMaritalStatus] = useState("");
  const [education, setEducation] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [fatherName, setFatherName] = useState("");
  const [motherName, setMotherName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [submitting, setSubmitting] = useState(false);

  // File size validation (5 MB limit)
  const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB in bytes

  const validateFileSize = (file: File): boolean => {
    if (file.size > MAX_FILE_SIZE) {
      const sizeInMB = (file.size / (1024 * 1024)).toFixed(2);
      setSelfieError(`File size (${sizeInMB} MB) exceeds 5 MB limit`);
      return false;
    }
    setSelfieError("");
    return true;
  };

  const [prevInitialData, setPrevInitialData] = useState(initialData);

  if (initialData !== prevInitialData) {
    setPrevInitialData(initialData);
    if (initialData) {
      if (initialData.firstName) {
        setFirstName(initialData.firstName || "");
      }

      if (initialData.lastName) {
        setLastName(initialData.lastName || "");
      }

      if (initialData.fullName || initialData.name) {
        // fullName is optional now, auto-generated from firstName + lastName
      }

      if (initialData.dateOfBirth || initialData.dob) {
        const d = (initialData.dateOfBirth || initialData.dob) as string;
        if (d.includes("-")) {
          const [yyyy, mm, dd] = d.split("T")[0].split("-");
          if (yyyy && mm && dd) setDateOfBirth(`${yyyy}-${mm}-${dd}`);
        } else {
          setDateOfBirth(d);
        }
      }

      if (initialData.gender) {
        const g = initialData.gender.toUpperCase();
        if (g === "M" || g === "MALE") setGender("Male");
        else if (g === "F" || g === "FEMALE") setGender("Female");
        else if (g === "T" || g === "OTHER") setGender("Other");
        else setGender(initialData.gender);
      }

      if (initialData.maritalStatus) {
        setMaritalStatus(initialData.maritalStatus);
      }

      if (initialData.educationalQualification) {
        setEducation(initialData.educationalQualification);
      }

      if (initialData.fatherName) {
        setFatherName(initialData.fatherName);
      }

      if (initialData.motherName) {
        setMotherName(initialData.motherName);
      }

      if (initialData.selfie) {
        setExistingSelfie(initialData.selfie);
      }
    }
  }

  // ==========================================================
  // FILE
  // ==========================================================
  const handleSelfieUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (validateFileSize(file)) {
        setSelfie(file);
        setSelfieError("");
      }
    }
  };

  // ==========================================================
  // DOB input
  // ==========================================================
  const handleDobChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setDateOfBirth(e.target.value);
  };

  // ==========================================================
  // SUBMIT (called by parent's Continue button)
  // ==========================================================
  const handleSubmit = async (): Promise<boolean> => {
    if (!userId) {
      showToast("error", "User not registered. Please complete step 1.");
      return false;
    }
    if (!firstName.trim()) {
      showToast("error", "First name is required.");
      return false;
    }
    // Last name is optional - auto-set to "NA" if empty
    if (!dateOfBirth) {
      showToast("error", "Date of birth is required.");
      return false;
    }
    // Validate date format (YYYY-MM-DD)
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(dateOfBirth)) {
      showToast("error", "Please enter a valid date of birth.");
      return false;
    }
    const dateObj = new Date(dateOfBirth);
    if (isNaN(dateObj.getTime())) {
      showToast("error", "Please enter a valid date of birth.");
      return false;
    }
    if (!gender) {
      showToast("error", "Gender is required.");
      return false;
    }
    if (!maritalStatus) {
      showToast("error", "Marital status is required.");
      return false;
    }
    if (!education.trim()) {
      showToast("error", "Educational qualification is required.");
      return false;
    }
    if (!selfie && !existingSelfie) {
      showToast("error", "Selfie is required.");
      return false;
    }
    if (!password) {
      showToast("error", "Password is required.");
      return false;
    }
    if (password.length < 8) {
      showToast("error", "Password must be at least 8 characters.");
      return false;
    }
    if (!/(?=.*[a-zA-Z])(?=.*\d)/.test(password)) {
      showToast("error", "Password must contain at least one letter and one number.");
      return false;
    }
    if (password !== confirmPassword) {
      showToast("error", "Passwords do not match.");
      return false;
    }

    const genderCode = GENDER_TO_CODE[gender] ?? "M";

    console.log("Submitting dateOfBirth:", dateOfBirth);
    setSubmitting(true);
    try {
      await updateRetailerAboutDetails({
        userId,
        firstName: firstName.trim(),
        lastName: lastName.trim() || "NA",
        dateOfBirth: dateOfBirth,
        gender: genderCode,
        maritalStatus,
        educationalQualification: education.trim(),
        fatherName: fatherName.trim(),
        motherName: motherName.trim(),
        password,
        confirmPassword,
        // Send the new File if chosen; fall back to the existing URL so the
        // backend validateAboutFiles middleware sees req.body.selfie and passes.
        selfie: selfie ?? existingSelfie,
      });

      return true;
    } catch (err) {
      showToast("error", err, "Failed to save details");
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
  return (
    <div className="space-y-6">
      {/* FIRST NAME */}
      <div>
        <label
          htmlFor="retailer-first-name"
          className="mb-2.5 block text-[14px] font-semibold text-[#172033]"
        >
          First Name <span className="text-red-500">*</span>
        </label>
        <div className="relative">
          <UserRound
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#8992a3]"
            strokeWidth={2}
          />
          <input
            id="retailer-first-name"
            name="firstName"
            type="text"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            placeholder="Enter your first name"
            className={`h-[54px] w-full rounded-xl border bg-[#fafbfd] pl-12 pr-5 text-[14px] font-medium text-[#172033] outline-none transition-all placeholder:text-[#a1a8b5] focus:border-[#7c3aed] focus:bg-white focus:ring-4 focus:ring-[#7c3aed]/10 ${firstName ? "border-[#7c3aed]" : "border-[#dfe3e9]"
              }`}
          />
        </div>
      </div>

      {/* LAST NAME */}
      <div>
        <label
          htmlFor="retailer-last-name"
          className="mb-2.5 block text-[14px] font-semibold text-[#172033]"
        >
          Last Name <span className="text-[12px] text-[#8992a3] font-normal">(Optional)</span>
        </label>
        <div className="relative">
          <UserRound
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#8992a3]"
            strokeWidth={2}
          />
          <input
            id="retailer-last-name"
            name="lastName"
            type="text"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            placeholder="Enter your last name (leave blank for NA)"
            className={`h-[54px] w-full rounded-xl border bg-[#fafbfd] pl-12 pr-5 text-[14px] font-medium text-[#172033] outline-none transition-all placeholder:text-[#a1a8b5] focus:border-[#7c3aed] focus:bg-white focus:ring-4 focus:ring-[#7c3aed]/10 ${lastName ? "border-[#7c3aed]" : "border-[#dfe3e9]"
              }`}
          />
        </div>
      </div>

      {/* FATHER'S NAME */}
      <div>
        <label
          htmlFor="retailer-father-name"
          className="mb-2.5 block text-[14px] font-semibold text-[#172033]"
        >
          Father's Name
        </label>
        <div className="relative">
          <UserRound
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#8992a3]"
            strokeWidth={2}
          />
          <input
            id="retailer-father-name"
            name="fatherName"
            type="text"
            value={fatherName}
            onChange={(e) => setFatherName(e.target.value)}
            placeholder="Enter your father's name"
            className={`h-[54px] w-full rounded-xl border bg-[#fafbfd] pl-12 pr-5 text-[14px] font-medium text-[#172033] outline-none transition-all placeholder:text-[#a1a8b5] focus:border-[#7c3aed] focus:bg-white focus:ring-4 focus:ring-[#7c3aed]/10 ${fatherName ? "border-[#7c3aed]" : "border-[#dfe3e9]"
              }`}
          />
        </div>
      </div>

      {/* MOTHER'S NAME */}
      <div>
        <label
          htmlFor="retailer-mother-name"
          className="mb-2.5 block text-[14px] font-semibold text-[#172033]"
        >
          Mother's Name
        </label>
        <div className="relative">
          <UserRound
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#8992a3]"
            strokeWidth={2}
          />
          <input
            id="retailer-mother-name"
            name="motherName"
            type="text"
            value={motherName}
            onChange={(e) => setMotherName(e.target.value)}
            placeholder="Enter your mother's name"
            className={`h-[54px] w-full rounded-xl border bg-[#fafbfd] pl-12 pr-5 text-[14px] font-medium text-[#172033] outline-none transition-all placeholder:text-[#a1a8b5] focus:border-[#7c3aed] focus:bg-white focus:ring-4 focus:ring-[#7c3aed]/10 ${motherName ? "border-[#7c3aed]" : "border-[#dfe3e9]"
              }`}
          />
        </div>
      </div>

      {/* PASSWORD */}
      <div>
        <label
          htmlFor="retailer-password"
          className="mb-2.5 block text-[14px] font-semibold text-[#172033]"
        >
          Password <span className="text-red-500">*</span>
        </label>
        <input
          id="retailer-password"
          name="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Min 8 chars, must include a letter and a number"
          autoComplete="new-password"
          className={`h-[54px] w-full rounded-xl border bg-[#fafbfd] px-5 text-[14px] font-medium text-[#172033] outline-none transition-all placeholder:text-[#a1a8b5] focus:border-[#7c3aed] focus:bg-white focus:ring-4 focus:ring-[#7c3aed]/10 ${password ? "border-[#7c3aed]" : "border-[#dfe3e9]"
            }`}
        />
      </div>

      {/* CONFIRM PASSWORD */}
      <div>
        <label
          htmlFor="retailer-confirm-password"
          className="mb-2.5 block text-[14px] font-semibold text-[#172033]"
        >
          Confirm Password <span className="text-red-500">*</span>
        </label>
        <input
          id="retailer-confirm-password"
          name="confirmPassword"
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Re-enter your password"
          autoComplete="new-password"
          className={`h-[54px] w-full rounded-xl border bg-[#fafbfd] px-5 text-[14px] font-medium text-[#172033] outline-none transition-all placeholder:text-[#a1a8b5] focus:border-[#7c3aed] focus:bg-white focus:ring-4 focus:ring-[#7c3aed]/10 ${confirmPassword ? "border-[#7c3aed]" : "border-[#dfe3e9]"
            }`}
        />
      </div>

      {/* SELFIE */}
      <div>
        <label className="mb-2.5 block text-[14px] font-semibold text-[#172033]">
          Selfie <span className="text-red-500">*</span>
        </label>
        <input
          ref={selfieInputRef}
          type="file"
          accept="image/*"
          capture="user"
          name="selfie"
          onChange={handleSelfieUpload}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => selfieInputRef.current?.click()}
          className={`flex min-h-[150px] w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 text-center transition-all ${selfieError
              ? "border-[#d85b5b] bg-[#fef2f2]"
              : selfie || existingSelfie
                ? "border-[#b9e8d4] bg-[#f3fcf8]"
                : "border-[#dfe3e9] bg-[#fafbfd] hover:border-[#7c3aed] hover:bg-[#f3f6ff]"
            }`}
        >
          {selfie || existingSelfie ? (
            <>
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#e2f7ef]">
                <Check className="h-6 w-6 text-[#08a77e]" strokeWidth={2.5} />
              </div>
              <span className="mt-3 max-w-full truncate px-4 text-[14px] font-semibold text-[#087b5d]">
                {selfie ? selfie.name : "Selfie uploaded (Click to replace)"}
              </span>
              <span className="mt-1 text-[12px] text-[#6d8078]">
                Selfie uploaded successfully
              </span>
            </>
          ) : (
            <>
              <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${selfieError ? "bg-[#fee2e2]" : "bg-[#edf1fc]"}`}>
                <Camera className="h-6 w-6 text-[#7c3aed]" strokeWidth={2} />
              </div>
              <span className="mt-3 text-[14px] font-semibold text-[#172033]">
                Upload Selfie
              </span>
              <span className={`mt-1 text-[12px] ${selfieError ? "text-[#d85b5b]" : "text-[#8992a3]"}`}>
                {selfieError || "Click to select an image"}
              </span>
            </>
          )}
        </button>
        {selfieError && (
          <p className="mt-2 text-[12px] font-medium text-[#d85b5b]">
            {selfieError}
          </p>
        )}
      </div>

      {/* DOB */}
      <div>
        <label
          htmlFor="retailer-dob"
          className="mb-2.5 block text-[14px] font-semibold text-[#172033]"
        >
          Date of Birth <span className="text-red-500">*</span>
        </label>
        <div className="relative">
          <CalendarDays
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#8992a3]"
            strokeWidth={2}
          />
          <input
            id="retailer-dob"
            name="dateOfBirth"
            type="date"
            value={dateOfBirth}
            onChange={handleDobChange}
            max={new Date().toISOString().split('T')[0]}
            className={`h-[54px] w-full rounded-xl border bg-[#fafbfd] pl-12 pr-5 text-[14px] font-medium text-[#172033] outline-none transition-all placeholder:text-[#a1a8b5] focus:border-[#7c3aed] focus:bg-white focus:ring-4 focus:ring-[#7c3aed]/10 ${dateOfBirth ? "border-[#7c3aed]" : "border-[#dfe3e9]"
              }`}
          />
        </div>
      </div>

      {/* GENDER */}
      <SelectField
        label="Gender"
        name="gender"
        value={gender}
        onChange={setGender}
        icon={<UsersRound />}
        options={["Male", "Female", "Other"]}
        required
      />

      {/* MARITAL STATUS */}
      <SelectField
        label="Marital Status"
        name="maritalStatus"
        value={maritalStatus}
        onChange={setMaritalStatus}
        icon={<Heart />}
        options={["Single", "Married", "Divorced", "Widowed", "Other"]}
        required
      />

      {/* EDUCATIONAL QUALIFICATION */}
      <div>
        <label
          htmlFor="retailer-education"
          className="mb-2.5 block text-[14px] font-semibold text-[#172033]"
        >
          Educational Qualification <span className="text-red-500">*</span>
        </label>
        <div className="relative">
          <GraduationCap
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#8992a3]"
            strokeWidth={2}
          />
          <input
            id="retailer-education"
            name="educationalQualification"
            type="text"
            value={education}
            onChange={(e) => setEducation(e.target.value)}
            placeholder="e.g. Graduate, 12th, B.Com"
            className={`h-[54px] w-full rounded-xl border bg-[#fafbfd] pl-12 pr-5 text-[14px] font-medium text-[#172033] outline-none transition-all placeholder:text-[#a1a8b5] focus:border-[#7c3aed] focus:bg-white focus:ring-4 focus:ring-[#7c3aed]/10 ${education ? "border-[#7c3aed]" : "border-[#dfe3e9]"
              }`}
          />
        </div>
      </div>

      {/* Submitting indicator — parent button stays clickable */}
      {submitting && (
        <div className="flex items-center justify-center gap-2 text-[12px] text-[#7c3aed]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Saving your details...
        </div>
      )}

      <div className="flex items-center justify-center gap-2 pt-1 text-[11px] text-[#9aa1ae]">
        <ShieldCheck className="h-3.5 w-3.5 text-[#7c3aed]" strokeWidth={2} />
        <span>Your personal details are securely stored.</span>
      </div>
    </div>
  );
});

AboutRetailerStep.displayName = "AboutRetailerStep";

/* ============================================================
   SELECT FIELD
============================================================ */
interface SelectFieldProps {
  label: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  icon: React.ReactNode;
  options: string[];
  required?: boolean;
}

const SelectField = ({
  label,
  name,
  value,
  onChange,
  icon,
  options,
  required = false,
}: SelectFieldProps) => (
  <div>
    <label className="mb-2.5 block text-[14px] font-semibold text-[#172033]">
      {label} {required && <span className="text-red-500">*</span>}
    </label>
    <div className="relative">
      <div className="pointer-events-none absolute left-4 top-1/2 z-10 -translate-y-1/2 text-[#8992a3] [&>svg]:h-5 [&>svg]:w-5">
        {icon}
      </div>
      <select
        name={name}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`h-[54px] w-full appearance-none rounded-xl border bg-[#fafbfd] pl-12 pr-11 text-[14px] font-medium text-[#172033] outline-none transition-all focus:border-[#7c3aed] focus:bg-white focus:ring-4 focus:ring-[#7c3aed]/10 ${value ? "border-[#7c3aed]" : "border-[#dfe3e9]"
          }`}
      >
        <option value="">Select {label}</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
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

export default AboutRetailerStep;