import React from 'react';
import { CmsData, TechDomain } from '../types';
import { inferInquiryTypeFromFormat } from '../data/deliveryFormats';
import { PerformanceSection } from './PerformanceSection';
import { WhoWeAreSection } from './WhoWeAreSection';
import { TrainingProofSection } from './TrainingProofSection';
import { TestimonialsSection } from './TestimonialsSection';
import { LearningOptionsSection } from './LearningOptionsSection';
import { WhyChooseSection } from './WhyChooseSection';
import { TechDomainsSection } from './TechDomainsSection';
import { PathwaySection } from './PathwaySection';
import { ExamPrepSection } from './ExamPrepSection';
import { BlogSection } from './BlogSection';
import { HomeFaqSection } from './HomeFaqSection';
import { FinalCtaSection } from './FinalCtaSection';
import { BlogSummary } from '../types';

interface HomeBelowFoldProps {
  cmsData: CmsData;
  displayedDomains: TechDomain[];
  blogSummaries: BlogSummary[];
  isLoadingBlogs: boolean;
  onOpenAdvisorModal: (
    type?: 'advisor' | 'corporate_quote' | 'demo' | 'course_info',
    domain?: string,
    preferredFormat?: string
  ) => void;
  onOpenCoursesModal: (domain?: string) => void;
  onSelectDomain: (domain: TechDomain) => void;
  onNavigateAbout: () => void;
  onSelectExamPrepSlug: (slug: string) => void;
  onViewExamPrepHub: () => void;
  onSelectBlogSlug: (slug: string) => void;
  onViewAllBlogs: () => void;
  onNavigateLink: (href: string) => void;
  onOpenImageLightbox: (image: { url: string; title: string; subtitle: string; description: string; region: string }) => void;
}

export const HomeBelowFold: React.FC<HomeBelowFoldProps> = ({
  cmsData,
  displayedDomains,
  blogSummaries,
  isLoadingBlogs,
  onOpenAdvisorModal,
  onOpenCoursesModal,
  onSelectDomain,
  onNavigateAbout,
  onSelectExamPrepSlug,
  onViewExamPrepHub,
  onSelectBlogSlug,
  onViewAllBlogs,
  onNavigateLink,
  onOpenImageLightbox,
}) => {
  return (
    <div className="defer-render">
      {/* 5. Elevate Team's Performance Section */}
      <PerformanceSection
        title={cmsData.performanceSection.title}
        description={cmsData.performanceSection.description}
        ctaLabel={cmsData.performanceSection.ctaButton.label}
        onCtaClick={() => onOpenAdvisorModal('corporate_quote')}
      />

      {/* 6. Who We Are Section */}
      <WhoWeAreSection
        title={cmsData.whoWeAreSection.title}
        description={cmsData.whoWeAreSection.description}
        cards={cmsData.whoWeAreSection.cards}
        ctaLabel={cmsData.whoWeAreSection.ctaButton.label}
        onCtaClick={onNavigateAbout}
      />

      {/* Verified Live & Onsite Training Proofs */}
      <TrainingProofSection
        onOpenAdvisorModal={(type, domain) =>
          onOpenAdvisorModal(
            (type as 'advisor' | 'corporate_quote' | 'demo' | 'course_info') || 'corporate_quote',
            domain
          )
        }
        onOpenImageLightbox={onOpenImageLightbox}
      />

      {/* What Corporate Teams Say Testimonials */}
      <TestimonialsSection
        testimonialsTitle={cmsData.testimonialsTitle}
        testimonialsSubtitle={cmsData.testimonialsSubtitle}
        testimonials={cmsData.testimonials}
      />

      {/* 7. Exploring Your Learning Options */}
      <LearningOptionsSection
        title={cmsData.learningOptionsSection.title}
        cards={cmsData.learningOptionsSection.cards}
        onSelectOption={(opt) =>
          onOpenAdvisorModal(
            opt.inquiryType || inferInquiryTypeFromFormat(opt.title),
            'General',
            opt.selectValue || opt.title
          )
        }
      />

      {/* 8. Why Choose Learnify? */}
      <WhyChooseSection
        title={cmsData.whyChooseSection.title}
        subtitle={cmsData.whyChooseSection.subtitle}
        cards={cmsData.whyChooseSection.cards}
      />

      {/* 9. Explore Technology Domains */}
      <TechDomainsSection
        title={cmsData.techDomainsSection.title}
        subtitle={cmsData.techDomainsSection.subtitle}
        viewAllText={cmsData.techDomainsSection.viewAllText}
        viewAllHref={cmsData.techDomainsSection.viewAllHref}
        domains={displayedDomains}
        onSelectDomain={onSelectDomain}
        onViewAll={() => onOpenCoursesModal('all')}
      />

      {/* 10. Pathway to Excellence Progress Bar */}
      <PathwaySection
        title={cmsData.pathwaySection.title}
        subtitle={cmsData.pathwaySection.subtitle}
        steps={cmsData.pathwaySection.steps}
      />

      {/* 10a. Homepage High-Demand Exam Prep & Calculators Section */}
      <ExamPrepSection
        onSelectResource={onSelectExamPrepSlug}
        onViewExamPrepHub={onViewExamPrepHub}
      />

      {/* 10b. Homepage Editorial Certification Blogs Section */}
      <BlogSection
        summaries={blogSummaries}
        isLoading={isLoadingBlogs}
        onSelectBlog={onSelectBlogSlug}
        onViewAllBlogs={onViewAllBlogs}
      />

      {/* 10c. Homepage AEO Track Comparison & Verified FAQs */}
      <HomeFaqSection onNavigateLink={onNavigateLink} />

      {/* 11. Final CTA Banner */}
      <FinalCtaSection
        title={cmsData.finalCtaSection.title}
        subtitle={cmsData.finalCtaSection.subtitle}
        primaryCtaLabel={cmsData.finalCtaSection.primaryCta.label}
        secondaryCtaLabel={cmsData.finalCtaSection.secondaryCta.label}
        onPrimaryCta={() => onOpenCoursesModal('all')}
        onSecondaryCta={() => onOpenAdvisorModal('demo')}
      />
    </div>
  );
};
