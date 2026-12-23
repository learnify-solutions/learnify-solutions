import React, { useState } from 'react';
import { Mail, Sparkles, ArrowRight, Gift, Check, Copy } from 'lucide-react';
import { SEASONAL_OFFER, isSeasonalOfferActive } from '../config/seasonalOffer';

interface TopBannerProps {
  text?: string;
  linkText?: string;
  href?: string;
  enabled?: boolean;
  phoneNumber?: string;
  email?: string;
  onAction?: () => void;
  onOfferAction?: (offerLabel: string) => void;
}

const FAIRY_LIGHT_COLORS = ['#fde047', '#ffffff', '#34d399', '#fbbf24', '#fca5a5'];

const SNOWFLAKES = [
  { left: '4%', size: 6, delay: '0s', duration: '6.5s' },
  { left: '14%', size: 4, delay: '1.8s', duration: '7.5s' },
  { left: '26%', size: 5, delay: '0.7s', duration: '6.8s' },
  { left: '39%', size: 4, delay: '2.4s', duration: '8s' },
  { left: '52%', size: 6, delay: '1.1s', duration: '6.2s' },
  { left: '64%', size: 4, delay: '3s', duration: '7.2s' },
  { left: '76%', size: 5, delay: '0.4s', duration: '6.9s' },
  { left: '88%', size: 6, delay: '2.1s', duration: '7.4s' },
  { left: '95%', size: 4, delay: '1.3s', duration: '6.6s' },
];

