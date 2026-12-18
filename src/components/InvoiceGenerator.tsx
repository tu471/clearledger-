import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Crown,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  addDaysToIsoDate,
  formatReadableDate,
  formatUsNumericDate,
  InvoiceData,
  MAX_FREE_PRO_PDFS,
  parseUsDateToIso,
  PaymentTerms,
  PRO_ACCENT_COLORS,
  ProCustomizationState,
} from '../types/invoice';
import { formatUSD } from '../utils/taxEngine';
import { downloadInvoicePdf } from '../utils/pdfExport';

function detectPaymentProvider(rawLink: string): {
  provider: string;
  href: string | null;
  displayValue: string;
} {
  const trimmed = rawLink.trim();
  const lower = trimmed.toLowerCase();

  let provider = 'Instant Online Payment';
  if (lower.includes('stripe')) provider = 'Stripe Checkout';
  else if (lower.includes('paypal')) provider = 'PayPal';
  else if (lower.includes('venmo')) provider = 'Venmo';
  else if (lower.includes('zelle')) provider = 'Zelle';
  else if (lower.includes('wise')) provider = 'Wise';
  else if (lower.includes('square')) provider = 'Square';

  let href: string | null = null;
  if (/^https?:\/\//i.test(trimmed)) {
    href = trimmed;
  } else if (/^(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/.*)?$/i.test(trimmed) && !trimmed.includes('@')) {
    href = `https://${trimmed}`;
  } else if (lower.startsWith('venmo.com/') || lower.startsWith('paypal.me/')) {
    href = `https://${trimmed}`;
  }

  return {
    provider,
    href,
    displayValue: trimmed,
  };
}

async function copyTextSafe(text: string): Promise<void> {
  let copied = false;
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      copied = false;
    }
  }
  if (!copied) {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.left = '-9999px';
      textarea.style.top = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    } catch {
      // Best-effort clipboard write inside sandboxed preview
    }
  }
}

interface UsDateInputProps {
  id: string;
  value: string;
  onChangeIso: (isoDate: string) => void;
}

