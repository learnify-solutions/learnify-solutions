import React, { useState, useEffect } from 'react';
import { ArrowRight, Sparkles, CheckCircle2, TrendingUp, Award, ShieldCheck } from 'lucide-react';
import { normalizeImageUrl } from '../utils/imageHelper';

const DEFAULT_HERO_IMAGE = '/hero.webp';
const FALLBACK_HERO_IMAGE = '/hero.webp';

interface HeroSectionProps {
  headline: string;
  description: string;
  primaryCtaLabel: string;
  secondaryCtaLabel: string;
  onPrimaryCta: () => void;
  onSecondaryCta: () => void;
  imageUrl?: string;
  imageAlt?: string;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  headline,
  description,
  primaryCtaLabel,
  secondaryCtaLabel,
  onPrimaryCta,
  onSecondaryCta,
  imageUrl,
  imageAlt = 'Modern enterprise technology workstation',
}) => {
  const [imgSrc, setImgSrc] = useState<string>(() => normalizeImageUrl(imageUrl, 'hero') || DEFAULT_HERO_IMAGE);

  useEffect(() => {
    setImgSrc(normalizeImageUrl(imageUrl, 'hero') || DEFAULT_HERO_IMAGE);
  }, [imageUrl]);

  // Format headline with high-contrast accent highlight
  const renderHeadline = () => {
    if (headline.includes('Future')) {
      const parts = headline.split('Future');
      return (
        <>
          {parts[0]}
          <span className="text-[#ea6d24]">Future{parts[1] || ''}</span>
        </>
      );
    }
    if (headline.includes('.')) {
      const parts = headline.split('.');
      return (
        <>
          {parts[0]} <span className="text-[#ea6d24]">{parts[1] || '.'}</span>
        </>
      );
    }
    return headline;
  };

  return (
    <section
      id="hero-section"
      className="bg-white border-b border-slate-200 relative overflow-hidden"
    >
      {/* Subtle Geometric Background Corner Accent */}
      <div className="absolute top-0 right-0 w-1/3 h-full bg-slate-50/80 pointer-events-none rounded-bl-[120px] -z-10" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 sm:pt-10 sm:pb-16 lg:pt-12 lg:pb-16 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          
          {/* Left Content Column */}
          <div className="lg:col-span-6 flex flex-col justify-center">
            {/* Editorial Kicker */}
            <p className="text-xs font-bold text-[#c24e0d] tracking-wide mb-3">
              Global IT Training &amp; Certification Academy
            </p>

            {/* Main Headline */}
            <h1 className="text-4xl sm:text-5xl lg:text-[50px] xl:text-[54px] font-extrabold text-[#152e4d] leading-[1.12] tracking-tight mb-4 [text-wrap:balance]">
              {renderHeadline()}
            </h1>

            {/* Description Paragraph */}
            <p className="text-sm sm:text-base lg:text-lg text-slate-600 leading-relaxed mb-6 max-w-xl font-normal">
              {description}
            </p>

            {/* Action Buttons Row */}
            <div className="flex flex-col sm:flex-row items-center gap-3">
              <a
                id="hero-explore-courses-btn"
                href="/courses"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  onPrimaryCta();
                }}
                className="w-full sm:w-auto bg-[#c24e0d] hover:bg-[#a84209] text-white px-6 py-3.5 rounded-lg font-bold text-sm transition-all shadow-sm hover:shadow-md flex items-center justify-center gap-2 cursor-pointer group min-h-[44px]"
              >
                <span>{primaryCtaLabel}</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </a>

              <button
                id="hero-talk-advisor-btn"
                onClick={onSecondaryCta}
                className="w-full sm:w-auto bg-white border border-slate-300 hover:border-[#152e4d] text-[#152e4d] px-6 py-3.5 rounded-lg font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs hover:bg-slate-50 min-h-[44px]"
              >
                <Sparkles className="w-4 h-4 text-[#c24e0d]" />
                <span>{secondaryCtaLabel}</span>
              </button>
            </div>

            {/* Quiet Proof Strip */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 mt-5">
              <span className="font-semibold text-emerald-700">98.4% First-Attempt Pass Rate</span>
              <span aria-hidden="true">·</span>
              <span>Online · Offline · Onsite · FMAT · 1-on-1 · Corporate</span>
            </div>
          </div>

          {/* Right Image Column */}
          <div className="lg:col-span-6 flex justify-center lg:justify-end">
            <div className="relative w-full max-w-lg lg:max-w-none">
              <div className="relative w-full h-[320px] sm:h-[380px] lg:h-[450px] rounded-2xl overflow-hidden shadow-md border border-slate-200 group bg-slate-100">
                <picture className="w-full h-full block">
                  <source media="(max-width: 640px)" srcSet="/hero-mobile.webp" type="image/webp" width="420" height="315" />
                  <source media="(min-width: 641px)" srcSet={imgSrc} type="image/webp" width="680" height="507" />
                  <img
                    src="/hero-mobile.webp"
                    alt={imageAlt}
                    width="420"
                    height="315"
                    loading="eager"
                    decoding="async"
                    fetchPriority="high"
                    onError={() => setImgSrc(FALLBACK_HERO_IMAGE)}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-700"
                  />
                </picture>
                <div className="absolute inset-0 bg-gradient-to-t from-[#152e4d]/70 via-transparent to-transparent" />

                {/* Clean Editorial Caption */}
                <div className="absolute bottom-4 left-4 right-4 bg-white/95 p-3.5 rounded-xl shadow-md border border-slate-200/80 flex items-center gap-3 max-w-sm">
                  <CheckCircle2 className="w-5 h-5 text-[#ea6d24] shrink-0" />
                  <div>
                    <div className="text-[11px] text-slate-600 font-semibold">Live Instructor-Led Labs</div>
                    <div className="text-xs sm:text-sm font-bold text-[#152e4d]">100% Practical IT Training</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
};
