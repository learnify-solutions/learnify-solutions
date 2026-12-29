import { jsPDF } from 'jspdf';
import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Footer,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import type { QuotationCurrency, QuotationData } from '../types';

export interface CurrencyConfig {
  code: QuotationCurrency;
  label: string;
  symbol: string;
  pdfSymbol: string; // Safe for built-in jsPDF Helvetica encoding
  wordName: string;
}

export const CURRENCY_OPTIONS: CurrencyConfig[] = [
  { code: 'USD', label: 'USD ($)', symbol: '$', pdfSymbol: 'USD ', wordName: 'US Dollars' },
  { code: 'INR', label: 'INR (₹)', symbol: '₹', pdfSymbol: 'INR ', wordName: 'Indian Rupees' },
  { code: 'AED', label: 'AED', symbol: 'AED ', pdfSymbol: 'AED ', wordName: 'UAE Dirhams' },
  { code: 'GBP', label: 'GBP (£)', symbol: '£', pdfSymbol: 'GBP ', wordName: 'British Pounds' },
  { code: 'EUR', label: 'EUR (€)', symbol: '€', pdfSymbol: 'EUR ', wordName: 'Euros' },
  { code: 'ZAR', label: 'ZAR', symbol: 'ZAR ', pdfSymbol: 'ZAR ', wordName: 'South African Rand' },
  { code: 'SAR', label: 'SAR', symbol: 'SAR ', pdfSymbol: 'SAR ', wordName: 'Saudi Riyals' },
  { code: 'SGD', label: 'SGD', symbol: 'SGD ', pdfSymbol: 'SGD ', wordName: 'Singapore Dollars' },
];

export function getCurrencyConfig(code: QuotationCurrency): CurrencyConfig {
  return CURRENCY_OPTIONS.find((c) => c.code === code) || CURRENCY_OPTIONS[0];
}

export function formatMoney(
  amount: number,
  currency: QuotationCurrency,
  mode: 'ui' | 'pdf' | 'docx' = 'ui'
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const cfg = getCurrencyConfig(currency);
  const formatted = safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (mode === 'pdf') {
    return `${cfg.pdfSymbol}${formatted}`;
  }
  return `${cfg.symbol}${formatted}`;
}

