export interface DeliveryFormatMeta {
  id: string;
  title: string;
  selectValue: string;
  audienceCue: string;
  description: string;
  inquiryType: 'advisor' | 'corporate_quote';
  ctaLabel: string;
  iconKey: 'monitor' | 'users' | 'building' | 'plane' | 'user-check' | 'briefcase';
}

export const TRAINING_DELIVERY_FORMATS: DeliveryFormatMeta[] = [
  {
    id: 'opt-online',
    title: 'Online Training',
    selectValue: 'Online Training',
    audienceCue: 'Live Virtual · Global',
    description:
      'Live instructor-led virtual classes with interactive sessions, delivered from anywhere.',
    inquiryType: 'advisor',
    ctaLabel: 'Request Online Batch',
    iconKey: 'monitor',
  },
  {
    id: 'opt-offline',
    title: 'Offline Training',
    selectValue: 'Offline Training',
    audienceCue: 'In-Person Classroom',
    description:
      'Traditional classroom training with face-to-face guidance from instructors.',
    inquiryType: 'advisor',
    ctaLabel: 'Check Classroom Dates',
    iconKey: 'users',
  },
  {
    id: 'opt-onsite',
    title: 'Onsite Training',
    selectValue: 'Onsite Training',
    audienceCue: 'At Your Premises',
    description:
      'Our trainers come to your organization and deliver customized programs at your premises.',
    inquiryType: 'corporate_quote',
    ctaLabel: 'Book Onsite Training',
    iconKey: 'building',
  },
  {
    id: 'opt-fmat',
    title: 'Fly-Me-a-Trainer (FMAT)',
    selectValue: 'Fly-Me-a-Trainer (FMAT)',
    audienceCue: 'Worldwide · Larger Groups',
    description:
      'A certified trainer is flown to your chosen location anywhere in the world, ideal for larger groups.',
    inquiryType: 'corporate_quote',
    ctaLabel: 'Request FMAT Proposal',
    iconKey: 'plane',
  },
  {
    id: 'opt-1on1',
    title: '1-on-1 Training',
    selectValue: '1-on-1 Training',
    audienceCue: 'Personalized Schedule',
    description:
      'A dedicated instructor with a personalized schedule and pace.',
    inquiryType: 'advisor',
    ctaLabel: 'Book 1-on-1 Mentor',
    iconKey: 'user-check',
  },
  {
    id: 'opt-corporate-bootcamps',
    title: 'Corporate Bootcamps',
    selectValue: 'Corporate Bootcamps',
    audienceCue: 'Teams & Bulk Vouchers',
    description:
      'Private cohorts for teams, with bulk certification programs for employees.',
    inquiryType: 'corporate_quote',
    ctaLabel: 'Get Bootcamp Quote',
    iconKey: 'briefcase',
  },
];

export const DELIVERY_FORMAT_OPTIONS: Array<{
  value: string;
  label: string;
}> = [
  { value: 'Online Training', label: 'Online Training (Live Instructor-Led Virtual)' },
  { value: 'Offline Training', label: 'Offline Training (In-Person Classroom)' },
  { value: 'Onsite Training', label: 'Onsite Training (Trainer at Your Premises)' },
  { value: 'Fly-Me-a-Trainer (FMAT)', label: 'Fly-Me-a-Trainer (FMAT — Worldwide Group Delivery)' },
  { value: '1-on-1 Training', label: '1-on-1 Training (Dedicated Instructor & Pace)' },
  { value: 'Corporate Bootcamps', label: 'Corporate Bootcamps (Private Team Cohorts & Bulk Certs)' },
];

export function isEnterpriseDeliveryFormat(format?: string): boolean {
  if (!format) return false;
  const f = format.toLowerCase();
  return (
    f.includes('onsite') ||
    f.includes('fly-me') ||
    f.includes('fmat') ||
    f.includes('bootcamp') ||
    f.includes('corporate')
  );
}

export function inferInquiryTypeFromFormat(
  format?: string
): 'advisor' | 'corporate_quote' {
  return isEnterpriseDeliveryFormat(format) ? 'corporate_quote' : 'advisor';
}

export function normalizeDeliveryFormatValue(raw?: string): string {
  if (!raw) return 'Online Training';
  const r = raw.toLowerCase();
  if (r.includes('fmat') || r.includes('fly')) return 'Fly-Me-a-Trainer (FMAT)';
  if (r.includes('onsite') || r.includes('on-site')) return 'Onsite Training';
  if (r.includes('bootcamp') || r.includes('corporate') || r.includes('bulk')) return 'Corporate Bootcamps';
  if (r.includes('1-on-1') || r.includes('1 on 1') || r.includes('one-on-one')) return '1-on-1 Training';
  if (r.includes('offline') || r.includes('classroom')) return 'Offline Training';
  return 'Online Training';
}