export const TopBanner: React.FC<TopBannerProps> = ({
  text,
  linkText = 'REGISTER NOW',
  enabled = true,
  phoneNumber = '+91 881 025 5422 (Chat Only)',
  email = 'info@learnify-solutions.com',
  onAction,
  onOfferAction,
}) => {
  const [copiedCode, setCopiedCode] = useState(false);

  if (!enabled) return null;

  const isChristmasActive = isSeasonalOfferActive();
  const sanitizedPhone = (phoneNumber || '').replace(/[^0-9+]/g, '');

  const handleCopyCode = () => {
    if (!SEASONAL_OFFER.promoCode) return;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(SEASONAL_OFFER.promoCode).catch(() => {});
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleOfferClick = () => {
    if (onOfferAction) {
      onOfferAction(SEASONAL_OFFER.advisorDomainLabel);
    } else if (onAction) {
      onAction();
    }
  };

  // =========================================================================
  // CHRISTMAS OFFER BANNER (automatically reverts below when offer disabled)
  // =========================================================================
  if (isChristmasActive) {
    return (
      <aside
        id="top-contact-banner"
        aria-label="Christmas Day Offer: 25% Off All Courses"
        className="relative w-full overflow-hidden bg-gradient-to-r from-[#7a1023] via-[#a3162b] to-[#7a1023] text-white select-none border-b border-amber-300/45 shadow-md"
      >
        {/* Soft warm radial highlight glow behind center offer */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(251,191,36,0.22)_0%,transparent_65%)]"
        />

        {/* Delicate drifting snowflakes inside banner */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {SNOWFLAKES.map((flake, idx) => (
            <span
              key={idx}
              className="xmas-snow absolute -top-2 rounded-full bg-white/80"
              style={{
                left: flake.left,
                width: `${flake.size}px`,
                height: `${flake.size}px`,
                animationDelay: flake.delay,
                animationDuration: flake.duration,
              }}
            />
          ))}
        </div>

        {/* Tiny swaying ornament accents on outer edges (desktop) */}
        {SEASONAL_OFFER.showFestiveDecor && (
          <>
            <svg
              aria-hidden="true"
              width="20"
              height="36"
              viewBox="0 0 20 36"
              className="hidden xl:block pointer-events-none absolute left-3 top-0 xmas-ornament opacity-90"
            >
              <line x1="10" y1="0" x2="10" y2="11" stroke="#fde047" strokeWidth="1.2" />
              <rect x="7.5" y="10" width="5" height="3" rx="1" fill="#fbbf24" />
              <circle cx="10" cy="22" r="8" fill="#15803d" stroke="#fde047" strokeWidth="0.9" />
              <circle cx="7.5" cy="19.5" r="2" fill="#fff" fillOpacity="0.45" />
            </svg>
            <svg
              aria-hidden="true"
              width="20"
              height="36"
              viewBox="0 0 20 36"
              className="hidden xl:block pointer-events-none absolute right-3 top-0 xmas-ornament opacity-90"
              style={{ animationDelay: '0.8s' }}
            >
              <line x1="10" y1="0" x2="10" y2="11" stroke="#fde047" strokeWidth="1.2" />
              <rect x="7.5" y="10" width="5" height="3" rx="1" fill="#fbbf24" />
              <circle cx="10" cy="22" r="8" fill="#f59e0b" stroke="#fff" strokeWidth="0.9" />
              <circle cx="7.5" cy="19.5" r="2" fill="#fff" fillOpacity="0.55" />
            </svg>
          </>
        )}

        {/* Main Content Row */}
        <div className="relative z-10 max-w-[1400px] mx-auto px-4 sm:px-6 xl:px-10 py-2 flex items-center justify-center lg:justify-between gap-x-5 gap-y-2 flex-wrap">
          {/* Christmas 25% OFF Offer Block (always visible even if CMS text is empty) */}
          <div className="flex items-center justify-center gap-2 sm:gap-2.5 flex-wrap text-center sm:text-left">
            <span className="inline-flex items-center gap-1.5 bg-[#0f4c2f] text-amber-200 border border-amber-300/40 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider shadow-xs">
              <Gift className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
              <span>{SEASONAL_OFFER.badge}</span>
            </span>

            <div className="inline-flex items-center gap-1.5 sm:gap-2 flex-wrap justify-center">
              <span className="relative overflow-hidden xmas-shimmer inline-flex items-center bg-amber-400 text-[#5c0d1b] px-2.5 py-0.5 rounded-md font-black text-xs sm:text-sm tracking-tight shadow-sm">
                {SEASONAL_OFFER.discountHighlight}
              </span>
              <span className="font-bold text-white text-xs sm:text-sm tracking-normal drop-shadow-xs">
                {SEASONAL_OFFER.offerText}
              </span>
            </div>

            {SEASONAL_OFFER.promoCode && (
              <button
                type="button"
                onClick={handleCopyCode}
                title="Click to copy promo code"
                className="inline-flex items-center gap-1 bg-white/12 hover:bg-white/22 border border-dashed border-amber-200/70 text-amber-100 px-2 py-0.5 rounded-md text-[11px] font-bold tracking-wider cursor-pointer transition-colors"
              >
                {copiedCode ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-300" aria-hidden="true" />
                    <span className="text-emerald-200">COPIED!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3 text-amber-200" aria-hidden="true" />
                    <span>Code: {SEASONAL_OFFER.promoCode}</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handleOfferClick}
              className="inline-flex items-center gap-1 bg-white text-[#8f1428] hover:bg-amber-100 active:scale-[0.98] font-extrabold text-[11px] sm:text-xs px-3 py-1 rounded-full shadow-sm cursor-pointer transition-all focus:outline-hidden focus:ring-2 focus:ring-amber-300"
            >
              <span>{SEASONAL_OFFER.ctaLabel}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          </div>

          {/* Direct Contact Details (cleanly aligned on right on desktop) */}
          <div className="hidden lg:flex items-center gap-4 text-xs sm:text-[13px] font-medium shrink-0">
            {phoneNumber && (
              <a
                id="top-bar-phone-link"
                href={`https://wa.me/${sanitizedPhone}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Chat with Learnify admissions advisors on WhatsApp at ${phoneNumber}`}
                title="Chat with our enterprise learning advisors on WhatsApp"
                className="inline-flex items-center gap-1.5 text-white/95 hover:text-amber-200 transition-colors focus:outline-hidden focus:ring-1 focus:ring-white rounded-xs px-1.5 py-1"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="w-4 h-4 text-amber-300 shrink-0"
                  aria-hidden="true"
                >
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 0 0-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
                </svg>
                <span>{phoneNumber}</span>
              </a>
            )}

            {phoneNumber && email && (
              <span className="text-amber-200/40 select-none" aria-hidden="true">
                |
              </span>
            )}

            {email && (
              <a
                id="top-bar-email-link"
                href={`mailto:${email}`}
                aria-label={`Send inquiry email to Learnify Solutions at ${email}`}
                title="Send inquiry email to Learnify Solutions"
                className="inline-flex items-center gap-1.5 text-white/95 hover:text-amber-200 transition-colors focus:outline-hidden focus:ring-1 focus:ring-white rounded-xs px-1.5 py-1"
              >
                <Mail className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                <span>{email}</span>
              </a>
            )}
          </div>
        </div>

        {/* Twinkling Christmas Fairy Lights along the bottom seam */}
        <div
          aria-hidden="true"
          className="pointer-events-none w-full flex items-center justify-around h-[5px] bg-[#520a16]/60 px-2"
        >
          {Array.from({ length: 24 }).map((_, i) => {
            const color = FAIRY_LIGHT_COLORS[i % FAIRY_LIGHT_COLORS.length];
            return (
              <span
                key={i}
                className="xmas-twinkle rounded-full block w-[4px] h-[4px]"
                style={{
                  backgroundColor: color,
                  boxShadow: `0 0 6px 1px ${color}`,
                  animationDelay: `${(i % 6) * 0.35}s`,
                }}
              />
            );
          })}
        </div>
      </aside>
    );
  }

  // =========================================================================
  // DEFAULT LEARNIFY TOP BANNER (used automatically after offer ends)
  // =========================================================================
  return (
    <aside
      id="top-contact-banner"
      aria-label="Direct Contact Details"
      className="w-full bg-[#c24e0d] text-white py-2.5 px-4 text-sm sm:text-base font-semibold tracking-wide transition-colors select-none"
    >
      <div
        className={`max-w-[1400px] mx-auto flex items-center ${
          text ? 'justify-between' : 'justify-center'
        } gap-8 sm:gap-16 md:gap-20 flex-wrap`}
      >
        {text ? (
          <div className="flex items-center gap-2 text-xs font-bold flex-wrap">
            <span className="inline-flex items-center gap-1 bg-white/20 text-white px-2 py-0.5 rounded-full text-[10px] uppercase tracking-wider font-extrabold backdrop-blur-xs">
              <Sparkles className="w-3 h-3 text-white fill-white/40" aria-hidden="true" />
              Announcement
            </span>
            <span className="font-semibold text-white/95 tracking-normal">{text}</span>
            {linkText && (
              <button
                type="button"
                onClick={onAction}
                className="inline-flex items-center gap-1 text-[11px] underline underline-offset-2 hover:text-orange-100 font-bold ml-1 cursor-pointer transition-colors focus:outline-hidden focus:ring-1 focus:ring-white rounded-xs py-1 px-2 min-h-[36px]"
              >
                <span>{linkText}</span>
                <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
              </button>
            )}
          </div>
        ) : null}

        <div className="flex items-center gap-4 sm:gap-6 flex-wrap shrink-0">
          {phoneNumber && (
            <a
              id="top-bar-phone-link"
              href={`https://wa.me/${sanitizedPhone}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Chat with Learnify admissions advisors on WhatsApp at ${phoneNumber}`}
              title="Chat with our enterprise learning advisors on WhatsApp"
              className="inline-flex items-center gap-1.5 hover:text-orange-100 transition-colors focus:outline-hidden focus:ring-1 focus:ring-white rounded-xs px-2 py-1 min-h-[36px]"
            >
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                className="w-[18px] h-[18px] text-white shrink-0"
                aria-hidden="true"
              >
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 0 0-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
              </svg>
              <span className="font-medium tracking-normal">{phoneNumber}</span>
            </a>
          )}

          {phoneNumber && email && (
            <span className="text-orange-200/50 hidden sm:inline select-none" aria-hidden="true">
              |
            </span>
          )}

          {email && (
            <a
              id="top-bar-email-link"
              href={`mailto:${email}`}
              aria-label={`Send inquiry email to Learnify Solutions at ${email}`}
              title="Send inquiry email to Learnify Solutions"
              className="inline-flex items-center gap-1.5 hover:text-orange-100 transition-colors focus:outline-hidden focus:ring-1 focus:ring-white rounded-xs px-2 py-1 min-h-[36px]"
            >
              <Mail className="w-[18px] h-[18px] text-white shrink-0" aria-hidden="true" />
              <span className="font-medium tracking-normal">{email}</span>
            </a>
          )}
        </div>
      </div>
    </aside>
  );
};
