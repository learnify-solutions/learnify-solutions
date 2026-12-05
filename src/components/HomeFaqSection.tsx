import React, { useState } from 'react';
import { ChevronDown, ArrowRight, BookOpen } from 'lucide-react';
import { HOME_AEO_FAQS, HOME_COMPARISON_ROWS } from '../data/homeAeoData';

interface HomeFaqSectionProps {
  onNavigateLink: (href: string) => void;
}

export const HomeFaqSection: React.FC<HomeFaqSectionProps> = ({ onNavigateLink }) => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigateLink(href);
  };

  return (
    <section
      id="home-aeo-faq"
      aria-labelledby="home-aeo-heading"
      className="w-full bg-[#f8fafc] py-16 md:py-20 border-t border-slate-200"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Top Quick-Compare Matrix for Learners & Answer Engines */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-3xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[#c24e0d]">
                Official Partner Tracks Overview
              </p>
              <h2
                id="home-aeo-heading"
                className="text-2xl sm:text-3xl font-bold text-[#152e4d] tracking-tight [text-wrap:balance]"
              >
                Top IT Certification Bootcamps at Learnify Solutions
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Delivered via Online Training, Offline classrooms, Onsite at your premises, Fly-Me-a-Trainer (FMAT), 1-on-1 mentoring, and Corporate Bootcamps—with guided practical labs and 365-day HD replays globally.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs font-bold shrink-0">
              <a
                href="/comptia-training"
                onClick={(e) => handleLinkClick(e, '/comptia-training')}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-[#152e4d] hover:border-[#ea6d24] hover:text-[#ea6d24] transition-colors"
              >
                <span>CompTIA Portal</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
              <a
                href="/microsoft-training"
                onClick={(e) => handleLinkClick(e, '/microsoft-training')}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-[#152e4d] hover:border-[#ea6d24] hover:text-[#ea6d24] transition-colors"
              >
                <span>Microsoft Portal</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-[#f8fafc] border-b border-slate-200 text-[#152e4d] font-bold">
                  <th scope="col" className="py-3 px-4">Certification Program</th>
                  <th scope="col" className="py-3 px-4 whitespace-nowrap">Vendor</th>
                  <th scope="col" className="py-3 px-4 whitespace-nowrap">Exam Code</th>
                  <th scope="col" className="py-3 px-4">Target Career Role</th>
                  <th scope="col" className="py-3 px-4 whitespace-nowrap">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {HOME_COMPARISON_ROWS.map((row) => (
                  <tr key={row.examCode} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-semibold text-[#152e4d]">
                      <a
                        href={row.href}
                        onClick={(e) => handleLinkClick(e, row.href)}
                        className="hover:text-[#ea6d24] hover:underline"
                      >
                        {row.track}
                      </a>
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{row.vendor}</td>
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-[#c24e0d] whitespace-nowrap">
                      {row.examCode}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{row.targetRole}</td>
                    <td className="py-3 px-4 text-slate-700 font-medium tabular-nums whitespace-nowrap">
                      {row.duration}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Verified FAQs Accordion */}
        <div className="max-w-4xl mx-auto bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between gap-3">
            <h2 className="text-lg sm:text-xl font-bold text-[#152e4d] flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#ea6d24]" />
              <span>Frequently Asked Questions</span>
            </h2>
            <a
              href="/exam-prep"
              onClick={(e) => handleLinkClick(e, '/exam-prep')}
              className="text-xs font-semibold text-[#c24e0d] hover:underline hidden sm:inline-flex items-center min-h-[36px] py-1 px-1.5"
            >
              Try Free Exam Simulators →
            </a>
          </div>
          <div className="divide-y divide-slate-200">
            {HOME_AEO_FAQS.map((faq, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div key={faq.q} className="bg-white">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
                  >
                    <span className="text-sm sm:text-base font-bold text-[#152e4d]">{faq.q}</span>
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
    </section>
  );
};
