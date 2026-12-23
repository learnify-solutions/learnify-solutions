export interface SeasonalOfferConfig {
  /** Flip to false to instantly remove the Christmas banner & decorations sitewide */
  enabled: boolean;
  /** Identifier for tracking or referencing this campaign */
  id: string;
  /**
   * Optional ISO expiry date/time. Once passed, the offer automatically hides
   * and the website reverts cleanly to the standard Learnify top banner.
   * Set to null to keep active until `enabled` is set to false.
   */
  expiresAt: string | null;
  badge: string;
  discountHighlight: string;
  offerText: string;
  promoCode: string;
  ctaLabel: string;
  advisorDomainLabel: string;
  /** Set true to display gentle live floating Christmas balloons & fairy lights */
  showFestiveDecor: boolean;
}

export const SEASONAL_OFFER: SeasonalOfferConfig = {
  enabled: true,
  id: 'christmas-2026',
  expiresAt: '2026-12-31T23:59:59Z',
  badge: 'Christmas Day Offer',
  discountHighlight: '25% OFF',
  offerText: 'on All Courses',
  promoCode: 'XMAS25',
  ctaLabel: 'Claim 25% Off',
  advisorDomainLabel: 'Christmas Offer – 25% OFF All Courses (Code: XMAS25)',
  showFestiveDecor: true,
};

export function isSeasonalOfferActive(now: Date = new Date()): boolean {
  if (!SEASONAL_OFFER.enabled) return false;
  if (SEASONAL_OFFER.expiresAt) {
    const expiry = new Date(SEASONAL_OFFER.expiresAt);
    if (!Number.isNaN(expiry.getTime()) && now.getTime() > expiry.getTime()) {
      return false;
    }
  }
  return true;
}
