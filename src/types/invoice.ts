export type PaymentTerms = 'net15' | 'net30' | 'receipt' | 'custom';

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  rate: number;
}

export const MAX_FREE_PRO_PDFS = 2;

export interface ProCustomizationState {
  enabled: boolean;
  mode: 'trial' | 'unlimited';
  showLogoPlaceholder: boolean;
  customLogoUrl: string | null;
  accentColor: string;
  removeWatermark: boolean;
}

export interface DeductionItem {
  id: string;
  name: string;
  amount: number;
  category: string;
}

export interface InvoiceData {
  freelancerName: string;
  freelancerEmail: string;
  freelancerAddress: string;
  clientName: string;
  clientAddress: string;
  clientEmail: string;
  invoiceNumber: string;
  issueDate: string;
  paymentTerms: PaymentTerms;
  dueDate: string;
  paymentLink: string;
  notes: string;
  items: InvoiceLineItem[];
}

export const PRO_ACCENT_COLORS = [
  { name: 'Forest Emerald', hex: '#065F46' },
  { name: 'Midnight Navy', hex: '#1E3A8A' },
  { name: 'Slate Charcoal', hex: '#0F172A' },
  { name: 'Burnished Gold', hex: '#92400E' },
];

function parseDateParts(dateStr: string): { year: number; month: number; day: number } | null {
  const trimmed = dateStr.trim();
  if (!trimmed) return null;

  // ISO YYYY-MM-DD
  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    const candidate = new Date(year, month - 1, day);
    if (
      candidate.getFullYear() === year &&
      candidate.getMonth() === month - 1 &&
      candidate.getDate() === day
    ) {
      return { year, month, day };
    }
    return null;
  }

  // US MM/DD/YYYY
  const usMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (usMatch) {
    const month = Number(usMatch[1]);
    const day = Number(usMatch[2]);
    const year = Number(usMatch[3]);
    const candidate = new Date(year, month - 1, day);
    if (
      candidate.getFullYear() === year &&
      candidate.getMonth() === month - 1 &&
      candidate.getDate() === day
    ) {
      return { year, month, day };
    }
    return null;
  }

  return null;
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const parsed = parseDateParts(isoDate);
  if (!parsed) return isoDate;
  const date = new Date(parsed.year, parsed.month - 1, parsed.day);
  date.setDate(date.getDate() + days);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatUsNumericDate(dateStr: string): string {
  const parsed = parseDateParts(dateStr);
  if (!parsed) return dateStr;
  const m = String(parsed.month).padStart(2, '0');
  const d = String(parsed.day).padStart(2, '0');
  return `${m}/${d}/${parsed.year}`;
}

export function parseUsDateToIso(usDate: string): string | null {
  const parsed = parseDateParts(usDate);
  if (!parsed) return null;
  const m = String(parsed.month).padStart(2, '0');
  const d = String(parsed.day).padStart(2, '0');
  return `${parsed.year}-${m}-${d}`;
}

export function formatReadableDate(dateStr: string): string {
  const parsed = parseDateParts(dateStr);
  if (!parsed) return dateStr;
  const date = new Date(parsed.year, parsed.month - 1, parsed.day);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getDefaultInvoiceData(): InvoiceData {
  const issueDate = '2026-12-14';
  return {
    freelancerName: 'Alex Rivera Design LLC',
    freelancerEmail: 'alex@riveradesign.co',
    freelancerAddress: '548 Market St, Suite 41200\nSan Francisco, CA 94104',
    clientName: 'Acme Tech Inc.',
    clientAddress: '400 Congress Ave, Suite 1200\nAustin, TX 78701',
    clientEmail: 'accounts@acmetech.io',
    invoiceNumber: 'INV-2026-001',
    issueDate,
    paymentTerms: 'net15',
    dueDate: addDaysToIsoDate(issueDate, 15),
    paymentLink: '',
    notes:
      'Payment via ACH or Wire preferred. Please include invoice number INV-2026-001 in the payment memo. W-9 on file.',
    items: [
      {
        id: 'item-1',
        description: 'Product Design & Design System Architecture',
        quantity: 40,
        rate: 150,
      },
      {
        id: 'item-2',
        description: 'Interactive Prototyping & Engineering Handoff',
        quantity: 20,
        rate: 125,
      },
    ],
  };
}
