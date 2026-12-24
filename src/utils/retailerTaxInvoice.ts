import type { AdminRetailer, AdminTransaction } from "../types/admin/retailer";

const GST_RATE = 18;
const TDS_RATE = 0.5;
const GST_APPLICABLE_SERVICES = new Set(["DMT", "PAYOUT"]);
const SAC_CODE = "997119";

const COMPANY = {
  name: "AYYAAND PAY FINTECH PRIVATE LIMITED",
  address:
    "C/o Sri B. Channayya, Ter Bazar Main Road, Near Partana Panchayat, Kanakgiri, District Koppal, Karnataka - 583283, India",
  state: "KARNATAKA",
  stateCode: "29",
  email: "happypayfintech@gmail.com",
  mobile: "9741314333",
  pan: "ABECA9099H",
  gst: "29ABECA9099H1Z1",
};

const GST_STATE_CODES: Record<string, string> = {
  "JAMMU AND KASHMIR": "01",
  "HIMACHAL PRADESH": "02",
  PUNJAB: "03",
  CHANDIGARH: "04",
  UTTARAKHAND: "05",
  HARYANA: "06",
  DELHI: "07",
  RAJASTHAN: "08",
  "UTTAR PRADESH": "09",
  BIHAR: "10",
  SIKKIM: "11",
  "ARUNACHAL PRADESH": "12",
  NAGALAND: "13",
  MANIPUR: "14",
  MIZORAM: "15",
  TRIPURA: "16",
  MEGHALAYA: "17",
  ASSAM: "18",
  "WEST BENGAL": "19",
  JHARKHAND: "20",
  ODISHA: "21",
  CHHATTISGARH: "22",
  "MADHYA PRADESH": "23",
  GUJARAT: "24",
  "DADRA AND NAGAR HAVELI AND DAMAN AND DIU": "26",
  MAHARASHTRA: "27",
  KARNATAKA: "29",
  GOA: "30",
  LAKSHADWEEP: "31",
  KERALA: "32",
  "TAMIL NADU": "33",
  PUDUCHERRY: "34",
  "ANDAMAN AND NICOBAR ISLANDS": "35",
  TELANGANA: "36",
  "ANDHRA PRADESH": "37",
  LADAKH: "38",
};

export interface InvoiceLineItem {
  description: string;
  sac: string;
  taxableValue: number;
  gstRate: number;
  gstAmount: number;
  tdsAmount: number;
}

export interface RetailerTaxInvoice {
  invoiceNo: string;
  payoutRefNo: string;
  invoiceDate: string;
  invoicePeriod: string;
  supplier: {
    name: string;
    address: string;
    state: string;
    stateCode: string;
    email: string;
    mobile: string;
    pan: string;
    gst: string;
    actorId: string;
  };
  buyer: typeof COMPANY;
  lines: InvoiceLineItem[];
  taxableTotal: number;
  gstTotal: number;
  tdsTotal: number;
  totalAmount: number;
  recovery: number;
  roundOff: number;
  grandTotal: number;
  amountInWords: string;
  isInterState: boolean;
  hasGst: boolean;
  hasTds: boolean;
}

const round2 = (value: number) => Math.round((Number(value) || 0) * 100) / 100;

const clean = (value: unknown) => String(value ?? "").trim();

const formatMoney = (value: number) =>
  round2(value).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const formatInvoiceDate = (date: Date) =>
  date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