export function formatQuotationDate(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-').map(Number);
  if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
    const dt = new Date(parts[0], parts[1] - 1, parts[2]);
    const day = String(dt.getDate()).padStart(2, '0');
    const month = dt.toLocaleDateString('en-US', { month: 'long' });
    return `${day} ${month} ${dt.getFullYear()}`;
  }
  const fallback = new Date(isoDate);
  if (Number.isNaN(fallback.getTime())) return isoDate;
  const day = String(fallback.getDate()).padStart(2, '0');
  const month = fallback.toLocaleDateString('en-US', { month: 'long' });
  return `${day} ${month} ${fallback.getFullYear()}`;
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getFiscalYearLabel(date = new Date()): string {
  const y = date.getFullYear();
  const m = date.getMonth(); // 0-indexed (April = 3)
  const startYear = m >= 3 ? y : y - 1;
  const endYearShort = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${endYearShort}`;
}

export function generateQuotationNo(courseTag = 'TRN'): string {
  const cleanTag = courseTag
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6) || 'TRN';
  const seq = String(Math.floor(10 + Math.random() * 890)).padStart(3, '0');
  return `LS/${cleanTag}/${getFiscalYearLabel()}/${seq}`;
}

export interface QuotationTotals {
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  grandTotal: number;
}

export function calculateQuotationTotals(data: QuotationData): QuotationTotals {
  const subtotal = (data.items || []).reduce((sum, row) => {
    const qty = Number(row.qty) || 0;
    const price = Number(row.unitPrice) || 0;
    return sum + qty * price;
  }, 0);

  let discountAmount = 0;
  if (data.showDiscount && (Number(data.discountValue) || 0) > 0) {
    if (data.discountType === 'percent') {
      discountAmount = (subtotal * Math.min(100, Math.max(0, Number(data.discountValue)))) / 100;
    } else {
      discountAmount = Math.min(subtotal, Math.max(0, Number(data.discountValue)));
    }
  }

  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const taxAmount =
    data.showTax && (Number(data.taxPercent) || 0) > 0
      ? (taxableAmount * Math.max(0, Number(data.taxPercent))) / 100
      : 0;
  const grandTotal = taxableAmount + taxAmount;

  return { subtotal, discountAmount, taxableAmount, taxAmount, grandTotal };
}

function numberToWordsInt(n: number): string {
  if (n === 0) return 'Zero';
  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const chunkToWords = (num: number): string => {
    if (num < 20) return ones[num];
    if (num < 100) return tens[Math.floor(num / 10)] + (num % 10 ? ` ${ones[num % 10]}` : '');
    return (
      `${ones[Math.floor(num / 100)]} Hundred` +
      (num % 100 ? ` ${chunkToWords(num % 100)}` : '')
    );
  };

  const scales = ['', 'Thousand', 'Million', 'Billion'];
  let remaining = Math.floor(Math.abs(n));
  const parts: string[] = [];
  let scaleIdx = 0;

  while (remaining > 0) {
    const chunk = remaining % 1000;
    if (chunk > 0) {
      const label = scales[scaleIdx] ? ` ${scales[scaleIdx]}` : '';
      parts.unshift(`${chunkToWords(chunk)}${label}`);
    }
    remaining = Math.floor(remaining / 1000);
    scaleIdx += 1;
  }

  return parts.join(' ').trim();
}

export function amountToWords(amount: number, currency: QuotationCurrency): string {
  const safe = Math.max(0, Number.isFinite(amount) ? amount : 0);
  const whole = Math.floor(safe);
  const cents = Math.round((safe - whole) * 100);
  const cfg = getCurrencyConfig(currency);
  const minor = currency === 'INR' ? 'Paise' : 'Cents';
  const base = `${cfg.wordName} ${numberToWordsInt(whole)}`;
  return cents > 0 ? `${base} and ${numberToWordsInt(cents)} ${minor} Only` : `${base} Only`;
}

export function createDefaultQuotationData(): QuotationData {
  return {
    companyName: 'LEARNIFY SOLUTIONS PVT. LTD.',
    companyCin: 'CIN - U85500DL2024PTC428001',
    companyAddressLine1: 'Regd. Address – 1711/4 First Floor, Govindpuri Extn.',
    companyAddressLine2: 'Kalkaji, South Delhi – 110019, India',
    companyEmail: 'info@learnify-solutions.com',
    companyWebsite: 'www.learnify-solutions.com',
    footerText: 'Learnify Solutions Pvt. Ltd. | Corporate Training',

    documentTitle: 'QUOTATION',
    quotationNo: `LS/CUCM/${getFiscalYearLabel()}/011`,
    quotationDate: getTodayIso(),
    validity: '02 days from quotation date',

    preparedForLabel: 'Prepared for',
    clientCompany: 'XYZ Company Name',
    clientAttn: '',
    clientAddress: 'Client address line',
    subject: 'CUCM Training',
    greeting: 'Dear,',
    introText: 'Thank you for the opportunity to provide the following quotation.',

    currency: 'USD',
    items: [
      {
        id: 'item-1',
        item: 'CUCM Training',
        description: 'Live instructor-led training with hands-on lab walkthroughs & study material',
        qty: 1,
        unitPrice: 1200,
      },
    ],
    showDiscount: false,
    discountLabel: 'Discount',
    discountType: 'percent',
    discountValue: 0,
    showTax: false,
    taxLabel: 'GST (18%)',
    taxPercent: 18,
    totalLabel: 'Total Quotation Value',
    showAmountInWords: false,

    showTrainingSchedule: true,
    trainingScheduleHeading: 'Training Schedule',
    trainingScheduleBody:
      'Commencement: Thursday, 10 December 2026\nThursdays at 5:30 PM BDT and Saturdays at 10:00 AM BDT; 4 hours per session.\nProposed dates: 10, 12, 15, 19, 24, 26 December 2026 and 07 and 09 January 2027.',

    showPaymentTerms: true,
    paymentTermsHeading: 'Payment Terms',
    paymentTermsBody:
      '100% of the total quotation value is payable in advance upon acceptance of this quotation. The training schedule will be confirmed upon receipt of full payment. Payment shall be made in USD to the bank account specified on the invoice. Any bank or transfer charges shall be borne by the client so that the full invoiced amount is received by Learnify Solutions Pvt. Ltd.',

    showBankDetails: false,
    bankDetailsHeading: 'Bank Details',
    bankDetailsBody:
      'Account Name: Learnify Solutions Pvt. Ltd.\nBank Name: [Enter Bank Name]\nAccount Number: [Enter Account Number]\nIFSC / SWIFT Code: [Enter Code]',

    showNotes: true,
    notesHeading: 'Notes',
    notesBody:
      'The online lab environment is CUCM v14, as discussed. The training is titled CUCM v15; practical exercises will use the available v14 lab environment.\nThis quotation reflects the training scope and discounted fee shared in the proposal.',

    customSections: [],

    closingText: 'We appreciate your business and look forward to supporting your training requirements.',
    signOffGreeting: 'Best regards,',
    signOffName: 'Learnify Solutions Pvt. Ltd.',
    signOffTitle: '',

    updatedAt: new Date().toISOString(),
  };
}

interface LoadedLogoAsset {
  dataUrl: string;
  uint8Array: Uint8Array;
  width: number;
  height: number;
}

let logoAssetPromise: Promise<LoadedLogoAsset | null> | null = null;

function loadLogoAsset(): Promise<LoadedLogoAsset | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (!logoAssetPromise) {
    logoAssetPromise = (async () => {
      const candidates = ['/logo-opt.png', '/logo300.png', '/logo.jpeg'];
      for (const src of candidates) {
        try {
          const res = await fetch(src);
          if (!res.ok) continue;
          const blob = await res.blob();
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
          // Normalize to PNG bytes via canvas so jsPDF & docx both handle dimensions and format cleanly
          const img = await new Promise<HTMLImageElement | null>((resolve) => {
            const el = new Image();
            el.crossOrigin = 'anonymous';
            el.onload = () => resolve(el);
            el.onerror = () => resolve(null);
            el.src = dataUrl;
          });
          if (!img || img.naturalWidth === 0) continue;

          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;
          ctx.drawImage(img, 0, 0);
          const pngDataUrl = canvas.toDataURL('image/png');
          const pngRes = await fetch(pngDataUrl);
          const pngBuf = await pngRes.arrayBuffer();
          return {
            dataUrl: pngDataUrl,
            uint8Array: new Uint8Array(pngBuf),
            width: img.naturalWidth,
            height: img.naturalHeight,
          };
        } catch {
          // try next candidate
        }
      }
      return null;
    })();
  }
  return logoAssetPromise;
}

function buildFileSlug(data: QuotationData): string {
  const safeNo = (data.quotationNo || 'Quote')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  const safeClient = (data.clientCompany || 'Client')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  return `Learnify_Quotation_${safeNo}_${safeClient}`;
}

function normalizeUrl(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

// Color constants matching user's exact sample Word screenshots
const NAVY_RGB: [number, number, number] = [27, 70, 112]; // #1B4670
const NAVY_HEX = '1B4670';
const LINK_RGB: [number, number, number] = [21, 74, 190];
const LINK_HEX = '154ABE';
const TEXT_RGB: [number, number, number] = [20, 24, 31];
const TEXT_HEX = '14181F';
const MUTED_RGB: [number, number, number] = [100, 116, 139];
const MUTED_HEX = '64748B';
const BORDER_RGB: [number, number, number] = [120, 128, 140];
const BORDER_HEX = '78808C';

// ============================================================================
// 1. VECTOR A4 PDF EXPORTER (Crisp selectable text, repeating footer, links)
// ============================================================================
export async function downloadQuotationPdf(data: QuotationData): Promise<void> {
  const logo = await loadLogoAsset();
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = 210;
  const pageH = 297;
  const marginX = 16;
  const contentW = pageW - marginX * 2; // 178 mm
  const footerTopY = pageH - 22;
  const maxBodyY = footerTopY - 8;

  let y = 16;

  const drawFooter = () => {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(...MUTED_RGB);
    if (data.footerText.trim()) {
      pdf.text(data.footerText.trim(), pageW / 2, pageH - 11, { align: 'center' });
    }
    if (logo) {
      const targetW = 34;
      const targetH = (targetW * logo.height) / logo.width;
      pdf.addImage(
        logo.dataUrl,
        'PNG',
        pageW - marginX - targetW,
        pageH - 17 - Math.max(0, (targetH - 8) / 2),
        targetW,
        targetH,
        undefined,
        'FAST'
      );
    }
  };

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > maxBodyY) {
      drawFooter();
      pdf.addPage();
      y = 20;
    }
  };

  // --- Letterhead Header ---
  let headerLeftBottom = y;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(14);
  pdf.setTextColor(...NAVY_RGB);
  pdf.text(data.companyName || 'LEARNIFY SOLUTIONS PVT. LTD.', marginX, headerLeftBottom + 4);
  headerLeftBottom += 9;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.8);
  pdf.setTextColor(...NAVY_RGB);
  if (data.companyCin.trim()) {
    pdf.text(data.companyCin.trim(), marginX, headerLeftBottom);
    headerLeftBottom += 4.3;
  }
  if (data.companyAddressLine1.trim()) {
    pdf.text(data.companyAddressLine1.trim(), marginX, headerLeftBottom);
    headerLeftBottom += 4.3;
  }
  if (data.companyAddressLine2.trim()) {
    pdf.text(data.companyAddressLine2.trim(), marginX, headerLeftBottom);
    headerLeftBottom += 4.3;
  }

  // Email & Website line with clickable links
  if (data.companyEmail.trim() || data.companyWebsite.trim()) {
    let cx = marginX;
    if (data.companyEmail.trim()) {
      const prefix = 'Email – ';
      pdf.setTextColor(...NAVY_RGB);
      pdf.text(prefix, cx, headerLeftBottom);
      cx += pdf.getTextWidth(prefix);

      pdf.setTextColor(...LINK_RGB);
      const emailTxt = data.companyEmail.trim();
      const emailW = pdf.getTextWidth(emailTxt);
      pdf.textWithLink(emailTxt, cx, headerLeftBottom, { url: `mailto:${emailTxt}` });
      pdf.setDrawColor(...LINK_RGB);
      pdf.setLineWidth(0.2);
      pdf.line(cx, headerLeftBottom + 0.6, cx + emailW, headerLeftBottom + 0.6);
      cx += emailW;
    }
    if (data.companyEmail.trim() && data.companyWebsite.trim()) {
      const sep = ' | Website – ';
      pdf.setTextColor(...NAVY_RGB);
      pdf.text(sep, cx, headerLeftBottom);
      cx += pdf.getTextWidth(sep);
    } else if (data.companyWebsite.trim()) {
      const sep = 'Website – ';
      pdf.setTextColor(...NAVY_RGB);
      pdf.text(sep, cx, headerLeftBottom);
      cx += pdf.getTextWidth(sep);
    }
    if (data.companyWebsite.trim()) {
      const webTxt = data.companyWebsite.trim();
      const webW = pdf.getTextWidth(webTxt);
      pdf.setTextColor(...LINK_RGB);
      pdf.textWithLink(webTxt, cx, headerLeftBottom, { url: normalizeUrl(webTxt) });
      pdf.setDrawColor(...LINK_RGB);
      pdf.setLineWidth(0.2);
      pdf.line(cx, headerLeftBottom + 0.6, cx + webW, headerLeftBottom + 0.6);
    }
    headerLeftBottom += 4.5;
  }

  if (logo) {
    const targetW = 48;
    const targetH = (targetW * logo.height) / logo.width;
    pdf.addImage(logo.dataUrl, 'PNG', pageW - marginX - targetW, y - 1, targetW, targetH, undefined, 'FAST');
    y = Math.max(headerLeftBottom, y + targetH + 2) + 4;
  } else {
    y = headerLeftBottom + 4;
  }

  // Horizontal divider rule
  pdf.setDrawColor(20, 24, 31);
  pdf.setLineWidth(0.45);
  pdf.line(marginX, y, pageW - marginX, y);
  y += 9;

  // --- Centered Document Title ---
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13);
  pdf.setTextColor(...NAVY_RGB);
  pdf.text((data.documentTitle || 'QUOTATION').toUpperCase(), pageW / 2, y, { align: 'center' });
  y += 9;

  // --- Quotation Metadata (2-column clean alignment) ---
  const metaRows: [string, string][] = [
    ['Quotation No.', data.quotationNo || '-'],
    ['Quotation Date', formatQuotationDate(data.quotationDate) || '-'],
    ['Validity', data.validity || '-'],
  ];
  const metaValX = marginX + 66;
  metaRows.forEach(([label, val]) => {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    pdf.setTextColor(...TEXT_RGB);
    pdf.text(label, marginX + 2, y);
    pdf.setFont('helvetica', 'normal');
    pdf.text(val, metaValX, y);
    y += 6.8;
  });

  y += 5;

  // --- Prepared For Block ---
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.5);
  pdf.setTextColor(...TEXT_RGB);
  pdf.text(data.preparedForLabel || 'Prepared for', marginX, y);
  y += 6.5;

  if (data.clientCompany.trim()) {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10.5);
    pdf.text(data.clientCompany.trim(), marginX, y);
    y += 5;
  }

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.5);
  if (data.clientAttn.trim()) {
    const attnLines = pdf.splitTextToSize(`Attn: ${data.clientAttn.trim()}`, contentW);
    pdf.text(attnLines, marginX, y);
    y += attnLines.length * 4.5;
  }
  if (data.clientAddress.trim()) {
    const addrLines = pdf.splitTextToSize(data.clientAddress.trim(), contentW * 0.72);
    pdf.text(addrLines, marginX, y);
    y += addrLines.length * 4.5;
  }

  y += 3.5;

  // --- Subject & Opening ---
  if (data.subject.trim()) {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    const subjLines = pdf.splitTextToSize(`Subject: ${data.subject.trim()}`, contentW);
    pdf.text(subjLines, marginX, y);
    y += subjLines.length * 4.8 + 2.5;
  }

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.5);
  if (data.greeting.trim()) {
    pdf.text(data.greeting.trim(), marginX, y);
    y += 4.8;
  }
  if (data.introText.trim()) {
    const introLines = pdf.splitTextToSize(data.introText.trim(), contentW);
    pdf.text(introLines, marginX, y);
    y += introLines.length * 4.6 + 4.5;
  }

  // --- Line Items Table ---
  // Column widths summing to 178 mm
  const colW = [32, 68, 16, 30, 32];
  const colX = [
    marginX,
    marginX + colW[0],
    marginX + colW[0] + colW[1],
    marginX + colW[0] + colW[1] + colW[2],
    marginX + colW[0] + colW[1] + colW[2] + colW[3],
  ];
  const headers = ['Item', 'Description', 'Qty.', 'Unit Price', 'Amount'];
  const headerH = 7.5;

  const drawTableHeader = () => {
    pdf.setFillColor(...NAVY_RGB);
    pdf.setDrawColor(...BORDER_RGB);
    pdf.setLineWidth(0.25);
    pdf.rect(marginX, y, contentW, headerH, 'FD');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.2);
    pdf.setTextColor(255, 255, 255);
    headers.forEach((h, i) => {
      if (i > 0) {
        pdf.line(colX[i], y, colX[i], y + headerH);
      }
      const align = i >= 3 ? 'right' : i === 2 ? 'center' : 'left';
      const tx =
        align === 'right' ? colX[i] + colW[i] - 2 : align === 'center' ? colX[i] + colW[i] / 2 : colX[i] + 2;
      pdf.text(h, tx, y + 5, { align });
    });
    y += headerH;
  };

  ensureSpace(headerH + 14);
  drawTableHeader();

  pdf.setFontSize(9);
  const rows = data.items && data.items.length > 0 ? data.items : [{ id: 'empty', item: '', description: '', qty: 0, unitPrice: 0 }];

  rows.forEach((row) => {
    pdf.setFont('helvetica', 'normal');
    const itemLines = pdf.splitTextToSize(row.item || '', colW[0] - 4);
    const descLines = pdf.splitTextToSize(row.description || '', colW[1] - 4);
    const lineCount = Math.max(1, itemLines.length, descLines.length);
    const rowH = Math.max(7.2, lineCount * 4.4 + 3.2);

    if (y + rowH > maxBodyY) {
      drawFooter();
      pdf.addPage();
      y = 20;
      drawTableHeader();
    }

    pdf.setDrawColor(...BORDER_RGB);
    pdf.setLineWidth(0.25);
    pdf.rect(marginX, y, contentW, rowH, 'S');
    for (let i = 1; i < colX.length; i += 1) {
      pdf.line(colX[i], y, colX[i], y + rowH);
    }

    pdf.setTextColor(...TEXT_RGB);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.text(itemLines, colX[0] + 2, y + 4.8);
    pdf.text(descLines, colX[1] + 2, y + 4.8);

    const qtyText = String(Number(row.qty) || 0);
    pdf.text(qtyText, colX[2] + colW[2] / 2, y + 4.8, { align: 'center' });

    const amount = (Number(row.qty) || 0) * (Number(row.unitPrice) || 0);
    pdf.text(formatMoney(Number(row.unitPrice) || 0, data.currency, 'pdf'), colX[3] + colW[3] - 2, y + 4.8, {
      align: 'right',
    });
    pdf.text(formatMoney(amount, data.currency, 'pdf'), colX[4] + colW[4] - 2, y + 4.8, {
      align: 'right',
    });
    y += rowH;
  });

  // Summary rows
  const totals = calculateQuotationTotals(data);
  const labelSpanW = colW[0] + colW[1] + colW[2] + colW[3];

  const drawSummaryRow = (label: string, value: string, bold = false, shaded = false) => {
    const rowH = 7.4;
    ensureSpace(rowH);
    pdf.setDrawColor(...BORDER_RGB);
    pdf.setLineWidth(0.25);
    if (shaded) {
      pdf.setFillColor(248, 250, 252);
      pdf.rect(marginX, y, contentW, rowH, 'FD');
    } else {
      pdf.rect(marginX, y, contentW, rowH, 'S');
    }
    pdf.line(colX[4], y, colX[4], y + rowH);
    pdf.setFont('helvetica', bold ? 'bold' : 'normal');
    pdf.setFontSize(9.2);
    pdf.setTextColor(...TEXT_RGB);
    pdf.text(label, marginX + 2, y + 5);
    pdf.text(value, colX[4] + colW[4] - 2, y + 5, { align: 'right' });
    y += rowH;
  };

  if (data.showDiscount || data.showTax) {
    drawSummaryRow('Subtotal', formatMoney(totals.subtotal, data.currency, 'pdf'), false, false);
  }
  if (data.showDiscount && totals.discountAmount > 0) {
    const dLabel =
      data.discountType === 'percent'
        ? `${data.discountLabel || 'Discount'} (${data.discountValue}%)`
        : data.discountLabel || 'Discount';
    drawSummaryRow(dLabel, `- ${formatMoney(totals.discountAmount, data.currency, 'pdf')}`, false, false);
  }
  if (data.showTax && totals.taxAmount > 0) {
    drawSummaryRow(
      data.taxLabel || `Tax (${data.taxPercent}%)`,
      formatMoney(totals.taxAmount, data.currency, 'pdf'),
      false,
      false
    );
  }

  // Final Total Row (matching screenshot bold bordered Total Quotation Value)
  void labelSpanW;
  drawSummaryRow(
    data.totalLabel || 'Total Quotation Value',
    formatMoney(totals.grandTotal, data.currency, 'pdf'),
    true,
    false
  );

  if (data.showAmountInWords) {
    y += 4;
    const wordsText = `Amount in Words: ${amountToWords(totals.grandTotal, data.currency)}`;
    const wordLines = pdf.splitTextToSize(wordsText, contentW);
    ensureSpace(wordLines.length * 4.5 + 3);
    pdf.setFont('helvetica', 'italic');
    pdf.setFontSize(8.8);
    pdf.setTextColor(...MUTED_RGB);
    pdf.text(wordLines, marginX, y);
    y += wordLines.length * 4.5;
  }

  y += 6.5;

  // --- Narrative Sections Helper ---
  const renderSection = (heading: string, body: string) => {
    if (!heading.trim() && !body.trim()) return;
    const paragraphs = body.split('\n');
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9.4);

    // Keep heading + at least 12mm body together (no orphaned headings)
    ensureSpace(18);
    if (heading.trim()) {
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10.5);
      pdf.setTextColor(...NAVY_RGB);
      pdf.text(heading.trim(), marginX, y);
      y += 6;
    }

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9.4);
    pdf.setTextColor(...TEXT_RGB);
    paragraphs.forEach((rawLine) => {
      const clean = rawLine.trim();
      if (!clean) {
        y += 3;
        return;
      }
      const wrapped = pdf.splitTextToSize(clean, contentW);
      wrapped.forEach((line: string) => {
        ensureSpace(5);
        pdf.text(line, marginX, y);
        y += 4.6;
      });
    });
    y += 4.5;
  };

  if (data.showTrainingSchedule) {
    renderSection(data.trainingScheduleHeading, data.trainingScheduleBody);
  }
  if (data.showPaymentTerms) {
    renderSection(data.paymentTermsHeading, data.paymentTermsBody);
  }
  if (data.showBankDetails) {
    renderSection(data.bankDetailsHeading, data.bankDetailsBody);
  }
  if (data.showNotes) {
    renderSection(data.notesHeading, data.notesBody);
  }
  (data.customSections || []).forEach((sec) => {
    renderSection(sec.heading, sec.content);
  });

  // --- Closing & Sign-Off ---
  ensureSpace(28);
  if (data.closingText.trim()) {
    y += 2;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9.4);
    pdf.setTextColor(...TEXT_RGB);
    const closingLines = pdf.splitTextToSize(data.closingText.trim(), contentW);
    pdf.text(closingLines, marginX, y);
    y += closingLines.length * 4.8 + 6;
  }
  if (data.signOffGreeting.trim()) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9.5);
    pdf.setTextColor(...TEXT_RGB);
    pdf.text(data.signOffGreeting.trim(), marginX, y);
    y += 6.5;
  }
  if (data.signOffName.trim()) {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.8);
    pdf.setTextColor(...TEXT_RGB);
    pdf.text(data.signOffName.trim(), marginX, y);
    y += 4.8;
  }
  if (data.signOffTitle.trim()) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(...MUTED_RGB);
    pdf.text(data.signOffTitle.trim(), marginX, y);
  }

  // Footer on final page
  drawFooter();

  pdf.save(`${buildFileSlug(data)}.pdf`);
}

// ============================================================================
// 2. GENUINE EDITABLE WORD (.DOCX) EXPORTER
// ============================================================================
export async function downloadQuotationDocx(data: QuotationData): Promise<void> {
  const logo = await loadLogoAsset();
  const totals = calculateQuotationTotals(data);

  const noBorder = {
    top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  };

  const cellBorder = {
    top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_HEX },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_HEX },
    left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_HEX },
    right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_HEX },
  };

  const docChildren: (Paragraph | Table)[] = [];

  // --- Header Contact Runs ---
  const contactRuns: (TextRun | ExternalHyperlink)[] = [];
  if (data.companyEmail.trim()) {
    const email = data.companyEmail.trim();
    contactRuns.push(
      new TextRun({ text: 'Email – ', color: NAVY_HEX, size: 18, font: 'Calibri' }),
      new ExternalHyperlink({
        link: `mailto:${email}`,
        children: [
          new TextRun({
            text: email,
            color: LINK_HEX,
            underline: {},
            size: 18,
            font: 'Calibri',
          }),
        ],
      })
    );
  }
  if (data.companyEmail.trim() && data.companyWebsite.trim()) {
    contactRuns.push(new TextRun({ text: ' | Website – ', color: NAVY_HEX, size: 18, font: 'Calibri' }));
  } else if (data.companyWebsite.trim()) {
    contactRuns.push(new TextRun({ text: 'Website – ', color: NAVY_HEX, size: 18, font: 'Calibri' }));
  }
  if (data.companyWebsite.trim()) {
    const web = data.companyWebsite.trim();
    contactRuns.push(
      new ExternalHyperlink({
        link: normalizeUrl(web),
        children: [
          new TextRun({
            text: web,
            color: LINK_HEX,
            underline: {},
            size: 18,
            font: 'Calibri',
          }),
        ],
      })
    );
  }

  // --- Letterhead 2-Column Borderless Table ---
  const logoRunHeader = logo
    ? new ImageRun({
        data: logo.uint8Array,
        type: 'png',
        transformation: {
          width: 185,
          height: Math.round((185 * logo.height) / logo.width),
        },
      })
    : new TextRun({ text: 'LEARNIFY', bold: true, color: NAVY_HEX, size: 28, font: 'Calibri' });

  docChildren.push(
    new Table({
      width: { size: 10106, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      columnWidths: [6706, 3400],
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 6706, type: WidthType.DXA },
              borders: noBorder,
              margins: { top: 0, bottom: 0, left: 0, right: 80 },
              verticalAlign: VerticalAlign.TOP,
              children: [
                new Paragraph({
                  spacing: { after: 60 },
                  children: [
                    new TextRun({
                      text: data.companyName || 'LEARNIFY SOLUTIONS PVT. LTD.',
                      bold: true,
                      color: NAVY_HEX,
                      size: 28,
                      font: 'Calibri',
                    }),
                  ],
                }),
                ...(data.companyCin.trim()
                  ? [
                      new Paragraph({
                        spacing: { after: 20 },
                        children: [
                          new TextRun({ text: data.companyCin.trim(), color: NAVY_HEX, size: 18, font: 'Calibri' }),
                        ],
                      }),
                    ]
                  : []),
                ...(data.companyAddressLine1.trim()
                  ? [
                      new Paragraph({
                        spacing: { after: 20 },
                        children: [
                          new TextRun({
                            text: data.companyAddressLine1.trim(),
                            color: NAVY_HEX,
                            size: 18,
                            font: 'Calibri',
                          }),
                        ],
                      }),
                    ]
                  : []),
                ...(data.companyAddressLine2.trim()
                  ? [
                      new Paragraph({
                        spacing: { after: 20 },
                        children: [
                          new TextRun({
                            text: data.companyAddressLine2.trim(),
                            color: NAVY_HEX,
                            size: 18,
                            font: 'Calibri',
                          }),
                        ],
                      }),
                    ]
                  : []),
                ...(contactRuns.length > 0
                  ? [new Paragraph({ spacing: { after: 40 }, children: contactRuns })]
                  : []),
              ],
            }),
            new TableCell({
              width: { size: 3400, type: WidthType.DXA },
              borders: noBorder,
              margins: { top: 0, bottom: 0, left: 0, right: 0 },
              verticalAlign: VerticalAlign.TOP,
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  spacing: { before: 40 },
                  children: [logoRunHeader],
                }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  // Horizontal Divider Rule
  docChildren.push(
    new Paragraph({
      spacing: { before: 120, after: 180 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 10, color: TEXT_HEX, space: 4 },
      },
      children: [],
    })
  );

  // Centered Document Title
  docChildren.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 40, after: 200 },
      children: [
        new TextRun({
          text: (data.documentTitle || 'QUOTATION').toUpperCase(),
          bold: true,
          color: NAVY_HEX,
          size: 26,
          font: 'Calibri',
        }),
      ],
    })
  );

  // Quotation Metadata Table
  docChildren.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      columnWidths: [3900, 5900],
      rows: [
        ['Quotation No.', data.quotationNo || '-'],
        ['Quotation Date', formatQuotationDate(data.quotationDate) || '-'],
        ['Validity', data.validity || '-'],
      ].map(
        ([label, value]) =>
          new TableRow({
            children: [
              new TableCell({
                width: { size: 3900, type: WidthType.DXA },
                borders: noBorder,
                margins: { top: 45, bottom: 75, left: 40, right: 80 },
                children: [
                  new Paragraph({
                    children: [new TextRun({ text: label, bold: true, size: 20, color: TEXT_HEX, font: 'Calibri' })],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 5900, type: WidthType.DXA },
                borders: noBorder,
                margins: { top: 45, bottom: 75, left: 40, right: 40 },
                children: [
                  new Paragraph({
                    children: [new TextRun({ text: value, size: 20, color: TEXT_HEX, font: 'Calibri' })],
                  }),
                ],
              }),
            ],
          })
      ),
    })
  );

  // Prepared for Block
  docChildren.push(
    new Paragraph({
      spacing: { before: 240, after: 120 },
      children: [
        new TextRun({
          text: data.preparedForLabel || 'Prepared for',
          bold: true,
          size: 20,
          color: TEXT_HEX,
          font: 'Calibri',
        }),
      ],
    })
  );

  if (data.clientCompany.trim()) {
    docChildren.push(
      new Paragraph({
        spacing: { after: 30 },
        children: [
          new TextRun({ text: data.clientCompany.trim(), bold: true, size: 21, color: TEXT_HEX, font: 'Calibri' }),
        ],
      })
    );
  }
  if (data.clientAttn.trim()) {
    docChildren.push(
      new Paragraph({
        spacing: { after: 20 },
        children: [
          new TextRun({ text: `Attn: ${data.clientAttn.trim()}`, size: 20, color: TEXT_HEX, font: 'Calibri' }),
        ],
      })
    );
  }
  if (data.clientAddress.trim()) {
    data.clientAddress.split('\n').forEach((line) => {
      docChildren.push(
        new Paragraph({
          spacing: { after: 20 },
          children: [new TextRun({ text: line.trim(), size: 20, color: TEXT_HEX, font: 'Calibri' })],
        })
      );
    });
  }

  // Subject & Greeting
  if (data.subject.trim()) {
    docChildren.push(
      new Paragraph({
        spacing: { before: 180, after: 140 },
        children: [
          new TextRun({ text: `Subject: ${data.subject.trim()}`, bold: true, size: 20, color: TEXT_HEX, font: 'Calibri' }),
        ],
      })
    );
  }
  if (data.greeting.trim()) {
    docChildren.push(
      new Paragraph({
        spacing: { after: 30 },
        children: [new TextRun({ text: data.greeting.trim(), size: 20, color: TEXT_HEX, font: 'Calibri' })],
      })
    );
  }
  if (data.introText.trim()) {
    docChildren.push(
      new Paragraph({
        spacing: { after: 180 },
        children: [new TextRun({ text: data.introText.trim(), size: 20, color: TEXT_HEX, font: 'Calibri' })],
      })
    );
  }

  // --- Pricing Table ---
  const colWidths = [1800, 3600, 900, 1750, 1750]; // sum = 9800 dxa
  const makeHeaderCell = (text: string, width: number, align: (typeof AlignmentType)[keyof typeof AlignmentType]) =>
    new TableCell({
      width: { size: width, type: WidthType.DXA },
      borders: cellBorder,
      shading: { fill: NAVY_HEX, type: ShadingType.CLEAR, color: 'auto' },
      margins: { top: 80, bottom: 80, left: 100, right: 100 },
      verticalAlign: VerticalAlign.CENTER,
      children: [
        new Paragraph({
          alignment: align,
          children: [new TextRun({ text, bold: true, color: 'FFFFFF', size: 19, font: 'Calibri' })],
        }),
      ],
    });

  const makeBodyCell = (
    text: string,
    width: number,
    align: (typeof AlignmentType)[keyof typeof AlignmentType],
    bold = false,
    colSpan?: number
  ) =>
    new TableCell({
      width: { size: width, type: WidthType.DXA },
      columnSpan: colSpan,
      borders: cellBorder,
      margins: { top: 80, bottom: 80, left: 100, right: 100 },
      verticalAlign: VerticalAlign.TOP,
      children: text.split('\n').map(
        (line) =>
          new Paragraph({
            alignment: align,
            children: [new TextRun({ text: line, bold, color: TEXT_HEX, size: 19, font: 'Calibri' })],
          })
      ),
    });

  const itemsList =
    data.items && data.items.length > 0
      ? data.items
      : [{ id: 'empty', item: '', description: '', qty: 0, unitPrice: 0 }];

  const tableRows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      children: [
        makeHeaderCell('Item', colWidths[0], AlignmentType.LEFT),
        makeHeaderCell('Description', colWidths[1], AlignmentType.LEFT),
        makeHeaderCell('Qty.', colWidths[2], AlignmentType.CENTER),
        makeHeaderCell('Unit Price', colWidths[3], AlignmentType.RIGHT),
        makeHeaderCell('Amount', colWidths[4], AlignmentType.RIGHT),
      ],
    }),
    ...itemsList.map((row) => {
      const amount = (Number(row.qty) || 0) * (Number(row.unitPrice) || 0);
      return new TableRow({
        children: [
          makeBodyCell(row.item || '', colWidths[0], AlignmentType.LEFT),
          makeBodyCell(row.description || '', colWidths[1], AlignmentType.LEFT),
          makeBodyCell(String(Number(row.qty) || 0), colWidths[2], AlignmentType.CENTER),
          makeBodyCell(formatMoney(Number(row.unitPrice) || 0, data.currency, 'docx'), colWidths[3], AlignmentType.RIGHT),
          makeBodyCell(formatMoney(amount, data.currency, 'docx'), colWidths[4], AlignmentType.RIGHT),
        ],
      });
    }),
  ];

  const mergedLabelWidth = colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3];
  const pushSummaryRow = (label: string, val: string, bold = false) => {
    tableRows.push(
      new TableRow({
        children: [
          makeBodyCell(label, mergedLabelWidth, AlignmentType.LEFT, bold, 4),
          makeBodyCell(val, colWidths[4], AlignmentType.RIGHT, bold),
        ],
      })
    );
  };

  if (data.showDiscount || data.showTax) {
    pushSummaryRow('Subtotal', formatMoney(totals.subtotal, data.currency, 'docx'), false);
  }
  if (data.showDiscount && totals.discountAmount > 0) {
    const dLabel =
      data.discountType === 'percent'
        ? `${data.discountLabel || 'Discount'} (${data.discountValue}%)`
        : data.discountLabel || 'Discount';
    pushSummaryRow(dLabel, `- ${formatMoney(totals.discountAmount, data.currency, 'docx')}`, false);
  }
  if (data.showTax && totals.taxAmount > 0) {
    pushSummaryRow(
      data.taxLabel || `Tax (${data.taxPercent}%)`,
      formatMoney(totals.taxAmount, data.currency, 'docx'),
      false
    );
  }
  pushSummaryRow(
    data.totalLabel || 'Total Quotation Value',
    formatMoney(totals.grandTotal, data.currency, 'docx'),
    true
  );

  docChildren.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      columnWidths: colWidths,
      rows: tableRows,
    })
  );

  if (data.showAmountInWords) {
    docChildren.push(
      new Paragraph({
        spacing: { before: 100, after: 60 },
        children: [
          new TextRun({
            text: `Amount in Words: ${amountToWords(totals.grandTotal, data.currency)}`,
            italics: true,
            size: 18,
            color: MUTED_HEX,
            font: 'Calibri',
          }),
        ],
      })
    );
  }

  // --- Narrative Sections ---
  const appendNarrativeSection = (heading: string, body: string) => {
    if (!heading.trim() && !body.trim()) return;
    if (heading.trim()) {
      docChildren.push(
        new Paragraph({
          keepNext: true,
          spacing: { before: 240, after: 100 },
          children: [
            new TextRun({
              text: heading.trim(),
              bold: true,
              color: NAVY_HEX,
              size: 21,
              font: 'Calibri',
            }),
          ],
        })
      );
    }
    body.split('\n').forEach((rawLine) => {
      docChildren.push(
        new Paragraph({
          spacing: { after: 55 },
          children: [new TextRun({ text: rawLine, size: 20, color: TEXT_HEX, font: 'Calibri' })],
        })
      );
    });
  };

  if (data.showTrainingSchedule) {
    appendNarrativeSection(data.trainingScheduleHeading, data.trainingScheduleBody);
  }
  if (data.showPaymentTerms) {
    appendNarrativeSection(data.paymentTermsHeading, data.paymentTermsBody);
  }
  if (data.showBankDetails) {
    appendNarrativeSection(data.bankDetailsHeading, data.bankDetailsBody);
  }
  if (data.showNotes) {
    appendNarrativeSection(data.notesHeading, data.notesBody);
  }
  (data.customSections || []).forEach((sec) => {
    appendNarrativeSection(sec.heading, sec.content);
  });

  // Closing & Sign-Off
  if (data.closingText.trim()) {
    docChildren.push(
      new Paragraph({
        spacing: { before: 240, after: 180 },
        children: [new TextRun({ text: data.closingText.trim(), size: 20, color: TEXT_HEX, font: 'Calibri' })],
      })
    );
  }
  if (data.signOffGreeting.trim()) {
    docChildren.push(
      new Paragraph({
        spacing: { after: 160 },
        children: [new TextRun({ text: data.signOffGreeting.trim(), size: 20, color: TEXT_HEX, font: 'Calibri' })],
      })
    );
  }
  if (data.signOffName.trim()) {
    docChildren.push(
      new Paragraph({
        spacing: { after: 30 },
        children: [
          new TextRun({ text: data.signOffName.trim(), bold: true, size: 20, color: TEXT_HEX, font: 'Calibri' }),
        ],
      })
    );
  }
  if (data.signOffTitle.trim()) {
    docChildren.push(
      new Paragraph({
        children: [new TextRun({ text: data.signOffTitle.trim(), size: 19, color: MUTED_HEX, font: 'Calibri' })],
      })
    );
  }

  // --- Repeated Page Footer (symmetrical columns matching full A4 printable width 10106 dxa) ---
  // 2700 dxa = 1.875 in = ~180 px; 136 px logo sits cleanly inside with zero right-edge clipping
  const footerLogoRun = logo
    ? new ImageRun({
        data: logo.uint8Array,
        type: 'png',
        transformation: {
          width: 136,
          height: Math.round((136 * logo.height) / logo.width),
        },
      })
    : new TextRun({ text: '' });

  const footer = new Footer({
    children: [
      new Table({
        width: { size: 10106, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        columnWidths: [2700, 4706, 2700],
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 2700, type: WidthType.DXA },
                borders: noBorder,
                margins: { top: 0, bottom: 0, left: 0, right: 0 },
                children: [new Paragraph({ children: [] })],
              }),
              new TableCell({
                width: { size: 4706, type: WidthType.DXA },
                borders: noBorder,
                margins: { top: 0, bottom: 0, left: 60, right: 60 },
                verticalAlign: VerticalAlign.BOTTOM,
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 0, after: 40 },
                    children: [
                      new TextRun({
                        text: data.footerText.trim() || 'Learnify Solutions Pvt. Ltd. | Corporate Training',
                        color: MUTED_HEX,
                        size: 16,
                        font: 'Calibri',
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 2700, type: WidthType.DXA },
                borders: noBorder,
                margins: { top: 0, bottom: 0, left: 0, right: 0 },
                verticalAlign: VerticalAlign.BOTTOM,
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    spacing: { before: 0, after: 0 },
                    children: [footerLogoRun],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: 11906, // A4 width (210mm) in twips
              height: 16838, // A4 height (297mm) in twips
            },
            margin: {
              top: 850,
              right: 900,
              bottom: 950,
              left: 900,
              footer: 420,
            },
          },
        },
        footers: {
          default: footer,
        },
        children: docChildren,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${buildFileSlug(data)}.docx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
