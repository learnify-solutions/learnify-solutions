import React, { useState, useEffect, Suspense, lazy, Component } from 'react';
import { X } from 'lucide-react';
import { initialCmsData } from './data/defaultCmsData';
import type {
  RegionCode,
  ResolvedRegionalCoursePage,
} from './data/regionalSeoData';

type RegionalSeoModule = typeof import('./data/regionalSeoData');
let regionalSeoModulePromise: Promise<RegionalSeoModule> | null = null;
let regionalSeoModuleCache: RegionalSeoModule | null = null;

function loadRegionalSeo(): Promise<RegionalSeoModule> {
  if (regionalSeoModuleCache) return Promise.resolve(regionalSeoModuleCache);
  if (!regionalSeoModulePromise) {
    regionalSeoModulePromise = import('./data/regionalSeoData').then((mod) => {
      regionalSeoModuleCache = mod;
      return mod;
    });
  }
  return regionalSeoModulePromise;
}

async function findCourseByIdLazy(courseId: string, loadedCourses: Course[]): Promise<Course | null> {
  const lower = courseId.toLowerCase();
  const fromState = loadedCourses.find((c) => c.id.toLowerCase() === lower);
  if (fromState) return fromState;
  const mod = await import('./data/coursesData');
  return mod.sampleCourses.find((c) => c.id.toLowerCase() === lower) || null;
}

function detectRegionalPathSync(pathname: string): { type: 'hub' | 'course'; region: RegionCode } | null {
  const clean = (pathname || '').split('?')[0].split('#')[0].replace(/\/+$/, '').toLowerCase() || '/';
  if (clean === '/ae' || clean === '/uae-it-training') return { type: 'hub', region: 'ae' };
  if (clean === '/za' || clean === '/south-africa-it-training') return { type: 'hub', region: 'za' };
  if (clean === '/uk' || clean === '/united-kingdom-it-training') return { type: 'hub', region: 'uk' };
  if (clean === '/de' || clean === '/germany-it-training') return { type: 'hub', region: 'de' };
  if (clean === '/nl' || clean === '/netherlands-it-training') return { type: 'hub', region: 'nl' };
  if (clean === '/eu' || clean === '/europe-it-training') return { type: 'hub', region: 'eu' };
  if (clean === '/ao' || clean === '/angola-it-training') return { type: 'hub', region: 'ao' };
  if (clean === '/sa' || clean === '/saudi-arabia-it-training') return { type: 'hub', region: 'sa' };
  if (clean === '/ng' || clean === '/nigeria-it-training') return { type: 'hub', region: 'ng' };
  if (clean === '/sg' || clean === '/singapore-it-training') return { type: 'hub', region: 'sg' };
  if (clean === '/in' || clean === '/india-it-training') return { type: 'hub', region: 'in' };
  if (clean === '/us' || clean === '/usa-it-training' || clean === '/united-states-it-training') return { type: 'hub', region: 'us' };
  if (clean === '/tz' || clean === '/tanzania-it-training') return { type: 'hub', region: 'tz' };
  if (clean === '/eg' || clean === '/egypt-it-training') return { type: 'hub', region: 'eg' };
  const prefixes: RegionCode[] = ['uk', 'eu', 'de', 'nl', 'ae', 'sa', 'za', 'ao', 'ng', 'sg', 'in', 'us', 'tz', 'eg'];
  for (const code of prefixes) {
    if (clean.startsWith(`/${code}/`) && clean.length > code.length + 2) {
      return { type: 'course', region: code };
    }
  }
  return null;
}
type ExamPrepMetaModule = typeof import('./data/examPrepMeta');
let examPrepMetaPromise: Promise<ExamPrepMetaModule> | null = null;
let examPrepMetaCache: ExamPrepMetaModule | null = null;

function loadExamPrepMeta(): Promise<ExamPrepMetaModule> {
  if (examPrepMetaCache) return Promise.resolve(examPrepMetaCache);
  if (!examPrepMetaPromise) {
    examPrepMetaPromise = import('./data/examPrepMeta').then((mod) => {
      examPrepMetaCache = mod;
      return mod;
    });
  }
  return examPrepMetaPromise;
}

function detectExamPrepPathSync(
  pathname: string
): { type: 'hub' } | { type: 'detail'; slug: string } | null {
  const clean = (pathname || '/').split('?')[0].split('#')[0].replace(/\/+$/, '').toLowerCase() || '/';
  if (clean === '/exam-prep') return { type: 'hub' };
  if (clean.startsWith('/exam-prep/')) {
    const slug = clean.slice('/exam-prep/'.length).trim();
    return slug ? { type: 'detail', slug } : { type: 'hub' };
  }
  return null;
}

import {
  parseBlogRoutePath,
} from './data/blogsData';
import { CmsData, Course, TechDomain, LeadSubmission, BlogPost, BlogSummary, ExamPrepResource } from './types';
import {
  fetchCmsData,
  fetchCourses,
  fetchLeads,
  submitLead,
  getSupabaseStatus,
  fetchBlogSummaries,
  fetchBlogDetail,
} from './services/cmsService';
import { useSEO } from './lib/useSEO';
import { buildCourseSeoMeta } from './utils/courseSeo';
import { HOME_AEO_FAQS, CORPORATE_AEO_FAQS } from './data/homeAeoData';
import { TopBanner } from './components/TopBanner';
import { ChristmasTopDecor } from './components/ChristmasTopDecor';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { StatsBar } from './components/StatsBar';
import { Footer } from './components/Footer';
import { LoadingFallback } from './components/LoadingFallback';

// Real retryable lazy loader + one-shot stale-chunk reload guard (prevents blank white screens after deploys)
function lazyRetry<T extends React.ComponentType<any>>(
  importFn: () => Promise<{ default: T }>,
  retries = 3,
  interval = 600
): React.LazyExoticComponent<T> {
  const attemptLoad = async (remaining: number): Promise<{ default: T }> => {
    try {
      const mod = await importFn();
      if (typeof window !== 'undefined') {
        try {
          window.sessionStorage.removeItem('learnify_chunk_reload_once');
        } catch {
          // ignore storage errors
        }
      }
      return mod;
    } catch (error) {
      if (remaining > 0) {
        await new Promise((resolve) => setTimeout(resolve, interval));
        return attemptLoad(remaining - 1);
      }
      // One-shot auto-reload if a stale hashed JS chunk failed after a fresh deploy
      if (typeof window !== 'undefined') {
        const msg = error instanceof Error ? error.message : String(error);
        const isChunkError =
          /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk|ChunkLoadError|text\/html/i.test(
            msg
          );
        if (isChunkError) {
          try {
            const alreadyReloaded = window.sessionStorage.getItem('learnify_chunk_reload_once') === '1';
            if (!alreadyReloaded) {
              window.sessionStorage.setItem('learnify_chunk_reload_once', '1');
              window.location.reload();
              return new Promise(() => {});
            }
          } catch {
            // fall through to ErrorBoundary
          }
        }
      }
      throw error;
    }
  };

  return lazy(() => attemptLoad(retries));
}

class ErrorBoundary extends Component<any, any> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('App view error caught by boundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full bg-[#f8fafc] min-h-[60vh] flex items-center justify-center px-4 py-20">
          <div className="bg-white border border-slate-200 rounded-2xl p-8 max-w-md text-center space-y-4 shadow-xl">
            <h2 className="text-xl font-bold text-[#152e4d]">Page Loading Notice</h2>
            <p className="text-sm text-slate-600">
              We updated our training modules with the latest 2026 curriculum. Please click below to refresh the view.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-3 rounded-xl bg-[#ea6d24] text-white text-sm font-bold cursor-pointer hover:bg-[#d55e1b] transition-colors shadow-md"
            >
              Refresh Page &amp; Continue
            </button>
          </div>
        </div>
      );
    }
    return (this as any).props.children;
  }
}

// Code Splitting / Lazy Loading with automatic retry mechanism
const HomeBelowFold = lazyRetry(() =>
  import('./components/HomeBelowFold').then((m) => ({ default: m.HomeBelowFold }))
);
const BlogsHubView = lazyRetry(() =>
  import('./components/BlogsHubView').then((m) => ({ default: m.BlogsHubView }))
);
const BlogDetailView = lazyRetry(() =>
  import('./components/BlogDetailView').then((m) => ({ default: m.BlogDetailView }))
);
const AboutView = lazyRetry(() =>
  import('./components/AboutView').then((m) => ({ default: m.AboutView }))
);
const CoursesView = lazyRetry(() =>
  import('./components/CoursesView').then((m) => ({ default: m.CoursesView }))
);
const CourseDetailView = lazyRetry(() =>
  import('./components/CourseDetailView').then((m) => ({
    default: m.CourseDetailView,
  }))
);
const CorporateTrainingView = lazyRetry(() =>
  import('./components/CorporateTrainingView').then((m) => ({
    default: m.CorporateTrainingView,
  }))
);
const CiscoTrainingView = lazyRetry(() =>
  import('./components/CiscoTrainingView').then((m) => ({
    default: m.CiscoTrainingView,
  }))
);
const VendorTrainingView = lazyRetry(() =>
  import('./components/VendorTrainingView').then((m) => ({
    default: m.VendorTrainingView,
  }))
);

const PrivacyPolicyView = lazyRetry(() =>
  import('./components/PrivacyPolicyView').then((m) => ({
    default: m.PrivacyPolicyView,
  }))
);
const TrainingFeedbackView = lazyRetry(() =>
  import('./components/TrainingFeedbackView').then((m) => ({
    default: m.TrainingFeedbackView,
  }))
);
const TrainingCertificateView = lazyRetry(() =>
  import('./components/TrainingCertificateView').then((m) => ({
    default: m.TrainingCertificateView,
  }))
);
const QuotationGeneratorView = lazyRetry(() =>
  import('./components/QuotationGeneratorView').then((m) => ({
    default: m.QuotationGeneratorView,
  }))
);
const ContactView = lazyRetry(() =>
  import('./components/ContactView').then((m) => ({ default: m.ContactView }))
);
const CountryHubView = lazyRetry(() =>
  import('./components/CountryHubView').then((m) => ({ default: m.CountryHubView }))
);
const RegionalCourseView = lazyRetry(() =>
  import('./components/RegionalCourseView').then((m) => ({ default: m.RegionalCourseView }))
);
const ExamPrepHubView = lazyRetry(() =>
  import('./components/ExamPrepHubView').then((m) => ({ default: m.ExamPrepHubView }))
);
const ExamPrepDetailView = lazyRetry(() =>
  import('./components/ExamPrepDetailView').then((m) => ({ default: m.ExamPrepDetailView }))
);
const AdvisorModal = lazyRetry(() =>
  import('./components/AdvisorModal').then((m) => ({ default: m.AdvisorModal }))
);
const CoursesModal = lazyRetry(() =>
  import('./components/CoursesModal').then((m) => ({ default: m.CoursesModal }))
);
const SearchModal = lazyRetry(() =>
  import('./components/SearchModal').then((m) => ({ default: m.SearchModal }))
);
const BackendCmsDrawer = lazyRetry(() =>
  import('./components/BackendCmsDrawer').then((m) => ({
    default: m.BackendCmsDrawer,
  }))
);
const AdminLoginModal = lazyRetry(() =>
  import('./components/AdminLoginModal').then((m) => ({
    default: m.AdminLoginModal,
  }))
);

// Start fetching the active route's lazy chunk immediately in parallel with React initialization
// to eliminate the two-step render-then-fetch waterfall on direct page visits & Google Ad clicks.
if (typeof window !== 'undefined') {
  const initPath = window.location.pathname.toLowerCase();
  const initHash = window.location.hash.toLowerCase();
  if (
    initPath === '/comptia-training' ||
    initPath === '/comptia-training/' ||
    initPath === '/microsoft-training' ||
    initPath === '/microsoft-training/' ||
    initPath === '/microsoft-azure-training' ||
    initPath === '/microsoft-azure-training/'
  ) {
    void import('./components/VendorTrainingView');
    void import('./data/coursesData');
  } else if (initPath === '/courses' || initHash === '#courses') {
    void import('./components/CoursesView');
    void import('./data/coursesData');
  } else if (initPath.startsWith('/course/') || initHash.startsWith('#course-')) {
    void import('./components/CourseDetailView');
    void import('./data/coursesData');
  } else if (initPath === '/corporate-training' || initPath === '/corporate') {
    void import('./components/CorporateTrainingView');
  } else if (initPath === '/about' || initHash === '#about') {
    void import('./components/AboutView');
  } else if (initPath === '/contact' || initHash === '#contact') {
    void import('./components/ContactView');
  } else if (initPath === '/blogs' || initPath === '/guides') {
    void import('./components/BlogsHubView');
  } else if (initPath.startsWith('/blogs/') || initPath.startsWith('/guides/')) {
    void import('./components/BlogDetailView');
  } else if (initPath === '/exam-prep') {
    void loadExamPrepMeta();
    void import('./components/ExamPrepHubView');
  } else if (initPath.startsWith('/exam-prep/')) {
    void loadExamPrepMeta();
    void import('./components/ExamPrepDetailView');
  } else if (initPath === '/' || initPath === '') {
    void import('./components/HomeBelowFold');
  } else {
    const regSync = detectRegionalPathSync(initPath);
    if (regSync) {
      void loadRegionalSeo();
      void (regSync.type === 'hub'
        ? import('./components/CountryHubView')
        : import('./components/RegionalCourseView'));
    }
  }
}

function getHydratedBlogForCurrentPath(): BlogPost | null {
  if (typeof window === 'undefined') return null;
  const initialBlog = (window as any).__INITIAL_BLOG__ as BlogPost | undefined;
  if (!initialBlog || !initialBlog.slug) return null;
  const match = parseBlogRoutePath(window.location.pathname);
  if (match && match.type === 'detail' && initialBlog.slug.toLowerCase() === match.slug.toLowerCase()) {
    return initialBlog;
  }
  return null;
}

function getHydratedBlogSummaries(): BlogSummary[] {
  if (typeof window === 'undefined') return [];
  const raw = (window as any).__INITIAL_BLOG_SUMMARIES__;
  return Array.isArray(raw) ? (raw as BlogSummary[]) : [];
}

function getHydratedExamPrepForCurrentPath(): ExamPrepResource | null {
  if (typeof window === 'undefined') return null;
  const initialPrep = (window as any).__INITIAL_EXAM_PREP__ as ExamPrepResource | undefined;
  if (!initialPrep || !initialPrep.slug) return null;
  const match = detectExamPrepPathSync(window.location.pathname);
  if (match && match.type === 'detail' && initialPrep.slug.toLowerCase() === match.slug.toLowerCase()) {
    return initialPrep;
  }
  return null;
}

