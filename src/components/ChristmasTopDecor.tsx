import React from 'react';
import { SEASONAL_OFFER, isSeasonalOfferActive } from '../config/seasonalOffer';

/**
 * Subtle live floating Christmas balloons & hanging baubles along the top corners
 * right beneath the sticky navbar. Completely pointer-events-none and hidden
 * automatically whenever SEASONAL_OFFER.enabled is false or expired.
 */
export const ChristmasTopDecor: React.FC = () => {
  if (!isSeasonalOfferActive() || !SEASONAL_OFFER.showFestiveDecor) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-x-0 top-0 z-20 overflow-hidden h-52 sm:h-60"
    >
      {/* Left Cluster: Live swaying glossy Christmas balloons */}
      <div className="hidden md:flex items-start gap-2.5 absolute left-2 lg:left-5 xl:left-8 -top-1 opacity-95">
        {/* Red Glossy Balloon / Ornament */}
        <svg
          width="36"
          height="92"
          viewBox="0 0 36 92"
          fill="none"
          className="xmas-ornament drop-shadow-md"
          style={{ animationDelay: '0s' }}
        >
          <line x1="18" y1="0" x2="18" y2="28" stroke="#d4a017" strokeWidth="1.4" />
          <rect x="14" y="26" width="8" height="5" rx="1.5" fill="#f59e0b" />
          <defs>
            <radialGradient id="xmasBalloonRedL" cx="35%" cy="30%" r="65%">
              <stop offset="0%" stopColor="#f87171" />
              <stop offset="50%" stopColor="#c81e3a" />
              <stop offset="100%" stopColor="#7f1224" />
            </radialGradient>
          </defs>
          <ellipse cx="18" cy="51" rx="15" ry="18" fill="url(#xmasBalloonRedL)" />
          <ellipse cx="12.5" cy="43" rx="3.8" ry="6" fill="#fff" fillOpacity="0.32" transform="rotate(-18 12.5 43)" />
          <path d="M18 69 L15 73 L21 73 Z" fill="#9e1b32" />
          <path d="M18 73 C14 79, 22 84, 17 91" stroke="#d97706" strokeWidth="1.1" strokeOpacity="0.65" fill="none" />
        </svg>

        {/* Gold Starlight Balloon */}
        <svg
          width="30"
          height="74"
          viewBox="0 0 30 74"
          fill="none"
          className="xmas-balloon-a drop-shadow-sm mt-1"
          style={{ animationDelay: '0.6s' }}
        >
          <line x1="15" y1="0" x2="15" y2="18" stroke="#d4a017" strokeWidth="1.2" />
          <rect x="12" y="17" width="6" height="4" rx="1" fill="#b45309" />
          <defs>
            <radialGradient id="xmasBalloonGoldL" cx="35%" cy="30%" r="65%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="55%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </radialGradient>
          </defs>
          <ellipse cx="15" cy="36" rx="12" ry="14.5" fill="url(#xmasBalloonGoldL)" />
          <ellipse cx="10.5" cy="30" rx="3" ry="4.8" fill="#fff" fillOpacity="0.45" transform="rotate(-18 10.5 30)" />
          <path d="M15 50.5 L13 54 L17 54 Z" fill="#b45309" />
          <path d="M15 54 C19 60, 11 66, 15 73" stroke="#d97706" strokeWidth="1" strokeOpacity="0.55" fill="none" />
        </svg>

        {/* Emerald Green Bauble */}
        <svg
          width="28"
          height="62"
          viewBox="0 0 28 62"
          fill="none"
          className="xmas-balloon-b drop-shadow-sm hidden xl:block"
          style={{ animationDelay: '1.1s' }}
        >
          <line x1="14" y1="0" x2="14" y2="15" stroke="#d4a017" strokeWidth="1.2" />
          <rect x="11" y="14" width="6" height="4" rx="1" fill="#f59e0b" />
          <defs>
            <radialGradient id="xmasBalloonGreenL" cx="35%" cy="30%" r="65%">
              <stop offset="0%" stopColor="#6ee7b7" />
              <stop offset="55%" stopColor="#15803d" />
              <stop offset="100%" stopColor="#064e3b" />
            </radialGradient>
          </defs>
          <circle cx="14" cy="31" r="11.5" fill="url(#xmasBalloonGreenL)" />
          <ellipse cx="10" cy="26" rx="2.6" ry="4.2" fill="#fff" fillOpacity="0.35" transform="rotate(-20 10 26)" />
          <path d="M14 42.5 C11 49, 17 54, 13 61" stroke="#15803d" strokeWidth="1" strokeOpacity="0.5" fill="none" />
        </svg>
      </div>

      {/* Right Cluster: Live swaying glossy Christmas balloons */}
      <div className="hidden md:flex items-start gap-2.5 absolute right-2 lg:right-5 xl:right-8 -top-1 opacity-95">
        {/* Emerald Green Bauble */}
        <svg
          width="28"
          height="64"
          viewBox="0 0 28 64"
          fill="none"
          className="xmas-balloon-a drop-shadow-sm hidden xl:block"
          style={{ animationDelay: '0.4s' }}
        >
          <line x1="14" y1="0" x2="14" y2="16" stroke="#d4a017" strokeWidth="1.2" />
          <rect x="11" y="15" width="6" height="4" rx="1" fill="#f59e0b" />
          <defs>
            <radialGradient id="xmasBalloonGreenR" cx="35%" cy="30%" r="65%">
              <stop offset="0%" stopColor="#6ee7b7" />
              <stop offset="55%" stopColor="#15803d" />
              <stop offset="100%" stopColor="#064e3b" />
            </radialGradient>
          </defs>
          <circle cx="14" cy="32" r="11.5" fill="url(#xmasBalloonGreenR)" />
          <ellipse cx="10" cy="27" rx="2.6" ry="4.2" fill="#fff" fillOpacity="0.35" transform="rotate(-20 10 27)" />
          <path d="M14 43.5 C17 50, 11 55, 15 63" stroke="#15803d" strokeWidth="1" strokeOpacity="0.5" fill="none" />
        </svg>

        {/* Gold Starlight Balloon */}
        <svg
          width="30"
          height="78"
          viewBox="0 0 30 78"
          fill="none"
          className="xmas-balloon-b drop-shadow-sm mt-0.5"
          style={{ animationDelay: '0.9s' }}
        >
          <line x1="15" y1="0" x2="15" y2="21" stroke="#d4a017" strokeWidth="1.2" />
          <rect x="12" y="20" width="6" height="4" rx="1" fill="#b45309" />
          <defs>
            <radialGradient id="xmasBalloonGoldR" cx="35%" cy="30%" r="65%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="55%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </radialGradient>
          </defs>
          <ellipse cx="15" cy="39" rx="12" ry="14.5" fill="url(#xmasBalloonGoldR)" />
          <ellipse cx="10.5" cy="33" rx="3" ry="4.8" fill="#fff" fillOpacity="0.45" transform="rotate(-18 10.5 33)" />
          <path d="M15 53.5 L13 57 L17 57 Z" fill="#b45309" />
          <path d="M15 57 C11 63, 19 69, 15 77" stroke="#d97706" strokeWidth="1" strokeOpacity="0.55" fill="none" />
        </svg>

        {/* Red Glossy Balloon */}
        <svg
          width="36"
          height="94"
          viewBox="0 0 36 94"
          fill="none"
          className="xmas-ornament drop-shadow-md"
          style={{ animationDelay: '0.25s' }}
        >
          <line x1="18" y1="0" x2="18" y2="30" stroke="#d4a017" strokeWidth="1.4" />
          <rect x="14" y="28" width="8" height="5" rx="1.5" fill="#f59e0b" />
          <defs>
            <radialGradient id="xmasBalloonRedR" cx="35%" cy="30%" r="65%">
              <stop offset="0%" stopColor="#f87171" />
              <stop offset="50%" stopColor="#c81e3a" />
              <stop offset="100%" stopColor="#7f1224" />
            </radialGradient>
          </defs>
          <ellipse cx="18" cy="53" rx="15" ry="18" fill="url(#xmasBalloonRedR)" />
          <ellipse cx="12.5" cy="45" rx="3.8" ry="6" fill="#fff" fillOpacity="0.32" transform="rotate(-18 12.5 45)" />
          <path d="M18 71 L15 75 L21 75 Z" fill="#9e1b32" />
          <path d="M18 75 C22 81, 14 86, 19 93" stroke="#d97706" strokeWidth="1.1" strokeOpacity="0.65" fill="none" />
        </svg>
      </div>
    </div>
  );
};
