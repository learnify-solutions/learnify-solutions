import React, { useEffect, useMemo, useState } from 'react';
import { BlogPost, BlogSummary } from '../types';
import { REGION_CONFIGS, RegionCode } from '../data/regionalSeoData';
import { getRelatedExamPrepResources } from '../data/examPrepMeta';
import { DELIVERY_FORMAT_OPTIONS, isEnterpriseDeliveryFormat } from '../data/deliveryFormats';
import { submitLead } from '../services/cmsService';
import { trackEvent, trackLeadSubmission } from '../utils/analytics';
import { BlogEditorialCover } from './BlogEditorialCover';
import { SEASONAL_OFFER, isSeasonalOfferActive } from '../config/seasonalOffer';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Globe2,
  ListOrdered,
  Loader2,
  MapPin,
  MessageCircle,
  Send,
} from 'lucide-react';

interface BlogDetailViewProps {
  post: BlogPost | null;
  isLoading?: boolean;
  summaries: BlogSummary[];
  onNavigateHome: () => void;
  onNavigateBlogs: () => void;
  onSelectBlog: (slug: string) => void;
  onNavigateHub: (region: RegionCode) => void;
  onNavigateLink: (href: string) => void;
  onLeadSubmitted?: () => void;
  onOpenAdvisorModal: (
    type: 'advisor' | 'corporate_quote' | 'demo' | 'course_info',
    domain?: string
  ) => void;
}

