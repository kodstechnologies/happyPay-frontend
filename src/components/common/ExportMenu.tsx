import { useEffect, useRef, useState } from "react";
import { ChevronDown, Download, FileSpreadsheet, FileText, FileType } from "lucide-react";
import { runTableExport, type ExportFormat, type ExportTableOptions } from "../../utils/tableExport";
import { showToast } from "../../utils/toast";

interface ExportMenuProps {
  /** Export payload builder — called when a format is picked */
  getExportData: () => ExportTableOptions | Promise<ExportTableOptions>;
  disabled?: boolean;
  label?: string;
  className?: string;
}

const FORMATS: { id: ExportFormat; label: string; icon: typeof FileText }[] = [
  { id: "pdf", label: "PDF Document", icon: FileText },
  { id: "excel", label: "Excel (.xlsx)", icon: FileSpreadsheet },
  { id: "word", label: "Word (.docx)", icon: FileType },
  { id: "csv", label: "CSV", icon: FileSpreadsheet },
];

export default function ExportMenu({ getExportData, disabled, label = "Export", className = "" }: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleExport = async (format: ExportFormat) => {
    setOpen(false);
    setExporting(format);
    try {
      await runTableExport(format, await getExportData());
      showToast("success", `Exported as ${format.toUpperCase()}`);
    } catch (err) {
      console.error("Export failed:", err);
      showToast("error", err, "Export failed. Please try again.");
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className={`relative inline-block ${className}`} ref={ref}>
      <button
        type="button"
        disabled={disabled || exporting !== null}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
      >
        <Download className="h-3.5 w-3.5" />
        <span>{exporting ? `Exporting ${exporting.toUpperCase()}...` : label}</span>
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          {FORMATS.map(({ id, label: fmtLabel, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => void handleExport(id)}
              className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-semibold text-slate-700 transition hover:bg-[#faf7ff] hover:text-[#7c3aed]"
            >
              <Icon className="h-4 w-4 text-slate-400" />
              {fmtLabel}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
