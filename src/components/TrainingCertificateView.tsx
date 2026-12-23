import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileImage,
  Printer,
  Copy,
  Check,
  Edit3,
  UserPlus,
  RefreshCw,
  Award,
  Trash2,
  Share2,
  Clock,
} from 'lucide-react';
import { LearnifyLogo } from './LearnifyLogo';
import {
  CERT_HEIGHT,
  CERT_WIDTH,
  SIGNATURE_STYLE_OPTIONS,
  downloadCertificatePdf,
  downloadCertificatePng,
  formatCertificateDate,
  generateCertificateId,
  injectSignatureFonts,
  renderCertificateToCanvas,
} from '../utils/certificateRenderer';
import type { CertificateTheme, SignatureStyle, TrainingCertificateData } from '../types';

const STORAGE_KEY = 'learnify_recent_certificates_v1';
const MAX_HISTORY = 15;

const POPULAR_COURSES = [
  'Microsoft Azure Administrator (AZ-104)',
  'Microsoft Power BI Data Analyst (PL-300)',
  'Microsoft Azure AI Engineer (AI-102)',
  'Microsoft Azure Fundamentals (AZ-900)',
  'Microsoft 365 Copilot Studio (MS-4018)',
  'CompTIA Security+ (SY0-701)',
  'CompTIA Network+ (N10-009)',
  'CompTIA A+ Core 1 & Core 2 (220-1201 / 220-1202)',
  'CompTIA Cloud+ (CV0-004)',
  'AWS Certified Solutions Architect – Associate (SAA-C03)',
  'Certified Kubernetes Administrator (CKA)',
  'Cisco CCNA (200-301)',
  'Certified Ethical Hacker (CEH)',
];

const DELIVERY_MODES: TrainingCertificateData['deliveryMode'][] = [
  'Live Online',
  'Classroom',
  'Onsite Corporate',
  '1-on-1 Coaching',
];

const THEME_OPTIONS: { id: CertificateTheme; label: string; swatch: string }[] = [
  { id: 'classic', label: 'Classic Ivory', swatch: 'bg-[#FCFBF8] border-[#C69B45]' },
  { id: 'navy_gold', label: 'Royal Navy', swatch: 'bg-[#152E4D] border-[#D4AF5A]' },
  { id: 'modern', label: 'Modern Brand', swatch: 'bg-white border-[#EA6D24]' },
];

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function readParam(params: URLSearchParams, keys: string[]): string {
  for (const key of keys) {
    const val = params.get(key);
    if (val && val.trim()) return val.trim();
  }
  return '';
}

function buildShareUrl(data: TrainingCertificateData, openIssuedView: boolean): string {
  if (typeof window === 'undefined') return '';
  const url = new URL(`${window.location.origin}/training-certificate`);
  if (data.candidateName.trim()) url.searchParams.set('name', data.candidateName.trim());
  if (data.courseName.trim()) url.searchParams.set('course', data.courseName.trim());
  if (data.completionDate) url.searchParams.set('date', data.completionDate);
  if (data.duration?.trim()) url.searchParams.set('duration', data.duration.trim());
  if (data.deliveryMode) url.searchParams.set('mode', data.deliveryMode);
  if (data.organization?.trim()) url.searchParams.set('org', data.organization.trim());
  if (data.trainerName?.trim()) url.searchParams.set('trainer', data.trainerName.trim());
  if (data.achievementNote?.trim()) url.searchParams.set('note', data.achievementNote.trim());
  if (data.signatoryName.trim()) url.searchParams.set('signatory', data.signatoryName.trim());
  if (data.signatoryTitle.trim()) url.searchParams.set('title', data.signatoryTitle.trim());
  if (data.signatoryStyle && data.signatoryStyle !== 'great_vibes') {
    url.searchParams.set('sigStyle', data.signatoryStyle);
  }
  if (data.certificateId.trim()) url.searchParams.set('certId', data.certificateId.trim());
  if (data.theme && data.theme !== 'classic') url.searchParams.set('theme', data.theme);
  if (openIssuedView) url.searchParams.set('view', '1');
  return url.toString();
}

