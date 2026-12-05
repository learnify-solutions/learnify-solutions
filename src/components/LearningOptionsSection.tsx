import React from 'react';
import {
  Monitor,
  Users,
  Building2,
  Plane,
  UserCheck,
  Briefcase,
  ArrowRight,
  MessageCircle,
} from 'lucide-react';
import { InfoCard } from '../types';
import {
  TRAINING_DELIVERY_FORMATS,
  DeliveryFormatMeta,
  inferInquiryTypeFromFormat,
} from '../data/deliveryFormats';
import { trackEvent } from '../utils/analytics';

interface LearningOptionsSectionProps {
  title: string;
  cards: InfoCard[];
  onSelectOption?: (option: InfoCard & { inquiryType?: 'advisor' | 'corporate_quote'; selectValue?: string }) => void;
}

const renderFormatIcon = (iconKey?: string) => {
  switch (iconKey) {
    case 'users':
      return <Users className="w-5 h-5 text-[#ea6d24]" />;
    case 'building':
      return <Building2 className="w-5 h-5 text-[#ea6d24]" />;
    case 'plane':
      return <Plane className="w-5 h-5 text-[#ea6d24]" />;
    case 'user-check':
      return <UserCheck className="w-5 h-5 text-[#ea6d24]" />;
    case 'briefcase':
      return <Briefcase className="w-5 h-5 text-[#ea6d24]" />;
    default:
      return <Monitor className="w-5 h-5 text-[#ea6d24]" />;
  }
};

export const LearningOptionsSection: React.FC<LearningOptionsSectionProps> = ({
  title,
  cards,
  onSelectOption,
}) => {
  // Always ensure all 6 global training delivery formats appear even if legacy CMS cache has 3 items
  const resolvedFormats: Array<DeliveryFormatMeta & { rawCard?: InfoCard }> =
    cards && cards.length >= 6
      ? cards.map((card, idx) => {
          const fallback = TRAINING_DELIVERY_FORMATS[idx] || TRAINING_DELIVERY_FORMATS[0];
          return {
            ...fallback,
            id: card.id || fallback.id,
            title: card.title || fallback.title,
            selectValue: fallback.selectValue || card.title,
            description: card.description || fallback.description,
            iconKey: (card.iconName as DeliveryFormatMeta['iconKey']) || fallback.iconKey,
            inquiryType: inferInquiryTypeFromFormat(card.title || fallback.title),
            rawCard: card,
          };
        })
      : TRAINING_DELIVERY_FORMATS;

  const headingTitle =
    title && title !== 'Exploring Your Learning Options'
      ? title
      : '6 Flexible Ways We Deliver Training';

  const whatsappCorporateHref = `https://wa.me/918810255422?text=${encodeURIComponent(
    'Hi Learnify Solutions, we want pricing and schedule options for Onsite / Fly-Me-a-Trainer (FMAT) / Corporate Bootcamp training.'
  )}`;

  return (
    <section id="solutions" className="w-full bg-white py-16 md:py-20 border-t border-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Heading */}
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-[#c24e0d]">
            Individual &amp; Global Enterprise Delivery
          </p>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-[#152e4d] tracking-tight [text-wrap:balance]">
            {headingTitle}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Whether you are an individual learner or training an international department, pick the exact delivery format built around your team and location.
          </p>
        </div>

        {/* 6 Learning Mode Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {resolvedFormats.map((item) => (
            <div
              key={item.id}
              role="button"
              tabIndex={0}
              aria-label={`Select ${item.title} training format`}
              onClick={() =>
                onSelectOption &&
                onSelectOption({
                  id: item.id,
                  title: item.title,
                  description: item.description,
                  iconName: item.iconKey,
                  inquiryType: item.inquiryType,
                  selectValue: item.selectValue,
                })
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  if (onSelectOption) {
                    onSelectOption({
                      id: item.id,
                      title: item.title,
                      description: item.description,
                      iconName: item.iconKey,
                      inquiryType: item.inquiryType,
                      selectValue: item.selectValue,
                    });
                  }
                }
              }}
              className="group bg-white rounded-2xl p-6 sm:p-7 border border-slate-200/90 shadow-xs hover:shadow-md hover:border-[#ea6d24] transition-all flex flex-col justify-between text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#ea6d24] focus:ring-offset-2"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="w-11 h-11 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center shrink-0">
                    {renderFormatIcon(item.iconKey)}
                  </div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    {item.audienceCue}
                  </span>
                </div>

                <div className="space-y-2">
                  <h3 className="text-lg sm:text-xl font-bold text-[#152e4d] group-hover:text-[#ea6d24] transition-colors leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-slate-600 text-xs sm:text-sm leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>

              <div className="pt-5 mt-5 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-[#1b5a88] group-hover:text-[#ea6d24] transition-colors">
                <span>{item.ctaLabel}</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          ))}
        </div>

        {/* High-Intent Conversion Bar for Corporate / Group Planners */}
        <div className="bg-[#f8fafc] border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-bold text-[#152e4d]">
              Planning team training for 5+ employees or an international FMAT delegation?
            </p>
            <p className="text-xs text-slate-600">
              Request a formal Corporate Purchase Order (PO) quote in USD, GBP, EUR, AED, SAR, ZAR, or INR — replies under 2 hours.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() =>
                onSelectOption &&
                onSelectOption({
                  id: 'opt-corporate-bootcamps',
                  title: 'Corporate Bootcamps',
                  description: 'Private cohorts for teams, with bulk certification programs for employees.',
                  inquiryType: 'corporate_quote',
                  selectValue: 'Corporate Bootcamps',
                })
              }
              className="px-4 py-2.5 rounded-lg bg-[#c24e0d] hover:bg-[#a84209] text-white text-xs font-bold transition-colors cursor-pointer min-h-[40px]"
            >
              Get Group / FMAT Quote
            </button>
            <a
              href={whatsappCorporateHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackEvent('whatsapp_click', {
                  source: 'learning_options_bar',
                  event_category: 'Leads',
                })
              }
              className="px-4 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-colors inline-flex items-center gap-1.5 min-h-[40px]"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp Advisor</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};
