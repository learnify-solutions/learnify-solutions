import { Course } from '../types';

export interface CourseFaqItem {
  q: string;
  a: string;
}

export interface CourseSeoMeta {
  title: string;
  description: string;
  keywords: string;
  faqs: CourseFaqItem[];
}

export function buildCourseFaqs(course: Course): CourseFaqItem[] {
  const vendor = course.certificationVendor || 'Official Vendor';
  const examCode = (course.examCode || '').trim();
  const examLabel = examCode ? `${course.title} (${examCode})` : course.title;
  const durationLabel = course.duration || '5 Days (40 Hours)';
  const levelLabel = course.skillLevel || course.level || 'Intermediate';
  const prereqText =
    Array.isArray(course.prerequisites) && course.prerequisites.length > 0
      ? course.prerequisites.join(' ')
      : `Foundational IT literacy or ${levelLabel.toLowerCase()} technical exposure in ${course.domain || vendor}.`;

  const vendorUpper = vendor.toUpperCase();
  const examDeliveryNote =
    vendorUpper === 'KUBERNETES'
      ? 'administered online by the Linux Foundation / CNCF as a 100% hands-on performance-based terminal exam'
      : vendorUpper === 'AWS'
        ? 'administered globally via Pearson VUE testing centers and Pearson OnVUE online proctoring'
        : vendorUpper === 'MICROSOFT'
          ? 'administered worldwide through Pearson VUE test centers and OnVUE online proctoring (with Microsoft ESI corporate support where applicable)'
          : 'administered globally through Pearson VUE authorized testing centers and OnVUE remote proctoring';

  return [
    {
      q: `What is included in the ${examLabel} training syllabus and exam prep?`,
      a: `This ${durationLabel} ${levelLabel.toLowerCase()}-level bootcamp covers 100% of official ${vendor}${examCode ? ` ${examCode}` : ''} exam objectives with live instructor walkthroughs, structured module breakdowns, scenario practice drills, and downloadable syllabus prep.`,
    },
    {
      q: `Are hands-on labs and 365-day session recordings included with ${examCode || course.title}?`,
      a: `Yes. Every participant receives guided hands-on lab walkthroughs mapped to real ${vendor} scenarios during live training, plus 365-day HD recordings and mentor support.`,
    },
    {
      q: `How and where can I write the official ${examCode || course.title} certification exam?`,
      a: `The official ${vendor}${examCode ? ` (${examCode})` : ''} examination is ${examDeliveryNote} across North America, UK, Europe, UAE (Dubai/Abu Dhabi), South Africa (Johannesburg/Cape Town), and APAC.`,
    },
    {
      q: `What delivery formats, batch schedules, and corporate PO options are available for ${course.title}?`,
      a: `Recommended baseline: ${prereqText} Learnify Solutions delivers this program via Online Training, Offline classroom, Onsite Training at your premises, Fly-Me-a-Trainer (FMAT) globally, 1-on-1 Training, and private Corporate Bootcamps with formal Purchase Order (PO) invoicing across Africa, Middle East, UK, Europe, US, and APAC.`,
    },
  ];
}

export function buildCourseSeoMeta(course: Course): CourseSeoMeta {
  const vendor = course.certificationVendor || 'IT';
  const examCode = (course.examCode || '').trim();
  const hasExamCodeInTitle = Boolean(
    examCode && course.title.toLowerCase().includes(examCode.toLowerCase())
  );
  const codeTag = examCode && !hasExamCodeInTitle ? ` (${examCode})` : '';

  const copilotBonus =
    course.id === 'course-ms-4018-copilot' ? ' & Copilot Studio' : '';
  const aPlusBonus =
    course.id === 'course-comptia-a-plus' ? ' / 220-1201 & 220-1202 V15' : '';

  const baseTitle = `${course.title}${codeTag}${copilotBonus}`;
  const fullCandidate = `${baseTitle} Syllabus, Labs & Practice Test (2026) | Learnify`;
  const mediumCandidate = `${baseTitle} Syllabus & Practice Test 2026 | Learnify`;
  const compactCandidate = `${baseTitle} Course & Practice Test | Learnify`;

  const title =
    fullCandidate.length <= 68
      ? fullCandidate
      : mediumCandidate.length <= 68
        ? mediumCandidate
        : compactCandidate;

  const rawSummary = (course.summary || course.overview || `Master ${course.title} with hands-on labs.`).trim();
  const shortSummary =
    rawSummary.length > 155 ? `${rawSummary.slice(0, 152).replace(/\s+\S*$/, '')}...` : rawSummary;

  const description = `${shortSummary} Official ${vendor}${examCode ? ` ${examCode}` : ''}${aPlusBonus} 2026 syllabus PDF, hands-on guided labs, practice questions & 1-on-1 / corporate PO cohorts (UK, EU, UAE & SA).`;

  const keywords = [
    course.title,
    examCode,
    `${course.title} training`,
    `${vendor} ${examCode || course.title} course`,
    `${examCode || course.title} syllabus 2026`,
    `${examCode || course.title} practice test`,
    `${vendor} certification training 2026`,
    course.id === 'course-comptia-a-plus' ? 'CompTIA A+ 220-1201, CompTIA A+ 220-1202, CompTIA A+ V15 course' : '',
    course.id === 'course-ms-4018-copilot' ? 'Copilot Studio training, Microsoft 365 Copilot course UAE UK Europe' : '',
    `${course.domain} bootcamp`,
    'online offline onsite FMAT Fly-Me-a-Trainer 1-on-1 corporate bootcamp IT training, corporate PO IT certification, Learnify Solutions',
  ]
    .filter(Boolean)
    .join(', ');

  return {
    title,
    description,
    keywords,
    faqs: buildCourseFaqs(course),
  };
}
