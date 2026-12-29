import React, { useMemo, useState } from 'react';
import {
  FileDown,
  FileText,
  Printer,
  Plus,
  Trash2,
  Copy,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Save,
  RotateCcw,
  Check,
  Clock,
  Loader2,
} from 'lucide-react';
import { LearnifyLogo } from './LearnifyLogo';
import {
  CURRENCY_OPTIONS,
  amountToWords,
  calculateQuotationTotals,
  createDefaultQuotationData,
  downloadQuotationDocx,
  downloadQuotationPdf,
  formatMoney,
  formatQuotationDate,
  generateQuotationNo,
} from '../utils/quotationExporter';
import type { QuotationCurrency, QuotationCustomSection, QuotationData, QuotationLineItem } from '../types';

const STORAGE_KEY = 'learnify_recent_quotations_v1';
const MAX_HISTORY = 20;

type EditorSectionId = 'meta' | 'client' | 'items' | 'sections' | 'company';

function loadSavedQuotations(): QuotationData[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_HISTORY) : [];
  } catch {
    return [];
  }
}

function persistSavedQuotations(list: QuotationData[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, MAX_HISTORY)));
  } catch {
    // ignore quota errors
  }
}

function readInitialQuotationFromUrl(): QuotationData {
  const base = createDefaultQuotationData();
  if (typeof window === 'undefined') return base;
  const params = new URLSearchParams(window.location.search);
  const company = params.get('company')?.trim();
  const attn = params.get('attn')?.trim();
  const address = params.get('address')?.trim();
  const subject = params.get('subject')?.trim();
  const no = params.get('no')?.trim();
  const date = params.get('date')?.trim();
  const validity = params.get('validity')?.trim();
  const currencyRaw = params.get('currency')?.trim().toUpperCase();
  const validCurrency = CURRENCY_OPTIONS.find((c) => c.code === currencyRaw)?.code;
  const qtyParam = Number(params.get('qty'));
  const priceParam = Number(params.get('price'));

  const next: QuotationData = { ...base };
  if (company) next.clientCompany = company;
  if (attn) next.clientAttn = attn;
  if (address) next.clientAddress = address;
  if (subject) {
    next.subject = subject;
    next.items = [
      {
        ...next.items[0],
        item: subject,
        qty: Number.isFinite(qtyParam) && qtyParam > 0 ? qtyParam : next.items[0].qty,
        unitPrice: Number.isFinite(priceParam) && priceParam >= 0 ? priceParam : next.items[0].unitPrice,
      },
    ];
  } else if (Number.isFinite(qtyParam) && qtyParam > 0 || (params.get('price') !== null && Number.isFinite(priceParam))) {
    next.items = [
      {
        ...next.items[0],
        qty: Number.isFinite(qtyParam) && qtyParam > 0 ? qtyParam : next.items[0].qty,
        unitPrice: params.get('price') !== null && Number.isFinite(priceParam) ? priceParam : next.items[0].unitPrice,
      },
    ];
  }
  if (no) next.quotationNo = no;
  if (date) next.quotationDate = date;
  if (validity) next.validity = validity;
  if (validCurrency) next.currency = validCurrency;

  return next;
}

