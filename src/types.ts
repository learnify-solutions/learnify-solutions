export interface NavigationLink {
  id: string;
  label: string;
  href: string;
  active?: boolean;
}

export interface StatItem {
  id: string;
  icon: 'star' | 'users' | 'book' | 'award' | 'globe';
  value: string;
  label: string;
}

export interface InfoCard {
  id: string;
  title: string;
  description: string;
  iconName?: string;
  badge?: string;
}

export interface TechDomain {
  id: string;
  name: string;
  tags: string;
  iconName: 'cloud' | 'shield' | 'ai' | 'devops' | 'microsoft' | 'cisco' | 'database' | 'code';
  isTrending?: boolean;
}

export interface PathwayStep {
  stepNumber: number;
  title: string;
  subtitle?: string;
}

export interface FooterColumn {
  title: string;
  links: { label: string; href: string }[];
}

export interface AboutPageData {
  hero: {
    badge: string;
    titlePrefix: string;
    titleSuffix: string;
    paragraph1: string;
    paragraph2: string;
    quote: string;
    taglineBold: string;
    taglineRest: string;
    imageUrl: string;
    imageAlt: string;
  };
  visionMission: {
    vision: {
      title: string;
      description: string;
    };
    mission: {
      title: string;
      description: string;
    };
  };
  coreValues: {
    title: string;
    values: {
      id: string;
      title: string;
      description: string;
      icon: 'award' | 'shield' | 'users' | 'trending';
    }[];
  };
  performanceCta: {
    title: string;
    description: string;
    buttonLabel: string;
  };
}

export interface CmsData {
  topBanner: {
    enabled: boolean;
    text: string;
    linkText: string;
    href: string;
    phoneNumber?: string;
    email?: string;
    mode?: 'announcement' | 'contact' | 'both';
  };
  navigation: {
    logoTitle: string;
    logoSubtitle: string;
    links: NavigationLink[];
    ctaButton: {
      label: string;
      action: string;
    };
  };
  hero: {
    badgeText?: string;
    headline: string;
    description: string;
    primaryCta: {
      label: string;
      action: string;
    };
    secondaryCta: {
      label: string;
      action: string;
    };
    imageUrl: string;
    imageAlt: string;
  };
  stats: StatItem[];
  performanceSection: {
    title: string;
    description: string;
    ctaButton: {
      label: string;
      action: string;
    };
  };
  whoWeAreSection: {
    title: string;
    description: string;
    cards: InfoCard[];
    ctaButton: {
      label: string;
      action: string;
    };
  };
  learningOptionsSection: {
    title: string;
    description?: string;
    cards: InfoCard[];
  };
  whyChooseSection: {
    title: string;
    subtitle: string;
    cards: {
      id: string;
      title: string;
      description: string;
    }[];
  };
  techDomainsSection: {
    title: string;
    subtitle: string;
    viewAllText: string;
    viewAllHref: string;
    domains: TechDomain[];
  };
  pathwaySection: {
    title: string;
    subtitle: string;
    steps: PathwayStep[];
  };
  finalCtaSection: {
    title: string;
    subtitle: string;
    primaryCta: {
      label: string;
      action: string;
    };
    secondaryCta: {
      label: string;
      action: string;
    };
  };
  aboutPage: AboutPageData;
  corporateTrainingSection: {
    deliverySubtitle: string;
    deliveryTitle: string;
    deliveryDescription: string;
    deliveryStats: {
      score: string;
      upskilled: string;
      labs: string;
    };
    deliveryCards: {
      id: string;
      locationTag: string;
      badgeText: string;
      title: string;
      description: string;
      imageUrl: string;
    }[];
    cohortCards: {
      id: string;
      badgeText: string;
      title: string;
      description: string;
      footerText: string;
      theme: 'light' | 'dark';
      imageUrl?: string;
    }[];
    testimonialsTitle: string;
    testimonialsSubtitle: string;
    testimonials: {
      id: string;
      quote: string;
      authorName: string;
      authorTitle: string;
      authorLocation: string;
      rating: number;
      initials: string;
    }[];
  };
  footer: {
    brandName: string;
    description: string;
    copyright: string;
    columns: FooterColumn[];
  };
  blogs?: BlogPost[];
}

export interface BlogTableRow {
  label: string;
  col2: string;
  col3: string;
  col4: string;
}

