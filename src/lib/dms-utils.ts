// Shared DMS Utilities: Dynamic GST Split, Indian Rupees in Words, Next-Day 11:59 PM Lockout, 4-Day PO SLA

export interface ComputedGstLine {
  taxableAmount: number;
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTax: number;
  lineTotal: number;
}

export function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export function extractStateCode(gstin?: string, fallbackStateCode?: string): string {
  const clean = String(gstin || '').trim();
  if (/^\d{2}/.test(clean)) return clean.slice(0, 2);
  const fb = String(fallbackStateCode || '').trim();
  if (/^\d{2}$/.test(fb)) return fb;
  return '29'; // Default Karnataka
}

export function isInterStateSupply(
  sellerGstin?: string,
  sellerStateCode?: string,
  buyerGstin?: string,
  buyerStateCode?: string
): boolean {
  const sCode = extractStateCode(sellerGstin, sellerStateCode);
  const bCode = extractStateCode(buyerGstin, buyerStateCode);
  if (!buyerGstin && !buyerStateCode) return false;
  return sCode !== bCode;
}

export function computeLineGst(
  billedQty: number,
  unitPrice: number,
  gstRate: number,
  interState: boolean
): ComputedGstLine {
  const qty = Math.max(0, Number(billedQty) || 0);
  const price = Math.max(0, Number(unitPrice) || 0);
  const rate = Math.max(0, Number(gstRate) || 0);
  const taxableAmount = round2(qty * price);

  if (interState) {
    const igstAmount = round2((taxableAmount * rate) / 100);
    return {
      taxableAmount,
      cgstRate: 0,
      sgstRate: 0,
      igstRate: rate,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount,
      totalTax: igstAmount,
      lineTotal: round2(taxableAmount + igstAmount),
    };
  }

  const halfRate = round2(rate / 2);
  const cgstAmount = round2((taxableAmount * halfRate) / 100);
  const sgstAmount = round2((taxableAmount * halfRate) / 100);
  const totalTax = round2(cgstAmount + sgstAmount);
  return {
    taxableAmount,
    cgstRate: halfRate,
    sgstRate: halfRate,
    igstRate: 0,
    cgstAmount,
    sgstAmount,
    igstAmount: 0,
    totalTax,
    lineTotal: round2(taxableAmount + totalTax),
  };
}

/**
 * Default e-Way Bill & Edit Cutoff validity: Next Calendar Day at 23:59:59 local time.
 */
export function calculateDefaultEwayBillValidity(fromDate?: Date | string): string {
  const base = fromDate ? new Date(fromDate) : new Date();
  const nextDay = new Date(base);
  nextDay.setDate(nextDay.getDate() + 1);
  nextDay.setHours(23, 59, 59, 999);
  return nextDay.toISOString();
}

export function isInvoiceEditLocked(
  createdAt: string,
  ewayBillValidUpto?: string | null,
  nowDate: Date = new Date()
): boolean {
  const nowMs = nowDate.getTime();
  if (ewayBillValidUpto) {
    const validMs = new Date(ewayBillValidUpto).getTime();
    if (!Number.isNaN(validMs)) {
      return nowMs > validMs;
    }
  }
  const createdMs = new Date(createdAt).getTime();
  if (Number.isNaN(createdMs)) return true;
  return nowMs - createdMs > 24 * 60 * 60 * 1000;
}

export function getInvoiceEditRemainingMs(
  createdAt: string,
  ewayBillValidUpto?: string | null,
  nowDate: Date = new Date()
): number {
  const cutoffMs = ewayBillValidUpto
    ? new Date(ewayBillValidUpto).getTime()
    : new Date(createdAt).getTime() + 24 * 60 * 60 * 1000;
  if (Number.isNaN(cutoffMs)) return 0;
  return Math.max(0, cutoffMs - nowDate.getTime());
}

