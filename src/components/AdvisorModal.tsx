import React, { useState } from 'react';
import { X, CheckCircle, Send, Building2, User, Mail, MessageSquare, Layers, MessageCircle } from 'lucide-react';
import { submitLead } from '../services/cmsService';
import { LeadSubmission } from '../types';
import { trackEvent, trackLeadSubmission } from '../utils/analytics';
import { PhoneCountryInput } from './PhoneCountryInput';
import {
  DELIVERY_FORMAT_OPTIONS,
  isEnterpriseDeliveryFormat,
  normalizeDeliveryFormatValue,
} from '../data/deliveryFormats';

interface AdvisorModalProps {
  isOpen: boolean;
  onClose: () => void;
  inquiryType?: LeadSubmission['inquiryType'];
  defaultDomain?: string;
  defaultPreferredFormat?: string;
  onLeadSubmitted?: () => void;
  isCiscoAuthorized?: boolean;
}

export const AdvisorModal: React.FC<AdvisorModalProps> = ({
  isOpen,
  onClose,
  inquiryType = 'advisor',
  defaultDomain = 'General',
  defaultPreferredFormat,
  onLeadSubmitted,
  isCiscoAuthorized = false,
}) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedDomain, setSelectedDomain] = useState(defaultDomain);
  const [preferredFormat, setPreferredFormat] = useState<string>('Online Training');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  React.useEffect(() => {
    if (isOpen) {
      setSelectedDomain(defaultDomain || 'General');
      if (defaultPreferredFormat) {
        setPreferredFormat(normalizeDeliveryFormatValue(defaultPreferredFormat));
      } else if (inquiryType === 'corporate_quote') {
        setPreferredFormat('Corporate Bootcamps');
      } else {
        setPreferredFormat('Online Training');
      }
      setIsSuccess(false);
      setErrorMessage('');
    }
  }, [defaultDomain, defaultPreferredFormat, inquiryType, isOpen]);

  if (!isOpen) return null;

  const isEnterprise = inquiryType === 'corporate_quote' || isEnterpriseDeliveryFormat(preferredFormat);
  const getEffectiveInquiryType = (): LeadSubmission['inquiryType'] => {
    if (inquiryType === 'demo') return 'demo';
    if (inquiryType === 'course_info') return 'course_info';
    if (isEnterprise) return 'corporate_quote';
    if (
      inquiryType === 'advisor' ||
      inquiryType === 'corporate_quote' ||
      inquiryType === 'syllabus_download' ||
      inquiryType === 'exam_prep' ||
      inquiryType === 'batch_reservation' ||
      inquiryType === 'general_contact'
    ) {
      return inquiryType;
    }
    return 'advisor';
  };
  const effectiveInquiryType = getEffectiveInquiryType();

  const whatsappHref = `https://wa.me/918810255422?text=${encodeURIComponent(
    `Hi Learnify Solutions, I would like fee & schedule details for ${preferredFormat}${
      selectedDomain && selectedDomain !== 'General' ? ` (${selectedDomain})` : ''
    }.`
  )}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setIsSubmitting(true);

    try {
      await submitLead({
        fullName,
        email,
        company,
        phone,
        inquiryType: effectiveInquiryType,
        selectedDomain,
        preferredFormat,
        message: message
          ? `${message} [Format: ${preferredFormat}]`
          : `Requested ${preferredFormat} details (${selectedDomain})`,
      });

      setIsSuccess(true);
      trackLeadSubmission(effectiveInquiryType, `${selectedDomain} (${preferredFormat})`);
      if (onLeadSubmitted) onLeadSubmitted();
    } catch (err: any) {
      setErrorMessage(err.message || 'An error occurred. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getTitle = () => {
    if (preferredFormat === 'Fly-Me-a-Trainer (FMAT)') {
      return 'Request Fly-Me-a-Trainer (FMAT) Quote';
    }
    if (preferredFormat === 'Onsite Training') {
      return 'Request Onsite Corporate Training';
    }
    switch (effectiveInquiryType) {
      case 'corporate_quote':
        return 'Request Corporate Training Plan';
      case 'demo':
        return 'Request Enterprise Demo';
      case 'course_info':
        return 'Course Syllabus & Enrollment';
      default:
        return 'Talk to a Learning Advisor';
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div
        id="advisor-modal-card"
        className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-7 shadow-2xl border border-slate-200 relative animate-in fade-in zoom-in-95 duration-150 max-h-[94vh] overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-slate-700 p-1.5 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        {isSuccess ? (
          <div className="text-center py-6 space-y-4">
            <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle className="w-10 h-10" />
            </div>
            <h3 className="text-2xl font-bold text-[#1b5a88]">Request Received!</h3>
            <p className="text-slate-600 text-sm max-w-sm mx-auto">
              Thank you, <span className="font-semibold">{fullName}</span>. Our advisor will connect with you at <span className="font-semibold">{email}</span> regarding <span className="font-semibold text-[#ea6d24]">{preferredFormat}</span> within 24 hours.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  trackEvent('whatsapp_click', {
                    source: 'advisor_modal_confirmed',
                    preferred_format: preferredFormat,
                    event_category: 'Leads',
                  })
                }
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold px-5 py-2.5 rounded-md transition-colors inline-flex items-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Fast-Track on WhatsApp</span>
              </a>
              <button
                onClick={() => {
                  setIsSuccess(false);
                  onClose();
                }}
                className="bg-[#ea6d24] hover:bg-[#d85e19] text-white text-sm font-semibold px-6 py-2.5 rounded-md transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="pr-8">
              <h3 className="text-xl sm:text-2xl font-bold text-[#1b5a88]">
                {getTitle()}
              </h3>
              <p className="text-slate-600 text-xs sm:text-sm mt-1">
                Choose your preferred delivery mode and our solution architects will send tailored dates &amp; pricing.
              </p>
            </div>

            {errorMessage && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                {errorMessage}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label htmlFor="advisor-format" className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Training Delivery Format *
                </label>
                <div className="relative">
                  <Layers className="w-4 h-4 text-[#ea6d24] absolute left-3 top-3 pointer-events-none" />
                  <select
                    id="advisor-format"
                    value={preferredFormat}
                    onChange={(e) => setPreferredFormat(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 text-sm font-medium rounded-md border border-slate-300 bg-white text-[#152e4d] focus:outline-none focus:ring-2 focus:ring-[#ea6d24] focus:border-transparent"
                  >
                    {DELIVERY_FORMAT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="advisor-full-name" className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Full Name *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    id="advisor-full-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Jane Doe"
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-md border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#ea6d24] focus:border-transparent"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="advisor-email" className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Work Email *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    id="advisor-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="jane@company.com"
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-md border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#ea6d24] focus:border-transparent"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-5">
                  <label htmlFor="advisor-company" className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    {isEnterprise ? 'Company / Location *' : 'Company / Org'}
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      id="advisor-company"
                      type="text"
                      required={isEnterprise}
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      placeholder={isEnterprise ? 'Acme · City/Country' : 'Acme Corp'}
                      className="w-full pl-9 pr-3 py-2.5 text-sm rounded-md border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#ea6d24] focus:border-transparent"
                    />
                  </div>
                </div>

                <div className="sm:col-span-7">
                  <label htmlFor="advisor-phone" className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Phone / WhatsApp *
                  </label>
                  <PhoneCountryInput
                    id="advisor-phone"
                    value={phone}
                    onChange={(val) => setPhone(val)}
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="advisor-domain" className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Primary Technology Domain
                </label>
                <select
                  id="advisor-domain"
                  value={selectedDomain}
                  onChange={(e) => setSelectedDomain(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm rounded-md border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#ea6d24] focus:border-transparent"
                >
                  {selectedDomain &&
                    ![
                      'General',
                      'Cloud Computing',
                      'Cybersecurity',
                      'Artificial Intelligence',
                      'DevOps',
                      'Microsoft Solutions',
                      'Cisco Networking',
                      'IT Infrastructure',
                    ].includes(selectedDomain) && (
                      <option value={selectedDomain}>{selectedDomain}</option>
                    )}
                  <option value="General">All Domains / Customized Roadmap</option>
                  <option value="Cloud Computing">Cloud Computing (AWS / Azure / GCP)</option>
                  <option value="Cybersecurity">Cybersecurity (CompTIA / CISSP / SecOps)</option>
                  <option value="Artificial Intelligence">Artificial Intelligence & LLMs</option>
                  <option value="DevOps">DevOps (Docker / Kubernetes / CI/CD)</option>
                  <option value="Microsoft Solutions">Microsoft Solutions & M365</option>
                  {isCiscoAuthorized ? (
                    <option value="Cisco Networking">Cisco Networking & CCNA</option>
                  ) : (
                    <option value="IT Infrastructure">IT Infrastructure & Linux</option>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  {isEnterprise
                    ? 'Team Size, Target City & Preferred Dates'
                    : 'Specific Requirements or Learner Count'}
                </label>
                <div className="relative">
                  <MessageSquare className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <textarea
                    rows={2}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={
                      isEnterprise
                        ? 'e.g. 12 engineers in Riyadh / London / Lagos, preferred dates, bulk vouchers...'
                        : 'Tell us about your target certification, preferred city/timezone, or timeline...'
                    }
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-md border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#ea6d24] focus:border-transparent"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-[#ea6d24] hover:bg-[#d85e19] text-white font-semibold text-sm py-3 rounded-md transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
              >
                <Send className="w-4 h-4" />
                <span>
                  {isSubmitting
                    ? 'Submitting Request...'
                    : isEnterprise
                    ? `Request ${preferredFormat} Quote`
                    : 'Submit Request'}
                </span>
              </button>

              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  trackEvent('whatsapp_click', {
                    source: 'advisor_modal',
                    preferred_format: preferredFormat,
                    event_category: 'Leads',
                  })
                }
                className="w-full py-2.5 px-4 rounded-md border border-emerald-600/30 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4 text-emerald-600" />
                <span>Need faster pricing? Chat on WhatsApp ({preferredFormat})</span>
              </a>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
