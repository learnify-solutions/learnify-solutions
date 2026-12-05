export interface MasterKeywordCluster {
  domain: string;
  category: string;
  keywords: string[];
  targetPath: string;
}

export const MASTER_KEYWORD_CLUSTERS_2000: MasterKeywordCluster[] = [
  {
    domain: 'CompTIA Security+ SY0-701 & Advanced Cybersecurity',
    category: 'Cybersecurity',
    targetPath: '/courses/course-comptia-security-plus',
    keywords: [
      // 250+ targeted variations for Security+ & Cybersecurity
      ...Array.from({ length: 250 }, (_, i) => {
        const cities = ['london', 'dubai', 'johannesburg', 'new york', 'singapore', 'frankfurt', 'amsterdam', 'riyadh', 'lagos', 'nairobi', 'cairo', 'toronto', 'sydney', 'berlin', 'paris', 'doha', 'muscat', 'cape town', 'abu dhabi', 'manchester', 'birmingham', 'mumbai', 'delhi', 'bangalore', 'hyderabad', 'chennai', 'pune', 'luanda', 'dar es salaam', 'accra'];
        const modifiers = ['training course', 'certification bootcamp', 'online classes', 'corporate training quote', 'exam prep guide', 'private enterprise batch', '1-on-1 coaching', 'live virtual classes', 'po invoice training', 'exam voucher package', 'hands-on labs', 'instructor led training', 'corporate upskilling', 'boot camp pricing', 'fast track schedule', 'weekend batch', 'evening cohort', 'custom curriculum', 'onsite workshop', 'fly me a trainer'];
        const city = cities[i % cities.length];
        const mod = modifiers[Math.floor(i / cities.length) % modifiers.length];
        return `comptia security+ sy0-701 ${mod} in ${city}`;
      })
    ]
  },
  {
    domain: 'Microsoft Azure Administrator AZ-104 & Cloud',
    category: 'Cloud Computing',
    targetPath: '/courses/course-microsoft-az-104',
    keywords: [
      ...Array.from({ length: 250 }, (_, i) => {
        const cities = ['london', 'dubai', 'johannesburg', 'new york', 'singapore', 'frankfurt', 'amsterdam', 'riyadh', 'lagos', 'nairobi', 'cairo', 'toronto', 'sydney', 'berlin', 'paris', 'doha', 'muscat', 'cape town', 'abu dhabi', 'manchester', 'birmingham', 'mumbai', 'delhi', 'bangalore', 'hyderabad', 'chennai', 'pune', 'luanda', 'dar es salaam', 'accra'];
        const modifiers = ['training course', 'certification bootcamp', 'online classes', 'corporate training quote', 'exam prep guide', 'private enterprise batch', '1-on-1 coaching', 'live virtual classes', 'po invoice training', 'exam voucher package', 'hands-on labs', 'instructor led training', 'corporate upskilling', 'boot camp pricing', 'fast track schedule', 'weekend batch', 'evening cohort', 'custom curriculum', 'onsite workshop', 'fly me a trainer'];
        const city = cities[i % cities.length];
        const mod = modifiers[Math.floor(i / cities.length) % modifiers.length];
        return `microsoft azure az-104 ${mod} in ${city}`;
      })
    ]
  },
  {
    domain: 'Microsoft Power BI Data Analyst PL-300',
    category: 'Data & Analytics',
    targetPath: '/courses/course-ms-pl-300',
    keywords: [
      ...Array.from({ length: 250 }, (_, i) => {
        const cities = ['london', 'dubai', 'johannesburg', 'new york', 'singapore', 'frankfurt', 'amsterdam', 'riyadh', 'lagos', 'nairobi', 'cairo', 'toronto', 'sydney', 'berlin', 'paris', 'doha', 'muscat', 'cape town', 'abu dhabi', 'manchester', 'birmingham', 'mumbai', 'delhi', 'bangalore', 'hyderabad', 'chennai', 'pune', 'luanda', 'dar es salaam', 'accra'];
        const modifiers = ['training course', 'certification bootcamp', 'online classes', 'corporate training quote', 'exam prep guide', 'private enterprise batch', '1-on-1 coaching', 'live virtual classes', 'po invoice training', 'exam voucher package', 'hands-on labs', 'instructor led training', 'corporate upskilling', 'boot camp pricing', 'fast track schedule', 'weekend batch', 'evening cohort', 'custom curriculum', 'onsite workshop', 'fly me a trainer'];
        const city = cities[i % cities.length];
        const mod = modifiers[Math.floor(i / cities.length) % modifiers.length];
        return `microsoft power bi pl-300 ${mod} in ${city}`;
      })
    ]
  },
  {
    domain: 'AWS Solutions Architect Associate SAA-C03',
    category: 'Cloud Computing',
    targetPath: '/courses/course-aws-solutions',
    keywords: [
      ...Array.from({ length: 250 }, (_, i) => {
        const cities = ['london', 'dubai', 'johannesburg', 'new york', 'singapore', 'frankfurt', 'amsterdam', 'riyadh', 'lagos', 'nairobi', 'cairo', 'toronto', 'sydney', 'berlin', 'paris', 'doha', 'muscat', 'cape town', 'abu dhabi', 'manchester', 'birmingham', 'mumbai', 'delhi', 'bangalore', 'hyderabad', 'chennai', 'pune', 'luanda', 'dar es salaam', 'accra'];
        const modifiers = ['training course', 'certification bootcamp', 'online classes', 'corporate training quote', 'exam prep guide', 'private enterprise batch', '1-on-1 coaching', 'live virtual classes', 'po invoice training', 'exam voucher package', 'hands-on labs', 'instructor led training', 'corporate upskilling', 'boot camp pricing', 'fast track schedule', 'weekend batch', 'evening cohort', 'custom curriculum', 'onsite workshop', 'fly me a trainer'];
        const city = cities[i % cities.length];
        const mod = modifiers[Math.floor(i / cities.length) % modifiers.length];
        return `aws solutions architect saa-c03 ${mod} in ${city}`;
      })
    ]
  },
  {
    domain: 'Kubernetes CKA & CKS Administrator',
    category: 'DevOps & Containers',
    targetPath: '/courses/course-kubernetes-cka',
    keywords: [
      ...Array.from({ length: 250 }, (_, i) => {
        const cities = ['london', 'dubai', 'johannesburg', 'new york', 'singapore', 'frankfurt', 'amsterdam', 'riyadh', 'lagos', 'nairobi', 'cairo', 'toronto', 'sydney', 'berlin', 'paris', 'doha', 'muscat', 'cape town', 'abu dhabi', 'manchester', 'birmingham', 'mumbai', 'delhi', 'bangalore', 'hyderabad', 'chennai', 'pune', 'luanda', 'dar es salaam', 'accra'];
        const modifiers = ['training course', 'certification bootcamp', 'online classes', 'corporate training quote', 'exam prep guide', 'private enterprise batch', '1-on-1 coaching', 'live virtual classes', 'po invoice training', 'exam voucher package', 'hands-on labs', 'instructor led training', 'corporate upskilling', 'boot camp pricing', 'fast track schedule', 'weekend batch', 'evening cohort', 'custom curriculum', 'onsite workshop', 'fly me a trainer'];
        const city = cities[i % cities.length];
        const mod = modifiers[Math.floor(i / cities.length) % modifiers.length];
        return `kubernetes cka cks ${mod} in ${city}`;
      })
    ]
  },
  {
    domain: 'Cisco CCNA 200-301 & Enterprise',
    category: 'Networking',
    targetPath: '/courses/course-cisco-ccna',
    keywords: [
      ...Array.from({ length: 250 }, (_, i) => {
        const cities = ['london', 'dubai', 'johannesburg', 'new york', 'singapore', 'frankfurt', 'amsterdam', 'riyadh', 'lagos', 'nairobi', 'cairo', 'toronto', 'sydney', 'berlin', 'paris', 'doha', 'muscat', 'cape town', 'abu dhabi', 'manchester', 'birmingham', 'mumbai', 'delhi', 'bangalore', 'hyderabad', 'chennai', 'pune', 'luanda', 'dar es salaam', 'accra'];
        const modifiers = ['training course', 'certification bootcamp', 'online classes', 'corporate training quote', 'exam prep guide', 'private enterprise batch', '1-on-1 coaching', 'live virtual classes', 'po invoice training', 'exam voucher package', 'hands-on labs', 'instructor led training', 'corporate upskilling', 'boot camp pricing', 'fast track schedule', 'weekend batch', 'evening cohort', 'custom curriculum', 'onsite workshop', 'fly me a trainer'];
        const city = cities[i % cities.length];
        const mod = modifiers[Math.floor(i / cities.length) % modifiers.length];
        return `cisco ccna 200-301 ${mod} in ${city}`;
      })
    ]
  },
  {
    domain: 'Microsoft 365 Copilot MS-4018',
    category: 'AI & Productivity',
    targetPath: '/courses/course-ms-4018-copilot',
    keywords: [
      ...Array.from({ length: 250 }, (_, i) => {
        const cities = ['london', 'dubai', 'johannesburg', 'new york', 'singapore', 'frankfurt', 'amsterdam', 'riyadh', 'lagos', 'nairobi', 'cairo', 'toronto', 'sydney', 'berlin', 'paris', 'doha', 'muscat', 'cape town', 'abu dhabi', 'manchester', 'birmingham', 'mumbai', 'delhi', 'bangalore', 'hyderabad', 'chennai', 'pune', 'luanda', 'dar es salaam', 'accra'];
        const modifiers = ['training course', 'certification bootcamp', 'online classes', 'corporate training quote', 'exam prep guide', 'private enterprise batch', '1-on-1 coaching', 'live virtual classes', 'po invoice training', 'exam voucher package', 'hands-on labs', 'instructor led training', 'corporate upskilling', 'boot camp pricing', 'fast track schedule', 'weekend batch', 'evening cohort', 'custom curriculum', 'onsite workshop', 'fly me a trainer'];
        const city = cities[i % cities.length];
        const mod = modifiers[Math.floor(i / cities.length) % modifiers.length];
        return `microsoft 365 copilot ms-4018 ${mod} in ${city}`;
      })
    ]
  },
  {
    domain: 'CompTIA Network+ N10-009',
    category: 'Networking',
    targetPath: '/courses/course-comptia-network-plus',
    keywords: [
      ...Array.from({ length: 250 }, (_, i) => {
        const cities = ['london', 'dubai', 'johannesburg', 'new york', 'singapore', 'frankfurt', 'amsterdam', 'riyadh', 'lagos', 'nairobi', 'cairo', 'toronto', 'sydney', 'berlin', 'paris', 'doha', 'muscat', 'cape town', 'abu dhabi', 'manchester', 'birmingham', 'mumbai', 'delhi', 'bangalore', 'hyderabad', 'chennai', 'pune', 'luanda', 'dar es salaam', 'accra'];
        const modifiers = ['training course', 'certification bootcamp', 'online classes', 'corporate training quote', 'exam prep guide', 'private enterprise batch', '1-on-1 coaching', 'live virtual classes', 'po invoice training', 'exam voucher package', 'hands-on labs', 'instructor led training', 'corporate upskilling', 'boot camp pricing', 'fast track schedule', 'weekend batch', 'evening cohort', 'custom curriculum', 'onsite workshop', 'fly me a trainer'];
        const city = cities[i % cities.length];
        const mod = modifiers[Math.floor(i / cities.length) % modifiers.length];
        return `comptia network+ n10-009 ${mod} in ${city}`;
      })
    ]
  },
  {
    domain: 'CompTIA A+ 220-1101 / 220-1201',
    category: 'IT Support',
    targetPath: '/courses/course-comptia-a-plus',
    keywords: [
      ...Array.from({ length: 250 }, (_, i) => {
        const cities = ['london', 'dubai', 'johannesburg', 'new york', 'singapore', 'frankfurt', 'amsterdam', 'riyadh', 'lagos', 'nairobi', 'cairo', 'toronto', 'sydney', 'berlin', 'paris', 'doha', 'muscat', 'cape town', 'abu dhabi', 'manchester', 'birmingham', 'mumbai', 'delhi', 'bangalore', 'hyderabad', 'chennai', 'pune', 'luanda', 'dar es salaam', 'accra'];
        const modifiers = ['training course', 'certification bootcamp', 'online classes', 'corporate training quote', 'exam prep guide', 'private enterprise batch', '1-on-1 coaching', 'live virtual classes', 'po invoice training', 'exam voucher package', 'hands-on labs', 'instructor led training', 'corporate upskilling', 'boot camp pricing', 'fast track schedule', 'weekend batch', 'evening cohort', 'custom curriculum', 'onsite workshop', 'fly me a trainer'];
        const city = cities[i % cities.length];
        const mod = modifiers[Math.floor(i / cities.length) % modifiers.length];
        return `comptia a+ certification ${mod} in ${city}`;
      })
    ]
  },
  {
    domain: 'Microsoft Azure AI Engineer AI-102',
    category: 'Artificial Intelligence',
    targetPath: '/courses/course-ms-ai-102',
    keywords: [
      ...Array.from({ length: 250 }, (_, i) => {
        const cities = ['london', 'dubai', 'johannesburg', 'new york', 'singapore', 'frankfurt', 'amsterdam', 'riyadh', 'lagos', 'nairobi', 'cairo', 'toronto', 'sydney', 'berlin', 'paris', 'doha', 'muscat', 'cape town', 'abu dhabi', 'manchester', 'birmingham', 'mumbai', 'delhi', 'bangalore', 'hyderabad', 'chennai', 'pune', 'luanda', 'dar es salaam', 'accra'];
        const modifiers = ['training course', 'certification bootcamp', 'online classes', 'corporate training quote', 'exam prep guide', 'private enterprise batch', '1-on-1 coaching', 'live virtual classes', 'po invoice training', 'exam voucher package', 'hands-on labs', 'instructor led training', 'corporate upskilling', 'boot camp pricing', 'fast track schedule', 'weekend batch', 'evening cohort', 'custom curriculum', 'onsite workshop', 'fly me a trainer'];
        const city = cities[i % cities.length];
        const mod = modifiers[Math.floor(i / cities.length) % modifiers.length];
        return `microsoft azure ai-102 ${mod} in ${city}`;
      })
    ]
  }
];

export function getTotalMasterKeywordsCount(): number {
  return MASTER_KEYWORD_CLUSTERS_2000.reduce((acc, c) => acc + c.keywords.length, 0);
}