export interface BlogSectionBlock {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  table?: {
    caption: string;
    headers: [string, string, string, string];
    rows: BlogTableRow[];
  };
}

export interface BlogRelatedLink {
  label: string;
  href: string;
  subtitle: string;
}

export type BlogTopicTrack =
  | 'Cloud & DevOps'
  | 'Cybersecurity'
  | 'Data & AI'
  | 'Exam & Fee Guides';

export interface BlogSummary {
  slug: string;
  region: 'ae' | 'za' | 'uk' | 'de' | 'nl' | 'eu' | 'ao' | 'sa' | 'ng' | 'sg' | 'in' | 'global';
  regionLabel: string;
  topicTrack: BlogTopicTrack;
  category: string;
  title: string;
  excerpt: string;
  coverImage: string;
  readTime: string;
  updatedDate: string;
  publishedIso?: string;
  citiesCovered: string[];
  featured?: boolean;
  isCustom?: boolean;
}

export interface BlogPost {
  slug: string;
  region: 'ae' | 'za' | 'uk' | 'de' | 'nl' | 'eu' | 'ao' | 'sa' | 'ng' | 'sg' | 'in' | 'global';
  regionLabel: string;
  topicTrack?: BlogTopicTrack;
  category: string;
  title: string;
  excerpt?: string;
  coverImage?: string;
  featured?: boolean;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string;
  readTime: string;
  updatedDate: string;
  publishedIso?: string;
  citiesCovered: string[];
  intro: string;
  keyTakeaways: string[];
  sections: BlogSectionBlock[];
  relatedRegionalLinks: BlogRelatedLink[];
  faqs: Array<{ q: string; a: string }>;
  isCustom?: boolean;
}

export interface LeadSubmission {
  id: string;
  fullName: string;
  email: string;
  company?: string;
  phone?: string;
  inquiryType:
    | 'advisor'
    | 'corporate_quote'
    | 'demo'
    | 'course_info'
    | 'syllabus_download'
    | 'exam_prep'
    | 'batch_reservation'
    | 'general_contact';
  selectedDomain?: string;
  courseTitle?: string;
  courseId?: string;
  jobRole?: string;
  preferredFormat?: string;
  message?: string;
  createdAt: string;
}

export type ExamPrepCategory =
  | 'practice_test'
  | 'cheat_sheet'
  | 'interview_qa'
  | 'cost_calculator'
  | 'subnet_calculator';

export type ExamPrepTopicTrack =
  | 'Cybersecurity'
  | 'Cloud & DevOps'
  | 'Data & AI'
  | 'Networking & Infrastructure'
  | 'Career & Exam ROI';

export interface PracticeDomainWeight {
  name: string;
  weight: string;
}

export interface PracticeQuestion {
  id: string;
  domain: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export interface CheatSheetRow {
  cells: string[];
  copyText?: string;
}

export interface CheatSheetSection {
  id: string;
  title: string;
  subtitle: string;
  headers: string[];
  rows: CheatSheetRow[];
}

export interface InterviewQaItem {
  id: string;
  category: string;
  question: string;
  answer: string;
  followUpTip: string;
}

export interface ExamPrepFaq {
  q: string;
  a: string;
}

export interface ExamPrepResource {
  slug: string;
  type: ExamPrepCategory;
  topicTrack: ExamPrepTopicTrack;
  examCode: string;
  title: string;
  shortTitle: string;
  excerpt: string;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string;
  durationLabel: string;
  questionCountLabel: string;
  passingScoreLabel: string;
  relatedCourseId: string;
  relatedCourseLabel: string;
  updatedDate: string;
  publishedIso: string;
  domainWeights?: PracticeDomainWeight[];
  openPreviewCount?: number;
  questions?: PracticeQuestion[];
  cheatSheetSections?: CheatSheetSection[];
  interviewItems?: InterviewQaItem[];
  faqs: ExamPrepFaq[];
}

export interface Course {
  id: string;
  title: string;
  domain: string;
  certificationVendor: 'Cisco' | 'Microsoft' | 'CompTIA' | 'AWS' | 'Google Cloud' | 'AI & Tech' | string;
  skillLevel: 'Beginner' | 'Intermediate' | 'Advanced';
  format: 'Live Online' | 'Classroom' | 'Self-Paced';
  fastTrack?: boolean;
  imageUrl: string;
  imageAlt?: string;
  level?: 'Beginner' | 'Intermediate' | 'Advanced' | 'Enterprise';
  duration: string;
  rating: number;
  enrolled: number;
  summary: string;
  curriculum: string[];
  
