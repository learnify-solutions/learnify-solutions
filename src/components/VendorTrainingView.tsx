import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Course } from '../types';
import { sampleCourses } from '../data/coursesData';
import { normalizeImageUrl, getSvgCourseFallback } from '../utils/imageHelper';
import { trackEvent, trackLeadSubmission } from '../utils/analytics';
import { SyllabusDownloadModal } from './SyllabusDownloadModal';
import { PhoneCountryInput } from './PhoneCountryInput';
import {
  DELIVERY_FORMAT_OPTIONS,
  isEnterpriseDeliveryFormat,
} from '../data/deliveryFormats';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  FileText,
  Mail,
  MessageSquare,
  ShieldCheck,
  Users,
} from 'lucide-react';

export type VendorLandingKey = 'comptia' | 'microsoft';

interface VendorTrainingViewProps {
  vendor: VendorLandingKey;
  courses: Course[];
  onNavigateHome: () => void;
  onSelectCourseDetail: (course: Course) => void;
  onNavigateLink?: (href: string) => void;
  onSubmitLead: (data: any) => Promise<void> | void;
}

interface VendorLandingConfig {
  key: VendorLandingKey;
  vendorName: string;
  officialBadgeTitle: string;
  officialBadgeSubtitle: string;
  headline: string;
  subheadline: string;
  heroImage: string;
  heroImageAlt: string;
  defaultCourseId: string;
  quickPickIds: string[];
  categories: Array<{ id: string; label: string; matchIds: string[] }>;
  partnerGuarantees: Array<{ title: string; detail: string }>;
  advantageTitle: string;
  advantagePoints: Array<{ number: string; title: string; detail: string }>;
  faqs: Array<{ q: string; a: string }>;
}

