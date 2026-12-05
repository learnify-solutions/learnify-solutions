import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ALL_REGION_CODES,
  ResolvedRegionalCoursePage,
  RegionCode,
  REGION_CONFIGS,
  getRegionalCoursePages,
  getRegionalCourseSlug,
} from '../data/regionalSeoData';
import { normalizeImageUrl, getSvgCourseFallback } from '../utils/imageHelper';
import { DELIVERY_FORMAT_OPTIONS, isEnterpriseDeliveryFormat } from '../data/deliveryFormats';
import { trackLeadSubmission } from '../utils/analytics';
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  Globe2,
  Laptop,
  Mail,
  MapPin,
  MessageSquare,
  ShieldCheck,
  X,
} from 'lucide-react';
import { SyllabusDownloadModal } from './SyllabusDownloadModal';
import { PhoneCountryInput } from './PhoneCountryInput';

interface RegionalCourseViewProps {
  page: ResolvedRegionalCoursePage;
  onNavigateHome: () => void;
  onNavigateHub: (region: RegionCode) => void;
  onNavigateGuides?: () => void;
  onNavigateGlobalCourse: (courseId: string) => void;
  onSwitchCourseRegion: (targetRegion: RegionCode, courseId: string) => void;
  onNavigateRegionalCourse: (page: ResolvedRegionalCoursePage) => void;
  onNavigateLink?: (href: string) => void;
  onSubmitLead: (data: any) => void;
}