export default function App() {
  const [cmsData, setCmsData] = useState<CmsData>(() => {
    if (typeof window !== 'undefined' && (window as any).__INITIAL_CMS__) {
      return { ...initialCmsData, ...(window as any).__INITIAL_CMS__ };
    }
    return initialCmsData;
  });
  const [courses, setCourses] = useState<Course[]>([]);
  const [leads, setLeads] = useState<LeadSubmission[]>([]);
  const [supabaseStatus, setSupabaseStatus] = useState({
    configured: false,
    supabaseUrl: null as string | null,
    sqlSchema: '',
  });

  // Helper to detect if current URL has authorized enterprise / Cisco parameters
  function checkIsEnterpriseUrl(): boolean {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    const catalog = params.get('catalog');
    const path = window.location.pathname.toLowerCase();
    const hash = window.location.hash.toLowerCase();
    return (
      catalog === 'enterprise' ||
      catalog === 'cisco' ||
      path === '/cisco-training' ||
      path === '/cisco-training/' ||
      path === '/cisco' ||
      path === '/cisco/' ||
      hash === '#cisco-training' ||
      hash === '#cisco'
    );
  }

  // Gated Cisco Training Authorization State
  const [isCiscoAuthorized, setIsCiscoAuthorized] = useState<boolean>(() => {
    return checkIsEnterpriseUrl();
  });

  const [activePage, setActivePage] = useState<
    | 'home'
    | 'about'
    | 'courses'
    | 'course_detail'
    | 'corporate_training'
    | 'contact'
    | 'privacy'
    | 'cisco_training'
    | 'country_hub'
    | 'regional_course'
    | 'blogs_hub'
    | 'blog_detail'
    | 'exam_prep_hub'
    | 'exam_prep_detail'
    | 'comptia_training'
    | 'microsoft_training'
    | 'training_feedback'
    | 'training_certificate'
    | 'quotation_generator'
  >(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.toLowerCase();
      const hash = window.location.hash.toLowerCase();
      const params = new URLSearchParams(window.location.search);
      const catalog = params.get('catalog');

      const examPrepMatch = detectExamPrepPathSync(path);
      if (examPrepMatch) {
        return examPrepMatch.type === 'hub' ? 'exam_prep_hub' : 'exam_prep_detail';
      }

      const blogMatch = parseBlogRoutePath(path);
      if (blogMatch) {
        return blogMatch.type === 'hub' ? 'blogs_hub' : 'blog_detail';
      }

      const regionalMatch = detectRegionalPathSync(path);
      if (regionalMatch) {
        return regionalMatch.type === 'hub' ? 'country_hub' : 'regional_course';
      }

      if (path.startsWith('/course/') || hash.startsWith('#course-')) {
        return 'course_detail';
      }
      if (
        catalog === 'enterprise' ||
        catalog === 'cisco' ||
        path === '/cisco-training' ||
        path === '/cisco-training/' ||
        path === '/cisco' ||
        path === '/cisco/' ||
        hash === '#cisco-training' ||
        hash === '#cisco'
      ) {
        return 'cisco_training';
      }
      if (path === '/comptia-training' || path === '/comptia-training/') {
        return 'comptia_training';
      }
      if (
        path === '/microsoft-training' ||
        path === '/microsoft-training/' ||
        path === '/microsoft-azure-training' ||
        path === '/microsoft-azure-training/'
      ) {
        return 'microsoft_training';
      }
      if (path === '/courses' || hash === '#courses') {
        return 'courses';
      }
      if (path === '/about' || hash === '#about') {
        return 'about';
      }
      if (path === '/corporate-training' || hash === '#corporate-training' || path === '/corporate' || hash === '#corporate') {
        return 'corporate_training';
      }
      if (path === '/contact' || hash === '#contact') {
        return 'contact';
      }
      if (path === '/training-feedback' || path === '/training-feedback/' || path === '/feedback' || path === '/feedback/') {
        return 'training_feedback';
      }
      if (
        path === '/training-certificate' ||
        path === '/training-certificate/' ||
        path === '/certificate-generator' ||
        path === '/certificate-generator/' ||
        path === '/certificate' ||
        path === '/certificate/'
      ) {
        return 'training_certificate';
      }
      if (
        path === '/quotation-generator' ||
        path === '/quotation-generator/' ||
        path === '/quotation' ||
        path === '/quotation/' ||
        path === '/quote-generator' ||
        path === '/quote-generator/'
      ) {
        return 'quotation_generator';
      }
      if (path === '/privacy' || hash === '#privacy') {
        return 'privacy';
      }
    }
    return 'home';
  });

  const [regionalSeoMod, setRegionalSeoMod] = useState<RegionalSeoModule | null>(
    () => regionalSeoModuleCache
  );

  const [regionalRegion, setRegionalRegion] = useState<RegionCode>(() => {
    if (typeof window !== 'undefined') {
      const match = detectRegionalPathSync(window.location.pathname);
      if (match) return match.region;
    }
    return 'ae';
  });

  const [selectedRegionalCourse, setSelectedRegionalCourse] = useState<ResolvedRegionalCoursePage | null>(
    null
  );

  const [examPrepMetaMod, setExamPrepMetaMod] = useState<ExamPrepMetaModule | null>(
    () => examPrepMetaCache
  );

  const [selectedExamPrep, setSelectedExamPrep] = useState<ExamPrepResource | null>(() => {
    if (typeof window === 'undefined') return null;
    const hydrated = getHydratedExamPrepForCurrentPath();
    if (hydrated) return hydrated;
    if (examPrepMetaCache) {
      const match = detectExamPrepPathSync(window.location.pathname);
      if (match && match.type === 'detail') {
        return examPrepMetaCache.getExamPrepMetaBySlug(match.slug);
      }
    }
    return null;
  });

  const [selectedBlog, setSelectedBlog] = useState<BlogPost | null>(() =>
    getHydratedBlogForCurrentPath()
  );
  const [blogSummaries, setBlogSummaries] = useState<BlogSummary[]>(() =>
    getHydratedBlogSummaries()
  );
  const [isLoadingBlogs, setIsLoadingBlogs] = useState<boolean>(
    () => getHydratedBlogSummaries().length === 0
  );
  const [isLoadingBlogDetail, setIsLoadingBlogDetail] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const match = parseBlogRoutePath(window.location.pathname);
    return Boolean(match && match.type === 'detail' && !getHydratedBlogForCurrentPath());
  });

  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);

  const [activeNavId, setActiveNavId] = useState(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.toLowerCase();
      const hash = window.location.hash.toLowerCase();
      const params = new URLSearchParams(window.location.search);
      const catalog = params.get('catalog');

      if (path.startsWith('/course/') || hash.startsWith('#course-')) {
        return 'nav-courses';
      }
      if (
        catalog === 'enterprise' ||
        catalog === 'cisco' ||
        path === '/cisco-training' ||
        path === '/cisco-training/' ||
        path === '/cisco' ||
        path === '/cisco/' ||
        hash === '#cisco-training' ||
        hash === '#cisco'
      ) {
        return 'nav-cisco';
      }
      if (detectExamPrepPathSync(path)) {
        return 'nav-exam-prep';
      }
      if (parseBlogRoutePath(path)) {
        return 'nav-blogs';
      }
      if (
        path === '/comptia-training' ||
        path === '/comptia-training/' ||
        path === '/microsoft-training' ||
        path === '/microsoft-training/' ||
        path === '/microsoft-azure-training' ||
        path === '/microsoft-azure-training/' ||
        path === '/courses' ||
        hash === '#courses'
      ) {
        return 'nav-courses';
      }
      if (path === '/about' || hash === '#about') {
        return 'nav-about';
      }
      if (path === '/corporate-training' || hash === '#corporate-training' || path === '/corporate' || hash === '#corporate') {
        return 'nav-corp-training';
      }
      if (path === '/contact' || hash === '#contact') {
        return 'nav-contact';
      }
    }
    return 'nav-home';
  });
  const [isAdvisorModalOpen, setIsAdvisorModalOpen] = useState(false);
  const [advisorInquiryType, setAdvisorInquiryType] = useState<
    'advisor' | 'corporate_quote' | 'demo' | 'course_info'
  >('advisor');
  const [selectedDomainForAdvisor, setSelectedDomainForAdvisor] = useState('General');
  const [selectedFormatForAdvisor, setSelectedFormatForAdvisor] = useState<string | undefined>(undefined);

  const [isCoursesModalOpen, setIsCoursesModalOpen] = useState(false);
  const [filterDomainForCourses, setFilterDomainForCourses] = useState('all');

  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [isCmsDrawerOpen, setIsCmsDrawerOpen] = useState(false);
  const [cmsDrawerInitialTab, setCmsDrawerInitialTab] = useState<'visual' | 'blogs'>('visual');
  const [isAdminLoginModalOpen, setIsAdminLoginModalOpen] = useState(false);
  const [selectedTrainingImage, setSelectedTrainingImage] = useState<{
    url: string;
    title: string;
    subtitle: string;
    description: string;
    region: string;
  } | null>(null);

  // Filter courses based on Cisco authorization status
  const displayedCourses = React.useMemo(() => {
    if (isCiscoAuthorized) {
      return courses;
    }
    return courses.filter((c) => {
      const vendor = (c.certificationVendor || '').toLowerCase();
      const domain = (c.domain || '').toLowerCase();
      const id = (c.id || '').toLowerCase();
      const title = (c.title || '').toLowerCase();
      const tags = Array.isArray(c.tags) ? c.tags.map((t) => String(t).toLowerCase()) : [];

      return (
        vendor !== 'cisco' &&
        !vendor.includes('cisco') &&
        domain !== 'cisco networking' &&
        !domain.includes('cisco') &&
        !id.startsWith('course-cisco') &&
        !title.includes('cisco') &&
        !tags.includes('cisco')
      );
    });
  }, [courses, isCiscoAuthorized]);

  // Filter technology domains based on Cisco authorization status
  const displayedDomains = React.useMemo(() => {
    const rawDomains = cmsData.techDomainsSection.domains || [];
    if (isCiscoAuthorized) {
      return rawDomains;
    }
    const withoutCisco = rawDomains.filter(
      (d) =>
        d.id !== 'domain-cisco' &&
        !d.name.toLowerCase().includes('cisco') &&
        d.iconName !== 'cisco'
    );
    // Maintain visually balanced 6-tile grid layout
    if (withoutCisco.length === 5) {
      return [
        ...withoutCisco,
        {
          id: 'domain-it-infrastructure',
          name: 'IT Infrastructure & Linux',
          description: 'Enterprise systems administration, Linux server operations, IT support, and systems engineering.',
          tags: 'CompTIA A+, Linux, Systems Admin',
          iconName: 'database',
          href: '#courses',
        },
      ];
    }
    return withoutCisco;
  }, [cmsData.techDomainsSection.domains, isCiscoAuthorized]);

  // Filter navigation links based on Cisco authorization status & ensure Blogs link is always present
  const displayedNavLinks = React.useMemo(() => {
    const rawLinks = cmsData.navigation?.links || [];
    let filteredLinks = isCiscoAuthorized
      ? rawLinks
      : rawLinks.filter(
          (l) =>
            l.id !== 'nav-cisco' &&
            !l.label.toLowerCase().includes('cisco') &&
            l.href !== '#cisco-training' &&
            l.href !== '#cisco'
        );

    const hasBlogs = filteredLinks.some(
      (l) =>
        l.id === 'nav-blogs' ||
        l.href === '#blogs' ||
        l.href === '/blogs' ||
        l.label.toLowerCase() === 'blogs'
    );
    if (!hasBlogs) {
      const coursesIdx = filteredLinks.findIndex(
        (l) => l.id === 'nav-courses' || l.label.toLowerCase() === 'courses'
      );
      const blogsLink = { id: 'nav-blogs', label: 'Blogs', href: '#blogs' };
      const withBlogs = [...filteredLinks];
      if (coursesIdx >= 0) {
        withBlogs.splice(coursesIdx + 1, 0, blogsLink);
      } else {
        withBlogs.push(blogsLink);
      }
      filteredLinks = withBlogs;
    }

    const hasExamPrep = filteredLinks.some(
      (l) =>
        l.id === 'nav-exam-prep' ||
        l.href === '/exam-prep' ||
        l.href === '#exam-prep' ||
        l.label.toLowerCase() === 'exam prep'
    );
    if (!hasExamPrep) {
      const blogsIdx = filteredLinks.findIndex(
        (l) => l.id === 'nav-blogs' || l.label.toLowerCase() === 'blogs'
      );
      const examPrepLink = { id: 'nav-exam-prep', label: 'Exam Prep', href: '/exam-prep' };
      const withExamPrep = [...filteredLinks];
      if (blogsIdx >= 0) {
        withExamPrep.splice(blogsIdx + 1, 0, examPrepLink);
      } else {
        withExamPrep.push(examPrepLink);
      }
      filteredLinks = withExamPrep;
    }

    if (isCiscoAuthorized) {
      const hasCisco = filteredLinks.some(
        (l) => l.id === 'nav-cisco' || l.label.toLowerCase().includes('cisco')
      );
      if (!hasCisco) {
        const blogsIdx = filteredLinks.findIndex(
          (l) => l.id === 'nav-blogs' || l.label.toLowerCase() === 'blogs'
        );
        const coursesIdx = filteredLinks.findIndex(
          (l) => l.id === 'nav-courses' || l.label.toLowerCase() === 'courses'
        );
        const insertAfter = blogsIdx >= 0 ? blogsIdx : coursesIdx;
        const ciscoLink = { id: 'nav-cisco', label: 'Cisco Training', href: '#cisco-training' };
        if (insertAfter >= 0) {
          const updated = [...filteredLinks];
          updated.splice(insertAfter + 1, 0, ciscoLink);
          return updated;
        }
        return [...filteredLinks, ciscoLink];
      }
    }

    return filteredLinks;
  }, [cmsData.navigation?.links, isCiscoAuthorized]);

  // Dynamic SEO Configuration for Top Google Ranking across every section & course
  const isAdminAuthenticated = localStorage.getItem('learnify_admin_authenticated') === 'true';

  const seoConfig = React.useMemo(() => {
    switch (activePage) {
      case 'about':
        return {
          title: 'About Learnify Solutions | Global Authorized IT Training Academy',
          description:
            'Discover Learnify Solutions’ mission, live instructor-led labs, 98.4% pass rate, and authorized IT training frameworks empowering enterprise tech teams across Africa, UK, Europe, UAE & globally.',
          keywords: 'about Learnify Solutions, enterprise IT training, corporate IT certification, global IT academy',
          canonicalUrl: 'https://www.learnify-solutions.com/about',
          ogUrl: 'https://www.learnify-solutions.com/about',
          jsonLd: {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'AboutPage',
                '@id': 'https://www.learnify-solutions.com/about#about',
                'name': 'About Learnify Solutions',
                'url': 'https://www.learnify-solutions.com/about',
                'mainEntity': { '@id': 'https://www.learnify-solutions.com/#organization' },
                'speakable': {
                  '@type': 'SpeakableSpecification',
                  'cssSelector': ['h1', 'p:first-of-type'],
                },
              },
              {
                '@type': 'BreadcrumbList',
                'itemListElement': [
                  { '@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': 'https://www.learnify-solutions.com/' },
                  { '@type': 'ListItem', 'position': 2, 'name': 'About', 'item': 'https://www.learnify-solutions.com/about' }
                ]
              },
            ]
          }
        };
      case 'cisco_training':
        return {
          title: 'Cisco Authorized Certification Training (CCNA 200-301, CCNP ENCOR, SD-WAN, DevNet) | Learnify',
          description:
            'Authorized Cisco training partner: CCNA 200-301, CCNP Enterprise ENCOR 350-401, ENARSI 300-410, Security SCOR 350-701, SD-WAN & DevNet with guided lab walkthroughs and corporate PO cohorts.',
          keywords: 'Cisco certification training, CCNA 200-301 course, CCNP ENCOR 350-401 bootcamp, ENARSI 300-410, Cisco SD-WAN 300-415, CCNP Security SCOR 350-701, Cisco DevNet training, CCNA training UAE UK South Africa',
          canonicalUrl: 'https://www.learnify-solutions.com/cisco-training',
          ogUrl: 'https://www.learnify-solutions.com/cisco-training',
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            'itemListElement': [
              { '@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': 'https://www.learnify-solutions.com/' },
              { '@type': 'ListItem', 'position': 2, 'name': 'Cisco Training', 'item': 'https://www.learnify-solutions.com/cisco-training' }
            ]
          }
        };
      case 'comptia_training':
        return {
          title: 'CompTIA Authorized Training: Security+ & Net+ | Learnify',
          description:
            'Official CompTIA Partner live bootcamps for Security+ (SY0-701), Network+ (N10-009), A+, PenTest+ & Cloud+. Guided labs & POs. Get syllabus & quote.',
          keywords:
            'CompTIA authorized training partner, CompTIA Security+ SY0-701 training, CompTIA Network+ N10-009 course, CompTIA A+ certification bootcamp, CompTIA PenTest+ Cloud+ Linux+, Kenya Tanzania Ghana Nigeria South Africa CompTIA training, live CompTIA online training',
          canonicalUrl: 'https://www.learnify-solutions.com/comptia-training',
          ogUrl: 'https://www.learnify-solutions.com/comptia-training',
          ogImage: 'https://www.learnify-solutions.com/images/comptia_security_soc_1787771516564.webp',
          jsonLd: {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'CollectionPage',
                '@id': 'https://www.learnify-solutions.com/comptia-training#collection',
                'name': 'CompTIA Authorized Certification Training Catalog',
                'description':
                  'Official CompTIA Authorized Training Partner delivering live instructor-led bootcamps for Security+ (SY0-701), Network+ (N10-009), A+, PenTest+, Cloud+ & Linux+. Guided hands-on labs, 365-day replays & corporate POs across Africa & globally.',
                'url': 'https://www.learnify-solutions.com/comptia-training',
                'about': {
                  '@type': 'EducationalOccupationalProgram',
                  'name': 'CompTIA Official Certification Bootcamps',
                  'educationalProgramMode': ['online', 'offline', 'onsite', 'blended'],
                  'provider': {
                    '@type': 'EducationalOrganization',
                    '@id': 'https://www.learnify-solutions.com/#organization',
                    'name': 'Learnify Solutions',
                    'url': 'https://www.learnify-solutions.com'
                  }
                },
                'speakable': {
                  '@type': 'SpeakableSpecification',
                  'cssSelector': ['h1', '#vendor-comparison-matrix']
                }
              },
              {
                '@type': 'BreadcrumbList',
                '@id': 'https://www.learnify-solutions.com/comptia-training#breadcrumb',
                'itemListElement': [
                  { '@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': 'https://www.learnify-solutions.com/' },
                  { '@type': 'ListItem', 'position': 2, 'name': 'CompTIA Training', 'item': 'https://www.learnify-solutions.com/comptia-training' }
                ]
              },
              {
                '@type': 'FAQPage',
                '@id': 'https://www.learnify-solutions.com/comptia-training#faq',
                'mainEntity': [
                  {
                    '@type': 'Question',
                    'name': 'Which CompTIA certification should I enroll in first?',
                    'acceptedAnswer': {
                      '@type': 'Answer',
                      'text': 'If you are targeting cybersecurity or SOC roles and know basic networking, start with CompTIA Security+ (SY0-701). If you are building IT support or networking foundations from scratch, start with CompTIA A+ or Network+ (N10-009).'
                    }
                  },
                  {
                    '@type': 'Question',
                    'name': 'Which training delivery formats do you offer — Online, Offline, Onsite, or FMAT?',
                    'acceptedAnswer': {
                      '@type': 'Answer',
                      'text': 'Every class is live instructor-led (never pre-recorded playlists). You can enroll in Online Training, Offline classroom sessions, Onsite Training at your premises, Fly-Me-a-Trainer (FMAT) worldwide for larger groups, 1-on-1 Training, or private Corporate Bootcamps—with 365-day HD recordings.'
                    }
                  },
                  {
                    '@type': 'Question',
                    'name': 'What class timings and payment options are supported across Africa and globally?',
                    'acceptedAnswer': {
                      '@type': 'Answer',
                      'text': 'We run weekday evening, weekend, and 1-on-1 flexible schedules synchronized cleanly across EAT, WAT, GMT, SAST, GST, and EST. Individuals can pay in USD with flexible options, and organizations can request formal USD corporate Purchase Orders.'
                    }
                  },
                  {
                    '@type': 'Question',
                    'name': 'Do I need a high-spec computer to attend CompTIA hands-on labs?',
                    'acceptedAnswer': {
                      '@type': 'Answer',
                      'text': 'No. Any standard Windows, macOS, or Linux laptop with Chrome or Edge and stable internet works for our guided lab walkthroughs.'
                    }
                  }
                ]
              }
            ]
          }
        };
      case 'microsoft_training':
        return {
          title: 'Microsoft Training: Azure, Power BI & AI-102 | Learnify',
          description:
            'Official Microsoft Partner live bootcamps for Azure AZ-104, Power BI PL-300, AI-102, SC-900 & Copilot Studio. Hands-on labs & POs. Request batch quote.',
          keywords:
            'Microsoft authorized training partner, Microsoft Azure AZ-104 training, Power BI PL-300 certification course, Azure AI-102 bootcamp, Microsoft 365 Copilot MS-4018, SC-900 DP-900 live online training, Kenya Tanzania Ghana Nigeria Microsoft training',
          canonicalUrl: 'https://www.learnify-solutions.com/microsoft-training',
          ogUrl: 'https://www.learnify-solutions.com/microsoft-training',
          ogImage: 'https://www.learnify-solutions.com/images/azure_cloud_infra_1787771504293.webp',
          jsonLd: {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'CollectionPage',
                '@id': 'https://www.learnify-solutions.com/microsoft-training#collection',
                'name': 'Microsoft Authorized Certification Training Catalog',
                'description':
                  'Official Microsoft Authorized Training Partner delivering live instructor-led bootcamps for Azure Administrator (AZ-104), Power BI Data Analyst (PL-300), Azure AI (AI-102), SC-900 & M365 Copilot (MS-4018) across Africa & globally.',
                'url': 'https://www.learnify-solutions.com/microsoft-training',
                'about': {
                  '@type': 'EducationalOccupationalProgram',
                  'name': 'Microsoft Role-Based Certification Bootcamps',
                  'educationalProgramMode': ['online', 'offline', 'onsite', 'blended'],
                  'provider': {
                    '@type': 'EducationalOrganization',
                    '@id': 'https://www.learnify-solutions.com/#organization',
                    'name': 'Learnify Solutions',
                    'url': 'https://www.learnify-solutions.com'
                  }
                },
                'speakable': {
                  '@type': 'SpeakableSpecification',
                  'cssSelector': ['h1', '#vendor-comparison-matrix']
                }
              },
              {
                '@type': 'BreadcrumbList',
                '@id': 'https://www.learnify-solutions.com/microsoft-training#breadcrumb',
                'itemListElement': [
                  { '@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': 'https://www.learnify-solutions.com/' },
                  { '@type': 'ListItem', 'position': 2, 'name': 'Microsoft Training', 'item': 'https://www.learnify-solutions.com/microsoft-training' }
                ]
              },
              {
                '@type': 'FAQPage',
                '@id': 'https://www.learnify-solutions.com/microsoft-training#faq',
                'mainEntity': [
                  {
                    '@type': 'Question',
                    'name': 'Which Microsoft course should I pick: AZ-104, PL-300, or AI-102?',
                    'acceptedAnswer': {
                      '@type': 'Answer',
                      'text': 'Choose Azure Administrator (AZ-104) for cloud infrastructure, networking, and DevOps careers; Power BI (PL-300) for finance, BI reporting, and data analytics roles; or Azure AI Engineer (AI-102) for building generative AI and RAG solutions.'
                    }
                  },
                  {
                    '@type': 'Question',
                    'name': 'Are Microsoft Power BI (PL-300) and Azure courses suitable for corporate teams?',
                    'acceptedAnswer': {
                      '@type': 'Answer',
                      'text': 'Yes. Banks, telecoms, energy, and consulting firms frequently book private 5+ seat batches for PL-300, AZ-104, and Copilot (MS-4018) with formal USD corporate Purchase Orders.'
                    }
                  },
                  {
                    '@type': 'Question',
                    'name': 'Can beginners without coding background join Microsoft Fundamentals or Power BI?',
                    'acceptedAnswer': {
                      '@type': 'Answer',
                      'text': 'Yes. DP-900, PL-900, SC-900, MS-900, and Power BI (PL-300) require zero prior software development background and start from clean core principles.'
                    }
                  },
                  {
                    '@type': 'Question',
                    'name': 'Are live classes recorded in case I miss a session?',
                    'acceptedAnswer': {
                      '@type': 'Answer',
                      'text': 'Yes. Every live session is recorded in HD and shared with enrolled participants for 365 days.'
                    }
                  }
                ]
              }
            ]
          }
        };
      case 'courses':
        return {
          title: '50+ Live IT & Cloud Certification Courses (2026) | Learnify',
          description: isCiscoAuthorized
            ? 'Browse 50+ live courses in Microsoft Azure, Power BI PL-300, Cisco CCNA/CCNP, CompTIA Security+ SY0-701, AWS SAA-C03 & Kubernetes CKA. Request quote.'
            : 'Browse 50+ live IT certification courses in CompTIA SY0-701, Azure AZ-104, Power BI PL-300, Copilot Studio, AWS SAA-C03 & CKA. Get syllabus & quote.',
          keywords: isCiscoAuthorized
            ? 'IT courses catalog, CompTIA Security+ SY0-701, CompTIA A+ 220-1201 220-1202, CompTIA ITF+ FC0-U61, CompTIA Network+ N10-009, Microsoft Azure AZ-104 AZ-900 AZ-305 AI-102, DP-900, PL-900, PL-300, SC-900, MS-4018 Copilot Studio, Cisco CCNA 200-301, AWS SAA-C03, Kubernetes CKA, UK Europe UAE South Africa IT training'
            : 'IT courses catalog, CompTIA Security+ SY0-701, CompTIA A+ 220-1201 220-1202, CompTIA ITF+ FC0-U61, CompTIA Network+ N10-009, Microsoft Azure AZ-104 AZ-900 AZ-305 AI-102, DP-900, PL-900, PL-300, SC-900, MS-4018 Copilot Studio, AWS SAA-C03, Kubernetes CKA, UK Europe UAE South Africa IT training',
          canonicalUrl: 'https://www.learnify-solutions.com/courses',
          ogUrl: 'https://www.learnify-solutions.com/courses',
          hreflangAlternates: regionalSeoMod ? regionalSeoMod.getHubHreflangAlternates() : undefined,
          jsonLd: {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'CollectionPage',
                '@id': 'https://www.learnify-solutions.com/courses#collection',
                'name': 'Authorized IT & Cloud Certification Courses Catalog',
                'url': 'https://www.learnify-solutions.com/courses',
                'speakable': {
                  '@type': 'SpeakableSpecification',
                  'cssSelector': ['h1', 'p:first-of-type'],
                },
              },
              {
                '@type': 'BreadcrumbList',
                'itemListElement': [
                  { '@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': 'https://www.learnify-solutions.com/' },
                  { '@type': 'ListItem', 'position': 2, 'name': 'Courses', 'item': 'https://www.learnify-solutions.com/courses' },
                ],
              },
            ],
          },
        };
      case 'country_hub': {
        if (!regionalSeoMod) {
          const fallbackCanonical = `https://www.learnify-solutions.com/${regionalRegion}`;
          return {
            title: 'Regional IT Certification Training | Learnify Solutions',
            description:
              'Authorized CompTIA, Microsoft Azure, AWS & Kubernetes live certification bootcamps across UK, Europe (EU), Germany, Netherlands, UAE and South Africa.',
            canonicalUrl: fallbackCanonical,
            ogUrl: fallbackCanonical,
          };
        }
        const region = regionalSeoMod.REGION_CONFIGS[regionalRegion];
        const hubPages = regionalSeoMod.getRegionalCoursePages(regionalRegion);
        return {
          title: region.hubTitle,
          description: region.hubDescription,
          keywords: region.hubKeywords,
          canonicalUrl: `https://www.learnify-solutions.com${region.hubPath}`,
          ogUrl: `https://www.learnify-solutions.com${region.hubPath}`,
          hreflangAlternates: regionalSeoMod.getHubHreflangAlternates(),
          jsonLd: {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'CollectionPage',
                '@id': `https://www.learnify-solutions.com${region.hubPath}#collection`,
                'name': `CompTIA, Microsoft & AWS Certification Training in ${region.countryName}`,
                'description': region.hubDescription,
                'url': `https://www.learnify-solutions.com${region.hubPath}`,
                'about': {
                  '@type': 'EducationalOrganization',
                  '@id': 'https://www.learnify-solutions.com/#organization',
                  'name': 'Learnify Solutions',
                  'url': 'https://www.learnify-solutions.com',
                },
                'spatialCoverage': [
                  { '@type': 'Country', 'name': region.countryName },
                  ...region.cities.map((c) => ({ '@type': 'City', 'name': c })),
                ],
                'speakable': {
                  '@type': 'SpeakableSpecification',
                  'cssSelector': ['h1', '#regional-aeo-summary'],
                },
                'mainEntity': {
                  '@type': 'ItemList',
                  '@id': `https://www.learnify-solutions.com${region.hubPath}#course-list`,
                  'name': `CompTIA, Microsoft & AWS Certification Training in ${region.countryName}`,
                  'numberOfItems': hubPages.length,
                  'itemListElement': hubPages.map((p, idx) => ({
                    '@type': 'ListItem',
                    'position': idx + 1,
                    'name': p.h1Title,
                    'url': p.canonicalUrl,
                  })),
                },
              },
              {
                '@type': 'BreadcrumbList',
                'itemListElement': [
                  { '@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': 'https://www.learnify-solutions.com/' },
                  {
                    '@type': 'ListItem',
                    'position': 2,
                    'name': `${region.shortName} IT Training`,
                    'item': `https://www.learnify-solutions.com${region.hubPath}`,
                  },
                ],
              },
              {
                '@type': 'FAQPage',
                'mainEntity': region.hubFaqs.map((f) => ({
                  '@type': 'Question',
                  'name': f.q,
                  'acceptedAnswer': { '@type': 'Answer', 'text': f.a },
                })),
              },
            ],
          },
        };
      }
      case 'exam_prep_hub': {
        return {
          title: 'Free IT Certification Practice Tests & Tools | Learnify',
          description:
            'Free practice exams, CLI cheat sheets, interview Q&As & 2026 fee calculator for CompTIA SY0-701, Azure AZ-104, AWS SAA-C03 & Power BI PL-300. Start now.',
          keywords:
            'CompTIA Security+ SY0-701 practice questions, Azure AZ-104 mock test, AWS SAA-C03 sample questions, Network+ port numbers cheat sheet, kubectl commands cheat sheet, IT certification salary calculator 2026',
          canonicalUrl: 'https://www.learnify-solutions.com/exam-prep',
          ogUrl: 'https://www.learnify-solutions.com/exam-prep',
          jsonLd: {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'CollectionPage',
                '@id': 'https://www.learnify-solutions.com/exam-prep#collection',
                'name': 'Learnify IT Certification Exam Prep Hub',
                'mainEntity': {
                  '@type': 'ItemList',
                  'numberOfItems': (examPrepMetaMod?.EXAM_PREP_META || []).length,
                  'itemListElement': (examPrepMetaMod?.EXAM_PREP_META || []).map((item, idx) => ({
                    '@type': 'ListItem',
                    'position': idx + 1,
                    'name': item.title,
                    'url': `https://www.learnify-solutions.com/exam-prep/${item.slug}`,
                  })),
                },
              },
              {
                '@type': 'BreadcrumbList',
                'itemListElement': [
                  { '@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': 'https://www.learnify-solutions.com/' },
                  { '@type': 'ListItem', 'position': 2, 'name': 'Exam Prep', 'item': 'https://www.learnify-solutions.com/exam-prep' },
                ],
              },
            ],
          },
        };
      }
      case 'exam_prep_detail': {
        if (!selectedExamPrep) {
          return {
            title: 'IT Certification Exam Prep & Practice Tests | Learnify Solutions',
            description:
              'Interactive IT certification mock exams, cheat sheets, interview Q&A banks, and regional exam fee calculators.',
            canonicalUrl: 'https://www.learnify-solutions.com/exam-prep',
            ogUrl: 'https://www.learnify-solutions.com/exam-prep',
          };
        }
        const canonical = `https://www.learnify-solutions.com/exam-prep/${selectedExamPrep.slug}`;
        const previewQuestionEntities =
          selectedExamPrep.type === 'practice_test' &&
          Array.isArray(selectedExamPrep.questions) &&
          selectedExamPrep.questions.length > 0
            ? selectedExamPrep.questions
                .slice(0, selectedExamPrep.openPreviewCount || 2)
                .map((q) => ({
                  '@type': 'Question',
                  'name': q.prompt,
                  'text': q.prompt,
                  'eduQuestionType': 'Multiple choice',
                  'suggestedAnswer': {
                    '@type': 'Answer',
                    'text': q.options[q.correctIndex] || '',
                  },
                  'acceptedAnswer': {
                    '@type': 'Answer',
                    'text': q.options[q.correctIndex] || '',
                  },
                }))
            : undefined;
        const primaryEntity =
          selectedExamPrep.type === 'practice_test'
            ? {
                '@type': 'Quiz',
                '@id': `${canonical}#quiz`,
                'name': selectedExamPrep.title,
                'description': selectedExamPrep.seoDescription,
                'educationalAlignment': {
                  '@type': 'AlignmentObject',
                  'alignmentType': 'assesses',
                  'targetName': selectedExamPrep.examCode,
                },
                ...(previewQuestionEntities ? { 'hasPart': previewQuestionEntities } : {}),
                'provider': {
                  '@type': 'EducationalOrganization',
                  'name': 'Learnify Solutions',
                  'url': 'https://www.learnify-solutions.com',
                },
              }
            : selectedExamPrep.type === 'cost_calculator' || selectedExamPrep.type === 'subnet_calculator'
            ? {
                '@type': 'WebApplication',
                '@id': `${canonical}#webapp`,
                'name': selectedExamPrep.title,
                'description': selectedExamPrep.seoDescription,
                'applicationCategory': 'EducationalApplication',
                'operatingSystem': 'Web',
                'url': canonical,
                'provider': {
                  '@type': 'EducationalOrganization',
                  'name': 'Learnify Solutions',
                  'url': 'https://www.learnify-solutions.com',
                },
              }
            : {
                '@type': 'TechArticle',
                '@id': `${canonical}#article`,
                'headline': selectedExamPrep.title,
                'description': selectedExamPrep.seoDescription,
                'datePublished': selectedExamPrep.publishedIso || '2026-11-22',
                'dateModified': selectedExamPrep.publishedIso || '2026-11-22',
                'inLanguage': 'en',
                'author': {
                  '@type': 'Organization',
                  'name': 'Learnify Solutions',
                  'url': 'https://www.learnify-solutions.com',
                },
                'publisher': {
                  '@type': 'EducationalOrganization',
                  'name': 'Learnify Solutions',
                  'url': 'https://www.learnify-solutions.com',
                },
                'mainEntityOfPage': canonical,
              };

        const graphNodes: Record<string, any>[] = [
          primaryEntity,
          {
            '@type': 'BreadcrumbList',
            'itemListElement': [
              { '@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': 'https://www.learnify-solutions.com/' },
              { '@type': 'ListItem', 'position': 2, 'name': 'Exam Prep', 'item': 'https://www.learnify-solutions.com/exam-prep' },
              { '@type': 'ListItem', 'position': 3, 'name': selectedExamPrep.shortTitle, 'item': canonical },
            ],
          },
        ];
        if (selectedExamPrep.faqs && selectedExamPrep.faqs.length > 0) {
          graphNodes.push({
            '@type': 'FAQPage',
            'mainEntity': selectedExamPrep.faqs.map((f) => ({
              '@type': 'Question',
              'name': f.q,
              'acceptedAnswer': { '@type': 'Answer', 'text': f.a },
            })),
          });
        }
        return {
          title: selectedExamPrep.seoTitle,
          description: selectedExamPrep.seoDescription,
          keywords: selectedExamPrep.seoKeywords,
          canonicalUrl: canonical,
          ogUrl: canonical,
          jsonLd: {
            '@context': 'https://schema.org',
            '@graph': graphNodes,
          },
        };
      }
      case 'blogs_hub': {
        return {
          title: 'IT Certification Costs, Guides & Roadmaps 2026 | Learnify',
          description:
            'Compare 2026 certification exam costs, Azure vs AWS career guides, CompTIA Security+ roadmaps & regional Pearson VUE exam centers. Read guides & quote.',
          keywords:
            'Learnify blogs, Azure AZ-104 vs AWS SAA-C03, CompTIA Security+ SY0-701 roadmap, Power BI PL-300 guide, IT certification cost, Pearson VUE exam centers',
          canonicalUrl: 'https://www.learnify-solutions.com/blogs',
          ogUrl: 'https://www.learnify-solutions.com/blogs',
          jsonLd: {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'CollectionPage',
                '@id': 'https://www.learnify-solutions.com/blogs#collection',
                'name': 'Learnify Solutions IT Certification Blogs & Architecture Guides',
                'mainEntity': {
                  '@type': 'ItemList',
                  'numberOfItems': blogSummaries.length,
                  'itemListElement': blogSummaries.map((g, idx) => ({
                    '@type': 'ListItem',
                    'position': idx + 1,
                    'name': g.title,
                    'url': `https://www.learnify-solutions.com/blogs/${g.slug}`,
                  })),
                },
              },
              {
                '@type': 'BreadcrumbList',
                'itemListElement': [
                  { '@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': 'https://www.learnify-solutions.com/' },
                  { '@type': 'ListItem', 'position': 2, 'name': 'Blogs', 'item': 'https://www.learnify-solutions.com/blogs' },
                ],
              },
            ],
          },
        };
      }
      case 'blog_detail': {
        if (!selectedBlog) {
          const fallbackMatch =
            typeof window !== 'undefined' ? parseBlogRoutePath(window.location.pathname) : null;
          const fallbackSlug = fallbackMatch && fallbackMatch.type === 'detail' ? fallbackMatch.slug : '';
          const fallbackCanonical = fallbackSlug
            ? `https://www.learnify-solutions.com/blogs/${fallbackSlug}`
            : 'https://www.learnify-solutions.com/blogs';
          return {
            title: 'IT Certification Blogs & Roadmaps | Learnify Solutions',
            description: 'Cloud architecture comparisons, cybersecurity preparation guides, and exam insights from Learnify Solutions.',
            canonicalUrl: fallbackCanonical,
            ogUrl: fallbackCanonical,
          };
        }
        const canonical = `https://www.learnify-solutions.com/blogs/${selectedBlog.slug}`;
        const blogImageUrl = selectedBlog.coverImage
          ? selectedBlog.coverImage.startsWith('http')
            ? selectedBlog.coverImage
            : `https://www.learnify-solutions.com${selectedBlog.coverImage}`
          : 'https://www.learnify-solutions.com/hero.webp';
        const graphNodes: Record<string, any>[] = [
          {
            '@type': 'BlogPosting',
            '@id': `${canonical}#blogposting`,
            'headline': selectedBlog.title,
            'description': selectedBlog.seoDescription,
            'image': blogImageUrl,
            'datePublished': selectedBlog.publishedIso || '2026-11-17',
            'dateModified': selectedBlog.publishedIso || '2026-11-17',
            'inLanguage': 'en',
            'author': {
              '@type': 'Organization',
              'name': 'Learnify Solutions',
              'url': 'https://www.learnify-solutions.com',
            },
            'publisher': {
              '@type': 'EducationalOrganization',
              'name': 'Learnify Solutions',
              'url': 'https://www.learnify-solutions.com',
            },
            'mainEntityOfPage': canonical,
          },
          {
            '@type': 'BreadcrumbList',
            'itemListElement': [
              { '@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': 'https://www.learnify-solutions.com/' },
              { '@type': 'ListItem', 'position': 2, 'name': 'Blogs', 'item': 'https://www.learnify-solutions.com/blogs' },
              { '@type': 'ListItem', 'position': 3, 'name': selectedBlog.regionLabel, 'item': canonical },
            ],
          },
        ];
        if (selectedBlog.faqs && selectedBlog.faqs.length > 0) {
          graphNodes.push({
            '@type': 'FAQPage',
            'mainEntity': selectedBlog.faqs.map((f) => ({
              '@type': 'Question',
              'name': f.q,
              'acceptedAnswer': { '@type': 'Answer', 'text': f.a },
            })),
          });
        }
        return {
          title: selectedBlog.seoTitle,
          description: selectedBlog.seoDescription,
          keywords: selectedBlog.seoKeywords,
          canonicalUrl: canonical,
          ogUrl: canonical,
          ogImage: blogImageUrl,
          jsonLd: {
            '@context': 'https://schema.org',
            '@graph': graphNodes,
          },
        };
      }
      case 'regional_course': {
        if (!selectedRegionalCourse) {
          const fallbackPath =
            typeof window !== 'undefined' ? window.location.pathname.replace(/\/+$/, '') : '/courses';
          const fallbackCanonical = `https://www.learnify-solutions.com${fallbackPath || '/courses'}`;
          return {
            title: 'Regional IT Certification Training | Learnify Solutions',
            description: 'Authorized CompTIA, Microsoft Azure, AWS & Kubernetes live certification bootcamps across UK, Europe (EU), Germany, Netherlands, UAE and South Africa.',
            canonicalUrl: fallbackCanonical,
            ogUrl: fallbackCanonical,
          };
        }
        const p = selectedRegionalCourse;
        const imgUrl = p.course.imageUrl?.startsWith('http')
          ? p.course.imageUrl
          : `https://www.learnify-solutions.com${p.course.imageUrl || '/hero.webp'}`;
        return {
          title: p.seoTitle,
          description: p.seoDescription,
          keywords: p.seoKeywords,
          canonicalUrl: p.canonicalUrl,
          ogUrl: p.canonicalUrl,
          ogImage: imgUrl,
          hreflangAlternates: regionalSeoMod
            ? regionalSeoMod.getCourseHreflangAlternates(p.alternateUrls)
            : undefined,
          jsonLd: {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'Course',
                '@id': `${p.canonicalUrl}#course`,
                'name': p.h1Title,
                'courseCode': p.course.examCode || p.course.id,
                'description': p.localizedOverview,
                'inLanguage': 'en',
                'provider': {
                  '@type': 'EducationalOrganization',
                  'name': 'Learnify Solutions',
                  'url': 'https://www.learnify-solutions.com',
                },
                'educationalLevel': p.course.skillLevel || 'Intermediate',
                'educationalCredentialAwarded': `${p.course.title} Official Certification`,
                'courseMode': ['online', 'offline', 'onsite', 'blended'],
                'hasCourseInstance': {
                  '@type': 'CourseInstance',
                  'courseMode': ['online', 'offline', 'onsite'],
                  'location': {
                    '@type': 'Country',
                    'name': p.region.countryName,
                  },
                },
                'teaches': p.course.learningObjectives || [p.course.title],
                'offers': {
                  '@type': 'Offer',
                  'category': 'Paid',
                  'priceCurrency': p.region.currency,
                  'availability': 'https://schema.org/InStock',
                },
              },
              {
                '@type': 'BreadcrumbList',
                '@id': `${p.canonicalUrl}#breadcrumb`,
                'itemListElement': [
                  { '@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': 'https://www.learnify-solutions.com/' },
                  {
                    '@type': 'ListItem',
                    'position': 2,
                    'name': `${p.region.shortName} Training`,
                    'item': `https://www.learnify-solutions.com${p.region.hubPath}`,
                  },
                  { '@type': 'ListItem', 'position': 3, 'name': p.meta.shortName, 'item': p.canonicalUrl },
                ],
              },
              {
                '@type': 'FAQPage',
                '@id': `${p.canonicalUrl}#faq`,
                'mainEntity': p.localizedFaqs.map((f) => ({
                  '@type': 'Question',
                  'name': f.q,
                  'acceptedAnswer': { '@type': 'Answer', 'text': f.a },
                })),
              },
            ],
          },
        };
      }
      case 'course_detail': {
        const courseAlternates =
          selectedCourse && regionalSeoMod
            ? regionalSeoMod.getRegionalAlternatesForCourse(selectedCourse.id)
            : null;
        if (!selectedCourse) {
          const fallbackPath =
            typeof window !== 'undefined' ? window.location.pathname.replace(/\/+$/, '') : '/courses';
          const fallbackCanonical = `https://www.learnify-solutions.com${fallbackPath || '/courses'}`;
          return {
            title: 'IT Certification Courses | Learnify Solutions',
            description: 'Comprehensive IT training course overview, learning objectives, and curriculum syllabus.',
            canonicalUrl: fallbackCanonical,
            ogUrl: fallbackCanonical,
          };
        }
        const seoMeta = buildCourseSeoMeta(selectedCourse);
        return {
          title: seoMeta.title,
          description: seoMeta.description,
          keywords: seoMeta.keywords,
          canonicalUrl: `https://www.learnify-solutions.com/course/${selectedCourse.id}`,
          ogUrl: `https://www.learnify-solutions.com/course/${selectedCourse.id}`,
          ogImage: selectedCourse.imageUrl?.startsWith('http')
            ? selectedCourse.imageUrl
            : `https://www.learnify-solutions.com${selectedCourse.imageUrl || '/hero.webp'}`,
          hreflangAlternates:
            courseAlternates && regionalSeoMod
              ? regionalSeoMod.getCourseHreflangAlternates(courseAlternates)
              : undefined,
          jsonLd: {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'Course',
                '@id': `https://www.learnify-solutions.com/course/${selectedCourse.id}#course`,
                'name': selectedCourse.title,
                'courseCode': selectedCourse.examCode || selectedCourse.id,
                'description': selectedCourse.summary || selectedCourse.overview || '',
                'provider': {
                  '@type': 'EducationalOrganization',
                  'name': 'Learnify Solutions',
                  'url': 'https://www.learnify-solutions.com',
                },
                'educationalLevel': selectedCourse.skillLevel || 'Intermediate',
                'educationalCredentialAwarded': `${selectedCourse.title} Official Certification`,
                'courseMode': ['online', 'offline', 'onsite', 'blended'],
                'educationalProgramMode': ['online', 'offline', 'onsite', 'blended'],
                'speakable': {
                  '@type': 'SpeakableSpecification',
                  'cssSelector': ['h1', '.course-aeo-summary'],
                },
                'teaches': selectedCourse.learningObjectives || [selectedCourse.title],
                'offers': {
                  '@type': 'Offer',
                  'category': 'Paid',
                  'priceCurrency': 'USD',
                  'price': '999',
                  'availability': 'https://schema.org/InStock',
                },
              },
              {
                '@type': 'BreadcrumbList',
                '@id': `https://www.learnify-solutions.com/course/${selectedCourse.id}#breadcrumb`,
                'itemListElement': [
                  {
                    '@type': 'ListItem',
                    'position': 1,
                    'name': 'Home',
                    'item': 'https://www.learnify-solutions.com/',
                  },
                  {
                    '@type': 'ListItem',
                    'position': 2,
                    'name': 'Courses',
                    'item': 'https://www.learnify-solutions.com/courses',
                  },
                  {
                    '@type': 'ListItem',
                    'position': 3,
                    'name': selectedCourse.title,
                    'item': `https://www.learnify-solutions.com/course/${selectedCourse.id}`,
                  },
                ],
              },
              {
                '@type': 'FAQPage',
                '@id': `https://www.learnify-solutions.com/course/${selectedCourse.id}#faq`,
                'mainEntity': seoMeta.faqs.map((f) => ({
                  '@type': 'Question',
                  'name': f.q,
                  'acceptedAnswer': { '@type': 'Answer', 'text': f.a },
                })),
              },
            ],
          },
        };
      }
      case 'corporate_training':
        return {
          title: 'Corporate IT Training & Team Bootcamps (POs) | Learnify',
          description:
            'Enterprise IT bootcamps in Azure, Copilot, Security+ & Cloud across UK (GBP), EU (EUR/NIS2), UAE (AED) & SA (ZAR). Custom labs & corporate PO quotes.',
          keywords: 'corporate IT training, enterprise tech upskilling, bulk IT certification vouchers, corporate Purchase Order PO training GBP EUR AED ZAR, NIS2 DORA compliance training EU, NCSC training UK, NESA UAE IT training, POPIA South Africa cybersecurity, Microsoft Copilot corporate training',
          canonicalUrl: 'https://www.learnify-solutions.com/corporate-training',
          ogUrl: 'https://www.learnify-solutions.com/corporate-training',
          jsonLd: {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'Service',
                '@id': 'https://www.learnify-solutions.com/corporate-training#service',
                'name': 'Corporate IT & Cloud Certification Workforce Upskilling',
                'serviceType': 'Enterprise Technical & Cybersecurity Training',
                'url': 'https://www.learnify-solutions.com/corporate-training',
                'provider': { '@id': 'https://www.learnify-solutions.com/#organization' },
                'speakable': {
                  '@type': 'SpeakableSpecification',
                  'cssSelector': ['h1', '#corporate-aeo-faq'],
                },
              },
              {
                '@type': 'BreadcrumbList',
                'itemListElement': [
                  { '@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': 'https://www.learnify-solutions.com/' },
                  { '@type': 'ListItem', 'position': 2, 'name': 'Corporate Training', 'item': 'https://www.learnify-solutions.com/corporate-training' }
                ]
              },
              {
                '@type': 'FAQPage',
                '@id': 'https://www.learnify-solutions.com/corporate-training#faq',
                'mainEntity': CORPORATE_AEO_FAQS.map((f) => ({
                  '@type': 'Question',
                  'name': f.q,
                  'acceptedAnswer': { '@type': 'Answer', 'text': f.a },
                })),
              },
            ],
          }
        };
      case 'contact':
        return {
          title: 'Contact Admissions & Corporate Training Advisors | Learnify Solutions',
          description:
            'Connect with our senior enterprise advisors for custom corporate training quotes, live batch schedules, and personalized certification guidance.',
          keywords: 'contact Learnify Solutions, corporate training quotes, IT training advisors, certification course inquiry',
          canonicalUrl: 'https://www.learnify-solutions.com/contact',
          ogUrl: 'https://www.learnify-solutions.com/contact',
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            'itemListElement': [
              { '@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': 'https://www.learnify-solutions.com/' },
              { '@type': 'ListItem', 'position': 2, 'name': 'Contact', 'item': 'https://www.learnify-solutions.com/contact' }
            ]
          }
        };
      case 'privacy':
        return {
          title: 'Privacy Policy & Data Security Standards | Learnify Solutions',
          description:
            'Read Learnify Solutions privacy policy, GDPR data protection standards, and learner confidentiality commitments.',
          keywords: 'privacy policy, Learnify Solutions compliance, GDPR, data protection',
          canonicalUrl: 'https://www.learnify-solutions.com/privacy',
          ogUrl: 'https://www.learnify-solutions.com/privacy',
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            'itemListElement': [
              { '@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': 'https://www.learnify-solutions.com/' },
              { '@type': 'ListItem', 'position': 2, 'name': 'Privacy', 'item': 'https://www.learnify-solutions.com/privacy' }
            ]
          }
        };
      case 'training_feedback':
        return {
          title: 'Training Feedback Form | Learnify Solutions',
          description:
            'Confidential post-training student feedback survey for Learnify Solutions live certification cohorts.',
          canonicalUrl: 'https://www.learnify-solutions.com/training-feedback',
          ogUrl: 'https://www.learnify-solutions.com/training-feedback',
          noIndex: true,
        };
      case 'training_certificate':
        return {
          title: 'Training Completion Certificate Generator | Learnify Solutions',
          description:
            'Private Learnify Solutions certificate studio to generate and download training completion certificates.',
          canonicalUrl: 'https://www.learnify-solutions.com/training-certificate',
          ogUrl: 'https://www.learnify-solutions.com/training-certificate',
          noIndex: true,
        };
      case 'quotation_generator':
        return {
          title: 'Corporate Quotation Generator | Learnify Solutions Pvt. Ltd.',
          description:
            'Private Learnify Solutions quotation studio to generate and export dynamic PDF and Word corporate quotations.',
          canonicalUrl: 'https://www.learnify-solutions.com/quotation-generator',
          ogUrl: 'https://www.learnify-solutions.com/quotation-generator',
          noIndex: true,
        };
      default:
        return {
          title: isCiscoAuthorized
            ? 'Learnify Solutions | Authorized Cloud, Cisco & CompTIA Prep'
            : 'Learnify Solutions | Live Microsoft, AWS & CompTIA Training',
          description:
            'Live 1-on-1 & corporate IT certification bootcamps in CompTIA SY0-701, Azure AZ-104, Power BI PL-300, AWS SAA-C03 & Kubernetes CKA. Request free quote.',
          keywords: isCiscoAuthorized
            ? 'IT training certification courses, corporate IT training, 1-on-1 IT training, CompTIA Security+ SY0-701, CompTIA A+ 220-1201 220-1101, CompTIA ITF+ FC0-U61, CompTIA Network+ N10-009, CompTIA Cloud+ CV0-004, CompTIA Linux+ Server+, Microsoft Azure AZ-104 AZ-900 AZ-305 AI-102, DP-900, DP-100, PL-900, PL-300, SC-900, Microsoft Copilot MS-4018 Copilot Studio, Cisco CCNA 200-301 CCNP ENCOR, AWS Solutions Architect SAA-C03 CLF-C02 SCS-C02, Kubernetes CKA CKS, CEH v12, CISSP, IT training UK London, Europe NIS2 DORA, UAE Dubai AED, South Africa Gauteng ZAR, Learnify Solutions'
            : 'IT training certification courses, corporate IT training, 1-on-1 IT training, CompTIA Security+ SY0-701, CompTIA A+ 220-1201 220-1101, CompTIA ITF+ FC0-U61, CompTIA Network+ N10-009, CompTIA Cloud+ CV0-004, CompTIA Linux+ Server+, Microsoft Azure AZ-104 AZ-900 AZ-305 AI-102, DP-900, DP-100, PL-900, PL-300, SC-900, Microsoft Copilot MS-4018 Copilot Studio, AWS Solutions Architect SAA-C03 CLF-C02 SCS-C02, Kubernetes CKA CKS, CEH v12, CISSP, IT training UK London, Europe NIS2 DORA, UAE Dubai AED, South Africa Gauteng ZAR, Learnify Solutions',
          canonicalUrl: 'https://www.learnify-solutions.com/',
          ogUrl: 'https://www.learnify-solutions.com/',
          jsonLd: {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'EducationalOrganization',
                '@id': 'https://www.learnify-solutions.com/#organization',
                'name': 'Learnify Solutions',
                'url': 'https://www.learnify-solutions.com',
                'logo': 'https://www.learnify-solutions.com/logo.jpeg',
                'email': 'info@learnify-solutions.com',
                'telephone': '+1-209-935-0029',
                'description':
                  'Authorized Microsoft and CompTIA global IT certification training partner delivering Online, Offline classroom, Onsite, Fly-Me-a-Trainer (FMAT), 1-on-1, and Corporate Bootcamps for Azure, Power BI, CompTIA Security+, AWS, and Kubernetes.',
                'award': '98.4% Reported First-Attempt Certification Pass Rate',
                'sameAs': [
                  'https://www.learnify-solutions.com/comptia-training',
                  'https://www.learnify-solutions.com/microsoft-training',
                  'https://www.learnify-solutions.com/llms.txt',
                ],
                'areaServed': [
                  'Kenya',
                  'Ghana',
                  'Tanzania',
                  'Angola',
                  'Mozambique',
                  'Nigeria',
                  'South Africa',
                  'Egypt',
                  'United Arab Emirates',
                  'Saudi Arabia',
                  'United Kingdom',
                  'Europe',
                  'Germany',
                  'Netherlands',
                  'United States',
                  'Singapore',
                  'India',
                ],
                'knowsAbout': [
                  'CompTIA Security+ SY0-701',
                  'CompTIA Network+ N10-009',
                  'Microsoft Azure Certification Training',
                  'Microsoft Power BI PL-300',
                  'AWS Solutions Architect SAA-C03',
                  'Certified Kubernetes Administrator CKA',
                  'Microsoft 365 Copilot Studio',
                ],
              },
              {
                '@type': 'WebSite',
                '@id': 'https://www.learnify-solutions.com/#website',
                'url': 'https://www.learnify-solutions.com',
                'name': 'Learnify Solutions',
                'publisher': { '@id': 'https://www.learnify-solutions.com/#organization' },
                'speakable': {
                  '@type': 'SpeakableSpecification',
                  'cssSelector': ['h1', '#hero-section p', '#home-aeo-faq'],
                },
                'potentialAction': {
                  '@type': 'SearchAction',
                  'target': 'https://www.learnify-solutions.com/courses?q={search_term_string}',
                  'query-input': 'required name=search_term_string',
                },
              },
              {
                '@type': 'FAQPage',
                '@id': 'https://www.learnify-solutions.com/#faq',
                'mainEntity': HOME_AEO_FAQS.map((f) => ({
                  '@type': 'Question',
                  'name': f.q,
                  'acceptedAnswer': { '@type': 'Answer', 'text': f.a },
                })),
              },
            ],
          },
        };
    }
  }, [activePage, selectedCourse, isCiscoAuthorized, regionalRegion, selectedRegionalCourse, selectedBlog, blogSummaries, selectedExamPrep?.slug, regionalSeoMod, examPrepMetaMod]);

  useSEO(seoConfig);

  // Load backend CMS data and check for direct /admin route on mount
  useEffect(() => {
    loadAllData();

    // Ensure initial landing starts at top of page without fighting early user scroll gestures
    let initialScrollDone = false;
    const resetScrollToTop = () => {
      if (!initialScrollDone && (window.scrollY === 0 || document.documentElement.scrollTop === 0)) {
        window.scrollTo(0, 0);
      }
    };

    resetScrollToTop();
    const t1 = setTimeout(resetScrollToTop, 20);
    const t2 = setTimeout(resetScrollToTop, 100);
    const t3 = setTimeout(() => {
      initialScrollDone = true;
    }, 250);

    // Check if user navigates directly to secret admin route or cisco client url
    const checkAdminAndCiscoRoutes = () => {
      const pathname = window.location.pathname.toLowerCase();
      const hash = window.location.hash.toLowerCase();

      const isPathAdmin = pathname === '/admin-secure-portal' || pathname.startsWith('/admin-secure-portal/');
      const isHashAdmin = hash === '#admin-secure-portal';
      
      if (isPathAdmin || isHashAdmin) {
        const isAuth = localStorage.getItem('learnify_admin_authenticated') === 'true';
        if (isAuth) {
          setIsCmsDrawerOpen(true);
        } else {
          setIsAdminLoginModalOpen(true);
        }
      }

      // Check Enterprise / Cisco authorization from URL (No persistent storage)
      const isEnterprise = checkIsEnterpriseUrl();
      setIsCiscoAuthorized(isEnterprise);

      const examPrepMatch = detectExamPrepPathSync(pathname);
      if (examPrepMatch) {
        if (examPrepMatch.type === 'hub') {
          setSelectedExamPrep(null);
          setActivePage('exam_prep_hub');
          loadExamPrepMeta().then(setExamPrepMetaMod).catch(() => {});
        } else {
          const hydrated = getHydratedExamPrepForCurrentPath();
          if (hydrated) setSelectedExamPrep(hydrated);
          setActivePage('exam_prep_detail');
          loadExamPrepMeta()
            .then((mod) => {
              setExamPrepMetaMod(mod);
              if (!hydrated) {
                const matched = mod.getExamPrepMetaBySlug(examPrepMatch.slug);
                setSelectedExamPrep(matched);
              }
            })
            .catch(() => {});
        }
        setActiveNavId('nav-exam-prep');
        return;
      }

      const blogMatch = parseBlogRoutePath(pathname);
      if (blogMatch) {
        if (blogMatch.isLegacyGuidesRedirect && typeof window !== 'undefined') {
          const newUrl = blogMatch.type === 'hub' ? '/blogs' : `/blogs/${blogMatch.slug}`;
          window.history.replaceState(null, '', newUrl);
        }
        if (blogMatch.type === 'hub') {
          setSelectedBlog(null);
          setActivePage('blogs_hub');
        } else {
          setActivePage('blog_detail');
          const hydrated = getHydratedBlogForCurrentPath();
          if (
            hydrated &&
            hydrated.slug.toLowerCase() === blogMatch.slug.toLowerCase() &&
            !(window as any).__INITIAL_BLOG_CONSUMED__
          ) {
            (window as any).__INITIAL_BLOG_CONSUMED__ = true;
            setSelectedBlog(hydrated);
            setIsLoadingBlogDetail(false);
          } else {
            loadBlogBySlug(blogMatch.slug);
          }
        }
        setActiveNavId('nav-blogs');
        return;
      }

      const regionalSync = detectRegionalPathSync(pathname);
      if (regionalSync) {
        setRegionalRegion(regionalSync.region);
        setActiveNavId('nav-courses');
        if (regionalSync.type === 'hub') {
          setSelectedRegionalCourse(null);
          setActivePage('country_hub');
        } else {
          setActivePage('regional_course');
        }
        loadRegionalSeo()
          .then((mod) => {
            setRegionalSeoMod(mod);
            const regionalMatch = mod.resolveRegionalRoute(pathname);
            if (regionalMatch) {
              setRegionalRegion(regionalMatch.region.code);
              if (regionalMatch.type === 'hub') {
                setSelectedRegionalCourse(null);
                setActivePage('country_hub');
              } else {
                setSelectedRegionalCourse(regionalMatch.page);
                setActivePage('regional_course');
              }
            }
          })
          .catch(() => {});
        return;
      }

      // Synchronize active page and course if user hit back/forward buttons
      if (pathname.startsWith('/course/') || hash.startsWith('#course-')) {
        let courseId = '';
        if (pathname.startsWith('/course/')) {
          courseId = window.location.pathname.replace('/course/', '').replace(/\/$/, '');
        } else if (hash.startsWith('#course-')) {
          courseId = hash.replace('#course-', '');
        }
        if (courseId) {
          setActivePage('course_detail');
          setActiveNavId('nav-courses');
          findCourseByIdLazy(courseId, courses)
            .then((matched) => {
              if (matched) setSelectedCourse(matched);
            })
            .catch(() => {});
          loadRegionalSeo().then(setRegionalSeoMod).catch(() => {});
          return;
        }
      }

      const urlParams = new URLSearchParams(window.location.search);
      const catalogParam = urlParams.get('catalog');

      if (
        catalogParam === 'enterprise' ||
        catalogParam === 'cisco' ||
        pathname === '/cisco-training' ||
        pathname === '/cisco-training/' ||
        pathname === '/cisco' ||
        pathname === '/cisco/' ||
        hash === '#cisco-training' ||
        hash === '#cisco'
      ) {
        setActivePage('cisco_training');
        setActiveNavId('nav-cisco');
      } else if (pathname === '/comptia-training' || pathname === '/comptia-training/') {
        setActivePage('comptia_training');
        setActiveNavId('nav-courses');
      } else if (
        pathname === '/microsoft-training' ||
        pathname === '/microsoft-training/' ||
        pathname === '/microsoft-azure-training' ||
        pathname === '/microsoft-azure-training/'
      ) {
        setActivePage('microsoft_training');
        setActiveNavId('nav-courses');
      } else if (pathname === '/courses' || hash === '#courses') {
        setActivePage('courses');
        setActiveNavId('nav-courses');
      } else if (pathname === '/about' || hash === '#about') {
        setActivePage('about');
        setActiveNavId('nav-about');
      } else if (pathname === '/corporate-training' || hash === '#corporate-training' || pathname === '/corporate' || hash === '#corporate') {
        setActivePage('corporate_training');
        setActiveNavId('nav-corp-training');
      } else if (pathname === '/contact' || hash === '#contact') {
        setActivePage('contact');
        setActiveNavId('nav-contact');
      } else if (
        pathname === '/training-feedback' ||
        pathname === '/training-feedback/' ||
        pathname === '/feedback' ||
        pathname === '/feedback/'
      ) {
        setActivePage('training_feedback');
      } else if (
        pathname === '/training-certificate' ||
        pathname === '/training-certificate/' ||
        pathname === '/certificate-generator' ||
        pathname === '/certificate-generator/' ||
        pathname === '/certificate' ||
        pathname === '/certificate/'
      ) {
        setActivePage('training_certificate');
      } else if (
        pathname === '/quotation-generator' ||
        pathname === '/quotation-generator/' ||
        pathname === '/quotation' ||
        pathname === '/quotation/' ||
        pathname === '/quote-generator' ||
        pathname === '/quote-generator/'
      ) {
        setActivePage('quotation_generator');
      } else if (pathname === '/privacy' || hash === '#privacy') {
        setActivePage('privacy');
      } else if (pathname === '/' || pathname === '') {
        setActivePage('home');
        setActiveNavId('nav-home');
      }
    };

    checkAdminAndCiscoRoutes();
    window.addEventListener('popstate', checkAdminAndCiscoRoutes);
    window.addEventListener('hashchange', checkAdminAndCiscoRoutes);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      window.removeEventListener('popstate', checkAdminAndCiscoRoutes);
      window.removeEventListener('hashchange', checkAdminAndCiscoRoutes);
    };
  }, []);

  // Sync course catalog whenever Cisco authorization changes (only when courses are in use)
  useEffect(() => {
    if (
      courses.length > 0 ||
      activePage === 'courses' ||
      activePage === 'cisco_training' ||
      activePage === 'comptia_training' ||
      activePage === 'microsoft_training' ||
      activePage === 'course_detail'
    ) {
      fetchCourses(undefined, undefined, isCiscoAuthorized).then((coursesRes) => {
        if (coursesRes && coursesRes.length > 0) {
          setCourses(coursesRes);
        }
      });
    }
    if (
      !regionalSeoMod &&
      (activePage === 'courses' ||
        activePage === 'country_hub' ||
        activePage === 'regional_course' ||
        activePage === 'course_detail')
    ) {
      loadRegionalSeo().then(setRegionalSeoMod).catch(() => {});
    }
  }, [isCiscoAuthorized, activePage, regionalSeoMod]);

  // Safety guard: allow direct /course/course-cisco-* URLs for SEO/sitemap, only block accidental non-enterprise modal selection
  useEffect(() => {
    if (!isCiscoAuthorized && selectedCourse) {
      const isDirectCiscoUrl =
        typeof window !== 'undefined' &&
        (window.location.pathname.toLowerCase().startsWith('/course/course-cisco') ||
          window.location.hash.toLowerCase().startsWith('#course-course-cisco'));
      if (isDirectCiscoUrl) return;
      const isCisco =
        (selectedCourse.certificationVendor || '').toLowerCase() === 'cisco' ||
        (selectedCourse.domain || '').toLowerCase() === 'cisco networking' ||
        selectedCourse.id.toLowerCase().startsWith('course-cisco');
      if (isCisco) {
        setSelectedCourse(null);
        setActivePage('courses');
      }
    }
  }, [isCiscoAuthorized, selectedCourse]);

  // Global scroll-to-top on route or course change (defeats mobile layout-shift & scroll-anchoring drops)
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });

    // Secondary frame check for lazy-loaded component stabilization
    const frameId = requestAnimationFrame(() => {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    });

    const timer = setTimeout(() => {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }, 60);

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(timer);
    };
  }, [activePage, selectedCourse?.id, selectedRegionalCourse?.slug, regionalRegion, selectedBlog?.slug, selectedExamPrep?.slug]);

  const handleAdminLoginSuccess = () => {
    setIsAdminLoginModalOpen(false);
    setIsCmsDrawerOpen(true);
  };

  const handleCloseCmsDrawer = () => {
    setIsCmsDrawerOpen(false);
    // Reset route URL if currently on admin route
    if (window.location.pathname.includes('/admin-secure-portal') || window.location.hash === '#admin-secure-portal') {
      window.history.pushState(null, '', '/');
    }
  };

  const handleCloseAdminLogin = () => {
    setIsAdminLoginModalOpen(false);
    if (window.location.pathname.includes('/admin-secure-portal') || window.location.hash === '#admin-secure-portal') {
      window.history.pushState(null, '', '/');
    }
  };

  const ensureCoursesLoaded = () => {
    if (courses.length === 0) {
      fetchCourses(undefined, undefined, isCiscoAuthorized).then((coursesRes) => {
        if (coursesRes && coursesRes.length > 0) {
          setCourses(coursesRes);
        }
      }).catch(() => {});
    }
  };

  const loadBlogBySlug = React.useCallback(async (slug: string) => {
    setIsLoadingBlogDetail(true);
    try {
      const detail = await fetchBlogDetail(slug);
      setSelectedBlog(detail);
    } catch (err) {
      console.warn('Blog detail load warning:', err);
      setSelectedBlog(null);
    } finally {
      setIsLoadingBlogDetail(false);
    }
  }, []);

  const loadAllData = async () => {
    try {
      // 1. Non-blocking background CMS sync (page is already rendered with initialCmsData)
      fetchCmsData().then((cmsRes) => {
        if (cmsRes) {
          setCmsData(cmsRes);
        }
      }).catch(() => {});

      const initialPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
      const initialHash = typeof window !== 'undefined' ? window.location.hash.toLowerCase() : '';
      const initialParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
      const initialCatalog = initialParams?.get('catalog');

      // 1b. Lightweight Blog Metadata Index (~2KB): fetch immediately on Home/Blogs, defer on dedicated Ad/Course pages
      const needsImmediateBlogs =
        initialPath === '/' ||
        initialPath === '' ||
        initialPath.startsWith('/blogs') ||
        initialPath.startsWith('/guides');
      if (getHydratedBlogSummaries().length === 0) {
        const loadBlogs = () => {
          setIsLoadingBlogs(true);
          fetchBlogSummaries()
            .then((summariesRes) => {
              if (Array.isArray(summariesRes) && summariesRes.length > 0) {
                setBlogSummaries(summariesRes);
              }
            })
            .catch(() => {})
            .finally(() => setIsLoadingBlogs(false));
        };
        if (needsImmediateBlogs) {
          loadBlogs();
        } else if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
          (window as any).requestIdleCallback(loadBlogs, { timeout: 3000 });
        } else {
          setTimeout(loadBlogs, 1800);
        }
      }

      // 2. Only fetch admin leads and Supabase status if administrator is authenticated
      const isAdminAuth = typeof window !== 'undefined' && localStorage.getItem('learnify_admin_authenticated') === 'true';
      if (isAdminAuth) {
        fetchLeads().then((leadsRes) => {
          if (leadsRes) setLeads(leadsRes);
        }).catch(() => {});
        getSupabaseStatus().then((spStatus) => {
          if (spStatus) setSupabaseStatus(spStatus);
        }).catch(() => {});
      }

      // 3. If user landed directly on courses, vendor ad pages, or cisco route, load course catalog immediately;
      // otherwise, defer course catalog hydration until browser is completely idle
      const isCourseRoute =
        initialCatalog === 'enterprise' ||
        initialCatalog === 'cisco' ||
        initialPath.includes('course') ||
        initialPath.includes('cisco') ||
        initialPath.startsWith('/comptia-training') ||
        initialPath.startsWith('/microsoft-training') ||
        initialPath.startsWith('/microsoft-azure-training') ||
        initialHash.includes('course') ||
        initialHash.includes('cisco');

      if (isCourseRoute) {
        fetchCourses(undefined, undefined, isCiscoAuthorized).then((coursesRes) => {
          if (coursesRes && coursesRes.length > 0) {
            setCourses(coursesRes);
            setSelectedCourse((prev) => {
              if (!prev) return null;
              return coursesRes.find((c) => c.id === prev.id) || prev;
            });
          }
        }).catch(() => {});
      } else {
        const loadIdleCourses = () => {
          fetchCourses(undefined, undefined, isCiscoAuthorized).then((coursesRes) => {
            if (coursesRes && coursesRes.length > 0) {
              setCourses(coursesRes);
            }
          }).catch(() => {});
        };

        if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
          (window as any).requestIdleCallback(loadIdleCourses, { timeout: 3500 });
        } else {
          setTimeout(loadIdleCourses, 2500);
        }
      }
    } catch (err) {
      console.warn('Initial data load warning:', err);
    }
  };

  const handleOpenAdvisorModal = (
    type: 'advisor' | 'corporate_quote' | 'demo' | 'course_info' = 'advisor',
    domain: string = 'General',
    preferredFormat?: string
  ) => {
    ensureCoursesLoaded();
    setAdvisorInquiryType(type);
    setSelectedDomainForAdvisor(domain);
    setSelectedFormatForAdvisor(preferredFormat);
    setIsAdvisorModalOpen(true);
  };

  const handleOpenCoursesModal = (domain: string = 'all') => {
    ensureCoursesLoaded();
    if (domain.toLowerCase().includes('cisco')) {
      setActivePage('cisco_training');
      setActiveNavId('nav-cisco');
      if (typeof window !== 'undefined') window.history.pushState(null, '', '/cisco-training');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setFilterDomainForCourses(domain);
    setActivePage('courses');
    setActiveNavId('nav-courses');
    if (typeof window !== 'undefined') window.history.pushState(null, '', '/courses');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavLinkClick = (link: { id: string; href: string; label?: string }) => {
    setActiveNavId(link.id);

    if (link.id === 'nav-about' || link.href === '#about' || link.label === 'About') {
      setActivePage('about');
      if (typeof window !== 'undefined') window.history.pushState(null, '', '/about');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (link.id === 'nav-home' || link.href === '#home' || link.label === 'Home') {
      setActivePage('home');
      if (typeof window !== 'undefined') window.history.pushState(null, '', '/');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (
      link.id === 'nav-cisco' ||
      link.href === '#cisco-training' ||
      link.href === '#cisco' ||
      link.label === 'Cisco Training' ||
      link.label === 'Cisco'
    ) {
      ensureCoursesLoaded();
      setActivePage('cisco_training');
      if (typeof window !== 'undefined') window.history.pushState(null, '', '/cisco-training');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (link.href === '#courses' || link.id === 'nav-courses' || link.label === 'Courses') {
      ensureCoursesLoaded();
      setActivePage('courses');
      if (typeof window !== 'undefined') window.history.pushState(null, '', '/courses');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (
      link.id === 'nav-blogs' ||
      link.href === '#blogs' ||
      link.href === '/blogs' ||
      link.label === 'Blogs'
    ) {
      navigateToBlogsHub();
      return;
    }

    if (
      link.id === 'nav-exam-prep' ||
      link.href === '/exam-prep' ||
      link.href === '#exam-prep' ||
      link.label === 'Exam Prep'
    ) {
      navigateToExamPrepHub();
      return;
    }

    if (
      link.href === '#corporate' ||
      link.id === 'nav-corporate' ||
      link.label === 'Corporate Training'
    ) {
      setActivePage('corporate_training');
      if (typeof window !== 'undefined') window.history.pushState(null, '', '/corporate-training');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (link.href === '#contact' || link.id === 'nav-contact' || link.label === 'Contact Us') {
      setActivePage('contact');
      if (typeof window !== 'undefined') window.history.pushState(null, '', '/contact');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // For any section links if currently on another page, switch to Home first
    if (activePage !== 'home') {
      setActivePage('home');
      if (typeof window !== 'undefined') window.history.pushState(null, '', '/');
      setTimeout(() => {
        if (link.href.startsWith('#')) {
          const elem = document.querySelector(link.href);
          if (elem) {
            elem.scrollIntoView({ behavior: 'smooth' });
          }
        }
      }, 100);
      return;
    }

    if (link.href.startsWith('#')) {
      const elem = document.querySelector(link.href);
      if (elem) {
        elem.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  const handleSelectDomain = (domain: TechDomain) => {
    if (
      domain.id === 'domain-cisco' ||
      domain.name.toLowerCase().includes('cisco') ||
      domain.iconName === 'cisco'
    ) {
      setActivePage('cisco_training');
      setActiveNavId('nav-cisco');
      if (typeof window !== 'undefined') window.history.pushState(null, '', '/cisco-training');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    handleOpenCoursesModal(domain.name);
  };

  const handleSelectCourse = (course: Course) => {
    setSelectedCourse(course);
    setActivePage('course_detail');
    if (typeof window !== 'undefined') window.history.pushState(null, '', `/course/${course.id}`);
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  };

  const navigateToRegionalHub = (region: RegionCode) => {
    setRegionalRegion(region);
    setSelectedRegionalCourse(null);
    setActivePage('country_hub');
    setActiveNavId('nav-courses');
    if (typeof window !== 'undefined') window.history.pushState(null, '', `/${region}`);
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    loadRegionalSeo().then(setRegionalSeoMod).catch(() => {});
  };

  const navigateToRegionalCourse = (page: ResolvedRegionalCoursePage) => {
    setRegionalRegion(page.region.code);
    setSelectedRegionalCourse(page);
    setActivePage('regional_course');
    setActiveNavId('nav-courses');
    if (typeof window !== 'undefined') window.history.pushState(null, '', `/${page.region.code}/${page.slug}`);
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    loadRegionalSeo().then(setRegionalSeoMod).catch(() => {});
  };

  const navigateToRegionalPath = (path: string) => {
    loadRegionalSeo()
      .then((mod) => {
        setRegionalSeoMod(mod);
        const match = mod.resolveRegionalRoute(path);
        if (!match) return;
        if (match.type === 'hub') {
          navigateToRegionalHub(match.region.code);
        } else {
          navigateToRegionalCourse(match.page);
        }
      })
      .catch(() => {});
  };

  const navigateToBlogsHub = () => {
    setSelectedBlog(null);
    setActivePage('blogs_hub');
    setActiveNavId('nav-blogs');
    if (blogSummaries.length === 0) {
      setIsLoadingBlogs(true);
      fetchBlogSummaries()
        .then((res) => {
          if (Array.isArray(res) && res.length > 0) setBlogSummaries(res);
        })
        .catch(() => {})
        .finally(() => setIsLoadingBlogs(false));
    }
    if (typeof window !== 'undefined') window.history.pushState(null, '', '/blogs');
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  };

  const navigateToBlogSlug = (slug: string) => {
    setIsLoadingBlogDetail(true);
    setSelectedBlog(null);
    setActivePage('blog_detail');
    setActiveNavId('nav-blogs');
    if (typeof window !== 'undefined') window.history.pushState(null, '', `/blogs/${slug}`);
    loadBlogBySlug(slug);
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  };

  const navigateToExamPrepHub = () => {
    setSelectedExamPrep(null);
    setActivePage('exam_prep_hub');
    setActiveNavId('nav-exam-prep');
    if (typeof window !== 'undefined') window.history.pushState(null, '', '/exam-prep');
    loadExamPrepMeta().then(setExamPrepMetaMod).catch(() => {});
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  };

  const navigateToExamPrepSlug = (slug: string) => {
    setActivePage('exam_prep_detail');
    setActiveNavId('nav-exam-prep');
    if (typeof window !== 'undefined') window.history.pushState(null, '', `/exam-prep/${slug}`);
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    loadExamPrepMeta()
      .then((mod) => {
        setExamPrepMetaMod(mod);
        setSelectedExamPrep(mod.getExamPrepMetaBySlug(slug));
      })
      .catch(() => {});
  };

  const navigateToInternalHref = (href: string) => {
    const cleanHref = (href || '').split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
    if (cleanHref.startsWith('/course/')) {
      const courseId = cleanHref.slice('/course/'.length);
      findCourseByIdLazy(courseId, courses)
        .then((matched) => {
          if (matched) {
            ensureCoursesLoaded();
            handleSelectCourse(matched);
          } else {
            handleOpenCoursesModal('all');
          }
        })
        .catch(() => handleOpenCoursesModal('all'));
      return;
    }
    if (cleanHref === '/comptia-training') {
      ensureCoursesLoaded();
      setActivePage('comptia_training');
      setActiveNavId('nav-courses');
      if (typeof window !== 'undefined') window.history.pushState(null, '', '/comptia-training');
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      return;
    }
    if (cleanHref === '/microsoft-training' || cleanHref === '/microsoft-azure-training') {
      ensureCoursesLoaded();
      setActivePage('microsoft_training');
      setActiveNavId('nav-courses');
      if (typeof window !== 'undefined') window.history.pushState(null, '', '/microsoft-training');
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      return;
    }
    if (cleanHref === '/courses') {
      ensureCoursesLoaded();
      setActivePage('courses');
      setActiveNavId('nav-courses');
      if (typeof window !== 'undefined') window.history.pushState(null, '', '/courses');
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      return;
    }
    if (cleanHref === '/exam-prep') {
      navigateToExamPrepHub();
      return;
    }
    if (cleanHref.startsWith('/exam-prep/')) {
      const slug = cleanHref.slice('/exam-prep/'.length);
      if (slug) navigateToExamPrepSlug(slug);
      return;
    }
    if (cleanHref.startsWith('/blogs/')) {
      const slug = cleanHref.slice('/blogs/'.length);
      if (slug) navigateToBlogSlug(slug);
      return;
    }
    if (cleanHref === '/') {
      setActivePage('home');
      setActiveNavId('nav-home');
      if (typeof window !== 'undefined') window.history.pushState(null, '', '/');
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      return;
    }
    if (cleanHref === '/about') {
      setActivePage('about');
      setActiveNavId('nav-about');
      if (typeof window !== 'undefined') window.history.pushState(null, '', '/about');
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      return;
    }
    if (cleanHref === '/corporate-training') {
      setActivePage('corporate_training');
      setActiveNavId('nav-corporate');
      if (typeof window !== 'undefined') window.history.pushState(null, '', '/corporate-training');
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      return;
    }
    if (cleanHref === '/contact') {
      setActivePage('contact');
      setActiveNavId('nav-contact');
      if (typeof window !== 'undefined') window.history.pushState(null, '', '/contact');
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      return;
    }
    if (cleanHref === '/privacy') {
      setActivePage('privacy');
      setActiveNavId('');
      if (typeof window !== 'undefined') window.history.pushState(null, '', '/privacy');
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      return;
    }
    if (cleanHref === '/cisco-training') {
      ensureCoursesLoaded();
      setActivePage('cisco_training');
      setActiveNavId('nav-cisco');
      if (typeof window !== 'undefined') window.history.pushState(null, '', '/cisco-training');
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      return;
    }
    if (cleanHref === '/blogs') {
      navigateToBlogsHub();
      return;
    }
    navigateToRegionalPath(cleanHref);
  };

  // Unlisted standalone Student Training Feedback Form (not linked anywhere on public site)
  if (activePage === 'training_feedback') {
    return (
      <ErrorBoundary key="training_feedback">
        <Suspense fallback={<LoadingFallback />}>
          <TrainingFeedbackView />
        </Suspense>
      </ErrorBoundary>
    );
  }

  // Unlisted standalone Training Completion Certificate Generator (not linked anywhere on public site)
  if (activePage === 'training_certificate') {
    return (
      <ErrorBoundary key="training_certificate">
        <Suspense fallback={<LoadingFallback />}>
          <TrainingCertificateView />
        </Suspense>
      </ErrorBoundary>
    );
  }

  // Unlisted standalone Dynamic Corporate Quotation Generator (PDF & Word .docx export)
  if (activePage === 'quotation_generator') {
    return (
      <ErrorBoundary key="quotation_generator">
        <Suspense fallback={<LoadingFallback />}>
          <QuotationGeneratorView />
        </Suspense>
      </ErrorBoundary>
    );
  }

  return (
    <div id="top" className="min-h-screen bg-white text-slate-900 flex flex-col font-sans selection:bg-orange-200 selection:text-[#152e4d]">
      <div className="sticky top-0 z-50 flex flex-col w-full shadow-xs">
        {/* 1. Top Contact Bar & Summit Announcement */}
        <TopBanner
          text={cmsData.topBanner.text}
          linkText={cmsData.topBanner.linkText}
          href={cmsData.topBanner.href}
          phoneNumber={cmsData.topBanner.phoneNumber}
          email={cmsData.topBanner.email}
          enabled={cmsData.topBanner.enabled}
          onAction={() => handleOpenAdvisorModal('advisor')}
          onOfferAction={(offerLabel) => handleOpenAdvisorModal('advisor', offerLabel)}
        />

        {/* 2. Main Navigation Bar */}
        <Navbar
          isAdminAuthenticated={isAdminAuthenticated}
          logoTitle={cmsData.navigation.logoTitle}
          logoSubtitle={cmsData.navigation.logoSubtitle}
          links={displayedNavLinks}
          ctaLabel={cmsData.navigation.ctaButton.label}
          onCtaClick={() => handleOpenAdvisorModal('advisor')}
          onSearchClick={() => setIsSearchModalOpen(true)}
          onOpenCmsAdmin={() => setIsCmsDrawerOpen(true)}
          onNavLinkClick={handleNavLinkClick}
          activeNavId={activePage === 'about' ? 'nav-about' : activeNavId}
        />
      </div>

      <main className="relative flex-1">
        <ChristmasTopDecor />
        <ErrorBoundary key={activePage}>
        {activePage === 'home' ? (
          <>
            {/* 3. Hero Section (Synchronous for zero CLS and fast LCP) */}
            <HeroSection
              headline={cmsData.hero.headline}
              description={cmsData.hero.description}
              primaryCtaLabel={cmsData.hero.primaryCta.label}
              secondaryCtaLabel={cmsData.hero.secondaryCta.label}
              onPrimaryCta={() => handleOpenCoursesModal('all')}
              onSecondaryCta={() => handleOpenAdvisorModal('advisor')}
              imageUrl={cmsData.hero.imageUrl}
              imageAlt={cmsData.hero.imageAlt}
            />

            {/* 4. Stats Banner */}
            <StatsBar stats={cmsData.stats} />

            {/* Below-the-fold sections in a single deferred chunk with explicit fold-safe spacer */}
            <Suspense fallback={<div className="min-h-[1400px] bg-white" aria-hidden="true" />}>
              <HomeBelowFold
                cmsData={cmsData}
                displayedDomains={displayedDomains}
                blogSummaries={blogSummaries}
                isLoadingBlogs={isLoadingBlogs}
                onOpenAdvisorModal={handleOpenAdvisorModal}
                onOpenCoursesModal={handleOpenCoursesModal}
                onSelectDomain={handleSelectDomain}
                onNavigateAbout={() => {
                  setActivePage('about');
                  setActiveNavId('nav-about');
                  if (typeof window !== 'undefined') window.history.pushState(null, '', '/about');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onSelectExamPrepSlug={navigateToExamPrepSlug}
                onViewExamPrepHub={navigateToExamPrepHub}
                onSelectBlogSlug={navigateToBlogSlug}
                onViewAllBlogs={navigateToBlogsHub}
                onNavigateLink={navigateToInternalHref}
                onOpenImageLightbox={(img) => setSelectedTrainingImage(img)}
              />
            </Suspense>
          </>
        ) : (
        <Suspense fallback={<LoadingFallback />}>
          {activePage === 'about' ? (
            /* Dedicated About Us Page */
            <AboutView
              data={cmsData.aboutPage}
              onRequestQuote={() => handleOpenAdvisorModal('corporate_quote')}
              onExploreCourses={() => handleOpenCoursesModal('all')}
            />
          ) : activePage === 'cisco_training' ? (
            /* Dedicated Cisco Certification Training Page */
            <CiscoTrainingView
              courses={courses}
              onSelectCourse={handleSelectCourse}
              onOpenAdvisorModal={handleOpenAdvisorModal}
              onNavigateHome={() => {
                setActivePage('home');
                setActiveNavId('nav-home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          ) : activePage === 'courses' ? (
            /* Dedicated Courses Page */
            <CoursesView
              courses={displayedCourses}
              onSelectCourse={handleSelectCourse}
              onOpenAdvisorModal={handleOpenAdvisorModal}
              onNavigateToCisco={() => {
                setActivePage('cisco_training');
                setActiveNavId('nav-cisco');
                if (typeof window !== 'undefined') window.history.pushState(null, '', '/cisco-training');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onNavigateLink={navigateToInternalHref}
              isCiscoAuthorized={isCiscoAuthorized}
            />
          ) : activePage === 'country_hub' ? (
            /* Dedicated Regional Country Hub Page (/ae or /za) */
            <CountryHubView
              regionCode={regionalRegion}
              onNavigateRegionalCourse={navigateToRegionalCourse}
              onSwitchRegion={navigateToRegionalHub}
              onNavigateHome={() => {
                setActivePage('home');
                setActiveNavId('nav-home');
                if (typeof window !== 'undefined') window.history.pushState(null, '', '/');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onNavigateGuides={navigateToBlogsHub}
              onOpenAdvisorModal={handleOpenAdvisorModal}
            />
          ) : activePage === 'blogs_hub' ? (
            /* Dedicated High-Demand Blogs Hub (/blogs) */
            <BlogsHubView
              summaries={blogSummaries}
              isLoading={isLoadingBlogs}
              isAdminAuthenticated={isAdminAuthenticated}
              onOpenBlogPublisher={() => {
                setCmsDrawerInitialTab('blogs');
                setIsCmsDrawerOpen(true);
              }}
              onSelectBlog={navigateToBlogSlug}
              onNavigateHub={navigateToRegionalHub}
              onNavigateHome={() => {
                setActivePage('home');
                setActiveNavId('nav-home');
                if (typeof window !== 'undefined') window.history.pushState(null, '', '/');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenAdvisorModal={handleOpenAdvisorModal}
            />
          ) : activePage === 'blog_detail' ? (
            /* Dedicated Blog Post (/blogs/:slug) */
            <BlogDetailView
              post={selectedBlog}
              isLoading={isLoadingBlogDetail}
              summaries={blogSummaries}
              onNavigateHome={() => {
                setActivePage('home');
                setActiveNavId('nav-home');
                if (typeof window !== 'undefined') window.history.pushState(null, '', '/');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onNavigateBlogs={navigateToBlogsHub}
              onSelectBlog={navigateToBlogSlug}
              onNavigateHub={navigateToRegionalHub}
              onNavigateLink={navigateToInternalHref}
              onLeadSubmitted={() => {
                if (localStorage.getItem('learnify_admin_authenticated') === 'true') {
                  fetchLeads().then((res) => setLeads(res)).catch(() => {});
                }
              }}
              onOpenAdvisorModal={handleOpenAdvisorModal}
            />
          ) : activePage === 'exam_prep_hub' ? (
            /* Dedicated High-Impression Exam Prep Directory (/exam-prep) */
            <ExamPrepHubView
              onSelectResource={navigateToExamPrepSlug}
              onNavigateHome={() => {
                setActivePage('home');
                setActiveNavId('nav-home');
                if (typeof window !== 'undefined') window.history.pushState(null, '', '/');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onNavigateLink={navigateToInternalHref}
              onOpenAdvisorModal={handleOpenAdvisorModal}
            />
          ) : activePage === 'exam_prep_detail' ? (
            /* Dedicated Exam Prep Resource (/exam-prep/:slug) */
            <ExamPrepDetailView
              resource={selectedExamPrep}
              onNavigateHome={() => {
                setActivePage('home');
                setActiveNavId('nav-home');
                if (typeof window !== 'undefined') window.history.pushState(null, '', '/');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onNavigateHub={navigateToExamPrepHub}
              onSelectResource={navigateToExamPrepSlug}
              onNavigateLink={navigateToInternalHref}
              onLeadSubmitted={() => {
                if (localStorage.getItem('learnify_admin_authenticated') === 'true') {
                  fetchLeads().then((res) => setLeads(res)).catch(() => {});
                }
              }}
              onOpenAdvisorModal={handleOpenAdvisorModal}
            />
          ) : activePage === 'regional_course' ? (
            selectedRegionalCourse ? (
              /* Dedicated Country x Course SEO Page (/ae/:slug or /za/:slug) */
              <RegionalCourseView
                page={selectedRegionalCourse}
                onNavigateHome={() => {
                  setActivePage('home');
                  setActiveNavId('nav-home');
                  if (typeof window !== 'undefined') window.history.pushState(null, '', '/');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onNavigateHub={navigateToRegionalHub}
                onNavigateGuides={navigateToBlogsHub}
                onNavigateGlobalCourse={(courseId) => {
                  findCourseByIdLazy(courseId, courses).then((matched) => {
                    if (matched) handleSelectCourse(matched);
                  }).catch(() => {});
                }}
                onSwitchCourseRegion={(targetRegion, courseId) => {
                  loadRegionalSeo()
                    .then((mod) => {
                      const meta = mod.TARGET_REGIONAL_COURSES.find((c) => c.courseId === courseId);
                      if (!meta) return;
                      const built = mod.buildRegionalCoursePage(meta, targetRegion);
                      if (built) navigateToRegionalCourse(built);
                    })
                    .catch(() => {});
                }}
                onNavigateRegionalCourse={navigateToRegionalCourse}
                onNavigateLink={navigateToInternalHref}
                onSubmitLead={async (data) => {
                  try {
                    await submitLead(data);
                    const updatedLeads = await fetchLeads();
                    setLeads(updatedLeads);
                  } catch (err) {
                    console.error('Failed to submit lead:', err);
                  }
                }}
              />
            ) : (
              <LoadingFallback />
            )
          ) : activePage === 'comptia_training' || activePage === 'microsoft_training' ? (
            <VendorTrainingView
              vendor={activePage === 'comptia_training' ? 'comptia' : 'microsoft'}
              courses={displayedCourses}
              onNavigateHome={() => {
                setActivePage('home');
                setActiveNavId('nav-home');
                if (typeof window !== 'undefined') window.history.pushState(null, '', '/');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onSelectCourseDetail={handleSelectCourse}
              onNavigateLink={navigateToInternalHref}
              onSubmitLead={async (data) => {
                try {
                  await submitLead(data);
                  const updatedLeads = await fetchLeads();
                  setLeads(updatedLeads);
                } catch (err) {
                  console.error('Failed to submit lead:', err);
                }
              }}
            />
          ) : activePage === 'course_detail' ? (
            selectedCourse ? (
              /* Dedicated Course Detail Page */
              <CourseDetailView
                course={selectedCourse}
                onBack={() => {
                  setActivePage('courses');
                  if (typeof window !== 'undefined') window.history.pushState(null, '', '/courses');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onNavigate={(page) => {
                  setActivePage(page as any);
                  const pathMap: Record<string, string> = {
                    privacy: '/privacy',
                    courses: '/courses',
                    about: '/about',
                    contact: '/contact',
                    home: '/',
                  };
                  if (typeof window !== 'undefined' && pathMap[page]) {
                    window.history.pushState(null, '', pathMap[page]);
                  }
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onNavigateRegionalPath={navigateToRegionalPath}
                onNavigateLink={navigateToInternalHref}
                onSubmitLead={async (data) => {
                  try {
                    await submitLead(data);
                    const updatedLeads = await fetchLeads();
                    setLeads(updatedLeads);
                  } catch (err) {
                    console.error('Failed to submit lead:', err);
                  }
                }}
              />
            ) : (
              <LoadingFallback />
            )
          ) : activePage === 'corporate_training' ? (
            /* Corporate Training Complete Flow */
            <CorporateTrainingView 
              corporateSection={cmsData.corporateTrainingSection}
              onOpenAdvisorModal={handleOpenAdvisorModal} 
              onNavigate={(page) => {
                setActivePage(page as any);
                if (page === 'about') {
                  setActiveNavId('nav-about');
                  if (typeof window !== 'undefined') window.history.pushState(null, '', '/about');
                } else if (page === 'courses') {
                  setActiveNavId('nav-courses');
                  if (typeof window !== 'undefined') window.history.pushState(null, '', '/courses');
                } else if (page === 'corporate_training') {
                  setActiveNavId('nav-corporate');
                  if (typeof window !== 'undefined') window.history.pushState(null, '', '/corporate-training');
                } else if (page === 'contact') {
                  setActiveNavId('nav-contact');
                  if (typeof window !== 'undefined') window.history.pushState(null, '', '/contact');
                } else if (page === 'home') {
                  setActiveNavId('nav-home');
                  if (typeof window !== 'undefined') window.history.pushState(null, '', '/');
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          ) : activePage === 'contact' ? (
            /* Contact Us Page */
            <ContactView
              onNavigate={(page) => {
                setActivePage(page as any);
                if (page === 'privacy' && typeof window !== 'undefined') {
                  window.history.pushState(null, '', '/privacy');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
              onSubmitLead={async (data) => {
                try {
                  await submitLead(data);
                  const updatedLeads = await fetchLeads();
                  setLeads(updatedLeads);
                } catch (err) {
                  console.error('Failed to submit lead:', err);
                }
              }} 
              isCiscoAuthorized={isCiscoAuthorized}
            />
          ) : activePage === 'privacy' ? (
            /* Privacy Policy Page */
            <PrivacyPolicyView 
              onBack={() => {
                setActivePage('home');
                setActiveNavId('nav-home');
                if (typeof window !== 'undefined') window.history.pushState(null, '', '/');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }} 
              onSubmitLead={async (data) => {
                try {
                  await submitLead(data);
                  const updatedLeads = await fetchLeads();
                  setLeads(updatedLeads);
                } catch (err) {
                  console.error('Failed to submit lead:', err);
                }
              }} 
            />
            ) : null}
        </Suspense>
        )}
        </ErrorBoundary>
      </main>

      {/* 12. Footer */}
      <Footer
          brandName={cmsData.footer.brandName}
          description={cmsData.footer.description}
          copyright={cmsData.footer.copyright}
          columns={cmsData.footer.columns}
          onLinkClick={(link) => {
            if (link.href === '/comptia-training') {
              navigateToInternalHref('/comptia-training');
            } else if (link.href === '/microsoft-training') {
              navigateToInternalHref('/microsoft-training');
            } else if (link.label === 'About' || link.href === '#about' || link.href === '/about') {
              setActivePage('about');
              setActiveNavId('nav-about');
              if (typeof window !== 'undefined') window.history.pushState(null, '', '/about');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            } else if (link.label === 'Home' || link.href === '#home' || link.href === '/' || link.label === 'Learnify') {
              setActivePage('home');
              setActiveNavId('nav-home');
              if (typeof window !== 'undefined') window.history.pushState(null, '', '/');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            } else if (
              link.label === 'Cisco Training' ||
              link.href === '#cisco-training' ||
              link.href === '#cisco' ||
              link.href === '/cisco-training' ||
              link.label === 'Cisco'
            ) {
              ensureCoursesLoaded();
              setActivePage('cisco_training');
              setActiveNavId('nav-cisco');
              if (typeof window !== 'undefined') window.history.pushState(null, '', '/cisco-training');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            } else if (link.href === '#courses' || link.href === '/courses' || link.label === 'Courses' || link.label === 'Learning' || link.href === '#solutions') {
              handleOpenCoursesModal('all');
            } else if (link.href === '#contact' || link.href === '/contact' || link.label === 'Contact' || link.label === 'Contact Us') {
              setActivePage('contact');
              setActiveNavId('nav-contact');
              if (typeof window !== 'undefined') window.history.pushState(null, '', '/contact');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            } else if (link.href === '#corporate' || link.href === '/corporate-training' || link.label === 'Corporate Training') {
              setActivePage('corporate_training');
              setActiveNavId('nav-corporate');
              if (typeof window !== 'undefined') window.history.pushState(null, '', '/corporate-training');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            } else if (link.href?.startsWith('/') && detectRegionalPathSync(link.href)) {
              navigateToRegionalPath(link.href);
            } else if (link.label === 'UK Training' || link.label === 'UK Hub') {
              navigateToRegionalHub('uk');
            } else if (link.label === 'Europe Training' || link.label === 'Europe Hub') {
              navigateToRegionalHub('eu');
            } else if (link.label === 'Germany Training' || link.label === 'Germany Hub') {
              navigateToRegionalHub('de');
            } else if (link.label === 'Netherlands Training' || link.label === 'Netherlands Hub') {
              navigateToRegionalHub('nl');
            } else if (link.label === 'UAE Training' || link.label === 'UAE Hub') {
              navigateToRegionalHub('ae');
            } else if (link.label === 'South Africa Training' || link.label === 'South Africa Hub') {
              navigateToRegionalHub('za');
            } else if (
              link.href === '/blogs' ||
              link.href === '#blogs' ||
              link.href === '/guides' ||
              link.label === 'Blogs' ||
              link.label === 'Blogs & Exam Centers' ||
              link.label === 'Guides & Exam Centers'
            ) {
              navigateToBlogsHub();
            } else if (
              link.href === '/exam-prep' ||
              link.href === '#exam-prep' ||
              link.label === 'Exam Prep' ||
              link.label === 'Exam Prep Hub'
            ) {
              navigateToExamPrepHub();
            } else if (link.href === '#privacy' || link.href === '#privacy-policy' || link.href === '/privacy' || link.label === 'Privacy Policy') {
              setActivePage('privacy');
              setActiveNavId('');
              if (typeof window !== 'undefined') window.history.pushState(null, '', '/privacy');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
          isCiscoAuthorized={isCiscoAuthorized}
        />

      {/* Interactive Lazy-loaded Modals */}
      <Suspense fallback={null}>
        {isAdminLoginModalOpen && (
          <AdminLoginModal
            isOpen={isAdminLoginModalOpen}
            onClose={handleCloseAdminLogin}
            onLoginSuccess={handleAdminLoginSuccess}
          />
        )}

        {isAdvisorModalOpen && (
          <AdvisorModal
            isOpen={isAdvisorModalOpen}
            onClose={() => setIsAdvisorModalOpen(false)}
            inquiryType={advisorInquiryType}
            defaultDomain={selectedDomainForAdvisor}
            defaultPreferredFormat={selectedFormatForAdvisor}
            onLeadSubmitted={() => {
              fetchLeads().then((res) => setLeads(res));
            }}
            isCiscoAuthorized={isCiscoAuthorized}
          />
        )}

        {isCoursesModalOpen && (
          <CoursesModal
            isOpen={isCoursesModalOpen}
            onClose={() => setIsCoursesModalOpen(false)}
            courses={displayedCourses}
            initialDomain={filterDomainForCourses}
            onSelectCourse={handleSelectCourse}
            isCiscoAuthorized={isCiscoAuthorized}
          />
        )}

        {isSearchModalOpen && (
          <SearchModal
            isOpen={isSearchModalOpen}
            onClose={() => setIsSearchModalOpen(false)}
            courses={displayedCourses}
            domains={displayedDomains}
            onSelectCourse={handleSelectCourse}
            onSelectDomain={handleSelectDomain}
            isCiscoAuthorized={isCiscoAuthorized}
          />
        )}

        {isCmsDrawerOpen && (
          <BackendCmsDrawer
            isOpen={isCmsDrawerOpen}
            onClose={() => {
              setCmsDrawerInitialTab('visual');
              handleCloseCmsDrawer();
            }}
            cmsData={cmsData}
            onCmsUpdated={(newData) => setCmsData(newData)}
            courses={courses}
            onCoursesUpdated={(newCourses) => setCourses(newCourses)}
            leads={leads}
            supabaseStatus={supabaseStatus}
            initialTab={cmsDrawerInitialTab}
            blogSummaries={blogSummaries}
            onBlogsUpdated={(newSummaries) => setBlogSummaries(newSummaries)}
            onRefreshLeads={() => {
              fetchLeads().then((res) => setLeads(res));
            }}
          />
        )}

        {selectedTrainingImage && (
          <div 
            className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-4"
            onClick={() => setSelectedTrainingImage(null)}
          >
            <div 
              className="relative max-w-4xl w-full max-h-[90vh] flex flex-col bg-slate-900 rounded-2xl overflow-hidden border border-slate-800 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between p-3 sm:p-4 border-b border-slate-800 bg-slate-950 shrink-0">
                <div>
                  <h4 className="text-white font-bold text-sm sm:text-base">{selectedTrainingImage.title}</h4>
                  <p className="text-slate-400 text-xs">{selectedTrainingImage.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTrainingImage(null)}
                  aria-label="Close expanded training image"
                  className="p-2 rounded-lg bg-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-3 sm:p-4 bg-black flex-1 min-h-0 flex items-center justify-center overflow-hidden">
                <img
                  src={selectedTrainingImage.url}
                  alt={selectedTrainingImage.title}
                  width={1200}
                  height={675}
                  decoding="async"
                  className="w-full h-full max-h-[50vh] sm:max-h-[56vh] object-contain rounded-lg"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="p-3 sm:p-5 bg-slate-950 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
                <div>
                  <p className="text-slate-300 text-xs sm:text-sm max-w-2xl line-clamp-2">{selectedTrainingImage.description}</p>
                  <p className="text-orange-400 text-[11px] font-semibold mt-0.5">Delivery Location: {selectedTrainingImage.region}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const title = selectedTrainingImage.title;
                    setSelectedTrainingImage(null);
                    handleOpenAdvisorModal('corporate_quote', title);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-[#c24e0d] hover:bg-[#a84209] text-white text-xs font-bold transition-colors whitespace-nowrap cursor-pointer min-h-[40px]"
                >
                  Enquire For Similar Training
                </button>
              </div>
            </div>
          </div>
        )}
      </Suspense>
    </div>
  );
}