const UsDateInput: React.FC<UsDateInputProps> = ({ id, value, onChangeIso }) => {
  const [textValue, setTextValue] = useState(() => formatUsNumericDate(value));
  const hiddenPickerRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTextValue(formatUsNumericDate(value));
  }, [value]);

  const handleTextChange = (raw: string) => {
    // Allow digits and slashes, auto-format MM/DD/YYYY when typing digits
    const digitsOnly = raw.replace(/[^\d/]/g, '');
    let formatted = digitsOnly;
    if (!raw.includes('/') && digitsOnly.length >= 3 && digitsOnly.length <= 8) {
      const clean = digitsOnly.replace(/\//g, '');
      if (clean.length <= 4) {
        formatted = `${clean.slice(0, 2)}/${clean.slice(2)}`;
      } else {
        formatted = `${clean.slice(0, 2)}/${clean.slice(2, 4)}/${clean.slice(4, 8)}`;
      }
    }
    setTextValue(formatted);

    const parsedIso = parseUsDateToIso(formatted);
    if (parsedIso) {
      onChangeIso(parsedIso);
    }
  };

  const handleBlur = () => {
    const parsedIso = parseUsDateToIso(textValue);
    if (parsedIso) {
      onChangeIso(parsedIso);
      setTextValue(formatUsNumericDate(parsedIso));
    } else {
      setTextValue(formatUsNumericDate(value));
    }
  };

  const openPicker = () => {
    const picker = hiddenPickerRef.current as (HTMLInputElement & { showPicker?: () => void }) | null;
    if (!picker) return;
    if (typeof picker.showPicker === 'function') {
      try {
        picker.showPicker();
        return;
      } catch {
        // Fallback to focus/click below
      }
    }
    picker.click();
  };

  return (
    <div className="silk-glass-input relative flex items-center rounded-lg pr-2">
      <input
        id={id}
        type="text"
        inputMode="numeric"
        placeholder="MM/DD/YYYY"
        value={textValue}
        onChange={(e) => handleTextChange(e.target.value)}
        onBlur={handleBlur}
        className="bg-transparent w-full px-3 py-2 text-sm font-mono tabular-nums text-white focus:outline-none"
      />
      <button
        type="button"
        onClick={openPicker}
        aria-label={`Open calendar picker for ${id}`}
        className="p-1 text-[#E5B85B]/85 hover:text-[#FDE68A] transition-colors cursor-pointer shrink-0"
      >
        <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
      <input
        ref={hiddenPickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        value={value}
        onChange={(e) => {
          if (e.target.value) {
            onChangeIso(e.target.value);
          }
        }}
        className="sr-only"
      />
    </div>
  );
};

interface InvoiceGeneratorProps {
  invoice: InvoiceData;
  setInvoice: React.Dispatch<React.SetStateAction<InvoiceData>>;
  proState: ProCustomizationState;
  setProState: React.Dispatch<React.SetStateAction<ProCustomizationState>>;
  onOpenProModal: () => void;
  syncNotice?: string | null;
  onDismissSyncNotice?: () => void;
  onItemsEdited?: () => void;
  proDownloadsUsed: number;
  onProPdfDownloaded: () => boolean;
}

export const InvoiceGenerator: React.FC<InvoiceGeneratorProps> = ({
  invoice,
  setInvoice,
  proState,
  setProState,
  onOpenProModal,
  syncNotice,
  onDismissSyncNotice,
  onItemsEdited,
  proDownloadsUsed,
  onProPdfDownloaded,
}) => {
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [pdfToast, setPdfToast] = useState<string | null>(null);
  const [isFollowUpOpen, setIsFollowUpOpen] = useState(false);
  const [lateFeeRate, setLateFeeRate] = useState<'5pct' | '10pct' | '50flat'>('5pct');
  const [copiedTemplateKey, setCopiedTemplateKey] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const remainingTrialPdfs = Math.max(0, MAX_FREE_PRO_PDFS - proDownloadsUsed);
  const trialExhausted = proDownloadsUsed >= MAX_FREE_PRO_PDFS && proState.mode !== 'unlimited';

  const subtotal = useMemo(
    () =>
      invoice.items.reduce(
        (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.rate) || 0),
        0
      ),
    [invoice.items]
  );

  const updateField = <K extends keyof InvoiceData>(key: K, value: InvoiceData[K]) => {
    setInvoice((prev) => ({ ...prev, [key]: value }));
  };

  const handleTermsChange = (terms: PaymentTerms) => {
    setInvoice((prev) => {
      let nextDue = prev.dueDate;
      if (terms === 'net15') nextDue = addDaysToIsoDate(prev.issueDate, 15);
      if (terms === 'net30') nextDue = addDaysToIsoDate(prev.issueDate, 30);
      if (terms === 'receipt') nextDue = prev.issueDate;
      return { ...prev, paymentTerms: terms, dueDate: nextDue };
    });
  };

  const handleIssueDateChange = (newIssueDate: string) => {
    setInvoice((prev) => {
      let nextDue = prev.dueDate;
      if (prev.paymentTerms === 'net15') nextDue = addDaysToIsoDate(newIssueDate, 15);
      if (prev.paymentTerms === 'net30') nextDue = addDaysToIsoDate(newIssueDate, 30);
      if (prev.paymentTerms === 'receipt') nextDue = newIssueDate;
      return { ...prev, issueDate: newIssueDate, dueDate: nextDue };
    });
  };

  const handleIncrementInvoiceNumber = () => {
    const match = invoice.invoiceNumber.match(/^(.*?)(\d+)$/);
    if (match) {
      const prefix = match[1];
      const num = parseInt(match[2], 10) + 1;
      const padded = String(num).padStart(match[2].length, '0');
      updateField('invoiceNumber', `${prefix}${padded}`);
    } else {
      updateField('invoiceNumber', `INV-${new Date().getFullYear()}-001`);
    }
  };

  const addLineItem = () => {
    onItemsEdited?.();
    setInvoice((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: `item-${Date.now()}`,
          description: 'Consulting & Advisory Services',
          quantity: 10,
          rate: 150,
        },
      ],
    }));
  };

  const updateLineItem = (
    id: string,
    field: 'description' | 'quantity' | 'rate',
    value: string | number
  ) => {
    onItemsEdited?.();
    setInvoice((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === id ? { ...item, [field]: value } : item
      ),
    }));
  };

  const removeLineItem = (id: string) => {
    onItemsEdited?.();
    setInvoice((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== id),
    }));
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (trialExhausted) {
      onOpenProModal();
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProState((prev) => ({
          ...prev,
          enabled: true,
          showLogoPlaceholder: true,
          customLogoUrl: reader.result as string,
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadPdf = async () => {
    if (isGeneratingPdf) return;
    setIsGeneratingPdf(true);
    setPdfToast(null);
    const usedProTrial = proState.enabled && proState.mode === 'trial';
    try {
      const filename = await downloadInvoicePdf('invoice-a4-preview', invoice);
      if (usedProTrial) {
        onProPdfDownloaded();
      }
      setPdfToast(`PDF Downloaded! (${filename})`);
      window.setTimeout(() => setPdfToast(null), 3500);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleCopyPaymentEmail = async () => {
    const cleanLink = (invoice.paymentLink || '').trim();
    const lines = [
      `Subject: Invoice ${invoice.invoiceNumber} from ${invoice.freelancerName} (${formatUSD(subtotal, true)})`,
      '',
      `Hi ${invoice.clientName} Team,`,
      '',
      `Please find attached invoice ${invoice.invoiceNumber} for ${formatUSD(subtotal, true)}, due on ${formatReadableDate(invoice.dueDate)}.`,
      '',
      'Summary:',
      ...invoice.items.map(
        (item) =>
          `• ${item.description || 'Services'} (${item.quantity} × ${formatUSD(item.rate, true)}) — ${formatUSD(item.quantity * item.rate, true)}`
      ),
      '',
      `Total Amount Due: ${formatUSD(subtotal, true)}`,
      `Due Date: ${formatReadableDate(invoice.dueDate)}`,
      cleanLink ? `Pay Online Now: ${cleanLink}` : '',
      '',
      invoice.notes ? `Payment Details: ${invoice.notes}` : '',
      '',
      'Thank you,',
      invoice.freelancerName,
      invoice.freelancerEmail,
    ]
      .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
      .join('\n');

    await copyTextSafe(lines);

    setCopiedEmail(true);
    window.setTimeout(() => setCopiedEmail(false), 2000);
  };

  const lateFeeAmount = useMemo(() => {
    if (lateFeeRate === '10pct') return Math.round(subtotal * 0.1 * 100) / 100;
    if (lateFeeRate === '50flat') return subtotal > 0 ? 50 : 0;
    return Math.round(subtotal * 0.05 * 100) / 100;
  }, [lateFeeRate, subtotal]);

  const followUpTemplates = useMemo(() => {
    const client = invoice.clientName || 'Client';
    const invNum = invoice.invoiceNumber || 'INV-2026-001';
    const dueStr = formatReadableDate(invoice.dueDate);
    const totalStr = formatUSD(subtotal, true);
    const lateFeeStr = formatUSD(lateFeeAmount, true);
    const updatedTotalStr = formatUSD(subtotal + lateFeeAmount, true);
    const senderName = invoice.freelancerName || 'Alex Rivera Design LLC';
    const senderEmail = invoice.freelancerEmail || '';
    const linkLine = invoice.paymentLink?.trim()
      ? `\nDirect Payment Link: ${invoice.paymentLink.trim()}\n`
      : '';
    const feeLabel =
      lateFeeRate === '10pct'
        ? '10% late fee'
        : lateFeeRate === '50flat'
          ? '$50 late fee'
          : '5% late fee';

    return [
      {
        key: 'friendly',
        badge: 'Stage 1 · Due Today',
        title: 'Friendly Reminder (Due Today)',
        accentClass: 'text-[#5EE6AF] border-emerald-400/40 bg-emerald-500/10',
        body: [
          `Subject: Friendly Reminder: Invoice ${invNum} due today (${totalStr})`,
          '',
          `Hi ${client} Team,`,
          '',
          `Hope your week is going great! Just sending a quick reminder that invoice ${invNum} for ${totalStr} is due today (${dueStr}).`,
          linkLine ? linkLine.trim() : null,
          `Please let me know if you need another copy of the PDF or W-9 for your records.`,
          '',
          'Best regards,',
          senderName,
          senderEmail,
        ]
          .filter((l): l is string => l !== null)
          .join('\n'),
      },
      {
        key: 'firm',
        badge: 'Stage 2 · 7 Days Overdue',
        title: 'Firm Follow-Up (7 Days Overdue)',
        accentClass: 'text-[#FDE047] border-amber-400/45 bg-amber-500/10',
        body: [
          `Subject: Past Due (7 Days): Invoice ${invNum} — ${totalStr}`,
          '',
          `Hi ${client} Accounts Payable,`,
          '',
          `I am following up regarding invoice ${invNum} for ${totalStr}, which had a due date of ${dueStr} and is now 7 days past due.`,
          linkLine ? linkLine.trim() : null,
          `Could you please confirm when payment will be released so I can update my ledger? Thank you for your prompt attention.`,
          '',
          'Sincerely,',
          senderName,
          senderEmail,
        ]
          .filter((l): l is string => l !== null)
          .join('\n'),
      },
      {
        key: 'final',
        badge: 'Stage 3 · 15+ Days Overdue',
        title: 'Final Notice with Late Fee (15+ Days Overdue)',
        accentClass: 'text-rose-300 border-rose-400/45 bg-rose-500/10',
        body: [
          `Subject: FINAL NOTICE: Invoice ${invNum} Overdue — Late Fee Applied (${updatedTotalStr})`,
          '',
          `Hi ${client} Team,`,
          '',
          `Invoice ${invNum} (originally ${totalStr}, due ${dueStr}) is now more than 15 days past due. Per standard contractor payment terms, a ${feeLabel} (${lateFeeStr}) now applies, bringing the updated balance due to ${updatedTotalStr}.`,
          linkLine ? linkLine.trim() : null,
          `Please settle the updated balance within 3 business days to avoid account escalation or project pause.`,
          '',
          'Regards,',
          senderName,
          senderEmail,
        ]
          .filter((l): l is string => l !== null)
          .join('\n'),
      },
    ];
  }, [invoice, lateFeeAmount, lateFeeRate, subtotal]);

  const handleCopyFollowUpTemplate = async (key: string, body: string) => {
    await copyTextSafe(body);
    setCopiedTemplateKey(key);
    window.setTimeout(() => setCopiedTemplateKey(null), 2000);
  };

  const paymentLinkInfo = useMemo(
    () => detectPaymentProvider(invoice.paymentLink || ''),
    [invoice.paymentLink]
  );

  const activeAccent = proState.enabled ? proState.accentColor : '#065F46';
  const showWatermark = !(proState.enabled && proState.removeWatermark);
  const initials = invoice.freelancerName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('') || 'CL';

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
      {/* Left Panel: Luxury Silk Glass Form (Hidden when printing) */}
      <section className="xl:col-span-5 silk-glass-card rounded-2xl p-6 sm:p-8 space-y-6 no-print">
        {syncNotice && (
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-950/65 border border-emerald-400/40 text-xs text-emerald-100">
            <span className="inline-flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#5EE6AF] shrink-0" aria-hidden="true" />
              <span>{syncNotice}</span>
            </span>
            {onDismissSyncNotice && (
              <button
                type="button"
                onClick={onDismissSyncNotice}
                className="text-[11px] text-emerald-200/80 hover:text-white underline cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            )}
          </div>
        )}

        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E5B85B]/20">
          <div className="flex items-center gap-2.5">
            <FileText className="w-4 h-4 text-[#E5B85B]" aria-hidden="true" />
            <h2 className="text-base font-semibold glass-text">Invoice Details</h2>
          </div>
          <span className="text-xs glass-text-muted font-mono tabular-nums">
            {invoice.invoiceNumber}
          </span>
        </div>

        {/* Freelancer / Business Details */}
        <div className="space-y-3">
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
            Your Business (From)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="freelancer-name" className="block text-xs font-medium glass-text-muted mb-1">
                Freelancer / LLC Name
              </label>
              <input
                id="freelancer-name"
                type="text"
                value={invoice.freelancerName}
                onChange={(e) => updateField('freelancerName', e.target.value)}
                className="silk-glass-input w-full px-3 py-2 rounded-lg text-sm"
              />
            </div>
            <div>
              <label htmlFor="freelancer-email" className="block text-xs font-medium glass-text-muted mb-1">
                Business Email
              </label>
              <input
                id="freelancer-email"
                type="email"
                value={invoice.freelancerEmail}
                onChange={(e) => updateField('freelancerEmail', e.target.value)}
                className="silk-glass-input w-full px-3 py-2 rounded-lg text-sm"
              />
            </div>
          </div>
          <div>
            <label htmlFor="freelancer-address" className="block text-xs font-medium glass-text-muted mb-1">
              Business Address
            </label>
            <textarea
              id="freelancer-address"
              rows={2}
              value={invoice.freelancerAddress}
              onChange={(e) => updateField('freelancerAddress', e.target.value)}
              className="silk-glass-input w-full px-3 py-2 rounded-lg text-sm resize-none"
            />
          </div>
        </div>

        {/* Client Details */}
        <div className="space-y-3 pt-4 border-t border-white/[0.1]">
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
            Client Information (Bill To)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="client-name" className="block text-xs font-medium glass-text-muted mb-1">
                Client Name
              </label>
              <input
                id="client-name"
                type="text"
                value={invoice.clientName}
                onChange={(e) => updateField('clientName', e.target.value)}
                className="silk-glass-input w-full px-3 py-2 rounded-lg text-sm"
              />
            </div>
            <div>
              <label htmlFor="client-email" className="block text-xs font-medium glass-text-muted mb-1">
                Client Email
              </label>
              <input
                id="client-email"
                type="email"
                value={invoice.clientEmail}
                onChange={(e) => updateField('clientEmail', e.target.value)}
                className="silk-glass-input w-full px-3 py-2 rounded-lg text-sm"
              />
            </div>
          </div>
          <div>
            <label htmlFor="client-address" className="block text-xs font-medium glass-text-muted mb-1">
              Client Address
            </label>
            <textarea
              id="client-address"
              rows={2}
              value={invoice.clientAddress}
              onChange={(e) => updateField('clientAddress', e.target.value)}
              className="silk-glass-input w-full px-3 py-2 rounded-lg text-sm resize-none"
            />
          </div>
        </div>

        {/* Invoice Metadata */}
        <div className="space-y-3 pt-4 border-t border-white/[0.1]">
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
            Numbering &amp; Terms
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="invoice-number" className="block text-xs font-medium glass-text-muted mb-1">
                Invoice Number
              </label>
              <div className="flex gap-1.5">
                <input
                  id="invoice-number"
                  type="text"
                  value={invoice.invoiceNumber}
                  onChange={(e) => updateField('invoiceNumber', e.target.value)}
                  className="silk-glass-input w-full px-3 py-2 rounded-lg text-sm font-mono"
                />
                <button
                  type="button"
                  onClick={handleIncrementInvoiceNumber}
                  title="Increment invoice number"
                  className="px-2.5 py-2 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.14] rounded-lg text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
                >
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="payment-terms" className="block text-xs font-medium glass-text-muted mb-1">
                Payment Terms
              </label>
              <select
                id="payment-terms"
                value={invoice.paymentTerms}
                onChange={(e) => handleTermsChange(e.target.value as PaymentTerms)}
                className="silk-glass-input w-full px-3 py-2 rounded-lg text-sm cursor-pointer"
              >
                <option value="net15" className="bg-[#0F141D] text-slate-100">Net 15</option>
                <option value="net30" className="bg-[#0F141D] text-slate-100">Net 30</option>
                <option value="receipt" className="bg-[#0F141D] text-slate-100">Due on Receipt</option>
                <option value="custom" className="bg-[#0F141D] text-slate-100">Custom Due Date</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-baseline justify-between gap-2 mb-1">
                <label htmlFor="issue-date" className="block text-xs font-medium glass-text-muted">
                  Issue Date
                </label>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {formatReadableDate(invoice.issueDate)}
                </span>
              </div>
              <UsDateInput
                id="issue-date"
                value={invoice.issueDate}
                onChangeIso={handleIssueDateChange}
              />
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-2 mb-1">
                <label htmlFor="due-date" className="block text-xs font-medium glass-text-muted">
                  Due Date
                </label>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {formatReadableDate(invoice.dueDate)}
                </span>
              </div>
              <UsDateInput
                id="due-date"
                value={invoice.dueDate}
                onChangeIso={(nextDue) => {
                  updateField('paymentTerms', 'custom');
                  updateField('dueDate', nextDue);
                }}
              />
            </div>
          </div>
        </div>

        {/* Dynamic Line Items */}
        <div className="space-y-3 pt-4 border-t border-white/[0.1]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Line Items
            </h3>
            <button
              type="button"
              onClick={addLineItem}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#6EE7B7] bg-emerald-500/[0.14] hover:bg-emerald-500/[0.22] border border-emerald-400/30 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Item</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {invoice.items.length === 0 ? (
              <div className="p-4 border border-dashed border-white/20 rounded-lg text-center space-y-2">
                <p className="text-xs glass-text-muted">No line items yet.</p>
                <button
                  type="button"
                  onClick={addLineItem}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600/80 rounded-md hover:bg-emerald-600 cursor-pointer"
                >
                  Add First Line Item
                </button>
              </div>
            ) : (
              invoice.items.map((item, idx) => (
                <div
                  key={item.id}
                  className="p-3.5 bg-black/40 border border-[#E5B85B]/25 rounded-xl space-y-2.5 backdrop-blur-md"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-slate-400">
                      Item #{idx + 1}
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-mono font-semibold glass-text tabular-nums">
                        {formatUSD((Number(item.quantity) || 0) * (Number(item.rate) || 0), true)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeLineItem(item.id)}
                        aria-label={`Remove line item ${idx + 1}`}
                        className="text-slate-400 hover:text-red-400 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    aria-label={`Item ${idx + 1} description`}
                    placeholder="Service description"
                    value={item.description}
                    onChange={(e) => updateLineItem(item.id, 'description', e.target.value)}
                    className="silk-glass-input w-full px-2.5 py-1.5 rounded-md text-sm"
                  />

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Hours / Qty
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        value={item.quantity}
                        onChange={(e) =>
                          updateLineItem(item.id, 'quantity', parseFloat(e.target.value) || 0)
                        }
                        className="silk-glass-input w-full px-2.5 py-1.5 rounded-md text-sm font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Rate ($ USD)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="5"
                        value={item.rate}
                        onChange={(e) =>
                          updateLineItem(item.id, 'rate', parseFloat(e.target.value) || 0)
                        }
                        className="silk-glass-input w-full px-2.5 py-1.5 rounded-md text-sm font-mono tabular-nums"
                      />
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Direct Payment Link & Payment Notes */}
        <div className="space-y-4 pt-4 border-t border-white/[0.1]">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="direct-payment-link"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FDE68A]"
              >
                <CreditCard className="w-3.5 h-3.5 text-[#E5B85B]" aria-hidden="true" />
                <span>Direct Payment Link (Stripe / PayPal / Zelle / Venmo)</span>
              </label>
              {invoice.paymentLink?.trim() && (
                <span className="text-[11px] font-medium text-[#5EE6AF]">
                  {paymentLinkInfo.provider}
                </span>
              )}
            </div>
            <input
              id="direct-payment-link"
              type="text"
              value={invoice.paymentLink || ''}
              onChange={(e) => updateField('paymentLink', e.target.value)}
              placeholder="https://buy.stripe.com/... or paypal.me/you or Zelle: email"
              className="silk-glass-input w-full px-3 py-2 rounded-lg text-xs sm:text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="invoice-notes" className="block text-xs font-medium glass-text-muted">
              Payment Instructions &amp; Notes
            </label>
            <textarea
              id="invoice-notes"
              rows={2}
              value={invoice.notes}
              onChange={(e) => updateField('notes', e.target.value)}
              className="silk-glass-input w-full px-3 py-2 rounded-lg text-xs resize-none"
            />
          </div>
        </div>

        {/* Pro Customization Toggle */}
        <div className="pt-4 border-t border-white/[0.1] space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenProModal}
                  className="text-sm font-semibold glass-text hover:text-[#FDE68A] transition-colors cursor-pointer text-left"
                >
                  Pro Customization
                </button>
                <button
                  type="button"
                  onClick={onOpenProModal}
                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-[#FBBF24] bg-amber-500/[0.12] border border-amber-400/35 rounded-md hover:bg-amber-500/[0.2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Crown className="w-3 h-3" aria-hidden="true" />
                  <span>
                    {proState.enabled
                      ? proState.mode === 'trial'
                        ? 'PRO TRIAL'
                        : 'PRO ACTIVE'
                      : 'PRO · $9/mo'}
                  </span>
                </button>
                {proState.enabled && proState.mode === 'trial' && (
                  <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium text-[#6EE7B7] bg-emerald-500/[0.12] border border-emerald-400/35 rounded-md whitespace-nowrap">
                    Free Trial: {remainingTrialPdfs} of {MAX_FREE_PRO_PDFS} Pro PDFs left
                  </span>
                )}
              </div>
              <p className="text-xs glass-text-muted">
                Custom logo, brand accent color &amp; watermark removal
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={proState.enabled}
              aria-label="Toggle Pro Customization"
              onClick={() => {
                if (!proState.enabled) {
                  onOpenProModal();
                } else {
                  setProState((prev) => ({ ...prev, enabled: false }));
                }
              }}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border border-white/20 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#F59E0B]/40 ${
                proState.enabled ? 'bg-[#D97706]' : 'bg-white/10'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition duration-200 ${
                  proState.enabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {trialExhausted && !proState.enabled && (
            <div className="p-3.5 rounded-xl bg-amber-950/65 border border-amber-400/50 space-y-2.5">
              <p className="text-xs text-amber-100 leading-relaxed font-medium">
                You&apos;ve used your 2 free Pro PDFs! Upgrade to ClearLedger Pro ($9/mo) for unlimited white-label invoices.
              </p>
              <button
                type="button"
                onClick={onOpenProModal}
                className="w-full px-3.5 py-2 bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                Upgrade to Pro — $9/mo →
              </button>
            </div>
          )}

          {proState.enabled && (
            <div className="p-4 bg-gradient-to-br from-amber-500/[0.12] to-emerald-500/[0.06] border border-amber-400/35 rounded-xl space-y-4 backdrop-blur-md">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-[#FDE68A]">Brand Logo</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setProState((prev) => ({
                        ...prev,
                        showLogoPlaceholder: !prev.showLogoPlaceholder,
                      }))
                    }
                    className="px-2.5 py-1 text-xs font-medium bg-white/[0.08] border border-white/20 rounded-md text-slate-100 hover:bg-white/[0.14] cursor-pointer"
                  >
                    {proState.showLogoPlaceholder ? 'Hide Monogram' : 'Show Monogram'}
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-white/[0.08] border border-white/20 rounded-md text-slate-100 hover:bg-white/[0.14] cursor-pointer"
                  >
                    <Upload className="w-3 h-3" aria-hidden="true" />
                    <span>Upload Image</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-[#FDE68A]">Accent Color</span>
                <div className="flex items-center gap-2">
                  {PRO_ACCENT_COLORS.map((color) => (
                    <button
                      key={color.hex}
                      type="button"
                      title={color.name}
                      aria-label={`Select ${color.name} accent color`}
                      onClick={() =>
                        setProState((prev) => ({ ...prev, accentColor: color.hex }))
                      }
                      className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                        proState.accentColor === color.hex
                          ? 'border-white scale-110'
                          : 'border-white/40 shadow-xs hover:scale-105'
                      }`}
                      style={{ backgroundColor: color.hex }}
                    />
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-xs font-semibold text-[#FDE68A]">
                  Remove ClearLedger Footer Watermark
                </span>
                <input
                  type="checkbox"
                  checked={proState.removeWatermark}
                  onChange={(e) =>
                    setProState((prev) => ({ ...prev, removeWatermark: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-amber-400/50 accent-[#F59E0B] cursor-pointer"
                />
              </label>
            </div>
          )}
        </div>
      </section>

      {/* Right Panel: Live A4 Paper Invoice Preview */}
      <section className="xl:col-span-7 space-y-5">
        {/* Action Bar (Hidden when printing) */}
        <div className="flex flex-wrap items-center justify-between gap-3 silk-glass-bar rounded-2xl px-5 py-3.5 no-print">
          <div className="flex flex-wrap items-center gap-2.5 text-xs glass-text-muted">
            <span>
              Live A4 Paper Preview <span aria-hidden="true">·</span>{' '}
              <span className="font-mono font-semibold glass-text tabular-nums">
                {formatUSD(subtotal, true)} Total
              </span>
            </span>
            {proState.enabled && proState.mode === 'trial' && (
              <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold text-[#6EE7B7] bg-emerald-500/[0.12] border border-emerald-400/35 rounded-md whitespace-nowrap">
                Free Trial: {remainingTrialPdfs} of {MAX_FREE_PRO_PDFS} Pro PDFs left
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsFollowUpOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#FDE68A] bg-amber-500/[0.12] hover:bg-amber-500/[0.2] border border-amber-400/40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5 text-[#E5B85B]" aria-hidden="true" />
              <span>Polite Payment Follow-Up Generator</span>
            </button>

            <button
              type="button"
              onClick={handleCopyPaymentEmail}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-100 bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.16] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedEmail ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#34D399]" aria-hidden="true" />
                  <span className="text-[#6EE7B7]">Copied ✓</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-300" aria-hidden="true" />
                  <span>Copy Payment Email</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={isGeneratingPdf}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-emerald-500/35 to-teal-500/30 hover:from-emerald-500/45 hover:to-teal-500/40 disabled:opacity-70 border border-emerald-400/50 rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-[0_8px_20px_rgba(16,185,129,0.2)]"
            >
              {isGeneratingPdf ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 text-[#6EE7B7] animate-spin" aria-hidden="true" />
                  <span>Generating PDF...</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5 text-[#6EE7B7]" aria-hidden="true" />
                  <span>Download PDF Invoice</span>
                </>
              )}
            </button>
          </div>
        </div>

        {pdfToast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-emerald-950/95 border border-emerald-400/60 text-emerald-100 text-xs font-semibold shadow-[0_14px_34px_rgba(0,0,0,0.65)] backdrop-blur-md no-print"
          >
            <CheckCircle2 className="w-4 h-4 text-[#34D399] shrink-0" aria-hidden="true" />
            <span>{pdfToast}</span>
          </div>
        )}

        {/* Crisp White A4 Paper Invoice Sheet */}
        <div className="print-only-container">
          <div
            id="invoice-a4-preview"
            className="a4-invoice-sheet bg-[#FFFFFF] text-[#0F172A] border border-[#E2E8F0] rounded-xl shadow-[0_24px_60px_rgba(0,0,0,0.65)] p-8 sm:p-11 min-h-[820px] flex flex-col justify-between"
          >
            <div className="space-y-8">
              {/* Top Invoice Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 pb-6 border-b border-[#E2E8F0]">
                <div className="flex items-start gap-3.5">
                  {proState.enabled && proState.showLogoPlaceholder && (
                    proState.customLogoUrl ? (
                      <img
                        src={proState.customLogoUrl}
                        alt={`${invoice.freelancerName} logo`}
                        className="w-12 h-12 rounded-lg object-contain border border-[#E2E8F0] bg-[#FFFFFF] p-1 shrink-0"
                      />
                    ) : (
                      <div
                        className="w-12 h-12 rounded-lg flex items-center justify-center text-[#FFFFFF] font-bold text-base tracking-tight shrink-0"
                        style={{ backgroundColor: activeAccent }}
                      >
                        {initials}
                      </div>
                    )
                  )}
                  <div className="space-y-1">
                    <h2 className="text-xl font-bold text-[#0F172A] tracking-tight">
                      {invoice.freelancerName || 'Your Business Name'}
                    </h2>
                    <div className="text-xs text-[#64748B] whitespace-pre-line leading-relaxed">
                      {invoice.freelancerAddress}
                    </div>
                    <div className="text-xs text-[#475569]">{invoice.freelancerEmail}</div>
                  </div>
                </div>

                <div className="sm:text-right space-y-1.5 shrink-0">
                  <div
                    className="text-2xl font-bold tracking-tight uppercase"
                    style={{ color: activeAccent }}
                  >
                    Invoice
                  </div>
                  <div className="text-sm font-mono font-semibold text-[#0F172A] tabular-nums">
                    {invoice.invoiceNumber || 'INV-2026-001'}
                  </div>
                </div>
              </div>

              {/* Bill To & Dates Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                    Bill To
                  </div>
                  <div className="text-sm font-bold text-[#0F172A]">
                    {invoice.clientName || 'Client Name'}
                  </div>
                  <div className="text-xs text-[#475569] whitespace-pre-line leading-relaxed">
                    {invoice.clientAddress}
                  </div>
                  <div className="text-xs text-[#64748B]">{invoice.clientEmail}</div>
                </div>

                <div className="sm:text-right space-y-2">
                  <div className="flex sm:justify-end justify-between gap-6 text-xs">
                    <span className="text-[#94A3B8] font-medium">Issue Date</span>
                    <span className="font-mono font-medium text-[#0F172A] tabular-nums">
                      {formatReadableDate(invoice.issueDate)}
                    </span>
                  </div>
                  <div className="flex sm:justify-end justify-between gap-6 text-xs">
                    <span className="text-[#94A3B8] font-medium">Payment Terms</span>
                    <span className="font-medium text-[#0F172A]">
                      {invoice.paymentTerms === 'net15'
                        ? 'Net 15'
                        : invoice.paymentTerms === 'net30'
                          ? 'Net 30'
                          : invoice.paymentTerms === 'receipt'
                            ? 'Due on Receipt'
                            : 'Custom'}
                    </span>
                  </div>
                  <div className="flex sm:justify-end justify-between gap-6 text-xs">
                    <span className="text-[#94A3B8] font-medium">Due Date</span>
                    <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                      {formatReadableDate(invoice.dueDate)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Line Items Table */}
              <div className="pt-2">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b-2 border-[#CBD5E1] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                      <th className="py-2.5 pr-4">Description</th>
                      <th className="py-2.5 px-3 text-right">Qty / Hrs</th>
                      <th className="py-2.5 px-3 text-right">Rate</th>
                      <th className="py-2.5 pl-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] text-sm">
                    {invoice.items.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-xs text-[#94A3B8]">
                          Add a line item on the left to populate this invoice.
                        </td>
                      </tr>
                    ) : (
                      invoice.items.map((item) => {
                        const lineTotal = (Number(item.quantity) || 0) * (Number(item.rate) || 0);
                        return (
                          <tr key={item.id}>
                            <td className="py-3.5 pr-4 text-[#0F172A] font-medium">
                              {item.description || 'Professional Services'}
                            </td>
                            <td className="py-3.5 px-3 text-right font-mono text-[#475569] tabular-nums">
                              {item.quantity}
                            </td>
                            <td className="py-3.5 px-3 text-right font-mono text-[#475569] tabular-nums">
                              {formatUSD(item.rate, true)}
                            </td>
                            <td className="py-3.5 pl-3 text-right font-mono font-semibold text-[#0F172A] tabular-nums">
                              {formatUSD(lineTotal, true)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Totals Summary */}
              <div className="flex justify-end pt-2">
                <div className="w-full sm:w-72 space-y-2">
                  <div className="flex justify-between text-xs text-[#64748B]">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">{formatUSD(subtotal, true)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-[#64748B]">
                    <span>Tax (1099 Contractor Services)</span>
                    <span className="font-mono tabular-nums">$0.00</span>
                  </div>
                  <div
                    className="flex justify-between items-baseline pt-3 border-t border-[#E2E8F0]"
                    style={{ borderTopColor: `${activeAccent}66` }}
                  >
                    <span className="text-sm font-bold text-[#0F172A]">Total Due (USD)</span>
                    <span
                      className="text-xl font-bold font-mono tabular-nums"
                      style={{ color: activeAccent }}
                    >
                      {formatUSD(subtotal, true)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Direct Pay Online Box + Footer Notes & Subtle Watermark */}
            <div className="pt-8 mt-8 border-t border-[#E2E8F0] space-y-4">
              {paymentLinkInfo.displayValue && (
                <div
                  className="p-4 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  style={{
                    backgroundColor: '#F8FAFC',
                    borderColor: `${activeAccent}40`,
                  }}
                >
                  <div className="space-y-0.5 min-w-0">
                    <div
                      className="text-[11px] font-bold uppercase tracking-wider"
                      style={{ color: activeAccent }}
                    >
                      Pay Online Now · {paymentLinkInfo.provider}
                    </div>
                    <div className="text-xs font-mono text-[#334155] break-all">
                      {paymentLinkInfo.displayValue}
                    </div>
                  </div>
                  {paymentLinkInfo.href ? (
                    <a
                      href={paymentLinkInfo.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold text-[#FFFFFF] whitespace-nowrap shrink-0 no-underline"
                      style={{ backgroundColor: activeAccent }}
                    >
                      <span>Pay Online Now</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  ) : (
                    <span
                      className="inline-flex items-center justify-center px-3.5 py-1.5 rounded-md text-xs font-semibold text-[#FFFFFF] whitespace-nowrap shrink-0"
                      style={{ backgroundColor: activeAccent }}
                    >
                      Instant Transfer Ready
                    </span>
                  )}
                </div>
              )}

              {invoice.notes && (
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                    Payment Instructions
                  </div>
                  <p className="text-xs text-[#475569] leading-relaxed whitespace-pre-line">
                    {invoice.notes}
                  </p>
                </div>
              )}

              {showWatermark && (
                <div className="pt-2 flex items-center justify-between text-[11px] text-[#94A3B8]">
                  <span>Generated with ClearLedger</span>
                  <span className="font-mono">{invoice.invoiceNumber}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Polite Payment Follow-Up & Late-Fee Chaser Modal */}
      {isFollowUpOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="followup-modal-title"
        >
          <div className="silk-glass-card rounded-2xl max-w-2xl w-full p-6 sm:p-7 space-y-5 max-h-[90vh] overflow-y-auto relative">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-[1px] left-12 w-32 h-[2px] rim-glint-top"
            />

            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FBBF24]">
                  <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>LATE-FEE CHASER &amp; CLIENT FOLLOW-UP</span>
                </div>
                <h3 id="followup-modal-title" className="text-xl font-bold glass-text">
                  Polite Payment Follow-Up Generator
                </h3>
                <p className="text-xs glass-text-muted">
                  Tailored for <span className="text-white font-medium">{invoice.clientName}</span> ·{' '}
                  <span className="font-mono text-white">{invoice.invoiceNumber}</span> ·{' '}
                  <span className="font-mono text-[#5EE6AF]">{formatUSD(subtotal, true)}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsFollowUpOpen(false)}
                aria-label="Close Payment Follow-Up Generator"
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Late Fee Selector for Final Notice */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-black/45 border border-[#E5B85B]/30">
              <div className="text-xs">
                <span className="font-semibold text-[#FDE68A]">Stage 3 Late Fee Policy:</span>{' '}
                <span className="text-slate-300">
                  +{formatUSD(lateFeeAmount, true)} ({formatUSD(subtotal + lateFeeAmount, true)} total)
                </span>
              </div>
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-white/[0.04] border border-white/[0.1]">
                {[
                  { id: '5pct' as const, label: '5%' },
                  { id: '10pct' as const, label: '10%' },
                  { id: '50flat' as const, label: '$50 Flat' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      if (!proState.enabled && opt.id !== '5pct') {
                        setIsFollowUpOpen(false);
                        onOpenProModal();
                        return;
                      }
                      setLateFeeRate(opt.id);
                    }}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                      lateFeeRate === opt.id
                        ? 'bg-[#D97706] text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {opt.label}
                    {!proState.enabled && opt.id !== '5pct' ? ' (Pro)' : ''}
                  </button>
                ))}
              </div>
            </div>

            {/* 3 Tailored Email Templates */}
            <div className="space-y-4">
              {followUpTemplates.map((tpl) => (
                <div
                  key={tpl.key}
                  className="p-4 rounded-xl bg-black/40 border border-white/[0.12] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <span
                        className={`inline-block px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded border ${tpl.accentClass}`}
                      >
                        {tpl.badge}
                      </span>
                      <h4 className="text-sm font-semibold text-white">{tpl.title}</h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyFollowUpTemplate(tpl.key, tpl.body)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-100 bg-white/[0.07] hover:bg-white/[0.14] border border-white/[0.18] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {copiedTemplateKey === tpl.key ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#34D399]" aria-hidden="true" />
                          <span className="text-[#6EE7B7]">Copied ✓</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-[#E5B85B]" aria-hidden="true" />
                          <span>Copy Template</span>
                        </>
                      )}
                    </button>
                  </div>

                  <pre className="p-3 rounded-lg bg-[#050809]/80 border border-white/[0.08] text-xs text-slate-200 font-sans whitespace-pre-wrap leading-relaxed">
                    {tpl.body}
                  </pre>
                </div>
              ))}
            </div>

            {!proState.enabled && (
              <div className="p-3.5 rounded-xl bg-amber-500/[0.08] border border-amber-400/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-xs text-[#FDE68A]">
                  <Crown className="w-4 h-4 text-[#E5B85B] shrink-0" aria-hidden="true" />
                  <span>
                    Upgrade to ClearLedger Pro ($9/mo) for custom late-fee rules, unlimited deductions &amp; watermark-free PDFs.
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsFollowUpOpen(false);
                    onOpenProModal();
                  }}
                  className="px-3.5 py-2 bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Upgrade to Pro →
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