const toDateOnly = (value?: string) => {
  const raw = clean(value);
  if (!raw) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return "";
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  const day = String(parsed.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const formatPeriodLabel = (startDate: string, endDate: string) => {
  const startValue = toDateOnly(startDate);
  const endValue = toDateOnly(endDate);
  if (!startValue && !endValue) return "ALL TRANSACTIONS";

  const start = new Date(`${startValue || endValue}T00:00:00`);
  const end = new Date(`${endValue || startValue}T00:00:00`);
  const monthYear = (d: Date) =>
    d
      .toLocaleDateString("en-GB", { month: "short", year: "numeric" })
      .toUpperCase();
  if (monthYear(start) === monthYear(end)) return monthYear(start);
  return `${formatInvoiceDate(start)} TO ${formatInvoiceDate(end)}`;
};

const resolveInvoicePeriod = (
  startDate: string,
  endDate: string,
  transactions: AdminTransaction[]
) => {
  const startValue = toDateOnly(startDate);
  const endValue = toDateOnly(endDate);
  if (startValue || endValue) {
    return formatPeriodLabel(startValue, endValue);
  }

  const txDates = transactions
    .map((tx) => toDateOnly(tx.createdAt))
    .filter(Boolean)
    .sort();
  if (!txDates.length) return "ALL TRANSACTIONS";
  return formatPeriodLabel(txDates[0], txDates[txDates.length - 1]);
};

const resolveStateCode = (state?: string, stateCode?: string, gst?: string) => {
  const fromGst = clean(gst).slice(0, 2);
  if (/^\d{2}$/.test(fromGst)) return fromGst;
  const fromField = clean(stateCode);
  if (/^\d{2}$/.test(fromField)) return fromField;
  return GST_STATE_CODES[clean(state).toUpperCase()] || "";
};

const panFromGst = (gst?: string) => {
  const value = clean(gst).toUpperCase();
  return value.length >= 12 ? value.slice(2, 12) : "";
};

const retailerAddress = (retailer: AdminRetailer) => {
  if (retailer.shop?.completeAddress) return retailer.shop.completeAddress;
  return [
    retailer.shop?.address?.addressLine,
    retailer.shop?.address?.city,
    retailer.shop?.address?.state,
    retailer.shop?.address?.pincode,
  ]
    .filter(Boolean)
    .join(", ");
};

const ONES = [
  "",
  "ONE",
  "TWO",
  "THREE",
  "FOUR",
  "FIVE",
  "SIX",
  "SEVEN",
  "EIGHT",
  "NINE",
  "TEN",
  "ELEVEN",
  "TWELVE",
  "THIRTEEN",
  "FOURTEEN",
  "FIFTEEN",
  "SIXTEEN",
  "SEVENTEEN",
  "EIGHTEEN",
  "NINETEEN",
];
const TENS = ["", "", "TWENTY", "THIRTY", "FORTY", "FIFTY", "SIXTY", "SEVENTY", "EIGHTY", "NINETY"];

const twoDigits = (num: number) => {
  if (num < 20) return ONES[num];
  return `${TENS[Math.floor(num / 10)]}${num % 10 ? ` ${ONES[num % 10]}` : ""}`.trim();
};

const threeDigits = (num: number) => {
  const hundred = Math.floor(num / 100);
  const rest = num % 100;
  if (!hundred) return twoDigits(rest);
  return `${ONES[hundred]} HUNDRED${rest ? ` ${twoDigits(rest)}` : ""}`;
};

export const amountInIndianWords = (amount: number) => {
  const rounded = round2(amount);
  const rupees = Math.floor(rounded);
  const paise = Math.round((rounded - rupees) * 100);
  if (rupees === 0 && paise === 0) return "RUPEES ZERO ONLY";

  const crore = Math.floor(rupees / 10000000);
  const lakh = Math.floor((rupees % 10000000) / 100000);
  const thousand = Math.floor((rupees % 100000) / 1000);
  const hundred = rupees % 1000;

  const parts: string[] = [];
  if (crore) parts.push(`${threeDigits(crore)} CRORE`);
  if (lakh) parts.push(`${twoDigits(lakh)} LAKH`);
  if (thousand) parts.push(`${twoDigits(thousand)} THOUSAND`);
  if (hundred) parts.push(threeDigits(hundred));

  let words = `RUPEES ${parts.join(" ") || "ZERO"}`;
  if (paise) words += ` AND ${twoDigits(paise)} PAISE`;
  return `${words} ONLY`;
};

const commissionOf = (tx: AdminTransaction, isDistributor: boolean) => {
  const breakdown = tx.commissionBreakdown || {};
  if (isDistributor) {
    const gross = Number(breakdown.distributorCommission || 0);
    if (gross > 0) {
      return {
        gross,
        tds: Number(breakdown.distributorTds || 0),
        gst: Number(breakdown.distributorGst || 0),
      };
    }
  }
  return {
    gross: Number(breakdown.retailerCommission || tx.commissionEarned || 0),
    tds: Number(breakdown.retailerTds || 0),
    gst: Number(breakdown.retailerGst || 0),
  };
};

export const buildRetailerTaxInvoice = ({
  retailer,
  transactions,
  startDate,
  endDate,
  isDistributor = false,
}: {
  retailer: AdminRetailer;
  transactions: AdminTransaction[];
  startDate?: string;
  endDate?: string;
  isDistributor?: boolean;
}): RetailerTaxInvoice => {
  const grouped = new Map<string, InvoiceLineItem>();

  transactions.forEach((tx) => {
    if (tx.status !== "success") return;
    const { gross, tds, gst } = commissionOf(tx, isDistributor);
    if (gross <= 0) return;

    const service = clean(tx.service).toUpperCase() || "OTHER";
    const computedTds = tds > 0 ? tds : round2(gross * (TDS_RATE / 100));
    const computedGst =
      gst > 0
        ? gst
        : GST_APPLICABLE_SERVICES.has(service)
        ? round2(gross * (GST_RATE / 100))
        : 0;

    const current = grouped.get(service) || {
      description: `${service} COMMISSION`,
      sac: SAC_CODE,
      taxableValue: 0,
      gstRate: computedGst > 0 ? GST_RATE : 0,
      gstAmount: 0,
      tdsAmount: 0,
    };
    current.taxableValue = round2(current.taxableValue + gross);
    current.gstAmount = round2(current.gstAmount + computedGst);
    current.tdsAmount = round2(current.tdsAmount + computedTds);
    if (current.gstAmount > 0) current.gstRate = GST_RATE;
    grouped.set(service, current);
  });

  const lines = Array.from(grouped.values());
  const taxableTotal = round2(lines.reduce((sum, line) => sum + line.taxableValue, 0));
  const gstTotal = round2(lines.reduce((sum, line) => sum + line.gstAmount, 0));
  const tdsTotal = round2(lines.reduce((sum, line) => sum + line.tdsAmount, 0));
  const totalAmount = round2(taxableTotal + gstTotal);
  const recovery = tdsTotal;
  const payable = round2(totalAmount - recovery);
  const grandTotal = Math.round(payable);
  const roundOff = round2(grandTotal - payable);

  const gst = clean(retailer.gstNumber).toUpperCase();
  const pan = clean(retailer.panNumber).toUpperCase() || panFromGst(gst);
  const state = clean(retailer.shop?.address?.state).toUpperCase();
  const stateCode = resolveStateCode(state, retailer.shop?.address?.stateCode, gst);
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(
    now.getDate()
  ).padStart(2, "0")}${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}${String(
    now.getSeconds()
  ).padStart(2, "0")}`;
  const actorId = clean(retailer.retailerId) || clean(retailer.outletId) || retailer.id;
  const invoiceNo = `${stamp}${actorId.replace(/\W/g, "").slice(-6) || "000000"}`;

  return {
    invoiceNo,
    payoutRefNo: invoiceNo,
    invoiceDate: formatInvoiceDate(now),
    invoicePeriod: resolveInvoicePeriod(startDate || "", endDate || "", transactions),
    supplier: {
      name: clean(retailer.shop?.name) || clean(retailer.fullName) || "RETAILER",
      address: retailerAddress(retailer) || "-",
      state: state || "-",
      stateCode: stateCode || "-",
      email: clean(retailer.email) || "-",
      mobile: clean(retailer.mobile) || "-",
      pan: pan || "-",
      gst: gst || "-",
      actorId,
    },
    buyer: COMPANY,
    lines,
    taxableTotal,
    gstTotal,
    tdsTotal,
    totalAmount,
    recovery,
    roundOff,
    grandTotal,
    amountInWords: amountInIndianWords(grandTotal),
    isInterState: Boolean(stateCode && stateCode !== COMPANY.stateCode),
    hasGst: gstTotal > 0,
    hasTds: tdsTotal > 0,
  };
};

const cell = (value: string | number, extra = "") =>
  `<td style="border:1px solid #000;padding:3px 4px;font-size:11px;${extra}">${value}</td>`;

export const renderRetailerTaxInvoiceHtml = (invoice: RetailerTaxInvoice) => {
  const gstHeader = invoice.hasGst
    ? invoice.isInterState
      ? "IGST"
      : "CGST / SGST"
    : "GST";
  const emptyRows = Math.max(0, 8 - invoice.lines.length);
  const lineRows = invoice.lines
    .map(
      (line) => `
        <tr>
          ${cell("A")}
          ${cell(line.description)}
          ${cell(line.sac, "text-align:center")}
          ${cell("")}
          ${cell("")}
          ${cell(formatMoney(line.taxableValue), "text-align:right")}
          ${cell("")}
          ${cell(formatMoney(line.taxableValue), "text-align:right")}
          ${cell(line.gstRate ? `${line.gstRate.toFixed(2)}` : "0.00", "text-align:right")}
          ${cell(formatMoney(line.gstAmount), "text-align:right")}
        </tr>`
    )
    .join("");

  const blankRows = Array.from({ length: emptyRows })
    .map(
      () => `
        <tr>
          ${cell("&nbsp;")}${cell("")}${cell("")}${cell("")}${cell("")}${cell("")}${cell("")}${cell("")}${cell("")}${cell("")}
        </tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Tax Invoice ${invoice.invoiceNo}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #000; margin: 10px; font-size: 11px; }
    table { border-collapse: collapse; width: 100%; table-layout: fixed; }
    td { word-wrap: break-word; overflow-wrap: break-word; }
    .title { text-align: center; font-size: 16px; font-weight: 700; padding: 6px; }
    .muted { font-size: 11px; }
    @media print { body { margin: 8px; } }
  </style>
</head>
<body>
  <table>
    <tr><td colspan="4" class="title" style="border:1px solid #000;">TAX INVOICE</td></tr>
    <tr>
      ${cell(`<b>Invoice Period</b>`)}
      ${cell(`: ${invoice.invoicePeriod}`)}
      ${cell(`<b>Invoice No.</b>`)}
      ${cell(`: ${invoice.invoiceNo}`)}
    </tr>
    <tr>
      ${cell(`<b>Payout Transaction Ref No.</b>`)}
      ${cell(`: ${invoice.payoutRefNo}`)}
      ${cell(`<b>Invoice Date</b>`)}
      ${cell(`: ${invoice.invoiceDate}`)}
    </tr>
    <tr>
      <td colspan="2" style="border:1px solid #000;padding:6px;vertical-align:top;">
        <b>Supplier Information</b><br/>
        <b>${invoice.supplier.name.toUpperCase()}</b><br/>
        ${invoice.supplier.address}<br/><br/>
        State Name &nbsp;&nbsp;: ${invoice.supplier.state}<br/>
        State Code &nbsp;&nbsp;: ${invoice.supplier.stateCode}<br/>
        Email &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: ${invoice.supplier.email}<br/>
        Mobile &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: ${invoice.supplier.mobile}<br/>
        PAN No. &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: ${invoice.supplier.pan}<br/>
        GST No. &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: ${invoice.supplier.gst}<br/>
        ACTOR ID &nbsp;&nbsp;&nbsp;: ${invoice.supplier.actorId}
      </td>
      <td colspan="2" style="border:1px solid #000;padding:6px;vertical-align:top;">
        <b>Buyer Information</b><br/>
        <b>${invoice.buyer.name}</b><br/>
        ${invoice.buyer.address}<br/><br/>
        State Name &nbsp;&nbsp;: ${invoice.buyer.state}<br/>
        State Code &nbsp;&nbsp;: ${invoice.buyer.stateCode}<br/>
        PAN No. &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: ${invoice.buyer.pan}<br/>
        GST No. &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: ${invoice.buyer.gst}
      </td>
    </tr>
  </table>

  <table style="margin-top:-1px;">
    <colgroup>
      <col style="width:5%" />
      <col style="width:18%" />
      <col style="width:9%" />
      <col style="width:7%" />
      <col style="width:9%" />
      <col style="width:10%" />
      <col style="width:9%" />
      <col style="width:12%" />
      <col style="width:10%" />
      <col style="width:11%" />
    </colgroup>
    <tr>
      ${cell("<b>Sn.</b>", "text-align:center")}
      ${cell("<b>Description</b>", "text-align:center")}
      ${cell("<b>SAC</b>", "text-align:center")}
      ${cell("<b>UOM</b>", "text-align:center")}
      ${cell("<b>Unit Price</b>", "text-align:center")}
      ${cell("<b>Total</b>", "text-align:center")}
      ${cell("<b>Discount</b>", "text-align:center")}
      ${cell("<b>Taxable Value</b>", "text-align:center")}
      ${cell(`<b>${gstHeader}<br/>Rate (%)</b>`, "text-align:center")}
      ${cell(`<b>${gstHeader}<br/>Amount</b>`, "text-align:center")}
    </tr>
    ${lineRows}
    ${blankRows}
    <tr>
      ${cell("<b>B</b>")}
      ${cell("<b>TOTAL</b>")}
      ${cell("")}${cell("")}${cell("")}
      ${cell(`<b>${formatMoney(invoice.taxableTotal)}</b>`, "text-align:right")}
      ${cell("")}
      ${cell(`<b>${formatMoney(invoice.taxableTotal)}</b>`, "text-align:right")}
      ${cell("")}
      ${cell(`<b>${formatMoney(invoice.gstTotal)}</b>`, "text-align:right")}
    </tr>
    <tr>
      ${cell("<b>C</b>")}
      ${cell("<b>TOTAL AMOUNT</b>")}
      <td colspan="7" style="border:1px solid #000;"></td>
      ${cell(`<b>${formatMoney(invoice.totalAmount)}</b>`, "text-align:right")}
    </tr>
    <tr>
      ${cell("<b>D</b>")}
      ${cell(`<b>OTHER (RECOVERY)${invoice.hasTds ? " / TDS" : ""}</b>`)}
      <td colspan="7" style="border:1px solid #000;"></td>
      ${cell(formatMoney(invoice.recovery), "text-align:right")}
    </tr>
    <tr>
      ${cell("<b>E</b>")}
      ${cell("<b>ROUND OFF(+/-)</b>")}
      <td colspan="7" style="border:1px solid #000;"></td>
      ${cell(formatMoney(invoice.roundOff), "text-align:right")}
    </tr>
    <tr>
      ${cell("<b>F</b>")}
      ${cell("<b>GRAND TOTAL (RS.)</b>")}
      <td colspan="7" style="border:1px solid #000;"></td>
      ${cell(`<b>${formatMoney(invoice.grandTotal)}</b>`, "text-align:right")}
    </tr>
    <tr>
      <td colspan="10" style="border:1px solid #000;padding:5px;">
        <b>Amount in words: ${invoice.amountInWords}</b>
      </td>
    </tr>
  </table>

  <p style="margin-top:28px;"><b>For ${invoice.supplier.name.toUpperCase()}</b></p>
  <p class="muted" style="margin-top:48px;">
    This is a computer generated tax invoice and hence no physical signature is required.
    ${invoice.hasGst ? " GST is included where applicable." : ""}
    ${invoice.hasTds ? " TDS is recovered under Other (Recovery)." : ""}
  </p>
</body>
</html>`;
};