export const BlogDetailView: React.FC<BlogDetailViewProps> = ({
  post,
  isLoading = false,
  summaries,
  onNavigateHome,
  onNavigateBlogs,
  onSelectBlog,
  onNavigateHub,
  onNavigateLink,
  onLeadSubmitted,
  onOpenAdvisorModal,
}) => {
  const [readProgress, setReadProgress] = useState(0);
  const [openFaqIndices, setOpenFaqIndices] = useState<Record<number, boolean>>({ 0: true });
  const [quickEmail, setQuickEmail] = useState('');
  const [quickPhone, setQuickPhone] = useState('');
  const [quickTrackType, setQuickTrackType] = useState<'individual' | 'team'>('individual');
  const [quickFormat, setQuickFormat] = useState('Online Training');
  const [quickSubmitting, setQuickSubmitting] = useState(false);
  const [quickSubmitted, setQuickSubmitted] = useState(false);
  const [quickError, setQuickError] = useState('');

  useEffect(() => {
    setQuickSubmitted(false);
    setQuickError('');
  }, [post?.slug]);

  useEffect(() => {
    const updateProgress = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const docHeight =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      if (docHeight <= 0) {
        setReadProgress(0);
        return;
      }
      setReadProgress(Math.min(1, Math.max(0, scrollTop / docHeight)));
    };
    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    return () => window.removeEventListener('scroll', updateProgress);
  }, [post?.slug]);

  const otherBlogs = useMemo(
    () =>
      summaries
        .filter((g) => g.slug !== post?.slug)
        .slice(0, 3),
    [summaries, post?.slug]
  );

  const relatedPrepTools = useMemo(
    () =>
      post
        ? getRelatedExamPrepResources({
            titleOrDomain: `${post.slug} ${post.topicTrack || ''} ${post.category} ${post.title}`,
            limit: 3,
          })
        : [],
    [post?.slug, post?.topicTrack, post?.category, post?.title]
  );

  const targetHub: RegionCode | null =
    post && post.region !== 'global' && post.region in REGION_CONFIGS
      ? (post.region as RegionCode)
      : null;

  const whatsappHref = useMemo(() => {
    const currencyPrefix = targetHub ? `${REGION_CONFIGS[targetHub].currency} ` : '';
    const title = post?.title || 'your IT certification course';
    const msg = `Hi Learnify Solutions, I was reading "${title}" and would like upcoming ${quickFormat} schedule & ${currencyPrefix}pricing.`;
    return `https://wa.me/918810255422?text=${encodeURIComponent(msg)}`;
  }, [post?.title, targetHub, quickFormat]);

  const toggleFaq = (idx: number) => {
    setOpenFaqIndices((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  if (isLoading && !post) {
    return (
      <div className="w-full bg-[#f8fafc] min-h-screen pb-20">
        <div className="bg-white border-b border-slate-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-6">
            <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-orange-50 border border-orange-200 text-xs sm:text-sm font-semibold text-[#152e4d]">
              <Loader2 className="w-4 h-4 text-[#ea6d24] animate-spin" />
              <span>Loading certification article &amp; study blueprint...</span>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center animate-pulse">
              <div className="lg:col-span-7 space-y-4">
                <div className="h-3.5 w-52 bg-slate-200 rounded" />
                <div className="h-9 w-11/12 bg-slate-200 rounded" />
                <div className="h-9 w-3/4 bg-slate-200 rounded" />
                <div className="h-4 w-full bg-slate-100 rounded" />
                <div className="h-4 w-5/6 bg-slate-100 rounded" />
              </div>
              <div className="lg:col-span-5">
                <div className="aspect-video rounded-2xl bg-slate-200" />
              </div>
            </div>
          </div>
        </div>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start animate-pulse">
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-3">
              <div className="h-5 w-40 bg-slate-200 rounded" />
              <div className="h-4 w-full bg-slate-100 rounded" />
              <div className="h-4 w-11/12 bg-slate-100 rounded" />
              <div className="h-4 w-4/5 bg-slate-100 rounded" />
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-3 h-72">
              <div className="h-6 w-64 bg-slate-200 rounded" />
              <div className="h-4 w-full bg-slate-100 rounded" />
              <div className="h-4 w-full bg-slate-100 rounded" />
              <div className="h-4 w-5/6 bg-slate-100 rounded" />
            </div>
          </div>
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3 h-64">
              <div className="h-4 w-36 bg-slate-200 rounded" />
              <div className="h-3.5 w-full bg-slate-100 rounded" />
              <div className="h-3.5 w-5/6 bg-slate-100 rounded" />
              <div className="h-3.5 w-4/5 bg-slate-100 rounded" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="w-full bg-[#f8fafc] min-h-[60vh] flex items-center justify-center px-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 max-w-md text-center space-y-4">
          <h1 className="text-xl font-bold text-[#152e4d]">Article Not Found</h1>
          <p className="text-sm text-slate-600">
            The requested certification guide could not be loaded. Browse all available articles below.
          </p>
          <button
            type="button"
            onClick={onNavigateBlogs}
            className="px-5 py-2.5 rounded-xl bg-[#ea6d24] text-white text-sm font-semibold cursor-pointer"
          >
            Back to All Blogs
          </button>
        </div>
      </div>
    );
  }

  const handleWhatsAppClick = (placement: string) => {
    trackEvent('whatsapp_click', {
      source: placement,
      blog_slug: post.slug,
      blog_title: post.title,
      preferred_format: quickFormat,
      event_category: 'Leads',
    });
  };

  const handleQuickQuoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuickError('');
    const cleanEmail = quickEmail.trim();
    const cleanPhone = quickPhone.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setQuickError('Please enter a valid work or personal email.');
      return;
    }

    setQuickSubmitting(true);
    const isEnterprise = quickTrackType === 'team' || isEnterpriseDeliveryFormat(quickFormat);
    const inquiryType = isEnterprise ? 'corporate_quote' : 'advisor';
    const domain = post.topicTrack || post.category;

    try {
      await submitLead({
        fullName: cleanEmail.split('@')[0] || 'Blog Inquiry',
        email: cleanEmail,
        phone: cleanPhone,
        company: isEnterprise ? 'Corporate Team (5+ Seats)' : '',
        inquiryType,
        selectedDomain: domain,
        courseTitle: post.title,
        preferredFormat: quickFormat,
        message: `Inline Quick Quote from Blog (/blogs/${post.slug}) | Format: ${quickFormat} | Audience: ${
          isEnterprise ? 'Corporate Team 5+' : 'Individual / 1-on-1'
        }`,
      });
      trackLeadSubmission(inquiryType, `${post.title} (${quickFormat})`);
      if (onLeadSubmitted) onLeadSubmitted();
      setQuickSubmitted(true);
    } catch (err: any) {
      setQuickError(err?.message || 'Unable to submit right now. Please try WhatsApp below.');
    } finally {
      setQuickSubmitting(false);
    }
  };

  const tocItems = [
    ...(post.keyTakeaways && post.keyTakeaways.length > 0
      ? [{ id: 'key-takeaways', label: 'Key Takeaways' }]
      : []),
    ...(post.sections || []).map((s) => ({ id: s.id, label: s.heading })),
    ...(post.faqs && post.faqs.length > 0
      ? [{ id: 'article-faqs', label: 'Frequently Asked Questions' }]
      : []),
  ];

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="w-full bg-[#f8fafc] min-h-screen pb-20">
      {/* Sticky Reading Progress Hairline */}
      <div className="fixed top-0 left-0 right-0 h-[3px] z-50 bg-transparent pointer-events-none">
        <div
          className="h-full bg-[#ea6d24] origin-left transition-transform duration-75"
          style={{ transform: `scaleX(${readProgress})` }}
        />
      </div>

      {/* Article Masthead */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-6">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500"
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
            <a
              href="/blogs"
              onClick={(e) => {
                e.preventDefault();
                onNavigateBlogs();
              }}
              className="hover:text-[#ea6d24] transition-colors font-semibold"
            >
              Blogs
            </a>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-slate-900 font-semibold">{post.regionLabel}</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-7 space-y-4 flex flex-col justify-center">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
                <span className="text-[#ea6d24]">
                  {post.topicTrack || post.category}
                </span>
                <span aria-hidden="true">·</span>
                <span>{post.regionLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {post.readTime}
                </span>
                <span aria-hidden="true">·</span>
                <span>Updated {post.updatedDate}</span>
              </div>

              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#152e4d] leading-tight tracking-tight [text-wrap:balance]">
                {post.title}
              </h1>

              <p className="text-base text-slate-600 leading-relaxed">{post.intro}</p>

              {post.citiesCovered && post.citiesCovered.length > 0 && (
                <p className="text-xs text-slate-500 flex items-start gap-1.5 pt-1">
                  <MapPin className="w-4 h-4 text-[#ea6d24] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-slate-800">Coverage:</strong>{' '}
                    {post.citiesCovered.join(' · ')}
                  </span>
                </p>
              )}
            </div>

            <div className="lg:col-span-5 flex items-center">
              <div className="w-full aspect-video rounded-2xl overflow-hidden border border-slate-200 bg-[#152e4d] shadow-sm">
                <BlogEditorialCover
                  slug={post.slug}
                  title={post.title}
                  topicTrack={post.topicTrack || post.category}
                  regionLabel={post.regionLabel}
                  category={post.category}
                  readTime={post.readTime}
                  coverImage={post.coverImage}
                  variant="hero"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main 2-Column Reading Layout */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <article className="lg:col-span-8 space-y-8 min-w-0">
          {/* Key Takeaways */}
          {post.keyTakeaways && post.keyTakeaways.length > 0 && (
            <section
              id="key-takeaways"
              className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-4 scroll-mt-24"
            >
              <h2 className="text-lg font-bold text-[#152e4d]">Key Takeaways</h2>
              <ul className="space-y-3">
                {post.keyTakeaways.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-2.5 text-sm text-slate-700 leading-relaxed"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#ea6d24] shrink-0 mt-1" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* High-Converting Mid-Article Action Strip (Mobile & Desktop) */}
          <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col gap-5 shadow-xs">
            <div className="space-y-1.5 w-full">
              <p className="text-xs font-bold uppercase tracking-wider text-[#ea6d24]">
                {targetHub
                  ? `${REGION_CONFIGS[targetHub].shortName} Cohorts · ${REGION_CONFIGS[targetHub].currency} Corporate POs`
                  : '2026 Syllabus, Exam Prep & Live Labs'}
              </p>
              <h2 className="text-lg sm:text-xl font-bold text-[#152e4d]">
                Ready to turn this guide into a first-attempt pass?
              </h2>
              <p className="text-xs sm:text-sm text-slate-600">
                Get free syllabus guidance, batch schedules, and 1-on-1 pricing tailored to your timezone.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 w-full">
              <button
                type="button"
                onClick={() => onOpenAdvisorModal('advisor', post.title)}
                className="px-4 py-3 rounded-xl bg-[#ea6d24] hover:bg-[#d55e1b] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap min-h-[44px]"
              >
                Get Free Syllabus &amp; Quote
              </button>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleWhatsAppClick('blog_mid_strip')}
                className="px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap min-h-[44px] inline-flex items-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>WhatsApp Quote</span>
              </a>
              {relatedPrepTools[0] ? (
                <a
                  href={`/exam-prep/${relatedPrepTools[0].slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigateLink(`/exam-prep/${relatedPrepTools[0].slug}`);
                  }}
                  className="px-4 py-3 rounded-xl border border-[#152e4d]/20 bg-[#f8fafc] hover:border-[#ea6d24] text-[#152e4d] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap min-h-[44px] inline-flex items-center gap-1.5"
                >
                  <span>Try {relatedPrepTools[0].examCode} Practice Test</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#ea6d24]" />
                </a>
              ) : post.relatedRegionalLinks?.[0] ? (
                <a
                  href={post.relatedRegionalLinks[0].href}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigateLink(post.relatedRegionalLinks[0].href);
                  }}
                  className="px-4 py-3 rounded-xl border border-[#152e4d]/20 bg-[#f8fafc] hover:border-[#ea6d24] text-[#152e4d] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap min-h-[44px] inline-flex items-center gap-1.5"
                >
                  <span>Explore Bootcamp</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#ea6d24]" />
                </a>
              ) : null}
            </div>
          </section>

          {/* Structured Sections & Data Tables */}
          {post.sections.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-4 scroll-mt-24"
            >
              <h2 className="text-xl sm:text-2xl font-bold text-[#152e4d]">
                {section.heading}
              </h2>
              {section.paragraphs.map((p, idx) => (
                <p key={idx} className="text-sm sm:text-base text-slate-600 leading-relaxed">
                  {p}
                </p>
              ))}

              {section.bullets && section.bullets.length > 0 && (
                <ul className="space-y-2.5 pt-1">
                  {section.bullets.map((b) => (
                    <li key={b} className="flex items-start gap-2.5 text-sm text-slate-700">
                      <span className="text-[#ea6d24] font-bold mt-0.5">·</span>
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              )}

              {section.table && (
                <div className="pt-3 overflow-x-auto">
                  <table className="w-full text-left border-collapse border border-slate-200 text-sm">
                    <caption className="text-left text-xs font-semibold text-slate-500 mb-2">
                      {section.table.caption}
                    </caption>
                    <thead>
                      <tr className="bg-[#f8fafc] border-b border-slate-200 text-[#152e4d]">
                        {section.table.headers.map((h) => (
                          <th key={h} className="py-3 px-4 font-bold text-xs uppercase tracking-wide">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 tabular-nums">
                      {section.table.rows.map((row) => (
                        <tr key={row.label} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4 font-semibold text-[#152e4d]">{row.label}</td>
                          <td className="py-3 px-4 text-slate-600">{row.col2}</td>
                          <td className="py-3 px-4 text-slate-600 font-medium">{row.col3}</td>
                          <td className="py-3 px-4 text-slate-600">{row.col4}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ))}

          {/* Interactive Expandable FAQs */}
          {post.faqs && post.faqs.length > 0 && (
            <section
              id="article-faqs"
              className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-4 scroll-mt-24"
            >
              <h2 className="text-xl font-bold text-[#152e4d]">Frequently Asked Questions</h2>
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                {post.faqs.map((faq, idx) => {
                  const isOpen = Boolean(openFaqIndices[idx]);
                  return (
                    <div key={faq.q} className="bg-white">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => toggleFaq(idx)}
                        className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
                      >
                        <span className="text-sm font-bold text-[#152e4d]">{faq.q}</span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#ea6d24] shrink-0 transition-transform duration-200 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="px-5 pb-4 pt-1 text-xs sm:text-sm text-slate-600 leading-relaxed bg-[#fcfdfe] border-t border-slate-100">
                          {faq.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* CTA Banner */}
          <section className="bg-[#152e4d] text-white rounded-2xl p-6 sm:p-8 flex flex-col gap-5 overflow-hidden border border-white/10 shadow-sm">
            <div className="space-y-2 max-w-2xl">
              {isSeasonalOfferActive() && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 border border-amber-300/35 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-200">
                  {SEASONAL_OFFER.badge}: {SEASONAL_OFFER.discountHighlight} · Code {SEASONAL_OFFER.promoCode}
                </span>
              )}
              <h2 className="text-xl sm:text-2xl font-bold leading-snug">
                Plan Your{' '}
                {targetHub
                  ? `${REGION_CONFIGS[targetHub].shortName} (${REGION_CONFIGS[targetHub].currency} / ${REGION_CONFIGS[targetHub].timezone.split(' ')[0]})`
                  : 'Global Enterprise'}{' '}
                Certification
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Speak with a senior advisor for live batch timings, hands-on lab prep, exam vouchers, and corporate quotes.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 w-full">
              {relatedPrepTools[0] && (
                <a
                  href={`/exam-prep/${relatedPrepTools[0].slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigateLink(`/exam-prep/${relatedPrepTools[0].slug}`);
                  }}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-sm text-center transition-colors min-h-[46px] flex-auto whitespace-nowrap"
                >
                  <span>Free {relatedPrepTools[0].examCode} Practice Test</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => onOpenAdvisorModal('advisor', post.title)}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#ea6d24] hover:bg-[#d55e1b] text-white font-semibold text-sm transition-colors cursor-pointer min-h-[46px] flex-auto whitespace-nowrap"
              >
                <span>Talk to Advisor</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleWhatsAppClick('blog_bottom_cta')}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition-colors min-h-[46px] flex-auto whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>WhatsApp Advisor</span>
              </a>
            </div>
          </section>
        </article>

        {/* Right Sticky Navigation & Related Programs Sidebar */}
        <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
          {/* Interactive Table of Contents */}
          {tocItems.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <ListOrdered className="w-3.5 h-3.5 text-[#ea6d24]" />
                <span>On This Page</span>
              </h2>
              <nav aria-label="Article table of contents" className="space-y-1.5">
                {tocItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollToSection(item.id)}
                    className="w-full text-left text-xs font-semibold text-slate-600 hover:text-[#ea6d24] py-1.5 px-2.5 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer block"
                  >
                    {item.label}
                  </button>
                ))}
              </nav>
            </div>
          )}

          {/* Recommended Courses / Regional Programs */}
          {post.relatedRegionalLinks && post.relatedRegionalLinks.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#152e4d]">Recommended Programs</h2>
                {targetHub ? (
                  <a
                    href={`/${targetHub}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigateHub(targetHub);
                    }}
                    className="text-xs font-semibold text-[#ea6d24] hover:underline"
                  >
                    {REGION_CONFIGS[targetHub].shortName} Hub
                  </a>
                ) : (
                  <a
                    href="/courses"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigateLink('/courses');
                    }}
                    className="text-xs font-semibold text-[#ea6d24] hover:underline"
                  >
                    All Courses
                  </a>
                )}
              </div>

              <div className="space-y-2.5">
                {post.relatedRegionalLinks.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigateLink(link.href);
                    }}
                    className="block p-3.5 rounded-xl bg-[#f8fafc] border border-slate-200 hover:border-[#ea6d24]/60 transition-colors space-y-1"
                  >
                    <p className="text-xs font-bold text-[#152e4d] leading-snug">{link.label}</p>
                    <p className="text-[11px] text-slate-600 leading-relaxed">{link.subtitle}</p>
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Related Exam Prep & Study Tools */}
          {relatedPrepTools.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#152e4d]">Practice Tests &amp; Cheat Sheets</h2>
                <a
                  href="/exam-prep"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigateLink('/exam-prep');
                  }}
                  className="text-xs font-semibold text-[#ea6d24] hover:underline"
                >
                  All Tools
                </a>
              </div>
              <div className="space-y-2.5">
                {relatedPrepTools.map((prep) => (
                  <a
                    key={prep.slug}
                    href={`/exam-prep/${prep.slug}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigateLink(`/exam-prep/${prep.slug}`);
                    }}
                    className="block p-3.5 rounded-xl bg-[#f8fafc] border border-slate-200 hover:border-[#ea6d24]/60 transition-colors space-y-1"
                  >
                    <p className="text-[11px] font-mono font-bold text-[#ea6d24]">
                      {prep.examCode}
                    </p>
                    <p className="text-xs font-bold text-[#152e4d] leading-snug">
                      {prep.shortTitle}
                    </p>
                    <p className="text-[11px] text-slate-600 leading-relaxed line-clamp-2">
                      {prep.excerpt}
                    </p>
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Inline Quick Quote & Syllabus Capture Card */}
          <div className="bg-white border-2 border-[#ea6d24]/25 rounded-2xl p-5 space-y-4 shadow-xs">
            <div className="space-y-1">
              <h2 className="text-sm font-extrabold text-[#152e4d] flex items-center gap-2">
                <Globe2 className="w-4 h-4 text-[#ea6d24] shrink-0" />
                <span>Get 2026 Fee Quote &amp; Syllabus</span>
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Receive live batch dates, exam voucher pricing, and official curriculum by email or WhatsApp.
              </p>
            </div>

            {quickSubmitted ? (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2.5">
                <p className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Quote &amp; syllabus request received!</span>
                </p>
                <p className="text-[11px] text-emerald-800 leading-relaxed">
                  Our senior advisor will reply shortly with timezone-matched batch options. Need instant pricing right now?
                </p>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => handleWhatsAppClick('blog_sidebar_confirmed')}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors inline-flex items-center justify-center gap-1.5 min-h-[44px]"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Chat on WhatsApp Now</span>
                </a>
              </div>
            ) : (
              <form onSubmit={handleQuickQuoteSubmit} className="space-y-3">
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#f8fafc] border border-slate-200">
                  <button
                    type="button"
                    onClick={() => {
                      setQuickTrackType('individual');
                      if (isEnterpriseDeliveryFormat(quickFormat)) setQuickFormat('Online Training');
                    }}
                    className={`py-2 px-2.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                      quickTrackType === 'individual'
                        ? 'bg-[#152e4d] text-white'
                        : 'text-slate-600 hover:text-[#152e4d]'
                    }`}
                  >
                    1-on-1 / Solo
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuickTrackType('team');
                      if (!isEnterpriseDeliveryFormat(quickFormat)) setQuickFormat('Corporate Bootcamps');
                    }}
                    className={`py-2 px-2.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                      quickTrackType === 'team'
                        ? 'bg-[#152e4d] text-white'
                        : 'text-slate-600 hover:text-[#152e4d]'
                    }`}
                  >
                    Team / Onsite / FMAT
                  </button>
                </div>

                <div>
                  <label htmlFor="blog-quick-format" className="sr-only">
                    Preferred delivery format
                  </label>
                  <select
                    id="blog-quick-format"
                    value={quickFormat}
                    onChange={(e) => setQuickFormat(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 bg-[#f8fafc] text-[#152e4d] focus:outline-none focus:border-[#ea6d24] min-h-[40px]"
                  >
                    {DELIVERY_FORMAT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="blog-quick-email" className="sr-only">
                    Work or personal email
                  </label>
                  <input
                    id="blog-quick-email"
                    type="email"
                    required
                    value={quickEmail}
                    onChange={(e) => setQuickEmail(e.target.value)}
                    placeholder="Work or personal email *"
                    className="w-full px-3.5 py-2.5 text-xs font-medium rounded-xl border border-slate-300 bg-[#f8fafc] text-[#152e4d] placeholder:text-slate-400 focus:outline-none focus:border-[#ea6d24] min-h-[42px]"
                  />
                </div>

                <div>
                  <label htmlFor="blog-quick-phone" className="sr-only">
                    WhatsApp or phone with country code
                  </label>
                  <input
                    id="blog-quick-phone"
                    type="tel"
                    value={quickPhone}
                    onChange={(e) => setQuickPhone(e.target.value)}
                    placeholder="WhatsApp / Phone (e.g. +971, +44)"
                    className="w-full px-3.5 py-2.5 text-xs font-medium rounded-xl border border-slate-300 bg-[#f8fafc] text-[#152e4d] placeholder:text-slate-400 focus:outline-none focus:border-[#ea6d24] min-h-[42px]"
                  />
                </div>

                {quickError && (
                  <p className="text-[11px] font-semibold text-rose-600">{quickError}</p>
                )}

                <button
                  type="submit"
                  disabled={quickSubmitting}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#ea6d24] hover:bg-[#d55e1b] disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 min-h-[44px]"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{quickSubmitting ? 'Sending...' : 'Get Instant Syllabus & Quote'}</span>
                </button>

                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => handleWhatsAppClick('blog_sidebar_quick')}
                  className="w-full py-2.5 px-4 rounded-xl border border-emerald-600/30 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition-colors inline-flex items-center justify-center gap-1.5 min-h-[44px]"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-600" />
                  <span>Prefer WhatsApp? Message Advisor</span>
                </a>
              </form>
            )}
          </div>
        </aside>
      </div>

      {/* More Articles */}
      {otherBlogs.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-bold text-[#152e4d]">More Certification Articles</h2>
            <a
              href="/blogs"
              onClick={(e) => {
                e.preventDefault();
                onNavigateBlogs();
              }}
              className="text-xs font-semibold text-[#ea6d24] hover:underline"
            >
              View All Blogs
            </a>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {otherBlogs.map((g) => (
              <a
                key={g.slug}
                href={`/blogs/${g.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  onSelectBlog(g.slug);
                }}
                className="group bg-white border border-slate-200 rounded-2xl overflow-hidden hover:border-[#ea6d24]/70 transition-all duration-200 flex flex-col"
              >
                <div className="aspect-video bg-[#152e4d] overflow-hidden">
                  <BlogEditorialCover
                    slug={g.slug}
                    title={g.title}
                    topicTrack={g.topicTrack}
                    regionLabel={g.regionLabel}
                    category={g.category}
                    readTime={g.readTime}
                    coverImage={g.coverImage}
                    variant="card"
                  />
                </div>
                <div className="p-4 space-y-1.5">
                  <p className="text-xs font-semibold text-[#ea6d24]">
                    {g.topicTrack} · {g.regionLabel}
                  </p>
                  <h3 className="text-sm font-bold text-[#152e4d] line-clamp-2 leading-snug">
                    {g.title}
                  </h3>
                </div>
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