const VENDOR_LANDING_CONFIGS: Record<VendorLandingKey, VendorLandingConfig> = {
  comptia: {
    key: 'comptia',
    vendorName: 'CompTIA',
    officialBadgeTitle: 'CompTIA Authorized Training Partner',
    officialBadgeSubtitle: 'Official Curriculum · Exam-Track Certified Instructors · 6 Global Delivery Formats',
    headline: 'Official CompTIA Certification Training — Online, Offline, Onsite & 1-on-1',
    subheadline:
      'Prepare for Security+ (SY0-701), Network+ (N10-009), A+, PenTest+, Cloud+, and Linux+ via Online, Offline classroom, Onsite, Fly-Me-a-Trainer (FMAT), 1-on-1 mentoring, or Corporate Bootcamps.',
    heroImage: '/images/comptia_security_soc_1787771516564.webp',
    heroImageAlt: 'CompTIA Security+ and Enterprise Infrastructure Live Training',
    defaultCourseId: 'course-comptia-security-plus',
    quickPickIds: [
      'course-comptia-security-plus',
      'course-comptia-network-plus',
      'course-comptia-a-plus',
      'course-comptia-pentest-plus',
      'course-comptia-cloud-plus',
    ],
    categories: [
      { id: 'all', label: 'All CompTIA (9)', matchIds: [] },
      {
        id: 'cybersecurity',
        label: 'Cybersecurity',
        matchIds: ['course-comptia-security-plus', 'course-comptia-pentest-plus'],
      },
      {
        id: 'infra',
        label: 'Networking & Servers',
        matchIds: [
          'course-comptia-network-plus',
          'course-comptia-server-plus',
          'course-comptia-linux-plus',
        ],
      },
      {
        id: 'cloud',
        label: 'Cloud Tracks',
        matchIds: ['course-comptia-cloud-plus', 'course-comptia-cloud-essentials'],
      },
      {
        id: 'core',
        label: 'Foundations & A+',
        matchIds: ['course-comptia-a-plus', 'course-comptia-itf-plus'],
      },
    ],
    partnerGuarantees: [
      {
        title: 'Official Exam Blueprints',
        detail: '100% aligned to current CompTIA SY0-701, N10-009, 220-1101/1102 & CV0-004 objectives.',
      },
      {
        title: 'Live PBQ & Lab Coaching',
        detail: 'Real-time troubleshooting with instructors on firewall ACLs, CLI tools & security scenarios.',
      },
      {
        title: 'Individual & Corporate Billing',
        detail: 'Flexible payment options for learners plus USD Purchase Order invoicing for teams.',
      },
    ],
    advantageTitle: 'Why Professionals Certify Faster With An Authorized CompTIA Partner',
    advantagePoints: [
      {
        number: '01.',
        title: 'Live Two-Way Instruction — Zero Pre-Recorded Playlists',
        detail:
          'Every CompTIA cohort is taught live by practicing cybersecurity and infrastructure engineers who answer questions and debug lab topologies in real time.',
      },
      {
        number: '02.',
        title: 'Performance-Based Question (PBQ) Exam Strategy',
        detail:
          'Learn how to solve multi-step CompTIA firewall, subnetting, and log-triage PBQ simulations efficiently so you finish Pearson VUE / OnVUE exams comfortably on time.',
      },
      {
        number: '03.',
        title: 'Flexible EAT, WAT, GMT & Global Batch Schedules',
        detail:
          'Choose weekday morning, after-work evening, or weekend fast-track cohorts synchronized to your timezone—backed by 365-day HD session recordings.',
      },
      {
        number: '04.',
        title: 'Career-Ready Guidance From Enrollment to Exam Day',
        detail:
          'Receive downloadable exam objective checklists, OnVUE / test-center booking guidance, and corporate attendance reporting for employer-sponsored seats.',
      },
    ],
    faqs: [
      {
        q: 'Which CompTIA certification should I enroll in first?',
        a: 'If you are targeting cybersecurity or SOC roles and know basic networking, start with CompTIA Security+ (SY0-701). If you are building IT support or networking foundations from scratch, start with CompTIA A+ or Network+ (N10-009).',
      },
      {
        q: 'Which training delivery formats do you offer — Online, Offline, Onsite, or FMAT?',
        a: 'Every class is live instructor-led (never pre-recorded playlists). You can enroll in Online Training, Offline classroom sessions, Onsite Training at your premises, Fly-Me-a-Trainer (FMAT) worldwide for larger groups, 1-on-1 Training, or private Corporate Bootcamps—with 365-day HD recordings.',
      },
      {
        q: 'What class timings and payment options are supported across Africa and globally?',
        a: 'We run weekday evening, weekend, and 1-on-1 flexible schedules synchronized cleanly across EAT, WAT, GMT, SAST, GST, and EST. Individuals can pay in USD with flexible options, and organizations can request formal USD corporate Purchase Orders.',
      },
      {
        q: 'Do I need a high-spec computer to attend CompTIA hands-on labs?',
        a: 'No. Any standard Windows, macOS, or Linux laptop with Chrome or Edge and stable internet works for our guided lab walkthroughs.',
      },
    ],
  },
  microsoft: {
    key: 'microsoft',
    vendorName: 'Microsoft',
    officialBadgeTitle: 'Microsoft Authorized Training Partner',
    officialBadgeSubtitle: 'Official Role-Based Curriculum · Online, Offline, Onsite, FMAT & 1-on-1',
    headline: 'Official Microsoft Azure, Power BI & AI Certification Training',
    subheadline:
      'Master Azure Administrator (AZ-104), Power BI Data Analyst (PL-300), Azure AI Engineer (AI-102), SC-900, and Microsoft 365 Copilot (MS-4018) through Online, Offline, Onsite, Fly-Me-a-Trainer (FMAT), 1-on-1, or Corporate Bootcamps.',
    heroImage: '/images/azure_cloud_infra_1787771504293.webp',
    heroImageAlt: 'Microsoft Azure, Power BI and Enterprise AI Live Training',
    defaultCourseId: 'course-azure-104',
    quickPickIds: [
      'course-azure-104',
      'course-ms-pl-300',
      'course-ms-ai-102',
      'course-ms-sc-900',
      'course-ms-4018-copilot',
    ],
    categories: [
      { id: 'all', label: 'All Microsoft (10)', matchIds: [] },
      {
        id: 'cloud_ai',
        label: 'Azure Cloud & AI',
        matchIds: [
          'course-azure-104',
          'course-ms-ai-102',
          'course-ms-dp-100',
          'course-ms-ai-900',
        ],
      },
      {
        id: 'data_bi',
        label: 'Power BI & Data',
        matchIds: ['course-ms-pl-300', 'course-ms-dp-900', 'course-ms-pl-900'],
      },
      {
        id: 'security_m365',
        label: 'Security & Copilot',
        matchIds: ['course-ms-sc-900', 'course-ms-4018-copilot', 'course-ms-900'],
      },
    ],
    partnerGuarantees: [
      {
        title: 'Official Microsoft Curriculum',
        detail: 'Mapped directly to Pearson VUE role-based exams: AZ-104, PL-300, AI-102, DP-100 & SC-900.',
      },
      {
        title: 'Live Portal, CLI & DAX Walkthroughs',
        detail: 'Step-by-step guided labs covering Azure Portal, PowerShell, Star Schema DAX & AI pipelines.',
      },
      {
        title: '1-on-1 & Corporate Team POs',
        detail: 'Tailored schedules for working professionals plus multi-seat corporate invoicing in USD.',
      },
    ],
    advantageTitle: 'Why Enterprise Teams & Analysts Train With A Microsoft Partner',
    advantagePoints: [
      {
        number: '01.',
        title: 'Real Production Scenarios Beyond Slide Decks',
        detail:
          'Practice live Azure VNet peering, Entra ID RBAC, Power BI Row-Level Security, and Copilot governance workflows directly with a certified instructor.',
      },
      {
        number: '02.',
        title: 'Role-Based Exam Readiness & Case-Study Drills',
        detail:
          'Microsoft exams test scenario architecture under strict timers. Our trainers drill case studies and exam traps so you pass confidently on your first sitting.',
      },
      {
        number: '03.',
        title: 'Schedules Built Around Working Professionals',
        detail:
          'Join after-work evening, weekend, or dedicated 1-on-1 sessions across EAT, WAT, GMT, SAST, GST, and North American timezones with 365-day HD recordings.',
      },
      {
        number: '04.',
        title: 'Seamless Corporate & Team Procurement',
        detail:
          'Upskilling finance, BI, or cloud operations teams? Receive itemized USD corporate proposals, flexible batch slots, and attendance certification.',
      },
    ],
    faqs: [
      {
        q: 'Which Microsoft course should I pick: AZ-104, PL-300, or AI-102?',
        a: 'Choose Azure Administrator (AZ-104) for cloud infrastructure, networking, and DevOps careers; Power BI (PL-300) for finance, BI reporting, and data analytics roles; or Azure AI Engineer (AI-102) for building generative AI and RAG solutions.',
      },
      {
        q: 'Are Microsoft Power BI (PL-300) and Azure courses offered Onsite, FMAT, or as Corporate Bootcamps?',
        a: 'Yes. Organizations can book Online or Offline cohorts, Onsite Training at your premises, Fly-Me-a-Trainer (FMAT) anywhere in the world for larger groups, or private Corporate Bootcamps with formal USD/local-currency Purchase Orders.',
      },
      {
        q: 'Can beginners without coding background join Microsoft Fundamentals or Power BI?',
        a: 'Yes. DP-900, PL-900, SC-900, MS-900, and Power BI (PL-300) require zero prior software development background and start from clean core principles.',
      },
      {
        q: 'Are live classes recorded in case I miss a session?',
        a: 'Yes. Every live session is recorded in HD and shared with enrolled participants for 365 days.',
      },
    ],
  },
};

