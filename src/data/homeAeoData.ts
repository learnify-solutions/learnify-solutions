export interface AeoFaqItem {
  q: string;
  a: string;
}

export interface AeoComparisonRow {
  track: string;
  vendor: 'CompTIA' | 'Microsoft' | 'AWS' | 'Cloud Native';
  examCode: string;
  targetRole: string;
  duration: string;
  href: string;
}

export const HOME_AEO_FAQS: AeoFaqItem[] = [
  {
    q: 'What does Learnify Solutions specialize in?',
    a: 'Learnify Solutions is an Authorized CompTIA & Microsoft Training Partner delivering Online Training, Offline classroom programs, Onsite Training at client premises, Fly-Me-a-Trainer (FMAT) worldwide, 1-on-1 coaching, and Corporate Bootcamps across CompTIA, Microsoft Azure, Power BI, Copilot, AWS, and Kubernetes (CKA/CKS).',
  },
  {
    q: 'What training delivery formats are available — Online, Offline, Onsite, or FMAT?',
    a: 'We offer 6 instructor-led formats (never pre-recorded playlists): Online Training (live virtual), Offline Training (traditional face-to-face classroom), Onsite Training (delivered at your organization premises), Fly-Me-a-Trainer (FMAT — certified trainer flown anywhere in the world for larger groups), 1-on-1 Training, and Corporate Bootcamps—all backed by 365-day HD recordings.',
  },
  {
    q: 'What is Learnify Solutions’ exam pass rate and how are labs delivered?',
    a: 'Learnify reports a 98.4% first-attempt certification pass rate. Practical labs are delivered via live instructor-guided lab walkthroughs that run cleanly on any standard Windows, macOS, or Linux laptop.',
  },
  {
    q: 'Which regions, timezones, and payment currencies are supported?',
    a: 'Live batches run across Kenya, Ghana, Tanzania, Angola, Mozambique, Nigeria, South Africa, Egypt, UAE, Saudi Arabia, UK, Europe, USA, Singapore, and India—aligned to EAT, WAT, GMT, SAST, GST, CET, EST, and IST with USD, GBP, EUR, AED, SAR, ZAR, SGD, and INR billing.',
  },
  {
    q: 'Does Learnify provide free practice exams and calculators before enrolling?',
    a: 'Yes. Anyone can use our free interactive exam simulators (SY0-701, AZ-104, PL-300, N10-009, AI-102, SAA-C03), CLI/port cheat sheets, and multi-currency Exam Cost & Salary ROI Calculator at /exam-prep.',
  },
  {
    q: 'Can organizations book Onsite Training, Fly-Me-a-Trainer (FMAT), or Corporate Bootcamps via Purchase Orders?',
    a: 'Yes. Organizations with teams or larger groups can book Online, Offline classroom, Onsite Training at their premises, Fly-Me-a-Trainer (FMAT) anywhere in the world, or private Corporate Bootcamps with bulk certification programs via Corporate Purchase Orders (POs) aligned to EU NIS2/DORA, BSI C5, UK NCSC, UAE NESA, Saudi NCA, and South Africa POPIA.',
  },
];

export const HOME_COMPARISON_ROWS: AeoComparisonRow[] = [
  {
    track: 'CompTIA Security+',
    vendor: 'CompTIA',
    examCode: 'SY0-701',
    targetRole: 'SOC Analyst & Cybersecurity Engineer',
    duration: '40 Hours',
    href: '/course/course-comptia-security-plus',
  },
  {
    track: 'CompTIA Network+',
    vendor: 'CompTIA',
    examCode: 'N10-009',
    targetRole: 'Network & Infrastructure Administrator',
    duration: '40 Hours',
    href: '/course/course-comptia-network-plus',
  },
  {
    track: 'Microsoft Azure Administrator',
    vendor: 'Microsoft',
    examCode: 'AZ-104',
    targetRole: 'Cloud Administrator & Azure Engineer',
    duration: '32 Hours',
    href: '/course/course-azure-104',
  },
  {
    track: 'Microsoft Power BI Data Analyst',
    vendor: 'Microsoft',
    examCode: 'PL-300',
    targetRole: 'BI Analyst & Enterprise Data Specialist',
    duration: '24 Hours',
    href: '/course/course-ms-pl-300',
  },
  {
    track: 'Microsoft Azure AI Engineer',
    vendor: 'Microsoft',
    examCode: 'AI-102',
    targetRole: 'Applied Generative AI & RAG Developer',
    duration: '32 Hours',
    href: '/course/course-ms-ai-102',
  },
  {
    track: 'AWS Certified Solutions Architect',
    vendor: 'AWS',
    examCode: 'SAA-C03',
    targetRole: 'Cloud Solutions Architect',
    duration: '40 Hours',
    href: '/course/course-aws-solutions',
  },
  {
    track: 'Certified Kubernetes Administrator',
    vendor: 'Cloud Native',
    examCode: 'CKA',
    targetRole: 'Platform & DevOps Engineer',
    duration: '32 Hours',
    href: '/course/course-kubernetes-cka',
  },
];

export const CORPORATE_AEO_FAQS: AeoFaqItem[] = [
  {
    q: 'What currencies and invoicing options are supported for Corporate Purchase Orders?',
    a: 'Learnify Solutions issues formal vendor onboarding packets, quotes, and Corporate Purchase Order (PO) invoices in USD, GBP, EUR, AED, SAR, ZAR, SGD, and INR for enterprise, government, banking, telecom, and energy teams.',
  },
  {
    q: 'Which regional compliance frameworks do Learnify enterprise bootcamps support?',
    a: 'Our corporate cybersecurity and cloud programs map directly to EU NIS2 & DORA, Germany BSI C5, UK NCSC Cyber Essentials, UAE NESA & ADHICS, Saudi NCA ECC, and South Africa POPIA / East & West Africa regulatory standards.',
  },
  {
    q: 'Can you tailor labs and case studies to our company’s live production stack?',
    a: 'Yes. For private team batches of 5 to 500+ engineers, we combine official CompTIA, Microsoft, AWS, and CNCF exam objectives with tailored architecture labs matching your internal cloud, SOC, or Power BI environment.',
  },
  {
    q: 'How do Onsite Training and Fly-Me-a-Trainer (FMAT) work for global teams?',
    a: 'With Onsite Training, our certified instructors come directly to your office premises with customized curricula. With Fly-Me-a-Trainer (FMAT), we fly a certified trainer to your chosen city anywhere in the world—ideal for larger corporate groups, regional hubs, and private bulk certification bootcamps.',
  },
  {
    q: 'How fast can a private corporate cohort start across distributed timezones?',
    a: 'Online Corporate Bootcamps typically launch within 5 to 10 business days across EAT, WAT, GMT/BST, CET, GST, SAST, EST, or IST working hours, while Onsite and Fly-Me-a-Trainer (FMAT) deployments are coordinated rapidly around your team location and schedule.',
  },
];