function loadHistory(): TrainingCertificateData[] {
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

function saveHistory(items: TrainingCertificateData[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_HISTORY)));
  } catch {
    // ignore storage quota errors
  }
}

export const TrainingCertificateView: React.FC = () => {
  const initialState = useMemo(() => {
    const params =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search)
        : new URLSearchParams();

    const modeRaw = readParam(params, ['mode', 'delivery']);
    const validMode = DELIVERY_MODES.find((m) => m.toLowerCase() === modeRaw.toLowerCase()) || 'Live Online';

    const themeRaw = readParam(params, ['theme']);
    const validTheme: CertificateTheme =
      themeRaw === 'navy_gold' || themeRaw === 'modern' || themeRaw === 'classic'
        ? themeRaw
        : 'classic';

    const sigRaw = readParam(params, ['sigStyle', 'sig']);
    const validSigStyle: SignatureStyle =
      SIGNATURE_STYLE_OPTIONS.find((opt) => opt.id === sigRaw)?.id || 'great_vibes';

    const candidateName = readParam(params, ['name', 'student', 'candidate']);
    const courseName = readParam(params, ['course', 'program']);
    const autoView =
      (readParam(params, ['view', 'auto']) === '1' ||
        readParam(params, ['view', 'auto']).toLowerCase() === 'true') &&
      Boolean(candidateName && courseName);

    return {
      autoView,
      data: {
        certificateId: readParam(params, ['certId', 'id']) || generateCertificateId(),
        candidateName,
        candidateEmail: readParam(params, ['email']),
        courseName,
        achievementNote: readParam(params, ['note', 'distinction']) || 'Hands-On Labs Completed',
        completionDate: readParam(params, ['date']) || getTodayIso(),
        duration: readParam(params, ['duration', 'hours']) || '40 Hours',
        deliveryMode: validMode,
        organization: readParam(params, ['org', 'company']),
        trainerName: readParam(params, ['trainer', 'instructor']),
        signatoryName: readParam(params, ['signatory']) || 'Academic Director',
        signatoryTitle: readParam(params, ['title']) || 'Authorized Signatory · Learnify Solutions',
        signatoryStyle: validSigStyle,
        theme: validTheme,
        issuedAt: new Date().toISOString(),
      } as TrainingCertificateData,
    };
  }, []);

  const [formData, setFormData] = useState<TrainingCertificateData>(initialState.data);
  const [issuedData, setIssuedData] = useState<TrainingCertificateData | null>(
    initialState.autoView ? initialState.data : null
  );
  const [viewMode, setViewMode] = useState<'form' | 'issued'>(
    initialState.autoView ? 'issued' : 'form'
  );
  const [formError, setFormError] = useState('');
  const [isRendering, setIsRendering] = useState(false);
  const [copiedState, setCopiedState] = useState<'link' | 'whatsapp' | 'batch' | null>(null);
  const [history, setHistory] = useState<TrainingCertificateData[]>(() => loadHistory());

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const issuedCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeCertificateData = viewMode === 'issued' && issuedData ? issuedData : formData;
  const [fontsLoaded, setFontsLoaded] = useState(false);

  // Inject calligraphic signature fonts only on this private certificate studio route
  useEffect(() => {
    injectSignatureFonts();
    let active = true;
    if (typeof document !== 'undefined' && 'fonts' in document) {
      Promise.allSettled(
        SIGNATURE_STYLE_OPTIONS.map((opt) => document.fonts.load(opt.canvasFont(opt.baseSize)))
      ).then(() => {
        if (active) setFontsLoaded(true);
      });
    }
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const targetCanvas = viewMode === 'issued' ? issuedCanvasRef.current : previewCanvasRef.current;
    if (!targetCanvas) return;

    const timer = window.setTimeout(async () => {
      if (cancelled) return;
      setIsRendering(true);
      await renderCertificateToCanvas(targetCanvas, activeCertificateData);
      if (!cancelled) setIsRendering(false);
    }, viewMode === 'issued' ? 0 : 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [activeCertificateData, viewMode, fontsLoaded]);

  const updateField = <K extends keyof TrainingCertificateData>(
    field: K,
    value: TrainingCertificateData[K]
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (formError) setFormError('');
  };

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!formData.candidateName.trim()) {
      setFormError('Please enter the candidate’s full name.');
      return;
    }
    if (!formData.courseName.trim()) {
      setFormError('Please enter the training course or program name.');
      return;
    }
    if (!formData.completionDate) {
      setFormError('Please select the training completion date.');
      return;
    }

    const finalRecord: TrainingCertificateData = {
      ...formData,
      certificateId: formData.certificateId.trim() || generateCertificateId(),
      candidateName: formData.candidateName.trim(),
      candidateEmail: formData.candidateEmail?.trim() || undefined,
      courseName: formData.courseName.trim(),
      achievementNote: formData.achievementNote?.trim() || undefined,
      duration: formData.duration?.trim() || undefined,
      organization: formData.organization?.trim() || undefined,
      trainerName: formData.trainerName?.trim() || undefined,
      signatoryName: formData.signatoryName.trim() || 'Academic Director',
      signatoryTitle: formData.signatoryTitle.trim() || 'Authorized Signatory · Learnify Solutions',
      issuedAt: new Date().toISOString(),
    };

    setFormData(finalRecord);
    setIssuedData(finalRecord);
    setViewMode('issued');

    // Keep local browser history so user can re-download recent certificates
    const updatedHistory = [
      finalRecord,
      ...history.filter((item) => item.certificateId !== finalRecord.certificateId),
    ].slice(0, MAX_HISTORY);
    setHistory(updatedHistory);
    saveHistory(updatedHistory);

    // Update browser URL cleanly so refreshing keeps the issued certificate
    if (typeof window !== 'undefined') {
      const shareUrl = buildShareUrl(finalRecord, true);
      window.history.replaceState(null, '', shareUrl);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleDownloadPdf = async () => {
    const canvas = viewMode === 'issued' ? issuedCanvasRef.current : previewCanvasRef.current;
    if (!canvas) return;
    await renderCertificateToCanvas(canvas, activeCertificateData);
    downloadCertificatePdf(canvas, activeCertificateData);
  };

  const handleDownloadPng = async () => {
    const canvas = viewMode === 'issued' ? issuedCanvasRef.current : previewCanvasRef.current;
    if (!canvas) return;
    await renderCertificateToCanvas(canvas, activeCertificateData);
    downloadCertificatePng(canvas, activeCertificateData);
  };

  const handlePrint = async () => {
    const canvas = issuedCanvasRef.current || previewCanvasRef.current;
    if (!canvas) return;
    await renderCertificateToCanvas(canvas, activeCertificateData);
    document.body.classList.add('printing-certificate');
    const cleanup = () => {
      document.body.classList.remove('printing-certificate');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    window.setTimeout(cleanup, 1200);
  };

  const copyText = async (text: string, type: 'link' | 'whatsapp' | 'batch') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedState(type);
    window.setTimeout(() => setCopiedState(null), 2400);
  };

  const handleCopyShareLink = () => {
    const data = issuedData || formData;
    copyText(buildShareUrl(data, true), 'link');
  };

  const handleCopyBatchTemplateLink = () => {
    const templateUrl = buildShareUrl(
      {
        ...formData,
        candidateName: '',
        candidateEmail: '',
        certificateId: '',
      },
      false
    );
    copyText(templateUrl, 'batch');
  };

  const handleCopyWhatsAppMessage = () => {
    const data = issuedData || formData;
    const shareUrl = buildShareUrl(data, true);
    const msg = [
      `Congratulations ${data.candidateName}!`,
      ``,
      `Your Learnify Solutions Training Completion Certificate for *${data.courseName}* (${formatCertificateDate(data.completionDate)}) is ready.`,
      `Certificate ID: ${data.certificateId}`,
      ``,
      `View & Download (PDF / PNG): ${shareUrl}`,
      ``,
      `Best wishes,`,
      `Learnify Solutions`,
    ].join('\n');
    copyText(msg, 'whatsapp');
  };

  const handleIssueAnotherSameBatch = () => {
    const nextData: TrainingCertificateData = {
      ...formData,
      candidateName: '',
      candidateEmail: '',
      certificateId: generateCertificateId(),
      issuedAt: new Date().toISOString(),
    };
    setFormData(nextData);
    setIssuedData(null);
    setViewMode('form');
    if (typeof window !== 'undefined') {
      const templateUrl = buildShareUrl(
        { ...nextData, certificateId: '' },
        false
      );
      window.history.replaceState(null, '', templateUrl);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleEditDetails = () => {
    setViewMode('form');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleLoadFromHistory = (item: TrainingCertificateData) => {
    setFormData(item);
    setIssuedData(item);
    setViewMode('issued');
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', buildShareUrl(item, true));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleDeleteHistoryItem = (certId: string) => {
    const updated = history.filter((item) => item.certificateId !== certId);
    setHistory(updated);
    saveHistory(updated);
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col font-sans">
      {/* Clean Standalone 3-Zone Header */}
      <header className="w-full bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 sm:h-18 flex items-center justify-between gap-6">
          <div className="shrink-0 flex items-center">
            <LearnifyLogo className="h-9 sm:h-10 w-auto" />
          </div>

          <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 whitespace-nowrap">
            <span className="font-semibold text-[#152e4d]">Training Certificate Studio</span>
            <span aria-hidden="true">·</span>
            <span>Private Issuing Portal</span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {viewMode === 'issued' ? (
              <button
                type="button"
                onClick={handleIssueAnotherSameBatch}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#152e4d] hover:bg-[#1e3f69] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>New Candidate</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCopyBatchTemplateLink}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#152e4d] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedState === 'batch' ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span>Template Link Copied</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4 text-[#ea6d24]" />
                    <span>Copy Batch Link</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 py-7 sm:py-10">
        {viewMode === 'issued' && issuedData ? (
          <div className="space-y-6">
            {/* Compact Header Row */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-slate-500 tabular-nums">
                  Certificate Ready · {issuedData.certificateId} · {formatCertificateDate(issuedData.completionDate)}
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold text-[#152e4d] tracking-tight text-balance">
                  {issuedData.candidateName}
                </h1>
                <p className="text-sm text-slate-600">
                  {issuedData.courseName}
                  {issuedData.duration ? ` · ${issuedData.duration}` : ''}
                  {` · ${issuedData.deliveryMode}`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#ea6d24] hover:bg-[#d55e1b] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
                >
                  <Download className="w-4 h-4" />
                  <span>Download PDF (A4)</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#152e4d] hover:bg-[#1e3f69] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
                >
                  <FileImage className="w-4 h-4" />
                  <span>Download PNG</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print</span>
                </button>
              </div>
            </div>

            {/* Rendered High-Res Certificate Stage */}
            <div
              id="learnify-certificate-print-area"
              className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-5 shadow-xs"
            >
              <div className="relative w-full aspect-[2480/1754] bg-slate-100 rounded-lg overflow-hidden">
                <canvas
                  ref={issuedCanvasRef}
                  width={CERT_WIDTH}
                  height={CERT_HEIGHT}
                  className="w-full h-full block object-contain"
                />
                {isRendering && (
                  <div className="absolute inset-0 bg-white/40 flex items-center justify-center text-xs font-semibold text-[#152e4d]">
                    Updating certificate preview...
                  </div>
                )}
              </div>
            </div>

            {/* Secondary Actions & Share Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-200 pt-5">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#152e4d] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedState === 'link' ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600" />
                      <span>Direct Link Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-[#ea6d24]" />
                      <span>Copy Shareable Link</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleCopyWhatsAppMessage}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#152e4d] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedState === 'whatsapp' ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600" />
                      <span>WhatsApp Text Copied</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="w-4 h-4 text-emerald-600" />
                      <span>Copy WhatsApp Message</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleEditDetails}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>Edit Details</span>
                </button>
                <button
                  type="button"
                  onClick={handleIssueAnotherSameBatch}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#152e4d] hover:bg-[#1e3f69] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Issue Next Candidate</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Page Heading */}
            <div className="space-y-1.5 max-w-2xl">
              <p className="text-xs font-medium text-slate-500">
                Learnify Solutions · Training Completion Certificates
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#152e4d] tracking-tight text-balance">
                Generate a Training Completion Certificate
              </h1>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Enter candidate and course details below. Your high-resolution A4 certificate updates live and downloads instantly as PDF or PNG.
              </p>
            </div>

            {/* Balanced Two-Column Studio */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
              {/* Left Column: Details Form */}
              <form
                onSubmit={handleGenerate}
                className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5"
                noValidate
              >
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="cert-name"
                      className="block text-xs font-semibold text-[#152e4d] mb-1.5"
                    >
                      Candidate Full Name <span className="text-[#ea6d24]">*</span>
                    </label>
                    <input
                      id="cert-name"
                      type="text"
                      required
                      value={formData.candidateName}
                      onChange={(e) => updateField('candidateName', e.target.value)}
                      placeholder="e.g. Aarav Sharma"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-slate-50/40 focus:bg-white focus:border-[#ea6d24] focus:ring-2 focus:ring-[#ea6d24]/20 outline-hidden text-sm transition-colors"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="cert-course"
                      className="block text-xs font-semibold text-[#152e4d] mb-1.5"
                    >
                      Course / Training Program <span className="text-[#ea6d24]">*</span>
                    </label>
                    <input
                      id="cert-course"
                      type="text"
                      list="learnify-course-presets"
                      required
                      value={formData.courseName}
                      onChange={(e) => updateField('courseName', e.target.value)}
                      placeholder="Pick a preset or type any course"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-slate-50/40 focus:bg-white focus:border-[#ea6d24] focus:ring-2 focus:ring-[#ea6d24]/20 outline-hidden text-sm transition-colors"
                    />
                    <datalist id="learnify-course-presets">
                      {POPULAR_COURSES.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="cert-date"
                        className="block text-xs font-semibold text-[#152e4d] mb-1.5"
                      >
                        Completion Date <span className="text-[#ea6d24]">*</span>
                      </label>
                      <input
                        id="cert-date"
                        type="date"
                        required
                        value={formData.completionDate}
                        onChange={(e) => updateField('completionDate', e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-slate-50/40 focus:bg-white focus:border-[#ea6d24] focus:ring-2 focus:ring-[#ea6d24]/20 outline-hidden text-sm tabular-nums transition-colors"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="cert-duration"
                        className="block text-xs font-semibold text-[#152e4d] mb-1.5"
                      >
                        Duration / Hours
                      </label>
                      <input
                        id="cert-duration"
                        type="text"
                        value={formData.duration || ''}
                        onChange={(e) => updateField('duration', e.target.value)}
                        placeholder="e.g. 40 Hours / 5 Days"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-slate-50/40 focus:bg-white focus:border-[#ea6d24] focus:ring-2 focus:ring-[#ea6d24]/20 outline-hidden text-sm transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <p className="block text-xs font-semibold text-[#152e4d] mb-1.5">
                      Delivery Mode
                    </p>
                    <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg">
                      {DELIVERY_MODES.map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => updateField('deliveryMode', mode)}
                          className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                            formData.deliveryMode === mode
                              ? 'bg-white text-[#152e4d] shadow-xs'
                              : 'text-slate-600 hover:text-[#152e4d]'
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="cert-org"
                        className="block text-xs font-semibold text-[#152e4d] mb-1.5"
                      >
                        Company / Organization
                      </label>
                      <input
                        id="cert-org"
                        type="text"
                        value={formData.organization || ''}
                        onChange={(e) => updateField('organization', e.target.value)}
                        placeholder="Optional"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-slate-50/40 focus:bg-white focus:border-[#ea6d24] focus:ring-2 focus:ring-[#ea6d24]/20 outline-hidden text-sm transition-colors"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="cert-trainer"
                        className="block text-xs font-semibold text-[#152e4d] mb-1.5"
                      >
                        Trainer Name
                      </label>
                      <input
                        id="cert-trainer"
                        type="text"
                        value={formData.trainerName || ''}
                        onChange={(e) => updateField('trainerName', e.target.value)}
                        placeholder="Optional"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-slate-50/40 focus:bg-white focus:border-[#ea6d24] focus:ring-2 focus:ring-[#ea6d24]/20 outline-hidden text-sm transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="cert-note"
                      className="block text-xs font-semibold text-[#152e4d] mb-1.5"
                    >
                      Achievement / Highlight Line
                    </label>
                    <input
                      id="cert-note"
                      type="text"
                      value={formData.achievementNote || ''}
                      onChange={(e) => updateField('achievementNote', e.target.value)}
                      placeholder="e.g. Hands-On Labs Completed · With Distinction"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-slate-50/40 focus:bg-white focus:border-[#ea6d24] focus:ring-2 focus:ring-[#ea6d24]/20 outline-hidden text-sm transition-colors"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-slate-100">
                    <div>
                      <label
                        htmlFor="cert-signatory"
                        className="block text-xs font-semibold text-[#152e4d] mb-1.5"
                      >
                        Authorized Signatory
                      </label>
                      <input
                        id="cert-signatory"
                        type="text"
                        value={formData.signatoryName}
                        onChange={(e) => updateField('signatoryName', e.target.value)}
                        placeholder="Academic Director"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-slate-50/40 focus:bg-white focus:border-[#ea6d24] focus:ring-2 focus:ring-[#ea6d24]/20 outline-hidden text-sm transition-colors"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="cert-sig-title"
                        className="block text-xs font-semibold text-[#152e4d] mb-1.5"
                      >
                        Signatory Title
                      </label>
                      <input
                        id="cert-sig-title"
                        type="text"
                        value={formData.signatoryTitle}
                        onChange={(e) => updateField('signatoryTitle', e.target.value)}
                        placeholder="Authorized Signatory"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-slate-50/40 focus:bg-white focus:border-[#ea6d24] focus:ring-2 focus:ring-[#ea6d24]/20 outline-hidden text-sm transition-colors"
                      />
                    </div>
                  </div>

                  {/* Interactive 5-Option Signature Style Picker */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#152e4d]">
                        Choose Signature Style
                      </p>
                      <span className="text-[11px] text-slate-500">
                        Live preview of your typed name
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {SIGNATURE_STYLE_OPTIONS.map((opt, idx) => {
                        const isSelected = (formData.signatoryStyle || 'great_vibes') === opt.id;
                        const previewText = formData.signatoryName.trim() || 'Academic Director';
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateField('signatoryStyle', opt.id)}
                            className={`text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer flex flex-col justify-between gap-1 ${
                              idx === SIGNATURE_STYLE_OPTIONS.length - 1 ? 'sm:col-span-2' : ''
                            } ${
                              isSelected
                                ? 'border-[#ea6d24] bg-[#ea6d24]/5 ring-1 ring-[#ea6d24]/30'
                                : 'border-slate-200 bg-slate-50/50 hover:border-[#152e4d]/40 hover:bg-white'
                            }`}
                          >
                            <span
                              style={{ fontFamily: opt.cssFont }}
                              className={`text-[26px] leading-tight truncate block ${
                                isSelected ? 'text-[#152e4d]' : 'text-slate-700'
                              }`}
                            >
                              {previewText}
                            </span>
                            <span className="flex items-center justify-between text-[11px] text-slate-500">
                              <span>{opt.label}</span>
                              {isSelected && (
                                <span className="font-semibold text-[#ea6d24] inline-flex items-center gap-1">
                                  <Check className="w-3 h-3" /> Selected
                                </span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="cert-id"
                        className="block text-xs font-semibold text-[#152e4d] mb-1.5"
                      >
                        Certificate ID
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          id="cert-id"
                          type="text"
                          value={formData.certificateId}
                          onChange={(e) => updateField('certificateId', e.target.value)}
                          className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-slate-50/40 focus:bg-white focus:border-[#ea6d24] focus:ring-2 focus:ring-[#ea6d24]/20 outline-hidden text-xs font-mono tabular-nums transition-colors"
                        />
                        <button
                          type="button"
                          onClick={() => updateField('certificateId', generateCertificateId())}
                          title="Generate new Certificate ID"
                          aria-label="Generate new Certificate ID"
                          className="p-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer shrink-0"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="cert-email"
                        className="block text-xs font-semibold text-[#152e4d] mb-1.5"
                      >
                        Candidate Email (optional)
                      </label>
                      <input
                        id="cert-email"
                        type="email"
                        value={formData.candidateEmail || ''}
                        onChange={(e) => updateField('candidateEmail', e.target.value)}
                        placeholder="For local record only"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-slate-50/40 focus:bg-white focus:border-[#ea6d24] focus:ring-2 focus:ring-[#ea6d24]/20 outline-hidden text-sm transition-colors"
                      />
                    </div>
                  </div>
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="rounded-lg bg-red-50 border border-red-200 text-red-700 px-3.5 py-2.5 text-xs font-medium"
                  >
                    {formError}
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#ea6d24] hover:bg-[#d55e1b] text-white text-sm font-semibold transition-colors cursor-pointer min-h-[46px]"
                >
                  <Award className="w-4 h-4" />
                  <span>Generate Certificate</span>
                </button>
              </form>

              {/* Right Column: Live Certificate Preview */}
              <div className="lg:col-span-7 space-y-4 lg:sticky lg:top-24">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-[#152e4d]">Live Preview</span>
                    <span aria-hidden="true">·</span>
                    <span>A4 Landscape (297 × 210 mm)</span>
                  </div>

                  {/* Interactive Template Switcher */}
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
                    {THEME_OPTIONS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => updateField('theme', t.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          formData.theme === t.id
                            ? 'bg-white text-[#152e4d] shadow-xs'
                            : 'text-slate-600 hover:text-[#152e4d]'
                        }`}
                      >
                        <span className={`w-2.5 h-2.5 rounded-xs border ${t.swatch}`} aria-hidden="true" />
                        <span>{t.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  id="learnify-certificate-print-area"
                  className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-4"
                >
                  <div className="relative w-full aspect-[2480/1754] bg-slate-100 rounded-lg overflow-hidden">
                    <canvas
                      ref={previewCanvasRef}
                      width={CERT_WIDTH}
                      height={CERT_HEIGHT}
                      className="w-full h-full block object-contain"
                    />
                  </div>
                </div>

                <p className="text-xs text-slate-500 leading-relaxed">
                  Tip: Use <strong className="text-[#152e4d]">Copy Batch Link</strong> above to save your course, trainer, and duration settings as a reusable dynamic URL for issuing an entire cohort quickly.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Recent Local History (Browser-only, zero DB setup required) */}
        {history.length > 0 && (
          <section className="mt-10 pt-8 border-t border-slate-200 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-500" />
                <h2 className="text-sm font-semibold text-[#152e4d]">
                  Recently Generated ({history.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setHistory([]);
                  saveHistory([]);
                }}
                className="text-xs font-medium text-slate-500 hover:text-red-600 transition-colors cursor-pointer"
              >
                Clear History
              </button>
            </div>

            <div className="overflow-x-auto bg-white border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Candidate</th>
                    <th className="py-2.5 px-4 font-semibold">Course</th>
                    <th className="py-2.5 px-4 font-semibold">Certificate ID</th>
                    <th className="py-2.5 px-4 font-semibold">Date</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {history.map((item) => (
                    <tr key={item.certificateId} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-semibold text-[#152e4d] whitespace-nowrap">
                        {item.candidateName}
                      </td>
                      <td className="py-3 px-4 text-slate-600 max-w-[260px] truncate">
                        {item.courseName}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {item.certificateId}
                      </td>
                      <td className="py-3 px-4 text-slate-500 tabular-nums whitespace-nowrap">
                        {formatCertificateDate(item.completionDate)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleLoadFromHistory(item)}
                            className="text-xs font-semibold text-[#ea6d24] hover:text-[#c24e0d] cursor-pointer"
                          >
                            Open
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${item.candidateName}`}
                            onClick={() => handleDeleteHistoryItem(item.certificateId)}
                            className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>

      <footer className="py-6 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} Learnify Solutions · Private Training Certificate Portal
      </footer>
    </div>
  );
};