export function formatRemainingCountdown(ms: number): string {
  if (ms <= 0) return 'Locked';
  const totalMinutes = Math.floor(ms / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${hours}h ${mins}m left to edit`;
}

export function generateEwayBillNumber(): string {
  // 12-digit numeric e-Way Bill starting with 57/58/59 (Karnataka NIC style)
  const prefix = ['57', '58', '59'][Math.floor(Math.random() * 3)];
  let rest = '';
  for (let i = 0; i < 10; i++) {
    rest += String(Math.floor(Math.random() * 10));
  }
  return prefix + rest;
}

export function generateIrnHash(invoiceNumber: string, sellerGstin: string): string {
  const seed = `${invoiceNumber}|${sellerGstin}|${Date.now()}|${Math.random()}`;
  let hex = '';
  let h1 = 0x811c9dc5;
  for (let round = 0; round < 8; round++) {
    for (let i = 0; i < seed.length; i++) {
      h1 ^= seed.charCodeAt(i) + round * 31;
      h1 = Math.imul(h1, 0x01000193);
    }
    hex += (h1 >>> 0).toString(16).padStart(8, '0');
  }
  return hex.slice(0, 64);
}

export function generateAckNumber(): string {
  return '1' + String(Date.now()).slice(-11) + String(Math.floor(100 + Math.random() * 900));
}

export function calculatePoSla(
  poDate: string,
  status: string,
  nowDate: Date = new Date()
): {
  dueAt: string;
  hoursRemaining: number;
  daysRemaining: number;
  isOverdue: boolean;
  label: string;
} {
  const start = new Date(poDate || nowDate);
  const due = new Date(start.getTime() + 4 * 24 * 60 * 60 * 1000);
  const diffMs = due.getTime() - nowDate.getTime();
  const hoursRemaining = Math.round(diffMs / 3600000);
  const daysRemaining = Math.ceil(diffMs / 86400000);
  const done = status === 'COMPLETED' || status === 'CANCELLED';
  const isOverdue = !done && diffMs < 0;

  let label = 'Fulfilled';
  if (status === 'CANCELLED') label = 'Cancelled';
  else if (!done) {
    if (isOverdue) {
      const overdueDays = Math.max(1, Math.ceil(Math.abs(diffMs) / 86400000));
      label = `Overdue by ${overdueDays}d`;
    } else if (daysRemaining <= 1) {
      label = `${Math.max(1, hoursRemaining)}h left (4d SLA)`;
    } else {
      label = `${daysRemaining}d left (4d SLA)`;
    }
  }

  return {
    dueAt: due.toISOString(),
    hoursRemaining,
    daysRemaining,
    isOverdue,
    label,
  };
}

export function classifyShelfBucket(
  expiryDate?: string
): 'FRESH_GT_90D' | 'MID_30_90D' | 'NEAR_EXPIRY_LT_30D' | 'NO_EXPIRY' {
  if (!expiryDate) return 'NO_EXPIRY';
  const exp = new Date(expiryDate);
  if (Number.isNaN(exp.getTime())) return 'NO_EXPIRY';
  const daysLeft = Math.ceil((exp.getTime() - Date.now()) / 86400000);
  if (daysLeft < 30) return 'NEAR_EXPIRY_LT_30D';
  if (daysLeft <= 90) return 'MID_30_90D';
  return 'FRESH_GT_90D';
}

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigits(n: number): string {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return `${TENS[t]}${o ? ` ${ONES[o]}` : ''}`;
}

function threeDigits(n: number): string {
  const h = Math.floor(n / 100);
  const rem = n % 100;
  if (h && rem) return `${ONES[h]} Hundred ${twoDigits(rem)}`;
  if (h) return `${ONES[h]} Hundred`;
  return twoDigits(rem);
}

export function amountToIndianWords(amount: number): string {
  const safe = Math.max(0, round2(amount));
  const rupees = Math.floor(safe);
  const paise = Math.round((safe - rupees) * 100);

  if (rupees === 0 && paise === 0) return 'INR Zero Only';

  const parts: string[] = [];
  const crore = Math.floor(rupees / 10000000);
  const lakh = Math.floor((rupees % 10000000) / 100000);
  const thousand = Math.floor((rupees % 100000) / 1000);
  const hundredRem = rupees % 1000;

  if (crore > 0) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigits(thousand)} Thousand`);
  if (hundredRem > 0) parts.push(threeDigits(hundredRem));

  let result = `INR ${parts.join(' ') || 'Zero'}`;
  if (paise > 0) {
    result += ` and ${twoDigits(paise)} Paise`;
  }
  return `${result} Only`;
}
