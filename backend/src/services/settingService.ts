import { SystemSetting } from '../models';

export interface SystemConfigValues {
  institutionName: string;
  institutionTagline: string;
  institutionEmail: string;
  institutionPhone: string;
  institutionAddress: string;
  registrationNumberPrefix: string;
  minFeeClearancePercent: number;
  maxCreditsPerSemester: number;
  minCreditsPerSemester: number;
  allowStudentPaymentSubmission: boolean;
}

export const DEFAULT_SETTINGS: Array<{
  key: string;
  value: unknown;
  category: string;
  description: string;
}> = [
  {
    key: 'institutionName',
    value: 'St. Henry University',
    category: 'INSTITUTION',
    description: 'Official university name displayed across portals and PDF reports'
  },
  {
    key: 'institutionTagline',
    value: 'Lux Mundi • Veritas • Sapientia • Virtus',
    category: 'INSTITUTION',
    description: 'University motto or tagline'
  },
  {
    key: 'institutionEmail',
    value: 'registrar@sthenry.ac.ug',
    category: 'INSTITUTION',
    description: 'Primary registrar contact email'
  },
  {
    key: 'institutionPhone',
    value: '+256 392 730 321',
    category: 'INSTITUTION',
    description: 'Primary university telephone'
  },
  {
    key: 'institutionAddress',
    value: 'Kampala, Uganda',
    category: 'INSTITUTION',
    description: 'Official university postal/physical address'
  },
  {
    key: 'registrationNumberPrefix',
    value: 'SHU',
    category: 'REGISTRATION',
    description: 'Prefix used when generating student registration numbers'
  },
  {
    key: 'minFeeClearancePercent',
    value: 50,
    category: 'FINANCE',
    description:
      'Minimum percentage of semester fees that must be verified before semester registration clearance'
  },
  {
    key: 'maxCreditsPerSemester',
    value: 24,
    category: 'REGISTRATION',
    description: 'Maximum total credit units a student can register for in one semester'
  },
  {
    key: 'minCreditsPerSemester',
    value: 3,
    category: 'REGISTRATION',
    description: 'Minimum total credit units required for semester registration'
  },
  {
    key: 'allowStudentPaymentSubmission',
    value: true,
    category: 'FINANCE',
    description:
      'Allow students to submit payment receipts for Finance verification'
  }
];

export async function getSystemConfig(): Promise<SystemConfigValues> {
  const docs = await SystemSetting.find().lean();
  const map = new Map<string, unknown>(docs.map((d) => [d.key, d.value]));

  const get = <T>(key: string, fallback: T): T =>
    map.has(key) ? (map.get(key) as T) : fallback;

  return {
    institutionName: get('institutionName', 'Aurelia University of Science & Technology'),
    institutionTagline: get(
      'institutionTagline',
      'Excellence, Integrity, and Innovation in Higher Learning'
    ),
    institutionEmail: get('institutionEmail', 'registrar@aurelia.edu'),
    institutionPhone: get('institutionPhone', '+1 (555) 234-8900'),
    institutionAddress: get(
      'institutionAddress',
      '100 University Avenue, Academic District'
    ),
    registrationNumberPrefix: get('registrationNumberPrefix', 'REG'),
    minFeeClearancePercent: Number(get('minFeeClearancePercent', 50)),
    maxCreditsPerSemester: Number(get('maxCreditsPerSemester', 24)),
    minCreditsPerSemester: Number(get('minCreditsPerSemester', 3)),
    allowStudentPaymentSubmission: Boolean(
      get('allowStudentPaymentSubmission', true)
    )
  };
}
