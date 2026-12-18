import { DeductionItem, formatReadableDate, InvoiceData } from '../types/invoice';
import { formatUSD } from './taxEngine';

const HTML2PDF_CDN_URL =
  'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';

interface Html2PdfChain {
  set: (opts: Record<string, unknown>) => Html2PdfChain;
  from: (el: HTMLElement) => Html2PdfChain;
  outputPdf: (type: 'blob') => Promise<Blob>;
  save: () => Promise<void>;
}

type Html2PdfFactory = () => Html2PdfChain;

declare global {
  interface Window {
    html2pdf?: Html2PdfFactory;
    __clearLedgerHtml2PdfPromise?: Promise<Html2PdfFactory>;
  }
}

function loadHtml2PdfFromCdn(): Promise<Html2PdfFactory> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window unavailable'));
  }
  if (window.html2pdf) {
    return Promise.resolve(window.html2pdf);
  }
  if (window.__clearLedgerHtml2PdfPromise) {
    return window.__clearLedgerHtml2PdfPromise;
  }

  window.__clearLedgerHtml2PdfPromise = new Promise<Html2PdfFactory>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${HTML2PDF_CDN_URL}"]`
    );

    const timeout = window.setTimeout(() => {
      reject(new Error('Timed out loading html2pdf.js'));
    }, 8000);

    const finish = () => {
      window.clearTimeout(timeout);
      if (window.html2pdf) {
        resolve(window.html2pdf);
      } else {
        reject(new Error('html2pdf global not found after script load'));
      }
    };

    if (existing) {
      if (window.html2pdf) {
        finish();
        return;
      }
      existing.addEventListener('load', finish, { once: true });
      existing.addEventListener(
        'error',
        () => {
          window.clearTimeout(timeout);
          reject(new Error('Failed to load html2pdf.js'));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = HTML2PDF_CDN_URL;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.onload = finish;
    script.onerror = () => {
      window.clearTimeout(timeout);
      reject(new Error('Failed to load html2pdf.js from CDN'));
    };
    document.head.appendChild(script);
  }).catch((err) => {
    window.__clearLedgerHtml2PdfPromise = undefined;
    throw err;
  });

  return window.__clearLedgerHtml2PdfPromise;
}

/**
 * Converts modern CSS color functions (oklch, oklab, lab, color(...)) into
 * standard hex/rgba strings so html2canvas@1.4.1 parses Tailwind v4 stylesheets cleanly.
 */