export const RegionalCourseView: React.FC<RegionalCourseViewProps> = ({
  page,
  onNavigateHome,
  onNavigateHub,
  onNavigateGuides,
  onNavigateGlobalCourse,
  onSwitchCourseRegion,
  onNavigateRegionalCourse,
  onNavigateLink,
  onSubmitLead,
}) => {
  const { region, meta, course, localizedOverview, localizedFaqs } = page;
  const siblingRegions = useMemo(
    () => ALL_REGION_CODES.filter((c) => c !== region.code).map((c) => REGION_CONFIGS[c]),
    [region.code]
  );

  const [isSyllabusModalOpen, setIsSyllabusModalOpen] = useState(false);
  const [audienceType, setAudienceType] = useState<'individual' | 'corporate'>('individual');
  const [preferredFormat, setPreferredFormat] = useState('Online Training');
  const [selectedSchedule, setSelectedSchedule] = useState<string>('');
  const [isFormHighlighted, setIsFormHighlighted] = useState(false);
  const [openDomainIndex, setOpenDomainIndex] = useState<number | null>(0);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const firstNameInputRef = useRef<HTMLInputElement | null>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    company: '',
  });
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    setSubmitted(false);
    setSelectedSchedule('');
    setIsFormHighlighted(false);
    setOpenDomainIndex(0);
    setOpenFaqIndex(0);
  }, [page.slug, region.code]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const scrollToInquiryForm = (
    e?: React.MouseEvent,
    preferredAudience?: 'individual' | 'corporate',
    scheduleLabel?: string
  ) => {
    if (e) e.preventDefault();
    if (preferredAudience) {
      setAudienceType(preferredAudience);
    }
    if (scheduleLabel) {
      setSelectedSchedule(scheduleLabel);
    }
    setSubmitted(false);
    setIsFormHighlighted(true);
    if (highlightTimerRef.current) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setIsFormHighlighted(false);
    }, 1800);

    const el = document.getElementById('regional-inquiry-form');
    if (el) {
      const rect = el.getBoundingClientRect();
      const alreadyVisible = rect.top >= 72 && rect.bottom <= window.innerHeight - 16;
      if (!alreadyVisible) {
        const header = document.querySelector('header');
        const offset = header ? header.offsetHeight + 24 : 130;
        const y = rect.top + window.pageYOffset - offset;
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      }
      window.setTimeout(() => {
        firstNameInputRef.current?.focus({ preventScroll: true });
      }, alreadyVisible ? 40 : 380);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.firstName || !formData.email) return;
    const isEnterprise = audienceType === 'corporate' || isEnterpriseDeliveryFormat(preferredFormat);

    onSubmitLead({
      fullName: `${formData.firstName} ${formData.lastName}`.trim(),
      email: formData.email,
      phone: formData.phone,
      company: formData.company,
      inquiryType: isEnterprise ? 'corporate_quote' : 'course_info',
      selectedDomain: course.domain,
      courseTitle: `${course.title} (${region.shortName})`,
      courseId: course.id,
      preferredFormat,
      message: `Regional Inquiry (${audienceType.toUpperCase()} | Format: ${preferredFormat} | ${region.countryName} / ${region.currency}${
        selectedSchedule ? ` | Batch: ${selectedSchedule}` : ''
      }): ${page.h1Title} | URL: ${page.canonicalUrl}`,
    });
    trackLeadSubmission(
      isEnterprise ? 'corporate_quote' : 'course_info',
      `${course.title} (${region.shortName} - ${preferredFormat})`
    );

    setSubmitted(true);
  };

  const relatedRegionalCourses = useMemo(
    () =>
      getRegionalCoursePages(region.code)
        .filter((p) => p.course.id !== course.id && p.course.certificationVendor === course.certificationVendor)
        .slice(0, 3),
    [region.code, course.id, course.certificationVendor]
  );

  const outlineItems = useMemo(
    () =>
      course.outline && course.outline.length > 0
        ? course.outline
        : (course.curriculum || []).map((c, idx) => ({
            title: c,
            items: [`Module ${idx + 1} instructor-led walkthrough and practical lab exercises`],
          })),
    [course.outline, course.curriculum]
  );

  const whatsappHref = useMemo(() => {
    const batchNote = selectedSchedule ? ` Preferred batch: ${selectedSchedule}.` : '';
    const text = `Hi Learnify Solutions, I would like ${region.currency} pricing and ${preferredFormat} details for ${meta.shortName} (${region.countryName}).${batchNote}`;
    return `https://wa.me/918810255422?text=${encodeURIComponent(text)}`;
  }, [meta.shortName, region.countryName, region.currency, selectedSchedule, preferredFormat]);

  const fallbackImg = useMemo(
    () => getSvgCourseFallback(meta.shortName, course.certificationVendor),
    [meta.shortName, course.certificationVendor]
  );
  const heroImageSrc = normalizeImageUrl(course.imageUrl, 'course') || fallbackImg;

  return (
    <div className="w-full bg-[#f8fafc] min-h-screen pb-28 lg:pb-20">
      {/* 1. High-Converting 2-Column Localized Hero */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 mb-6">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigateHome();
              }}
              className="hover:text-[#ea6d24] transition-colors font-semibold"
            >
              Home
            </a>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            <a
              href={`/${region.code}`}
              onClick={(e) => {
                e.preventDefault();
                onNavigateHub(region.code);
              }}
              className="hover:text-[#ea6d24] transition-colors font-semibold"
            >
              {region.shortName} Training
            </a>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-slate-900 font-semibold">{meta.shortName}</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left Content */}
            <div className="lg:col-span-7 space-y-5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
                <span className="text-[#ea6d24]">{course.certificationVendor} Authorized Curriculum</span>
                <span aria-hidden="true">·</span>
                <span>{region.countryName}</span>
                {course.examCode && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Exam {course.examCode}</span>
                  </>
                )}
              </div>

              <h1 className="text-3xl sm:text-4xl font-bold text-[#152e4d] leading-tight tracking-tight [text-wrap:balance]">
                {page.h1Title}
              </h1>

              <p className="course-aeo-summary text-base text-slate-600 leading-relaxed max-w-2xl">{localizedOverview}</p>

              {/* Key Course Metrics Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-slate-200">
                <div>
                  <p className="text-xs text-slate-500">Duration</p>
                  <p className="text-sm font-bold text-[#152e4d] mt-0.5 tabular-nums">{course.duration}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Live Timezone</p>
                  <p className="text-sm font-bold text-[#152e4d] mt-0.5 tabular-nums">{region.timezone}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Official Exam Fee</p>
                  <p className="text-sm font-bold text-[#152e4d] mt-0.5 tabular-nums">{page.localExamFeeLabel}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Corporate POs</p>
                  <p className="text-sm font-bold text-[#152e4d] mt-0.5">{region.currency} / USD</p>
                </div>
              </div>

              {/* Action Row */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#regional-inquiry-form"
                  onClick={(e) => scrollToInquiryForm(e, 'individual')}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#ea6d24] hover:bg-[#d55e1b] text-white font-semibold text-sm transition-colors shadow-xs min-h-[44px] whitespace-nowrap shrink-0"
                >
                  <span>Get {region.shortName} Fee &amp; Dates</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={() => setIsSyllabusModalOpen(true)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-slate-50 text-[#152e4d] border border-slate-300 font-semibold text-sm transition-colors cursor-pointer min-h-[44px] whitespace-nowrap shrink-0"
                >
                  <Download className="w-4 h-4 text-[#ea6d24]" />
                  <span>Download Syllabus</span>
                </button>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm transition-colors min-h-[44px] whitespace-nowrap shrink-0"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>WhatsApp</span>
                </a>
              </div>

              {/* Quiet Conversion Proof Strip */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                <span className="font-semibold text-emerald-700">98.4% Pass Rate</span>
                <span aria-hidden="true">·</span>
                <span>Hands-On Guided Labs</span>
                <span aria-hidden="true">·</span>
                <span>365-Day Recordings</span>
              </div>
            </div>

            {/* Right Column: Clean Visual Card */}
            <div className="lg:col-span-5">
              <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 aspect-video shadow-sm group">
                <img
                  src={heroImageSrc}
                  alt={page.h1Title}
                  width={640}
                  height={360}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const target = e.currentTarget;
                    target.onerror = null;
                    target.src = fallbackImg;
                  }}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#152e4d]/80 via-[#152e4d]/15 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-2 text-white text-xs">
                  <span className="font-semibold inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#ea6d24]" />
                    {region.timezone} Live Cohorts
                  </span>
                  <span className="font-medium text-white/90">1-on-1 &amp; Cohort Options</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Main Content + Sticky Regional Lead Sidebar */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left 8 Columns: Hairline-Separated Editorial Sections (Zero Cards-Within-Cards) */}
          <div className="lg:col-span-8 space-y-10">
            {/* Regional Market, Cloud Mapping & Exam Rules Strip */}
            <div className="bg-white border border-slate-200 rounded-2xl grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200">
              <div className="p-6 space-y-2">
                <div className="flex items-center gap-2 text-[#152e4d]">
                  <MapPin className="w-4 h-4 text-[#ea6d24] shrink-0" />
                  <h2 className="text-sm font-bold">Regional Demand ({region.shortName})</h2>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{page.industryAngle}</p>
                <p className="text-xs text-slate-500 pt-1">
                  <strong className="text-slate-700">Key Roles:</strong> {page.roleDemand}
                </p>
              </div>

              <div className="p-6 space-y-2">
                <div className="flex items-center gap-2 text-[#152e4d]">
                  <Laptop className="w-4 h-4 text-[#ea6d24] shrink-0" />
                  <h2 className="text-sm font-bold">Cloud Regions &amp; {region.currency} Fee</h2>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  <strong className="text-[#152e4d]">Official Exam Fee:</strong> {page.localExamFeeLabel}
                </p>
                <p className="text-xs text-slate-500 pt-1 leading-relaxed">{page.cloudRegionMapping}</p>
              </div>

              <div className="p-6 space-y-2">
                <div className="flex items-center gap-2 text-[#152e4d]">
                  <ShieldCheck className="w-4 h-4 text-[#ea6d24] shrink-0" />
                  <h2 className="text-sm font-bold">Testing &amp; Corporate POs</h2>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{page.testingAndDeliveryBrief}</p>
              </div>
            </div>

            {/* Upcoming Batch Schedules — Clean Table/Rows */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-[#152e4d]">
                    Upcoming {meta.shortName} Cohorts — {region.timezone}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                    Guaranteed-to-run live sessions across {region.primaryCitiesLabel}.
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#ea6d24] whitespace-nowrap">
                  Live {region.timezone}
                </span>
              </div>

              <div className="divide-y divide-slate-200">
                {region.schedules.map((sched) => {
                  const scheduleTag = `${sched.name} (${sched.timing})`;
                  const isSelectedBatch = selectedSchedule === scheduleTag;
                  return (
                    <div
                      key={sched.name}
                      className={`px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                        isSelectedBatch ? 'bg-orange-50/60' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <h3 className="text-sm font-bold text-[#152e4d]">{sched.name}</h3>
                        <p className="text-xs text-slate-500 flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-[#ea6d24] shrink-0" />
                          <span>
                            {sched.cadence} · {sched.format}
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-4">
                        <span className="text-xs sm:text-sm font-semibold text-[#152e4d] font-mono tabular-nums">
                          {sched.timing}
                        </span>
                        <button
                          type="button"
                          onClick={() => scrollToInquiryForm(undefined, 'individual', scheduleTag)}
                          className={`text-xs font-semibold cursor-pointer whitespace-nowrap px-2.5 py-1 rounded-md transition-colors ${
                            isSelectedBatch
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'text-[#ea6d24] hover:bg-orange-50'
                          }`}
                        >
                          {isSelectedBatch ? 'Selected ✓' : 'Reserve Seat →'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Priority Sectors & Skills Mastered + Clean City Directory */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
              <div className="space-y-3">
                <h2 className="text-lg sm:text-xl font-bold text-[#152e4d] flex items-center gap-2">
                  <Award className="w-5 h-5 text-[#ea6d24]" />
                  <span>Priority {region.shortName} Sectors &amp; What You Will Master</span>
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Actively recruiting {meta.shortName} teams in {region.countryName}:{' '}
                  <strong className="text-[#152e4d]">{region.keyIndustries.join(' · ')}</strong>.
                </p>
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  {(course.learningObjectives || course.curriculum || []).slice(0, 6).map((obj, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700 leading-relaxed">
                      <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-1" />
                      <span>{obj}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-5 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-[#152e4d] flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[#ea6d24] shrink-0" />
                    <span>Cities Served Across {region.countryName}</span>
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {region.cities.join(' · ')} — live online ({region.timezone}) &amp; private corporate cohorts.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => scrollToInquiryForm(undefined, 'corporate')}
                  className="text-xs font-semibold text-[#ea6d24] hover:underline text-left sm:text-right cursor-pointer whitespace-nowrap shrink-0"
                >
                  Request Corporate Quote →
                </button>
              </div>
            </div>

            {/* Interactive Collapsible Exam Domains (Zero Orphan Cards!) */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-[#152e4d] flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-[#ea6d24]" />
                  <span>Exam Domains ({course.examCode || course.certificationVendor}) — {region.shortName} Cohort</span>
                </h2>
                <a
                  href={`/course/${course.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigateGlobalCourse(course.id);
                  }}
                  className="text-xs font-semibold text-[#ea6d24] hover:underline whitespace-nowrap"
                >
                  View Full Global Syllabus →
                </a>
              </div>

              <div className="divide-y divide-slate-200">
                {outlineItems.map((section, idx) => {
                  const isOpen = openDomainIndex === idx;
                  const subItems =
                    'items' in section && Array.isArray(section.items) ? section.items : [];
                  return (
                    <div key={idx} className="bg-white">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenDomainIndex(isOpen ? null : idx)}
                        className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
                      >
                        <div className="flex items-baseline gap-3">
                          <span className="text-xs font-mono font-bold text-[#ea6d24] tabular-nums shrink-0">
                            {String(idx + 1).padStart(2, '0')}.
                          </span>
                          <span className="text-sm font-bold text-[#152e4d]">{section.title}</span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-[#ea6d24]' : ''
                          }`}
                        />
                      </button>
                      {isOpen && subItems.length > 0 && (
                        <div className="px-6 pb-4 pt-1 bg-[#fcfdfe] border-t border-slate-100">
                          <ul className="space-y-1.5 pl-7">
                            {subItems.map((itemText, sIdx) => (
                              <li key={sIdx} className="text-xs sm:text-sm text-slate-600 leading-relaxed flex items-start gap-2">
                                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-1" />
                                <span>{itemText}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Collapsible Accordion FAQs (Clean Hairline Dividers — Zero Box Clutter!) */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-200">
                <h2 className="text-lg sm:text-xl font-bold text-[#152e4d]">
                  {meta.shortName} in {region.countryName} — Frequently Asked Questions
                </h2>
              </div>
              <div className="divide-y divide-slate-200">
                {localizedFaqs.map((faq, idx) => {
                  const isOpen = openFaqIndex === idx;
                  return (
                    <div key={faq.q} className="bg-white">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                        className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
                      >
                        <span className="text-sm font-bold text-[#152e4d]">{faq.q}</span>
                        <ChevronDown
                          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-[#ea6d24]' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="px-6 pb-4 pt-1 text-xs sm:text-sm text-slate-600 leading-relaxed bg-[#fcfdfe] border-t border-slate-100">
                          {faq.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right 4 Columns: High-ROI Sticky Lead Capture Sidebar */}
          <aside className="lg:col-span-4 lg:sticky lg:top-28 space-y-6">
            <div
              id="regional-inquiry-form"
              className={`scroll-mt-28 bg-white border rounded-2xl p-6 shadow-sm space-y-4 transition-all duration-300 ${
                isFormHighlighted
                  ? 'border-[#ea6d24] ring-2 ring-[#ea6d24]/30 shadow-md'
                  : 'border-slate-200'
              }`}
            >
              <div>
                <h2 className="text-lg font-bold text-[#152e4d]">
                  Get {region.shortName} Fee ({region.currency}) &amp; Dates
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  For individuals or corporate teams in {region.primaryCitiesLabel}. Typical reply under 15 mins.
                </p>
              </div>

              {/* Instant Chat / Email Shortcuts for Higher Ad Conversion */}
              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-semibold transition-colors"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>WhatsApp Chat</span>
                </a>
                <a
                  href="mailto:info@learnify-solutions.com"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold transition-colors"
                >
                  <Mail className="w-3.5 h-3.5 text-[#152e4d] shrink-0" />
                  <span>Email Advisor</span>
                </a>
              </div>

              {submitted ? (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm space-y-1.5">
                  <p className="font-bold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Inquiry Received for {region.shortName}
                  </p>
                  <p className="text-xs leading-relaxed">
                    Our {region.shortName} admissions advisor will send the {region.timezone} batch calendar and{' '}
                    {region.currency} fee breakdown shortly.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-3">
                  {/* Individual vs Corporate Team Selector */}
                  <div className="grid grid-cols-2 p-1 rounded-lg bg-slate-100 border border-slate-200/80">
                    <button
                      type="button"
                      onClick={() => {
                        setAudienceType('individual');
                        if (isEnterpriseDeliveryFormat(preferredFormat)) setPreferredFormat('Online Training');
                      }}
                      className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        audienceType === 'individual'
                          ? 'bg-white text-[#152e4d] shadow-xs'
                          : 'text-slate-600 hover:text-[#152e4d]'
                      }`}
                    >
                      1-on-1 / Individual
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAudienceType('corporate');
                        if (!isEnterpriseDeliveryFormat(preferredFormat)) setPreferredFormat('Corporate Bootcamps');
                      }}
                      className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        audienceType === 'corporate'
                          ? 'bg-white text-[#152e4d] shadow-xs'
                          : 'text-slate-600 hover:text-[#152e4d]'
                      }`}
                    >
                      Corporate / Onsite / FMAT
                    </button>
                  </div>

                  <div>
                    <label htmlFor="regional-format-select" className="sr-only">
                      Preferred Delivery Format
                    </label>
                    <select
                      id="regional-format-select"
                      value={preferredFormat}
                      onChange={(e) => setPreferredFormat(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 bg-white text-[#152e4d] focus:border-[#ea6d24] focus:outline-hidden min-h-[42px]"
                    >
                      {DELIVERY_FORMAT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedSchedule && (
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-orange-50 border border-orange-200 text-xs">
                      <span className="text-slate-700 leading-snug">
                        <strong className="text-[#ea6d24]">Selected Batch:</strong> {selectedSchedule}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedSchedule('')}
                        aria-label="Clear selected batch"
                        className="text-slate-500 hover:text-slate-800 p-0.5 shrink-0 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      ref={firstNameInputRef}
                      type="text"
                      required
                      placeholder="First Name *"
                      value={formData.firstName}
                      onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:border-[#ea6d24] focus:outline-hidden min-h-[42px]"
                    />
                    <input
                      type="text"
                      placeholder="Last Name"
                      value={formData.lastName}
                      onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:border-[#ea6d24] focus:outline-hidden min-h-[42px]"
                    />
                  </div>
                  <input
                    type="email"
                    required
                    placeholder={audienceType === 'corporate' ? 'Corporate / Work Email *' : 'Work or Personal Email *'}
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:border-[#ea6d24] focus:outline-hidden min-h-[42px]"
                  />
                  <PhoneCountryInput
                    value={formData.phone}
                    onChange={(val) => setFormData({ ...formData, phone: val })}
                    defaultRegion={region.code}
                    required
                  />
                  <input
                    type="text"
                    required={audienceType === 'corporate'}
                    placeholder={audienceType === 'corporate' ? 'Company Name *' : 'Company Name (Optional)'}
                    value={formData.company}
                    onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:border-[#ea6d24] focus:outline-hidden min-h-[42px]"
                  />
                  <button
                    type="submit"
                    className="w-full py-3 rounded-xl bg-[#ea6d24] hover:bg-[#d55e1b] text-white font-semibold text-sm transition-colors cursor-pointer min-h-[44px]"
                  >
                    {audienceType === 'corporate'
                      ? `Get ${region.shortName} Team Proposal (${region.currency})`
                      : `Request ${region.shortName} Fee & Dates`}
                  </button>
                </form>
              )}

              <div className="pt-3 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                <p className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>98.4% First-Attempt Pass Rate</span>
                </p>
                <p className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>{region.currency} &amp; USD Corporate PO Accepted</span>
                </p>
                <p className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Hands-On Guided Labs + HD Replays</span>
                </p>
                <div className="pt-2 flex flex-col gap-1.5">
                  <a
                    href="/exam-prep/it-certification-exam-cost-salary-calculator"
                    onClick={(e) => {
                      if (onNavigateLink) {
                        e.preventDefault();
                        onNavigateLink('/exam-prep/it-certification-exam-cost-salary-calculator');
                      }
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#152e4d] hover:text-[#ea6d24] hover:underline"
                  >
                    <span>Calculate {region.currency} Exam Fee &amp; Salary ROI</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                  <a
                    href="/blogs"
                    onClick={(e) => {
                      if (onNavigateGuides) {
                        e.preventDefault();
                        onNavigateGuides();
                      }
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#ea6d24] hover:underline"
                  >
                    <span>View {region.shortName} Exam Centers &amp; {region.currency} Blogs</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>
          </aside>
        </div>

        {/* Internal Linking: Related Courses in Same Region + Cross-Region Link */}
        {relatedRegionalCourses.length > 0 && (
          <div className="mt-14 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold text-[#152e4d]">
                More {course.certificationVendor} Courses in {region.shortName}
              </h2>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-slate-600">
                <span className="inline-flex items-center gap-1 text-[#152e4d]">
                  <Globe2 className="w-3.5 h-3.5 text-[#ea6d24]" />
                  <span>Also offered in:</span>
                </span>
                {siblingRegions.map((sib, idx) => {
                  const sibSlug = getRegionalCourseSlug(meta, sib.code);
                  return (
                    <React.Fragment key={sib.code}>
                      {idx > 0 && <span aria-hidden="true">·</span>}
                      <a
                        href={`/${sib.code}/${sibSlug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onSwitchCourseRegion(sib.code, course.id);
                        }}
                        className="text-[#ea6d24] hover:underline"
                      >
                        {sib.shortName} ({sib.currency})
                      </a>
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {relatedRegionalCourses.map((rel) => {
                const relHref = `/${region.code}/${rel.slug}`;
                return (
                  <a
                    key={rel.slug}
                    href={relHref}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigateRegionalCourse(rel);
                    }}
                    className="bg-white border border-slate-200 rounded-xl p-5 hover:border-[#ea6d24]/60 transition-colors space-y-2 block"
                  >
                    <p className="text-xs font-semibold text-[#ea6d24]">
                      {rel.course.certificationVendor} · {rel.course.examCode}
                    </p>
                    <h3 className="text-sm font-bold text-[#152e4d]">
                      {rel.meta.shortName} ({region.shortName})
                    </h3>
                    <p className="text-xs text-slate-600 line-clamp-2">{rel.course.summary}</p>
                  </a>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Mobile Compact Conversion Bar (<=56px tall, keeps mobile Ad clicks 1-tap from conversion) */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-xs border-t border-slate-200 px-3 py-2.5 flex items-center gap-2.5 shadow-lg">
        <a
          href="#regional-inquiry-form"
          onClick={(e) => scrollToInquiryForm(e, 'individual')}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#ea6d24] hover:bg-[#d55e1b] text-white text-xs font-bold whitespace-nowrap"
        >
          <span>Get {region.currency} Quote</span>
          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
        </a>
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold whitespace-nowrap shrink-0"
        >
          <MessageSquare className="w-3.5 h-3.5 shrink-0" />
          <span>WhatsApp</span>
        </a>
      </div>

      {isSyllabusModalOpen && (
        <SyllabusDownloadModal
          isOpen={isSyllabusModalOpen}
          onClose={() => setIsSyllabusModalOpen(false)}
          course={course}
          onSubmitLead={onSubmitLead}
        />
      )}
    </div>
  );
};