export const QuotationGeneratorView: React.FC = () => {
  const [data, setData] = useState<QuotationData>(() => readInitialQuotationFromUrl());
  const [openSections, setOpenSections] = useState<Record<EditorSectionId, boolean>>({
    meta: true,
    client: true,
    items: true,
    sections: false,
    company: false,
  });
  const [history, setHistory] = useState<QuotationData[]>(() => loadSavedQuotations());
  const [exporting, setExporting] = useState<'pdf' | 'docx' | null>(null);
  const [exportError, setExportError] = useState('');
  const [savedToast, setSavedToast] = useState(false);

  const totals = useMemo(() => calculateQuotationTotals(data), [data]);

  const toggleSection = (id: EditorSectionId) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const updateField = <K extends keyof QuotationData>(field: K, value: QuotationData[K]) => {
    setData((prev) => ({ ...prev, [field]: value, updatedAt: new Date().toISOString() }));
  };

  const updateLineItem = (
    id: string,
    patch: Partial<Omit<QuotationLineItem, 'id'>>
  ) => {
    setData((prev) => ({
      ...prev,
      items: prev.items.map((row) => (row.id === id ? { ...row, ...patch } : row)),
      updatedAt: new Date().toISOString(),
    }));
  };

  const addLineItem = () => {
    const newItem: QuotationLineItem = {
      id: `item-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      item: '',
      description: '',
      qty: 1,
      unitPrice: 0,
    };
    updateField('items', [...data.items, newItem]);
  };

  const duplicateLineItem = (row: QuotationLineItem) => {
    const copy: QuotationLineItem = {
      ...row,
      id: `item-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    };
    updateField('items', [...data.items, copy]);
  };

  const removeLineItem = (id: string) => {
    if (data.items.length <= 1) {
      updateLineItem(id, { item: '', description: '', qty: 1, unitPrice: 0 });
      return;
    }
    updateField(
      'items',
      data.items.filter((row) => row.id !== id)
    );
  };

  const addCustomSection = () => {
    const sec: QuotationCustomSection = {
      id: `sec-${Date.now()}`,
      heading: 'Scope of Work',
      content: '',
    };
    updateField('customSections', [...data.customSections, sec]);
  };

  const updateCustomSection = (id: string, patch: Partial<Omit<QuotationCustomSection, 'id'>>) => {
    updateField(
      'customSections',
      data.customSections.map((sec) => (sec.id === id ? { ...sec, ...patch } : sec))
    );
  };

  const removeCustomSection = (id: string) => {
    updateField(
      'customSections',
      data.customSections.filter((sec) => sec.id !== id)
    );
  };

  const handleCurrencyChange = (nextCurrency: QuotationCurrency) => {
    setData((prev) => {
      const updatedPayment = prev.paymentTermsBody.replace(
        new RegExp(`\\bin ${prev.currency}\\b`, 'g'),
        `in ${nextCurrency}`
      );
      return {
        ...prev,
        currency: nextCurrency,
        paymentTermsBody: updatedPayment,
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const handleSaveDraft = () => {
    const record: QuotationData = {
      ...data,
      updatedAt: new Date().toISOString(),
    };
    const nextList = [
      record,
      ...history.filter((q) => q.quotationNo !== record.quotationNo),
    ].slice(0, MAX_HISTORY);
    setHistory(nextList);
    persistSavedQuotations(nextList);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 2200);
  };

  const handleDownloadPdf = async () => {
    setExportError('');
    setExporting('pdf');
    try {
      await downloadQuotationPdf(data);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Failed to generate PDF.');
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadDocx = async () => {
    setExportError('');
    setExporting('docx');
    try {
      await downloadQuotationDocx(data);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Failed to generate Word (.docx) file.');
    } finally {
      setExporting(null);
    }
  };

  const handlePrint = () => {
    document.body.classList.add('printing-quotation');
    const cleanup = () => {
      document.body.classList.remove('printing-quotation');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    window.setTimeout(cleanup, 1200);
  };

  const handleReset = () => {
    setData(createDefaultQuotationData());
    setExportError('');
  };

  const inputCls =
    'w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50/50 focus:bg-white focus:border-[#ea6d24] focus:ring-2 focus:ring-[#ea6d24]/15 outline-hidden text-sm transition-colors';
  const labelCls = 'block text-xs font-semibold text-[#152e4d] mb-1';

  const contactHrefWeb = data.companyWebsite.trim()
    ? /^https?:\/\//i.test(data.companyWebsite.trim())
      ? data.companyWebsite.trim()
      : `https://${data.companyWebsite.trim()}`
    : '';

  return (
    <div className="min-h-screen bg-[#eef2f6] text-slate-900 flex flex-col font-sans">
      {/* Standalone 3-Zone Header */}
      <header className="w-full bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 sm:h-18 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <LearnifyLogo className="h-9 sm:h-10 w-auto" />
          </div>

          <div className="hidden lg:flex items-center gap-2 text-xs text-slate-500 whitespace-nowrap">
            <span className="font-semibold text-[#152e4d]">Quotation Studio</span>
            <span aria-hidden="true">·</span>
            <span>Private Proposal Generator</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSaveDraft}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#152e4d] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {savedToast ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Saved</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5 text-slate-500" />
                  <span>Save Draft</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadDocx}
              disabled={exporting !== null}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#152e4d] hover:bg-[#1e3f69] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
            >
              {exporting === 'docx' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileText className="w-4 h-4" />
              )}
              <span>Download Word</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={exporting !== null}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#ea6d24] hover:bg-[#d55e1b] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
            >
              {exporting === 'pdf' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileDown className="w-4 h-4" />
              )}
              <span>Download PDF</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {exportError && (
          <div
            role="alert"
            className="rounded-lg bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm font-medium"
          >
            {exportError}
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* LEFT: Fully Dynamic Form Editor */}
          <div className="xl:col-span-5 space-y-3">
            {/* Heading + Reset Row */}
            <div className="flex items-center justify-between gap-3 pb-1">
              <div>
                <h1 className="text-lg sm:text-xl font-bold text-[#152e4d] tracking-tight">
                  Edit Quotation Fields
                </h1>
                <p className="text-xs text-slate-500">
                  Every field updates the live A4 preview, PDF &amp; editable Word (.docx)
                </p>
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>

            {/* Section 1: Document Metadata */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => toggleSection('meta')}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <span className="text-sm font-bold text-[#152e4d]">1. Quotation Details &amp; Currency</span>
                {openSections.meta ? (
                  <ChevronUp className="w-4 h-4 text-slate-500" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500" />
                )}
              </button>
              {openSections.meta && (
                <div className="px-4 pb-4 pt-1 border-t border-slate-100 space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="q-title" className={labelCls}>Document Title</label>
                      <input
                        id="q-title"
                        type="text"
                        value={data.documentTitle}
                        onChange={(e) => updateField('documentTitle', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label htmlFor="q-currency" className={labelCls}>Currency</label>
                      <select
                        id="q-currency"
                        value={data.currency}
                        onChange={(e) => handleCurrencyChange(e.target.value as QuotationCurrency)}
                        className={inputCls}
                      >
                        {CURRENCY_OPTIONS.map((opt) => (
                          <option key={opt.code} value={opt.code}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="q-no" className={labelCls}>Quotation No.</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        id="q-no"
                        type="text"
                        value={data.quotationNo}
                        onChange={(e) => updateField('quotationNo', e.target.value)}
                        className={`${inputCls} font-mono text-xs tabular-nums`}
                      />
                      <button
                        type="button"
                        title="Generate new quotation number"
                        aria-label="Generate new quotation number"
                        onClick={() =>
                          updateField(
                            'quotationNo',
                            generateQuotationNo(data.subject.split(' ')[0] || 'TRN')
                          )
                        }
                        className="p-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer shrink-0"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="q-date" className={labelCls}>Quotation Date</label>
                      <input
                        id="q-date"
                        type="date"
                        value={data.quotationDate}
                        onChange={(e) => updateField('quotationDate', e.target.value)}
                        className={`${inputCls} tabular-nums`}
                      />
                    </div>
                    <div>
                      <label htmlFor="q-validity" className={labelCls}>Validity</label>
                      <input
                        id="q-validity"
                        type="text"
                        value={data.validity}
                        onChange={(e) => updateField('validity', e.target.value)}
                        placeholder="e.g. 02 days from quotation date"
                        className={inputCls}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Section 2: Client & Subject */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => toggleSection('client')}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <span className="text-sm font-bold text-[#152e4d]">2. Client Info &amp; Subject</span>
                {openSections.client ? (
                  <ChevronUp className="w-4 h-4 text-slate-500" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500" />
                )}
              </button>
              {openSections.client && (
                <div className="px-4 pb-4 pt-1 border-t border-slate-100 space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="q-client-co" className={labelCls}>Client Company Name</label>
                      <input
                        id="q-client-co"
                        type="text"
                        value={data.clientCompany}
                        onChange={(e) => updateField('clientCompany', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label htmlFor="q-client-attn" className={labelCls}>Attn. (Contact Person)</label>
                      <input
                        id="q-client-attn"
                        type="text"
                        value={data.clientAttn}
                        onChange={(e) => updateField('clientAttn', e.target.value)}
                        placeholder="Optional contact name / role"
                        className={inputCls}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="q-client-addr" className={labelCls}>Client Address</label>
                    <textarea
                      id="q-client-addr"
                      rows={2}
                      value={data.clientAddress}
                      onChange={(e) => updateField('clientAddress', e.target.value)}
                      className={`${inputCls} resize-y`}
                    />
                  </div>

                  <div>
                    <label htmlFor="q-subject" className={labelCls}>Subject</label>
                    <input
                      id="q-subject"
                      type="text"
                      value={data.subject}
                      onChange={(e) => updateField('subject', e.target.value)}
                      className={inputCls}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="q-greeting" className={labelCls}>Greeting</label>
                      <input
                        id="q-greeting"
                        type="text"
                        value={data.greeting}
                        onChange={(e) => updateField('greeting', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="q-intro" className={labelCls}>Opening Line</label>
                      <input
                        id="q-intro"
                        type="text"
                        value={data.introText}
                        onChange={(e) => updateField('introText', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Section 3: Line Items & Pricing */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => toggleSection('items')}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <span className="text-sm font-bold text-[#152e4d]">
                  3. Line Items &amp; Pricing ({data.items.length})
                </span>
                {openSections.items ? (
                  <ChevronUp className="w-4 h-4 text-slate-500" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500" />
                )}
              </button>
              {openSections.items && (
                <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-3.5">
                  <div className="space-y-3">
                    {data.items.map((row, idx) => {
                      const lineAmount = (Number(row.qty) || 0) * (Number(row.unitPrice) || 0);
                      return (
                        <div
                          key={row.id}
                          className="p-3 rounded-lg border border-slate-200 bg-slate-50/60 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-500 tabular-nums">
                              Row {idx + 1} · {formatMoney(lineAmount, data.currency, 'ui')}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                title="Duplicate row"
                                aria-label="Duplicate row"
                                onClick={() => duplicateLineItem(row)}
                                className="p-1 text-slate-400 hover:text-[#152e4d] cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                title="Remove row"
                                aria-label="Remove row"
                                onClick={() => removeLineItem(row.id)}
                                className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                              <label className={labelCls}>Item</label>
                              <input
                                type="text"
                                value={row.item}
                                onChange={(e) => updateLineItem(row.id, { item: e.target.value })}
                                placeholder="e.g. CUCM Training"
                                className={inputCls}
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className={labelCls}>Qty.</label>
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  value={row.qty}
                                  onChange={(e) =>
                                    updateLineItem(row.id, { qty: Number(e.target.value) })
                                  }
                                  className={`${inputCls} tabular-nums`}
                                />
                              </div>
                              <div>
                                <label className={labelCls}>Unit Price</label>
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  value={row.unitPrice}
                                  onChange={(e) =>
                                    updateLineItem(row.id, { unitPrice: Number(e.target.value) })
                                  }
                                  className={`${inputCls} tabular-nums`}
                                />
                              </div>
                            </div>
                          </div>

                          <div>
                            <label className={labelCls}>Description</label>
                            <textarea
                              rows={2}
                              value={row.description}
                              onChange={(e) =>
                                updateLineItem(row.id, { description: e.target.value })
                              }
                              placeholder="Detailed scope, lab access, duration, participants..."
                              className={`${inputCls} resize-y`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={addLineItem}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-[#152e4d]/40 hover:border-[#ea6d24] hover:text-[#ea6d24] text-[#152e4d] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Line Item</span>
                  </button>

                  {/* Optional Discount / Tax / Words Controls */}
                  <div className="pt-2 border-t border-slate-100 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-slate-700">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={data.showDiscount}
                          onChange={(e) => updateField('showDiscount', e.target.checked)}
                          className="accent-[#ea6d24]"
                        />
                        <span>Add Discount</span>
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={data.showTax}
                          onChange={(e) => updateField('showTax', e.target.checked)}
                          className="accent-[#ea6d24]"
                        />
                        <span>Add Tax / GST / VAT</span>
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={data.showAmountInWords}
                          onChange={(e) => updateField('showAmountInWords', e.target.checked)}
                          className="accent-[#ea6d24]"
                        />
                        <span>Amount in Words</span>
                      </label>
                    </div>

                    {data.showDiscount && (
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={data.discountLabel}
                          onChange={(e) => updateField('discountLabel', e.target.value)}
                          placeholder="Discount label"
                          className={inputCls}
                        />
                        <select
                          value={data.discountType}
                          onChange={(e) =>
                            updateField('discountType', e.target.value as 'percent' | 'fixed')
                          }
                          className={inputCls}
                        >
                          <option value="percent">% Percent</option>
                          <option value="fixed">Flat Amt</option>
                        </select>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={data.discountValue}
                          onChange={(e) => updateField('discountValue', Number(e.target.value))}
                          className={`${inputCls} tabular-nums`}
                        />
                      </div>
                    )}

                    {data.showTax && (
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={data.taxLabel}
                          onChange={(e) => updateField('taxLabel', e.target.value)}
                          placeholder="e.g. GST (18%) or VAT (5%)"
                          className={inputCls}
                        />
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={data.taxPercent}
                          onChange={(e) => {
                            const pct = Number(e.target.value);
                            updateField('taxPercent', pct);
                          }}
                          placeholder="Tax %"
                          className={`${inputCls} tabular-nums`}
                        />
                      </div>
                    )}

                    <div>
                      <label htmlFor="q-total-label" className={labelCls}>Total Row Label</label>
                      <input
                        id="q-total-label"
                        type="text"
                        value={data.totalLabel}
                        onChange={(e) => updateField('totalLabel', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Section 4: Schedule, Payment Terms, Bank, Notes & Custom Sections */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => toggleSection('sections')}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <span className="text-sm font-bold text-[#152e4d]">
                  4. Schedule, Terms, Bank &amp; Notes
                </span>
                {openSections.sections ? (
                  <ChevronUp className="w-4 h-4 text-slate-500" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500" />
                )}
              </button>
              {openSections.sections && (
                <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-4">
                  {/* Training Schedule */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 text-xs font-bold text-[#152e4d] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={data.showTrainingSchedule}
                          onChange={(e) => updateField('showTrainingSchedule', e.target.checked)}
                          className="accent-[#ea6d24]"
                        />
                        <span>Show Training Schedule</span>
                      </label>
                    </div>
                    {data.showTrainingSchedule && (
                      <>
                        <input
                          type="text"
                          value={data.trainingScheduleHeading}
                          onChange={(e) => updateField('trainingScheduleHeading', e.target.value)}
                          className={inputCls}
                        />
                        <textarea
                          rows={3}
                          value={data.trainingScheduleBody}
                          onChange={(e) => updateField('trainingScheduleBody', e.target.value)}
                          className={`${inputCls} resize-y`}
                        />
                      </>
                    )}
                  </div>

                  {/* Payment Terms */}
                  <div className="space-y-1.5 pt-2 border-t border-slate-100">
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-[#152e4d] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={data.showPaymentTerms}
                        onChange={(e) => updateField('showPaymentTerms', e.target.checked)}
                        className="accent-[#ea6d24]"
                      />
                      <span>Show Payment Terms</span>
                    </label>
                    {data.showPaymentTerms && (
                      <>
                        <input
                          type="text"
                          value={data.paymentTermsHeading}
                          onChange={(e) => updateField('paymentTermsHeading', e.target.value)}
                          className={inputCls}
                        />
                        <textarea
                          rows={4}
                          value={data.paymentTermsBody}
                          onChange={(e) => updateField('paymentTermsBody', e.target.value)}
                          className={`${inputCls} resize-y`}
                        />
                      </>
                    )}
                  </div>

                  {/* Optional Bank Details */}
                  <div className="space-y-1.5 pt-2 border-t border-slate-100">
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-[#152e4d] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={data.showBankDetails}
                        onChange={(e) => updateField('showBankDetails', e.target.checked)}
                        className="accent-[#ea6d24]"
                      />
                      <span>Show Bank / Wire Details</span>
                    </label>
                    {data.showBankDetails && (
                      <>
                        <input
                          type="text"
                          value={data.bankDetailsHeading}
                          onChange={(e) => updateField('bankDetailsHeading', e.target.value)}
                          className={inputCls}
                        />
                        <textarea
                          rows={4}
                          value={data.bankDetailsBody}
                          onChange={(e) => updateField('bankDetailsBody', e.target.value)}
                          className={`${inputCls} resize-y`}
                        />
                      </>
                    )}
                  </div>

                  {/* Notes */}
                  <div className="space-y-1.5 pt-2 border-t border-slate-100">
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-[#152e4d] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={data.showNotes}
                        onChange={(e) => updateField('showNotes', e.target.checked)}
                        className="accent-[#ea6d24]"
                      />
                      <span>Show Notes</span>
                    </label>
                    {data.showNotes && (
                      <>
                        <input
                          type="text"
                          value={data.notesHeading}
                          onChange={(e) => updateField('notesHeading', e.target.value)}
                          className={inputCls}
                        />
                        <textarea
                          rows={3}
                          value={data.notesBody}
                          onChange={(e) => updateField('notesBody', e.target.value)}
                          className={`${inputCls} resize-y`}
                        />
                      </>
                    )}
                  </div>

                  {/* Custom Dynamic Sections */}
                  {data.customSections.map((sec) => (
                    <div
                      key={sec.id}
                      className="space-y-1.5 pt-2 border-t border-slate-100"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#152e4d]">Custom Section</span>
                        <button
                          type="button"
                          onClick={() => removeCustomSection(sec.id)}
                          className="text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                      <input
                        type="text"
                        value={sec.heading}
                        onChange={(e) => updateCustomSection(sec.id, { heading: e.target.value })}
                        placeholder="Section heading"
                        className={inputCls}
                      />
                      <textarea
                        rows={3}
                        value={sec.content}
                        onChange={(e) => updateCustomSection(sec.id, { content: e.target.value })}
                        placeholder="Section details..."
                        className={`${inputCls} resize-y`}
                      />
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={addCustomSection}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-[#152e4d]/40 hover:border-[#ea6d24] hover:text-[#ea6d24] text-[#152e4d] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Custom Section</span>
                  </button>
                </div>
              )}
            </div>

            {/* Section 5: Company Letterhead & Sign-off */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => toggleSection('company')}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <span className="text-sm font-bold text-[#152e4d]">
                  5. Company Letterhead &amp; Sign-Off
                </span>
                {openSections.company ? (
                  <ChevronUp className="w-4 h-4 text-slate-500" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500" />
                )}
              </button>
              {openSections.company && (
                <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-3">
                  <div>
                    <label className={labelCls}>Company Name</label>
                    <input
                      type="text"
                      value={data.companyName}
                      onChange={(e) => updateField('companyName', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>CIN / Registration No.</label>
                    <input
                      type="text"
                      value={data.companyCin}
                      onChange={(e) => updateField('companyCin', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className={labelCls}>Address Line 1</label>
                      <input
                        type="text"
                        value={data.companyAddressLine1}
                        onChange={(e) => updateField('companyAddressLine1', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Address Line 2</label>
                      <input
                        type="text"
                        value={data.companyAddressLine2}
                        onChange={(e) => updateField('companyAddressLine2', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className={labelCls}>Email</label>
                      <input
                        type="email"
                        value={data.companyEmail}
                        onChange={(e) => updateField('companyEmail', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Website</label>
                      <input
                        type="text"
                        value={data.companyWebsite}
                        onChange={(e) => updateField('companyWebsite', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>Page Footer Text</label>
                    <input
                      type="text"
                      value={data.footerText}
                      onChange={(e) => updateField('footerText', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div className="pt-2 border-t border-slate-100 space-y-2.5">
                    <div>
                      <label className={labelCls}>Closing Line</label>
                      <textarea
                        rows={2}
                        value={data.closingText}
                        onChange={(e) => updateField('closingText', e.target.value)}
                        className={`${inputCls} resize-y`}
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className={labelCls}>Sign-Off Greeting</label>
                        <input
                          type="text"
                          value={data.signOffGreeting}
                          onChange={(e) => updateField('signOffGreeting', e.target.value)}
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Sign-Off Name</label>
                        <input
                          type="text"
                          value={data.signOffName}
                          onChange={(e) => updateField('signOffName', e.target.value)}
                          className={inputCls}
                        />
                      </div>
                    </div>
                    <div>
                      <label className={labelCls}>Sign-Off Title (optional)</label>
                      <input
                        type="text"
                        value={data.signOffTitle}
                        onChange={(e) => updateField('signOffTitle', e.target.value)}
                        placeholder="e.g. Corporate Training Team"
                        className={inputCls}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Quick Export Bar on Mobile / Left Column */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
              <button
                type="button"
                onClick={handleSaveDraft}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[#152e4d] text-xs font-semibold cursor-pointer sm:hidden"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savedToast ? 'Saved' : 'Save Draft'}</span>
              </button>
            </div>
          </div>

          {/* RIGHT: Live A4 Document Preview (Exact visual match to sample screenshots) */}
          <div className="xl:col-span-7 xl:sticky xl:top-22 space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
              <span>Live A4 Preview · Exact PDF &amp; Word (.docx) Structure</span>
              <span className="font-semibold text-[#152e4d] tabular-nums">
                Total: {formatMoney(totals.grandTotal, data.currency, 'ui')}
              </span>
            </div>

            <div
              id="learnify-quotation-print-area"
              className="bg-white border border-slate-300 shadow-sm rounded-sm mx-auto w-full max-w-[794px] min-h-[1040px] flex flex-col justify-between p-8 sm:p-12 text-[#14181f]"
              style={{ fontFamily: 'Calibri, "Segoe UI", Arial, sans-serif' }}
            >
              <div className="space-y-5">
                {/* Letterhead Header */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-0.5 text-[#1b4670]">
                    <p className="text-lg sm:text-[21px] font-extrabold tracking-tight leading-snug">
                      {data.companyName || 'LEARNIFY SOLUTIONS PVT. LTD.'}
                    </p>
                    {data.companyCin.trim() && (
                      <p className="text-[12.5px] leading-snug">{data.companyCin}</p>
                    )}
                    {data.companyAddressLine1.trim() && (
                      <p className="text-[12.5px] leading-snug">{data.companyAddressLine1}</p>
                    )}
                    {data.companyAddressLine2.trim() && (
                      <p className="text-[12.5px] leading-snug">{data.companyAddressLine2}</p>
                    )}
                    {(data.companyEmail.trim() || data.companyWebsite.trim()) && (
                      <p className="text-[12.5px] leading-snug">
                        {data.companyEmail.trim() && (
                          <>
                            Email –{' '}
                            <a
                              href={`mailto:${data.companyEmail.trim()}`}
                              className="text-[#154abe] underline"
                            >
                              {data.companyEmail.trim()}
                            </a>
                          </>
                        )}
                        {data.companyEmail.trim() && data.companyWebsite.trim() && ' | '}
                        {data.companyWebsite.trim() && (
                          <>
                            Website –{' '}
                            <a
                              href={contactHrefWeb}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#154abe] underline"
                            >
                              {data.companyWebsite.trim()}
                            </a>
                          </>
                        )}
                      </p>
                    )}
                  </div>

                  <div className="shrink-0 sm:pt-1">
                    <LearnifyLogo className="h-12 sm:h-14 w-auto" />
                  </div>
                </div>

                {/* Crisp dark rule */}
                <hr className="border-0 border-b-[1.5px] border-[#14181f]" />

                {/* Centered Document Title */}
                <h2 className="text-center text-base sm:text-lg font-extrabold text-[#1b4670] tracking-wide pt-1">
                  {(data.documentTitle || 'QUOTATION').toUpperCase()}
                </h2>

                {/* Metadata Grid */}
                <div className="grid grid-cols-12 gap-y-2.5 text-[13.5px] max-w-[600px] pl-1 pt-1">
                  <div className="col-span-5 font-bold">Quotation No.</div>
                  <div className="col-span-7 tabular-nums">{data.quotationNo || '-'}</div>

                  <div className="col-span-5 font-bold">Quotation Date</div>
                  <div className="col-span-7 tabular-nums">
                    {formatQuotationDate(data.quotationDate) || '-'}
                  </div>

                  <div className="col-span-5 font-bold">Validity</div>
                  <div className="col-span-7">{data.validity || '-'}</div>
                </div>

                {/* Prepared For Block */}
                <div className="pt-4 space-y-1 text-[13.5px]">
                  <p className="font-bold pb-1.5">{data.preparedForLabel || 'Prepared for'}</p>
                  {data.clientCompany.trim() && (
                    <p className="font-bold text-[14.5px]">{data.clientCompany}</p>
                  )}
                  {data.clientAttn.trim() && <p>Attn: {data.clientAttn}</p>}
                  {data.clientAddress.trim() && (
                    <div className="whitespace-pre-line">{data.clientAddress}</div>
                  )}
                </div>

                {/* Subject & Greeting */}
                <div className="pt-1 space-y-2.5 text-[13.5px]">
                  {data.subject.trim() && (
                    <p>
                      <span className="font-bold">Subject:</span> {data.subject}
                    </p>
                  )}
                  <div className="space-y-0.5">
                    {data.greeting.trim() && <p>{data.greeting}</p>}
                    {data.introText.trim() && <p>{data.introText}</p>}
                  </div>
                </div>

                {/* Navy Header Pricing Table */}
                <div className="overflow-x-auto pt-1">
                  <table className="w-full border-collapse border border-[#78808c] text-[13px]">
                    <thead>
                      <tr className="bg-[#1b4670] text-white">
                        <th className="border border-[#78808c] px-2.5 py-2 text-left font-bold w-[18%]">
                          Item
                        </th>
                        <th className="border border-[#78808c] px-2.5 py-2 text-left font-bold w-[38%]">
                          Description
                        </th>
                        <th className="border border-[#78808c] px-2 py-2 text-center font-bold w-[9%]">
                          Qty.
                        </th>
                        <th className="border border-[#78808c] px-2.5 py-2 text-right font-bold w-[17%]">
                          Unit Price
                        </th>
                        <th className="border border-[#78808c] px-2.5 py-2 text-right font-bold w-[18%]">
                          Amount
                        </th>
                      </tr>
                    </thead>
                    <tbody className="tabular-nums">
                      {data.items.map((row) => {
                        const rowAmt = (Number(row.qty) || 0) * (Number(row.unitPrice) || 0);
                        return (
                          <tr key={row.id}>
                            <td className="border border-[#78808c] px-2.5 py-2 align-top whitespace-pre-line">
                              {row.item}
                            </td>
                            <td className="border border-[#78808c] px-2.5 py-2 align-top whitespace-pre-line">
                              {row.description}
                            </td>
                            <td className="border border-[#78808c] px-2 py-2 align-top text-center">
                              {Number(row.qty) || 0}
                            </td>
                            <td className="border border-[#78808c] px-2.5 py-2 align-top text-right whitespace-nowrap">
                              {formatMoney(Number(row.unitPrice) || 0, data.currency, 'ui')}
                            </td>
                            <td className="border border-[#78808c] px-2.5 py-2 align-top text-right whitespace-nowrap">
                              {formatMoney(rowAmt, data.currency, 'ui')}
                            </td>
                          </tr>
                        );
                      })}

                      {(data.showDiscount || data.showTax) && (
                        <tr>
                          <td colSpan={4} className="border border-[#78808c] px-2.5 py-1.5">
                            Subtotal
                          </td>
                          <td className="border border-[#78808c] px-2.5 py-1.5 text-right whitespace-nowrap">
                            {formatMoney(totals.subtotal, data.currency, 'ui')}
                          </td>
                        </tr>
                      )}

                      {data.showDiscount && totals.discountAmount > 0 && (
                        <tr>
                          <td colSpan={4} className="border border-[#78808c] px-2.5 py-1.5">
                            {data.discountType === 'percent'
                              ? `${data.discountLabel || 'Discount'} (${data.discountValue}%)`
                              : data.discountLabel || 'Discount'}
                          </td>
                          <td className="border border-[#78808c] px-2.5 py-1.5 text-right whitespace-nowrap">
                            - {formatMoney(totals.discountAmount, data.currency, 'ui')}
                          </td>
                        </tr>
                      )}

                      {data.showTax && totals.taxAmount > 0 && (
                        <tr>
                          <td colSpan={4} className="border border-[#78808c] px-2.5 py-1.5">
                            {data.taxLabel || `Tax (${data.taxPercent}%)`}
                          </td>
                          <td className="border border-[#78808c] px-2.5 py-1.5 text-right whitespace-nowrap">
                            {formatMoney(totals.taxAmount, data.currency, 'ui')}
                          </td>
                        </tr>
                      )}

                      <tr className="font-bold">
                        <td colSpan={4} className="border border-[#78808c] px-2.5 py-2">
                          {data.totalLabel || 'Total Quotation Value'}
                        </td>
                        <td className="border border-[#78808c] px-2.5 py-2 text-right whitespace-nowrap">
                          {formatMoney(totals.grandTotal, data.currency, 'ui')}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  {data.showAmountInWords && (
                    <p className="text-[12px] italic text-slate-600 pt-2">
                      Amount in Words: {amountToWords(totals.grandTotal, data.currency)}
                    </p>
                  )}
                </div>

                {/* Narrative Sections */}
                {data.showTrainingSchedule &&
                  (data.trainingScheduleHeading.trim() || data.trainingScheduleBody.trim()) && (
                    <div className="pt-2 space-y-1.5 text-[13.5px]">
                      <h3 className="font-bold text-[#1b4670] text-[14.5px]">
                        {data.trainingScheduleHeading}
                      </h3>
                      <p className="whitespace-pre-line leading-relaxed">
                        {data.trainingScheduleBody}
                      </p>
                    </div>
                  )}

                {data.showPaymentTerms &&
                  (data.paymentTermsHeading.trim() || data.paymentTermsBody.trim()) && (
                    <div className="pt-2 space-y-1.5 text-[13.5px]">
                      <h3 className="font-bold text-[#1b4670] text-[14.5px]">
                        {data.paymentTermsHeading}
                      </h3>
                      <p className="whitespace-pre-line leading-relaxed">
                        {data.paymentTermsBody}
                      </p>
                    </div>
                  )}

                {data.showBankDetails &&
                  (data.bankDetailsHeading.trim() || data.bankDetailsBody.trim()) && (
                    <div className="pt-2 space-y-1.5 text-[13.5px]">
                      <h3 className="font-bold text-[#1b4670] text-[14.5px]">
                        {data.bankDetailsHeading}
                      </h3>
                      <p className="whitespace-pre-line leading-relaxed">
                        {data.bankDetailsBody}
                      </p>
                    </div>
                  )}

                {data.showNotes && (data.notesHeading.trim() || data.notesBody.trim()) && (
                  <div className="pt-2 space-y-1.5 text-[13.5px]">
                    <h3 className="font-bold text-[#1b4670] text-[14.5px]">{data.notesHeading}</h3>
                    <p className="whitespace-pre-line leading-relaxed">{data.notesBody}</p>
                  </div>
                )}

                {data.customSections.map((sec) =>
                  sec.heading.trim() || sec.content.trim() ? (
                    <div key={sec.id} className="pt-2 space-y-1.5 text-[13.5px]">
                      <h3 className="font-bold text-[#1b4670] text-[14.5px]">{sec.heading}</h3>
                      <p className="whitespace-pre-line leading-relaxed">{sec.content}</p>
                    </div>
                  ) : null
                )}

                {/* Closing & Sign-Off */}
                <div className="pt-4 space-y-4 text-[13.5px]">
                  {data.closingText.trim() && <p>{data.closingText}</p>}
                  <div className="space-y-3 pt-1">
                    {data.signOffGreeting.trim() && <p>{data.signOffGreeting}</p>}
                    <div>
                      {data.signOffName.trim() && (
                        <p className="font-bold">{data.signOffName}</p>
                      )}
                      {data.signOffTitle.trim() && (
                        <p className="text-slate-600 text-[12.5px]">{data.signOffTitle}</p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Document Footer (matches Word screenshot) */}
              <div className="pt-12 mt-8 flex items-end justify-between gap-4 border-t border-transparent">
                <div className="hidden sm:block w-28 shrink-0" />
                <p className="text-[11px] text-slate-500 text-center flex-1">
                  {data.footerText || 'Learnify Solutions Pvt. Ltd. | Corporate Training'}
                </p>
                <div className="shrink-0">
                  <LearnifyLogo className="h-8 sm:h-9 w-auto" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Saved Local Drafts History */}
        {history.length > 0 && (
          <section className="pt-6 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-500" />
                <h2 className="text-sm font-bold text-[#152e4d]">
                  Saved Quotations ({history.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setHistory([]);
                  persistSavedQuotations([]);
                }}
                className="text-xs font-medium text-slate-500 hover:text-red-600 cursor-pointer"
              >
                Clear All
              </button>
            </div>

            <div className="overflow-x-auto bg-white border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Quotation No.</th>
                    <th className="py-2.5 px-4 font-semibold">Client</th>
                    <th className="py-2.5 px-4 font-semibold">Subject</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Total</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {history.map((item) => {
                    const rowTotals = calculateQuotationTotals(item);
                    return (
                      <tr key={item.quotationNo} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-mono text-xs text-[#152e4d] tabular-nums whitespace-nowrap">
                          {item.quotationNo}
                        </td>
                        <td className="py-2.5 px-4 font-semibold text-[#152e4d] whitespace-nowrap">
                          {item.clientCompany || '-'}
                        </td>
                        <td className="py-2.5 px-4 text-slate-600 max-w-[260px] truncate">
                          {item.subject || '-'}
                        </td>
                        <td className="py-2.5 px-4 text-right font-semibold text-[#152e4d] tabular-nums whitespace-nowrap">
                          {formatMoney(rowTotals.grandTotal, item.currency, 'ui')}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => {
                                setData(item);
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                              }}
                              className="text-xs font-semibold text-[#ea6d24] hover:text-[#c24e0d] cursor-pointer"
                            >
                              Load
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${item.quotationNo}`}
                              onClick={() => {
                                const filtered = history.filter(
                                  (q) => q.quotationNo !== item.quotationNo
                                );
                                setHistory(filtered);
                                persistSavedQuotations(filtered);
                              }}
                              className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>

      <footer className="py-5 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} Learnify Solutions Pvt. Ltd. · Private Quotation Studio
      </footer>
    </div>
  );
};