function sanitizeModernCssColors(clonedDoc: Document, targetElementId: string): void {
  const probeCanvas = clonedDoc.createElement('canvas');
  probeCanvas.width = 1;
  probeCanvas.height = 1;
  const ctx = probeCanvas.getContext('2d');

  const toSafeRgb = (rawColor: string): string => {
    if (!ctx) return '#0F172A';
    ctx.fillStyle = '#000000';
    ctx.fillStyle = rawColor;
    const normalized = ctx.fillStyle;
    if (/^(oklch|oklab|lab|lch|color)\(/i.test(normalized)) {
      return '#0F172A';
    }
    return normalized;
  };

  const replaceUnsupportedFunctions = (cssText: string): string =>
    cssText.replace(/(?:oklch|oklab|lab|lch|color)\([^)]+\)/gi, (match) => toSafeRgb(match));

  clonedDoc.querySelectorAll('style').forEach((styleEl) => {
    if (styleEl.textContent && /(?:oklch|oklab|lab|lch|color)\(/i.test(styleEl.textContent)) {
      styleEl.textContent = replaceUnsupportedFunctions(styleEl.textContent);
    }
  });

  clonedDoc.documentElement.style.background = '#FFFFFF';
  clonedDoc.body.style.background = '#FFFFFF';
  clonedDoc.body.style.color = '#0F172A';

  const target = clonedDoc.getElementById(targetElementId);
  if (target) {
    target.style.boxShadow = 'none';
    target.style.border = 'none';
    target.style.borderRadius = '0';
    target.style.backgroundColor = '#FFFFFF';
    target.style.minHeight = '0';
  }
}

function escapePdfText(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, (ch) => {
      if (ch === '—' || ch === '–') return '-';
      if (ch === '·' || ch === '•') return '-';
      if (ch === '×') return 'x';
      return ' ';
    })
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

/**
 * Pure-JS A4 PDF vector fallback in case external CDN scripts are blocked offline.
 */
function buildFallbackInvoicePdfBlob(invoice: InvoiceData): Blob {
  const subtotal = invoice.items.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.rate) || 0),
    0
  );

  const commands: string[] = [];
  const addText = (x: number, y: number, size: number, text: string, bold = false) => {
    const font = bold ? 'F2' : 'F1';
    commands.push(`BT /${font} ${size} Tf ${x} ${y} Td (${escapePdfText(text)}) Tj ET`);
  };
  const addLine = (x1: number, y1: number, x2: number, y2: number, width = 0.75) => {
    commands.push(`${width} w 0.85 0.87 0.90 RG ${x1} ${y1} m ${x2} ${y2} l S`);
  };

  // A4 size in points: 595 x 842
  addText(48, 782, 18, invoice.freelancerName || 'Your Business Name', true);
  let y = 764;
  (invoice.freelancerAddress || '').split('\n').forEach((line) => {
    if (line.trim()) {
      addText(48, y, 9.5, line.trim());
      y -= 13;
    }
  });
  if (invoice.freelancerEmail) {
    addText(48, y, 9.5, invoice.freelancerEmail);
  }

  addText(455, 782, 20, 'INVOICE', true);
  addText(455, 763, 10.5, invoice.invoiceNumber || 'INV-2026-001', true);

  addLine(48, 718, 547, 718, 1);

  addText(48, 695, 9, 'BILL TO', true);
  addText(48, 679, 11, invoice.clientName || 'Client Name', true);
  let cy = 664;
  (invoice.clientAddress || '').split('\n').forEach((line) => {
    if (line.trim()) {
      addText(48, cy, 9.5, line.trim());
      cy -= 13;
    }
  });
  if (invoice.clientEmail) {
    addText(48, cy, 9.5, invoice.clientEmail);
  }

  addText(375, 695, 9.5, `Issue Date: ${formatReadableDate(invoice.issueDate)}`);
  addText(375, 679, 9.5, `Due Date:   ${formatReadableDate(invoice.dueDate)}`, true);

  addLine(48, 610, 547, 610, 1.2);
  addText(48, 594, 9.5, 'DESCRIPTION', true);
  addText(355, 594, 9.5, 'QTY', true);
  addText(415, 594, 9.5, 'RATE', true);
  addText(488, 594, 9.5, 'AMOUNT', true);
  addLine(48, 586, 547, 586, 0.75);

  let rowY = 566;
  invoice.items.forEach((item) => {
    const qty = Number(item.quantity) || 0;
    const rate = Number(item.rate) || 0;
    const lineTotal = qty * rate;
    const desc = (item.description || 'Professional Services').slice(0, 52);
    addText(48, rowY, 10, desc);
    addText(355, rowY, 10, String(qty));
    addText(415, rowY, 10, formatUSD(rate, true));
    addText(488, rowY, 10, formatUSD(lineTotal, true), true);
    addLine(48, rowY - 10, 547, rowY - 10, 0.5);
    rowY -= 28;
  });

  const totalY = Math.max(220, rowY - 22);
  addText(380, totalY, 10, 'Subtotal:');
  addText(488, totalY, 10, formatUSD(subtotal, true));
  addText(380, totalY - 22, 12, 'Total Due (USD):', true);
  addText(488, totalY - 22, 12, formatUSD(subtotal, true), true);

  if (invoice.paymentLink && invoice.paymentLink.trim()) {
    addLine(48, 162, 547, 162, 0.75);
    addText(48, 146, 9, 'PAY ONLINE NOW', true);
    addText(48, 132, 9.5, invoice.paymentLink.trim().slice(0, 92));
  }

  if (invoice.notes) {
    addLine(48, 114, 547, 114, 0.75);
    addText(48, 98, 9, 'PAYMENT INSTRUCTIONS', true);
    addText(48, 84, 9, invoice.notes.slice(0, 95));
    if (invoice.notes.length > 95) {
      addText(48, 71, 9, invoice.notes.slice(95, 190));
    }
  }

  const streamContent = commands.join('\n');
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >> endobj',
    `4 0 obj << /Length ${streamContent.length} >> stream\n${streamContent}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
    '6 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj + '\n';
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function downloadInvoicePdf(
  elementId: string,
  invoice: InvoiceData
): Promise<string> {
  const cleanNumber = (invoice.invoiceNumber || 'INV-2026-001')
    .trim()
    .replace(/[^A-Za-z0-9_-]+/g, '-');
  const filename = `Invoice-${cleanNumber}.pdf`;
  const element = document.getElementById(elementId);

  if (element) {
    try {
      const html2pdf = await loadHtml2PdfFromCdn();
      const pdfBlob = await html2pdf()
        .set({
          margin: [8, 8, 8, 8],
          filename,
          image: { type: 'jpeg', quality: 0.98 },
          html2canvas: {
            scale: 2,
            useCORS: true,
            allowTaint: true,
            backgroundColor: '#FFFFFF',
            logging: false,
            onclone: (clonedDoc: Document) => sanitizeModernCssColors(clonedDoc, elementId),
          },
          jsPDF: {
            unit: 'mm',
            format: 'a4',
            orientation: 'portrait',
          },
          pagebreak: { mode: ['avoid-all', 'css', 'legacy'] },
        })
        .from(element)
        .outputPdf('blob');

      triggerBlobDownload(pdfBlob, filename);
      return filename;
    } catch {
      // Fall back to direct pure-JS vector PDF blob generation
    }
  }

  const fallbackBlob = buildFallbackInvoicePdfBlob(invoice);
  triggerBlobDownload(fallbackBlob, filename);
  return filename;
}

export interface ScheduleCExportPayload {
  freelancerName: string;
  stateName: string;
  annualGross: number;
  netProfit: number;
  totalDeductions: number;
  estimatedTaxSavings: number;
  deductions: DeductionItem[];
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadScheduleCCsv(payload: ScheduleCExportPayload): string {
  const filename = 'ClearLedger-2026-Schedule-C-Deductions.csv';
  const rows: Array<Array<string | number>> = [
    ['ClearLedger 2026 Schedule C Business Deduction Summary'],
    ['Business / Freelancer', payload.freelancerName || 'Independent Contractor'],
    ['Tax Year', '2026'],
    ['US State', payload.stateName],
    ['Gross Annual Income (USD)', payload.annualGross],
    ['Total Business Deductions (USD)', payload.totalDeductions],
    ['Net Schedule C Profit (USD)', payload.netProfit],
    ['Estimated 2026 IRS + State Tax Saved (USD)', payload.estimatedTaxSavings],
    [],
    ['Item #', 'Expense Description', 'Schedule C Category', 'Deductible Amount (USD)'],
    ...payload.deductions.map((item, idx) => [
      idx + 1,
      item.name,
      item.category,
      item.amount,
    ]),
    [],
    ['', 'TOTAL SCHEDULE C DEDUCTIONS', '', payload.totalDeductions],
  ];

  const csvContent = rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, filename);
  return filename;
}

export function downloadScheduleCPdf(payload: ScheduleCExportPayload): string {
  const filename = 'ClearLedger-2026-Schedule-C-Summary.pdf';
  const commands: string[] = [];

  const addText = (x: number, y: number, size: number, text: string, bold = false) => {
    const font = bold ? 'F2' : 'F1';
    commands.push(`BT /${font} ${size} Tf ${x} ${y} Td (${escapePdfText(text)}) Tj ET`);
  };
  const addLine = (x1: number, y1: number, x2: number, y2: number, width = 0.75) => {
    commands.push(`${width} w 0.80 0.84 0.88 RG ${x1} ${y1} m ${x2} ${y2} l S`);
  };

  addText(48, 784, 18, '2026 IRS SCHEDULE C DEDUCTION SUMMARY', true);
  addText(
    48,
    764,
    10.5,
    `${payload.freelancerName || 'Independent Contractor'}  |  ${payload.stateName}`
  );
  addLine(48, 748, 547, 748, 1);

  addText(48, 724, 10, `Gross Freelance Income: ${formatUSD(payload.annualGross)}`);
  addText(235, 724, 10, `Total Deductions: ${formatUSD(payload.totalDeductions)}`, true);
  addText(415, 724, 10, `Net Profit: ${formatUSD(payload.netProfit)}`);
  addText(
    48,
    704,
    11,
    `Estimated 2026 Tax Savings (SE + Federal + State): ${formatUSD(payload.estimatedTaxSavings)}`,
    true
  );

  addLine(48, 686, 547, 686, 1.2);
  addText(48, 668, 9.5, 'EXPENSE ITEM', true);
  addText(265, 668, 9.5, 'SCHEDULE C CATEGORY', true);
  addText(475, 668, 9.5, 'AMOUNT', true);
  addLine(48, 660, 547, 660, 0.75);

  let rowY = 640;
  const maxItems = Math.min(payload.deductions.length, 18);
  for (let i = 0; i < maxItems; i++) {
    const item = payload.deductions[i];
    addText(48, rowY, 9.5, item.name.slice(0, 34));
    addText(265, rowY, 9.5, item.category.slice(0, 32));
    addText(475, rowY, 9.5, formatUSD(item.amount), true);
    addLine(48, rowY - 9, 547, rowY - 9, 0.5);
    rowY -= 26;
  }

  if (payload.deductions.length > maxItems) {
    addText(
      48,
      rowY,
      9,
      `+ ${payload.deductions.length - maxItems} additional itemized entries (see CSV export for full ledger)`
    );
    rowY -= 22;
  }

  const totalY = Math.max(120, rowY - 12);
  addText(320, totalY, 11, 'Total Schedule C Write-Offs:', true);
  addText(475, totalY, 11, formatUSD(payload.totalDeductions), true);

  addLine(48, 86, 547, 86, 0.75);
  addText(
    48,
    70,
    8.5,
    'Generated by ClearLedger Pro - Keep receipts on file for 2026 Schedule C IRS compliance.'
  );

  const streamContent = commands.join('\n');
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >> endobj',
    `4 0 obj << /Length ${streamContent.length} >> stream\n${streamContent}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
    '6 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj + '\n';
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  const blob = new Blob([pdf], { type: 'application/pdf' });
  triggerBlobDownload(blob, filename);
  return filename;
}