const VendorOfficialMark: React.FC<{ vendor: VendorLandingKey }> = ({ vendor }) => {
  if (vendor === 'comptia') {
    return (
      <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-xl bg-white border border-slate-200 shadow-xs">
        <svg
          width="34"
          height="34"
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          <rect width="36" height="36" rx="8" fill="#C8102E" />
          <path
            d="M23.8 12.2A7.5 7.5 0 1 0 23.8 23.8"
            stroke="#FFFFFF"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <circle cx="24.5" cy="18" r="2.2" fill="#FFFFFF" />
        </svg>
        <div className="leading-tight">
          <p className="text-xs sm:text-sm font-bold text-[#152e4d] tracking-tight">
            CompTIA Authorized Training Partner
          </p>
          <p className="text-[11px] text-slate-600">
            Official Curriculum · Certified Instructors
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-xl bg-white border border-slate-200 shadow-xs">
      <svg
        width="32"
        height="32"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="2" y="2" width="13" height="13" rx="1.5" fill="#F25022" />
        <rect x="17" y="2" width="13" height="13" rx="1.5" fill="#7FBA00" />
        <rect x="2" y="17" width="13" height="13" rx="1.5" fill="#00A4EF" />
        <rect x="17" y="17" width="13" height="13" rx="1.5" fill="#FFB900" />
      </svg>
      <div className="leading-tight">
        <p className="text-xs sm:text-sm font-bold text-[#152e4d] tracking-tight">
          Microsoft Authorized Training Partner
        </p>
        <p className="text-[11px] text-slate-600">
          Official Role-Based Curriculum · Certified Trainers
        </p>
      </div>
    </div>
  );
};

export const VendorTrainingView: React.FC<VendorTrainingViewProps> = ({
  vendor,
  courses,
  onNavigateHome,
  onSelectCourseDetail,
  onNavigateLink,
  onSubmitLead,
}) => {
  const cfg = VENDOR_LANDING_CONFIGS[vendor];

  const vendorCourses = useMemo(() => {
    const source = courses.length > 0 ? courses : sampleCourses;
    const filtered = source.filter(
      (c) => (c.certificationVendor || '').toLowerCase() === cfg.vendorName.toLowerCase()
    );
    const baseList =
      filtered.length > 0
        ? filtered
        : sampleCourses.filter(
            (c) => (c.certificationVendor || '').toLowerCase() === cfg.vendorName.toLowerCase()
          );

    const priorityMap = new Map<string, number>();
    cfg.quickPickIds.forEach((id, idx) => priorityMap.set(id, idx));

    return [...baseList].sort((a, b) => {
      const pa = priorityMap.has(a.id) ? priorityMap.get(a.id)! : 99;
      const pb = priorityMap.has(b.id) ? priorityMap.get(b.id)! : 99;
      return pa - pb;
    });
  }, [courses, cfg.vendorName, cfg.quickPickIds]);

  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [selectedCourseId, setSelectedCourseId] = useState<string>(cfg.defaultCourseId);
  const [audienceType, setAudienceType] = useState<'individual' | 'corporate'>('individual');
  const [preferredFormat, setPreferredFormat] = useState<string>('Online Training');
  const [preferredTiming, setPreferredTiming] = useState<string>('Weekend / Evening Live Batch');
  const [isFormHighlighted, setIsFormHighlighted] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [syllabusCourse, setSyllabusCourse] = useState<Course | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    company: '',
  });

  const firstNameInputRef = useRef<HTMLInputElement | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setActiveCategory('all');
    setSelectedCourseId(cfg.defaultCourseId);
    setSubmitted(false);
    setIsFormHighlighted(false);
    setOpenFaqIndex(0);
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [vendor, cfg.defaultCourseId]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const selectedCourse = useMemo(
    () =>
      vendorCourses.find((c) => c.id === selectedCourseId) ||
      vendorCourses[0] ||
      sampleCourses.find((c) => c.id === cfg.defaultCourseId) ||
      sampleCourses[0],
    [vendorCourses, selectedCourseId, cfg.defaultCourseId]
  );

  const quickPickCourses = useMemo(() => {
    const map = new Map(vendorCourses.map((c) => [c.id, c]));
    return cfg.quickPickIds.map((id) => map.get(id)).filter((c): c is Course => Boolean(c));
  }, [vendorCourses, cfg.quickPickIds]);

  const filteredCourses = useMemo(() => {
    if (activeCategory === 'all') return vendorCourses;
    const cat = cfg.categories.find((c) => c.id === activeCategory);
    if (!cat || cat.matchIds.length === 0) return vendorCourses;
    const allowed = new Set(cat.matchIds);
    return vendorCourses.filter((c) => allowed.has(c.id));
  }, [vendorCourses, activeCategory, cfg.categories]);

  const focusLeadForm = (courseId?: string, preferredAudience?: 'individual' | 'corporate') => {
    if (courseId) setSelectedCourseId(courseId);
    if (preferredAudience) setAudienceType(preferredAudience);
    setSubmitted(false);
    setIsFormHighlighted(true);
    if (highlightTimerRef.current) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setIsFormHighlighted(false);
    }, 1800);

    const el = document.getElementById('request-info-form');
    if (el) {
      const rect = el.getBoundingClientRect();
      const alreadyVisible = rect.top >= 64 && rect.bottom <= window.innerHeight - 16;
      if (!alreadyVisible) {
        const header = document.querySelector('header');
        const offset = header ? header.offsetHeight + 20 : 120;
        const y = rect.top + window.pageYOffset - offset;
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      }
      window.setTimeout(() => {
        firstNameInputRef.current?.focus({ preventScroll: true });
      }, alreadyVisible ? 40 : 380);
    }
  };

  const whatsappHref = useMemo(() => {
    const title = selectedCourse?.title || `${cfg.vendorName} Certification Training`;
    const msg = `Hi Learnify Solutions, I would like fee details and dates for ${title} via ${preferredFormat} (${preferredTiming}).`;
    return `https://wa.me/918810255422?text=${encodeURIComponent(msg)}`;
  }, [selectedCourse, cfg.vendorName, preferredFormat, preferredTiming]);

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.firstName.trim() || !formData.email.trim()) return;

    setIsSubmitting(true);
    const courseTitle = selectedCourse?.title || `${cfg.vendorName} Training`;
    const isEnterprise = audienceType === 'corporate' || isEnterpriseDeliveryFormat(preferredFormat);
    const inquiryType = isEnterprise ? 'corporate_quote' : 'course_info';

    try {
      await onSubmitLead({
        fullName: `${formData.firstName} ${formData.lastName}`.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        company: isEnterprise ? formData.company.trim() || 'Corporate / Group Inquiry' : '',
        inquiryType,
        selectedDomain: selectedCourse?.domain || cfg.vendorName,
        courseTitle,
        courseId: selectedCourse?.id || cfg.defaultCourseId,
        preferredFormat,
        message: `Paid Landing Page (${cfg.vendorName} | ${isEnterprise ? 'CORPORATE' : 'INDIVIDUAL'} | Format: ${preferredFormat} | Timing: ${preferredTiming}) | Course: ${courseTitle}`,
      });
      trackLeadSubmission(inquiryType, courseTitle);
      setSubmitted(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleWhatsAppClick = () => {
    trackEvent('whatsapp_click', {
      vendor: cfg.vendorName,
      course_title: selectedCourse?.title || cfg.vendorName,
      event_category: 'Leads',
    });
  };

  const fallbackImg = getSvgCourseFallback(`${cfg.vendorName} Training`, cfg.vendorName);

  return (
    <div className="w-full bg-[#f8fafc] min-h-screen pb-24 lg:pb-16">
      {/* 1. Above-The-Fold Conversion Split: Proposition + Instant Sticky Lead Box */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          {/* Minimal Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-6"
          >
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
            <span className="text-slate-900 font-semibold">{cfg.vendorName} Certification Training</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Left 7 Columns: Official Partner Authority + Course Quick-Select + Proof */}
            <div className="lg:col-span-7 space-y-6">
              {/* Official Authorized Vendor Lockup */}
              <div className="flex flex-wrap items-center gap-4">
                <VendorOfficialMark vendor={vendor} />
                <div className="text-xs font-medium text-slate-600 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{cfg.officialBadgeSubtitle}</span>
                </div>
              </div>

              <div className="space-y-4">
                <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold text-[#152e4d] leading-[1.15] tracking-tight [text-wrap:balance]">
                  {cfg.headline}
                </h1>
                <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                  {cfg.subheadline}
                </p>
              </div>

              {/* Interactive Quick-Pick Courses (Highlighted Conversion Block) */}
              <div className="p-4 sm:p-4.5 rounded-2xl bg-orange-50/80 border-2 border-orange-200 shadow-xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs sm:text-sm font-extrabold text-[#152e4d]">
                    Select Your Certification Track:
                  </p>
                  <button
                    type="button"
                    onClick={() => focusLeadForm(selectedCourse?.id)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#ea6d24] hover:text-[#d55e1b] cursor-pointer hover:underline transition-colors"
                  >
                    <span>Fill Inquiry Form</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {quickPickCourses.map((c) => {
                    const active = selectedCourse?.id === c.id;
                    const shortLabel = c.examCode
                      ? `${c.title.split('(')[0].replace('Microsoft ', '').trim()} (${c.examCode.split('/')[0].trim()})`
                      : c.title;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => focusLeadForm(c.id)}
                        className={`px-3.5 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap min-h-[40px] flex items-center gap-1.5 ${
                          active
                            ? 'bg-[#152e4d] text-white border-[#152e4d] shadow-sm ring-2 ring-[#ea6d24]'
                            : 'bg-white text-[#152e4d] border-slate-300 hover:border-[#ea6d24] hover:bg-orange-50/60'
                        }`}
                      >
                        {active ? (
                          <Check className="w-3.5 h-3.5 text-[#ea6d24] shrink-0" />
                        ) : (
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-300 shrink-0" />
                        )}
                        <span>{shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Clean 3-Metric Proof Strip (Tabular Numerals, Hairline Separated) */}
              <div className="grid grid-cols-3 gap-4 py-4 border-y border-slate-200">
                <div>
                  <p className="text-xl sm:text-2xl font-bold text-[#152e4d] tabular-nums">98.4%</p>
                  <p className="text-xs text-slate-600 mt-0.5">First-Attempt Pass Rate</p>
                </div>
                <div>
                  <p className="text-xl sm:text-2xl font-bold text-[#152e4d] tabular-nums">365 Days</p>
                  <p className="text-xs text-slate-600 mt-0.5">HD Session Recordings</p>
                </div>
                <div>
                  <p className="text-xl sm:text-2xl font-bold text-[#152e4d]">6 Formats</p>
                  <p className="text-xs text-slate-600 mt-0.5">Online · Offline · Onsite · FMAT</p>
                </div>
              </div>

              {/* Official Partner Guarantees (Unboxed Editorial Grid) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-1">
                {cfg.partnerGuarantees.map((item) => (
                  <div key={item.title} className="space-y-1">
                    <h2 className="text-sm font-bold text-[#152e4d] flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{item.title}</span>
                    </h2>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.detail}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Right 5 Columns: Sticky Above-the-Fold Lead Conversion Box */}
            <aside className="lg:col-span-5 lg:sticky lg:top-24">
              <div
                id="request-info-form"
                className={`scroll-mt-24 bg-white border rounded-2xl p-6 sm:p-7 shadow-md space-y-4 transition-all duration-300 ${
                  isFormHighlighted
                    ? 'border-[#ea6d24] ring-2 ring-[#ea6d24]/30'
                    : 'border-slate-200'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#ea6d24]">
                      {cfg.vendorName} Admissions Desk
                    </span>
                    <span className="text-xs text-emerald-700 font-semibold">Reply in &lt;15 mins</span>
                  </div>
                  <h2 className="text-xl font-bold text-[#152e4d]">
                    Get Fee, Batch Dates &amp; Official Syllabus
                  </h2>
                </div>

                {/* Direct WhatsApp + Email Action Strip */}
                <div className="grid grid-cols-2 gap-2.5">
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleWhatsAppClick}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors min-h-[40px]"
                  >
                    <MessageSquare className="w-4 h-4 shrink-0" />
                    <span>WhatsApp Chat</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setSyllabusCourse(selectedCourse)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#152e4d] text-xs font-semibold transition-colors cursor-pointer min-h-[40px]"
                  >
                    <Download className="w-4 h-4 text-[#ea6d24] shrink-0" />
                    <span>Syllabus PDF</span>
                  </button>
                </div>

                {submitted ? (
                  <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2.5">
                    <div className="flex items-center gap-2 text-emerald-700">
                      <CheckCircle2 className="w-5 h-5 shrink-0" />
                      <h4 className="font-bold text-base text-emerald-900">Request Sent!</h4>
                    </div>
                    <p className="text-xs leading-relaxed text-emerald-800">
                      Thank you, <strong>{formData.firstName}</strong>. Our {cfg.vendorName} admissions
                      advisor is preparing the upcoming batch calendar, fee options, and official syllabus for{' '}
                      <strong>{selectedCourse?.title}</strong>.
                    </p>
                    <div className="pt-1 flex flex-wrap items-center gap-3">
                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={handleWhatsAppClick}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Fast-Track on WhatsApp</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => setSubmitted(false)}
                        className="text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
                      >
                        Inquire another course
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleFormSubmit} className="space-y-3">
                    {/* Individual vs Corporate / Onsite / FMAT Selector */}
                    <div className="grid grid-cols-2 p-1 rounded-lg bg-slate-100 border border-slate-200/80">
                      <button
                        type="button"
                        onClick={() => {
                          setAudienceType('individual');
                          if (isEnterpriseDeliveryFormat(preferredFormat)) {
                            setPreferredFormat('Online Training');
                          }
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
                          if (!isEnterpriseDeliveryFormat(preferredFormat)) {
                            setPreferredFormat('Corporate Bootcamps');
                          }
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

                    {/* Vendor Course Selector */}
                    <div>
                      <label
                        htmlFor="vendor-course-select"
                        className="block text-[11px] font-semibold text-slate-600 mb-1"
                      >
                        Selected {cfg.vendorName} Course *
                      </label>
                      <select
                        id="vendor-course-select"
                        value={selectedCourse?.id || ''}
                        onChange={(e) => setSelectedCourseId(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-[#152e4d] font-medium focus:border-[#ea6d24] focus:outline-hidden min-h-[42px]"
                      >
                        {vendorCourses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Delivery Format Selector */}
                    <div>
                      <label
                        htmlFor="vendor-format-select"
                        className="block text-[11px] font-semibold text-slate-600 mb-1"
                      >
                        Delivery Format *
                      </label>
                      <select
                        id="vendor-format-select"
                        value={preferredFormat}
                        onChange={(e) => {
                          const nextFmt = e.target.value;
                          setPreferredFormat(nextFmt);
                          setAudienceType(isEnterpriseDeliveryFormat(nextFmt) ? 'corporate' : 'individual');
                        }}
                        className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 bg-white text-[#152e4d] font-medium focus:border-[#ea6d24] focus:outline-hidden min-h-[40px]"
                      >
                        {DELIVERY_FORMAT_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Preferred Timing Selector */}
                    <div>
                      <label
                        htmlFor="vendor-timing-select"
                        className="block text-[11px] font-semibold text-slate-600 mb-1"
                      >
                        Preferred Schedule
                      </label>
                      <select
                        id="vendor-timing-select"
                        value={preferredTiming}
                        onChange={(e) => setPreferredTiming(e.target.value)}
                        className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 bg-white text-slate-700 focus:border-[#ea6d24] focus:outline-hidden min-h-[40px]"
                      >
                        <option value="Weekend / Evening Live Batch">Weekend or After-Work Evening Live</option>
                        <option value="Weekday Daytime Bootcamp">Weekday Fast-Track Bootcamp</option>
                        <option value="1-on-1 Private Instructor Schedule">1-on-1 Private Schedule</option>
                        <option value="Private Corporate Team Cohort">Private Corporate Team / Onsite</option>
                      </select>
                    </div>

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
                      placeholder={
                        audienceType === 'corporate' || isEnterpriseDeliveryFormat(preferredFormat)
                          ? 'Corporate / Work Email *'
                          : 'Work or Personal Email *'
                      }
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:border-[#ea6d24] focus:outline-hidden min-h-[42px]"
                    />

                    <PhoneCountryInput
                      value={formData.phone}
                      onChange={(val) => setFormData({ ...formData, phone: val })}
                      required
                    />

                    {(audienceType === 'corporate' || isEnterpriseDeliveryFormat(preferredFormat)) && (
                      <input
                        type="text"
                        required
                        placeholder="Company Name, Team Size & City (for Onsite / FMAT) *"
                        value={formData.company}
                        onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:border-[#ea6d24] focus:outline-hidden min-h-[42px]"
                      />
                    )}

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-3.5 px-5 rounded-xl bg-[#ea6d24] hover:bg-[#d55e1b] disabled:opacity-60 text-white font-bold text-sm transition-colors cursor-pointer min-h-[46px] flex items-center justify-center gap-2 shadow-xs"
                    >
                      <span>
                        {isSubmitting
                          ? 'Sending Request...'
                          : audienceType === 'corporate' || isEnterpriseDeliveryFormat(preferredFormat)
                          ? `Request ${preferredFormat} Quote`
                          : 'Get Fee & Upcoming Batch Dates'}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                )}

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#ea6d24]" />
                    <span>Live Cohort &amp; 1-on-1 Options</span>
                  </span>
                  <a
                    href="mailto:info@learnify-solutions.com"
                    className="inline-flex items-center gap-1 text-[#152e4d] hover:text-[#ea6d24] font-semibold"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Email Advisor</span>
                  </a>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* 2. All Authorized Vendor Courses Directory (Zero Distractions, Auto-Wires to Form) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8 defer-render">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#152e4d] tracking-tight">
              Choose Your {cfg.vendorName} Certification Course
            </h2>
            <p className="text-sm text-slate-600 max-w-2xl">
              Click <strong>Get Fee &amp; Dates</strong> on any course to pre-fill the inquiry desk, or
              download the official PDF syllabus directly.
            </p>
          </div>

          {/* Interactive Track Filter Tabs */}
          <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl max-w-full overflow-x-auto">
            {cfg.categories.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#152e4d] text-white'
                      : 'text-slate-600 hover:text-[#152e4d] hover:bg-slate-50'
                  }`}
                >
                  {cat.id === 'all' ? `All ${cfg.vendorName} (${vendorCourses.length})` : cat.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCourses.map((course) => {
            const isSelected = selectedCourse?.id === course.id;
            const objectives = (course.learningObjectives || course.curriculum || []).slice(0, 3);
            return (
              <div
                key={course.id}
                className={`bg-white rounded-2xl border p-6 flex flex-col justify-between gap-5 transition-colors ${
                  isSelected
                    ? 'border-[#ea6d24] ring-1 ring-[#ea6d24]/30'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="space-y-3">
                  {/* Quiet 1-line unboxed metadata */}
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
                    <span className="text-[#ea6d24]">{course.examCode || cfg.vendorName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{course.duration}</span>
                    <span aria-hidden="true">·</span>
                    <span>{course.skillLevel || course.level || 'Live Online'}</span>
                  </div>

                  <h3 className="text-lg font-bold text-[#152e4d] leading-snug">
                    <a
                      href={`/course/${course.id}`}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                        e.preventDefault();
                        onSelectCourseDetail(course);
                      }}
                      className="hover:text-[#ea6d24] transition-colors"
                    >
                      {course.title}
                    </a>
                  </h3>

                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-3">
                    {course.summary}
                  </p>

                  {objectives.length > 0 && (
                    <ul className="space-y-1.5 pt-2 border-t border-slate-100">
                      {objectives.map((obj, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2 text-xs text-slate-600 leading-relaxed"
                        >
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span className="line-clamp-2">{obj}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="space-y-2.5 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => focusLeadForm(course.id)}
                    className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 min-h-[42px] ${
                      isSelected
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-[#ea6d24] hover:bg-[#d55e1b] text-white'
                    }`}
                  >
                    <span>{isSelected ? 'Selected in Inquiry Form ✓' : 'Get Fee & Batch Dates →'}</span>
                  </button>

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setSyllabusCourse(course)}
                      className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-[#ea6d24] cursor-pointer py-1"
                    >
                      <FileText className="w-3.5 h-3.5 text-[#ea6d24]" />
                      <span>Syllabus PDF</span>
                    </button>
                    <a
                      href={`/course/${course.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onSelectCourseDetail(course);
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-[#152e4d] hover:text-[#ea6d24]"
                    >
                      <span>View Full Curriculum</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Official Partner Training Advantage & Delivery Visual (Asymmetric Split) */}
      <section className="bg-white border-y border-slate-200 py-12 sm:py-16 defer-render">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <span className="text-xs font-bold text-[#ea6d24]">
                  Official {cfg.vendorName} Delivery Standard
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#152e4d] leading-tight [text-wrap:balance]">
                  {cfg.advantageTitle}
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Whether you are enrolling individually for career progression or upskilling an
                  enterprise team across East, West, or Southern Africa and globally, every cohort
                  combines official vendor courseware with instructor-guided labs.
                </p>
              </div>

              <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 aspect-video lg:aspect-auto lg:flex-1 min-h-[240px]">
                <img
                  src={normalizeImageUrl(cfg.heroImage, 'course') || fallbackImg}
                  alt={cfg.heroImageAlt}
                  width={640}
                  height={360}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const target = e.currentTarget;
                    target.onerror = null;
                    target.src = fallbackImg;
                  }}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#152e4d]/85 via-[#152e4d]/20 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 text-white flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#ea6d24]" />
                    Weekday Evening &amp; Weekend Live Tracks
                  </span>
                  <span className="font-medium text-white/90">Guided Labs Included</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 divide-y divide-slate-200 border border-slate-200 rounded-2xl bg-[#fcfdfe] overflow-hidden">
              {cfg.advantagePoints.map((pt) => (
                <div key={pt.number} className="p-6 sm:p-7 flex items-start gap-4">
                  <span className="text-sm font-mono font-bold text-[#ea6d24] tabular-nums shrink-0 mt-0.5">
                    {pt.number}
                  </span>
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-[#152e4d]">{pt.title}</h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{pt.detail}</p>
                  </div>
                </div>
              ))}
              <div className="p-6 sm:p-7 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-[#152e4d] flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-[#ea6d24]" />
                    <span>Next Live Cohort Starting This Week</span>
                  </p>
                  <p className="text-xs text-slate-600">
                    Ask our advisor for exact fee options and batch slots in your timezone.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => focusLeadForm(selectedCourse?.id)}
                  className="px-5 py-2.5 rounded-xl bg-[#ea6d24] hover:bg-[#d55e1b] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
                >
                  Reserve Your Seat →
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3b. AEO Quick-Answer & Comparison Matrix */}
      <section
        id="vendor-comparison-matrix"
        aria-labelledby="vendor-comparison-heading"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 space-y-6"
      >
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="space-y-2 max-w-4xl">
            <p className="text-xs font-bold uppercase tracking-wider text-[#ea6d24]">
              {cfg.vendorName} Certification Comparison Guide
            </p>
            <h2
              id="vendor-comparison-heading"
              className="text-xl sm:text-2xl font-bold text-[#152e4d] tracking-tight"
            >
              Compare Official {cfg.vendorName} Tracks, Exam Codes &amp; Durations
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {vendor === 'comptia'
                ? 'Learnify Solutions delivers live instructor-led CompTIA programs via Online Training, Offline classrooms, Onsite Training at your premises, Fly-Me-a-Trainer (FMAT) worldwide, 1-on-1 Training, and Corporate Bootcamps—covering Security+ (SY0-701), Network+ (N10-009), A+ Core 1 & 2, PenTest+, Cloud+, and Linux+.'
                : 'Learnify Solutions delivers live instructor-led Microsoft programs via Online Training, Offline classrooms, Onsite Training, Fly-Me-a-Trainer (FMAT) worldwide, 1-on-1 Training, and Corporate Bootcamps—covering Azure Administrator (AZ-104), Power BI (PL-300), Azure AI (AI-102), SC-900, and M365 Copilot (MS-4018).'}
            </p>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-[#f8fafc] border-b border-slate-200 text-[#152e4d] font-bold">
                  <th scope="col" className="py-3 px-4">Certification Track</th>
                  <th scope="col" className="py-3 px-4 whitespace-nowrap">Exam Code</th>
                  <th scope="col" className="py-3 px-4 whitespace-nowrap">Level</th>
                  <th scope="col" className="py-3 px-4 whitespace-nowrap">Duration</th>
                  <th scope="col" className="py-3 px-4 whitespace-nowrap">Delivery Format</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {vendorCourses.slice(0, 6).map((course) => (
                  <tr key={course.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-semibold text-[#152e4d]">
                      <a
                        href={`/course/${course.id}`}
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                          e.preventDefault();
                          onSelectCourseDetail(course);
                        }}
                        className="hover:text-[#ea6d24] hover:underline"
                      >
                        {course.title}
                      </a>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-[#ea6d24] whitespace-nowrap">
                      {course.examCode || cfg.vendorName}
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      {course.skillLevel || course.level || 'Professional'}
                    </td>
                    <td className="py-3 px-4 text-slate-700 font-medium tabular-nums whitespace-nowrap">
                      {course.duration}
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      Online · Offline · Onsite · FMAT · 1-on-1
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 4. Buyer-Focused FAQs */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-12">
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between gap-3">
            <h2 className="text-lg sm:text-xl font-bold text-[#152e4d] flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#ea6d24]" />
              <span>{cfg.vendorName} Training &amp; Enrollment FAQs</span>
            </h2>
            <span className="text-xs font-semibold text-slate-500 hidden sm:inline">
              Verified Admissions Info
            </span>
          </div>
          <div className="divide-y divide-slate-200">
            {cfg.faqs.map((faq, idx) => {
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
      </section>

      {/* 5. Exam Prep Simulators, Study Guides & Regional Hubs (Internal Topic Cluster Links) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 defer-render">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#ea6d24]">
              Free {cfg.vendorName} Exam Readiness Resources
            </p>
            <h2 className="text-lg sm:text-xl font-bold text-[#152e4d]">
              {cfg.vendorName} Practice Tests, Cheat Sheets &amp; Fee Calculators
            </h2>
            <ul className="space-y-2 text-xs sm:text-sm">
              {(vendor === 'comptia'
                ? [
                    {
                      label: 'Free CompTIA Security+ (SY0-701) Practice Questions',
                      href: '/exam-prep/comptia-security-plus-sy0-701-practice-questions',
                    },
                    {
                      label: 'Free CompTIA Network+ (N10-009) Practice Test',
                      href: '/exam-prep/comptia-network-plus-n10-009-practice-questions',
                    },
                    {
                      label: 'Free CompTIA A+ Core 1 (220-1201) Practice Simulator',
                      href: '/exam-prep/comptia-a-plus-220-1201-practice-questions',
                    },
                    {
                      label: 'CompTIA Ports, Protocols & Subnetting Cheat Sheet',
                      href: '/exam-prep/comptia-network-plus-port-numbers-cheat-sheet',
                    },
                    {
                      label: 'IT Certification Exam Cost & Salary ROI Calculator',
                      href: '/exam-prep/it-certification-exam-cost-salary-calculator',
                    },
                  ]
                : [
                    {
                      label: 'Free Microsoft Azure Administrator (AZ-104) Practice Questions',
                      href: '/exam-prep/azure-az-104-practice-questions',
                    },
                    {
                      label: 'Free Power BI Data Analyst (PL-300) Practice Questions',
                      href: '/exam-prep/power-bi-pl-300-practice-questions',
                    },
                    {
                      label: 'Free Microsoft Azure AI Engineer (AI-102) Mock Test',
                      href: '/exam-prep/azure-ai-102-practice-questions',
                    },
                    {
                      label: 'Azure AZ-104 CLI & PowerShell Lab Setup Cheat Sheet',
                      href: '/exam-prep/azure-az-104-lab-setup-cli-cheat-sheet',
                    },
                    {
                      label: 'IT Certification Exam Cost & Salary ROI Calculator',
                      href: '/exam-prep/it-certification-exam-cost-salary-calculator',
                    },
                  ]
              ).map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    onClick={(e) => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                      if (onNavigateLink) {
                        e.preventDefault();
                        onNavigateLink(item.href);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#152e4d] hover:text-[#ea6d24] hover:underline"
                  >
                    <ArrowRight className="w-3.5 h-3.5 text-[#ea6d24] shrink-0" />
                    <span>{item.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#ea6d24]">
                Regional Hubs &amp; Catalog Directories
              </p>
              <h2 className="text-lg sm:text-xl font-bold text-[#152e4d]">
                Live Cohorts Across Africa, Europe, Middle East &amp; Globally
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Explore localized batch schedules, Pearson VUE exam center guides, and corporate
                training options across Kenya, Ghana, Tanzania, Angola, Nigeria, South Africa, UAE, and Europe.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {[
                vendor === 'comptia'
                  ? { label: 'Microsoft Authorized Training', href: '/microsoft-training' }
                  : { label: 'CompTIA Authorized Training', href: '/comptia-training' },
                { label: 'All 300+ IT Courses', href: '/courses' },
                { label: 'Certification Study Blogs', href: '/blogs' },
                { label: 'Corporate Team Training', href: '/corporate-training' },
                { label: 'Kenya & Nigeria Hub', href: '/ng' },
                { label: 'Tanzania Hub', href: '/tz' },
                { label: 'Angola Hub', href: '/ao' },
                { label: 'South Africa Hub', href: '/za' },
                { label: 'UAE & Dubai Hub', href: '/ae' },
                { label: 'UK Hub', href: '/uk' },
              ].map((hub) => (
                <a
                  key={hub.href}
                  href={hub.href}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    if (onNavigateLink) {
                      e.preventDefault();
                      onNavigateLink(hub.href);
                    }
                  }}
                  className="min-h-[36px] inline-flex items-center px-3 py-1.5 rounded-lg bg-[#f8fafc] border border-slate-200 text-[#152e4d] hover:border-[#ea6d24] hover:text-[#ea6d24] font-semibold transition-colors"
                >
                  {hub.label}
                </a>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Mobile Compact Conversion Bar (<56px height) */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-xs border-t border-slate-200 px-3 py-2 flex items-center gap-2.5 shadow-lg">
        <button
          type="button"
          onClick={() => focusLeadForm(selectedCourse?.id)}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#ea6d24] hover:bg-[#d55e1b] text-white text-xs font-bold whitespace-nowrap cursor-pointer min-h-[44px]"
        >
          <span>Get {cfg.vendorName} Fee &amp; Dates</span>
          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
        </button>
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleWhatsAppClick}
          className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold whitespace-nowrap shrink-0 min-h-[44px]"
        >
          <MessageSquare className="w-3.5 h-3.5 shrink-0" />
          <span>WhatsApp</span>
        </a>
      </div>

      {syllabusCourse && (
        <SyllabusDownloadModal
          isOpen={Boolean(syllabusCourse)}
          onClose={() => setSyllabusCourse(null)}
          course={syllabusCourse}
        />
      )}
    </div>
  );
};