  // Detailed View Fields (added for dynamic course pages)
  overview?: string;
  learningObjectives?: string[];
  prerequisites?: string[];
  outline?: {
    title: string;
    description?: string;
    items?: string[];
  }[];

  // Syllabus Backend-Driven Fields
  syllabusUrl?: string; // Custom uploaded PDF Data URI or hosted URL
  syllabusFileName?: string; // e.g. "CCNA_Official_Syllabus.pdf"
  syllabusFileSize?: string; // e.g. "2.4 MB"
  syllabusUpdatedAt?: string; // timestamp of syllabus upload

  // Cisco Certification Categorization
  ciscoCategory?: 'associate' | 'professional';
  ciscoTrack?: 'enterprise' | 'security' | 'service_provider' | 'wireless' | 'automation' | 'collaboration' | 'cybersecurity' | 'datacenter';
  ciscoExamType?: 'core' | 'concentration';
  examCode?: string;
}

export interface TrainingFeedbackSubmission {
  id: string;
  studentName: string;
  studentEmail: string;
  company?: string;
  courseName: string;
  trainerName?: string;
  batchDate?: string;
  overallRating: number;
  instructorKnowledge: number;
  instructorClarity: number;
  handsOnLabs: number;
  courseMaterial: number;
  paceAndTiming: 'Too Slow' | 'Just Right' | 'Too Fast';
  npsScore: number;
  confidenceGain: 'Very Confident' | 'Somewhat Confident' | 'Need More Practice';
  whatWentWell?: string;
  improvementSuggestions?: string;
  testimonialConsent: boolean;
  createdAt: string;
}

export type CertificateTheme = 'classic' | 'navy_gold' | 'modern';

export type SignatureStyle = 'great_vibes' | 'alex_brush' | 'pinyon' | 'sacramento' | 'caveat';

export interface TrainingCertificateData {
  certificateId: string;
  candidateName: string;
  candidateEmail?: string;
  courseName: string;
  achievementNote?: string;
  completionDate: string; // YYYY-MM-DD
  duration?: string;
  deliveryMode: 'Live Online' | 'Classroom' | 'Onsite Corporate' | '1-on-1 Coaching';
  organization?: string;
  trainerName?: string;
  signatoryName: string;
  signatoryTitle: string;
  signatoryStyle?: SignatureStyle;
  theme: CertificateTheme;
  issuedAt: string;
}

export type QuotationCurrency = 'USD' | 'INR' | 'AED' | 'GBP' | 'EUR' | 'ZAR' | 'SAR' | 'SGD';

export interface QuotationLineItem {
  id: string;
  item: string;
  description: string;
  qty: number;
  unitPrice: number;
}

export interface QuotationCustomSection {
  id: string;
  heading: string;
  content: string;
}

export interface QuotationData {
  // Company Letterhead
  companyName: string;
  companyCin: string;
  companyAddressLine1: string;
  companyAddressLine2: string;
  companyEmail: string;
  companyWebsite: string;
  footerText: string;

  // Document Meta
  documentTitle: string;
  quotationNo: string;
  quotationDate: string; // YYYY-MM-DD
  validity: string;

  // Client Block
  preparedForLabel: string;
  clientCompany: string;
  clientAttn: string;
  clientAddress: string;
  subject: string;
  greeting: string;
  introText: string;

  // Pricing & Table
  currency: QuotationCurrency;
  items: QuotationLineItem[];
  showDiscount: boolean;
  discountLabel: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  showTax: boolean;
  taxLabel: string;
  taxPercent: number;
  totalLabel: string;
  showAmountInWords: boolean;

  // Standard Narrative Sections
  showTrainingSchedule: boolean;
  trainingScheduleHeading: string;
  trainingScheduleBody: string;

  showPaymentTerms: boolean;
  paymentTermsHeading: string;
  paymentTermsBody: string;

  showBankDetails: boolean;
  bankDetailsHeading: string;
  bankDetailsBody: string;

  showNotes: boolean;
  notesHeading: string;
  notesBody: string;

  // Extra Dynamic Sections
  customSections: QuotationCustomSection[];

  // Closing & Sign-Off
  closingText: string;
  signOffGreeting: string;
  signOffName: string;
  signOffTitle: string;

  updatedAt: string;
}



