import type { socialProfiles } from '../lib/socialProfiles';

export type Visibility = 'public' | 'extended' | 'private';
export interface AcademicRecord {
  id: string;
  title: string;
  year: number;
  category: string;
  summary: string;
  content?: string;
  visibility: Visibility;
  institution?: string;
  period?: string;
  status?: string;
  start?: string;
  end?: string;
  funding?: string;
  scheme?: string;
  reference?: string;
  team?: string[];
  objectives?: string[];
  keywords?: string[];
  authors?: string;
  journal?: string;
  indexing?: string;
  citation?: string;
  thesis?: string;
  supervisor?: string;
  abstract?: string;
  code?: string;
  credits?: number;
  role?: string;
  language?: string;
  mode?: string;
  type?: string;
  area?: string;
  date?: string;
  location?: string;
  media?: string;
  video?: string;
  url?: string;
}
export interface AcademicProfile {
  name: string;
  brandName: string;
  initials: string;
  role: string;
  institution: string;
  country: string;
  email: string;
  office: string;
  statement: string;
  bio: string;
  interests: string[];
  notice: string;
  portrait?: string;
  socials: string[];
  socialLinks?: Partial<Record<(typeof socialProfiles)[number]['key'], string>>;
}
export interface Statistic {
  label: string;
  value: number;
  note: string;
}
export interface Voice {
  status?: 'published' | 'unpublished';
  id: string;
  name: string;
  position: string;
  institution: string;
  quote: string;
}
export interface PortfolioProps {
  contactCaptcha?: {
    required: boolean;
    siteKey: string | null;
    question?: string | null;
  };
  testimonialCaptcha?: PortfolioProps['contactCaptcha'];
  contactSent?: boolean;
  section: string;
  profile: AcademicProfile;
  catalog: Record<string, { title: string; subtitle: string }>;
  statistics: Statistic[];
  records?: AcademicRecord[];
  research?: AcademicRecord[];
  publications?: AcademicRecord[];
  education?: AcademicRecord[];
  news?: AcademicRecord[];
  awards?: AcademicRecord[];
  voices?: Voice[];
  detail?: boolean;
  directoryPageSize?: number;
  cvMode?: Visibility;
  cvModes?: string[];
  workspace?: Workspace;
  cvSections?: Record<string, AcademicRecord[]>;
}
export type SubmissionStatus =
  'Draft' | 'Pending Review' | 'Approved' | 'Rejected';
export interface Submission extends Omit<AcademicRecord, 'status'> {
  module: string;
  owned: boolean;
  statusLabel?: string;
  status: SubmissionStatus;
  visibility: Visibility;
  evidence: { name: string; size: number } | null;
  hasEvidence?: boolean;
  submittedBy: string;
  submittedDate: string;
  feedback?: string;
}

export interface RecordField {
  name: string;
  label: string;
  type: string;
}

export interface PortfolioMedia {
  id: string;
  kind: 'image' | 'video';
  label: string;
  bytes: number;
}

export interface RolePermissions {
  panels: string[];
  modules: string[];
  actions: string[];
}

export interface WorkspaceRoleSettings {
  panels: Record<string, string>;
  actions: Record<string, string>;
  roles: { id: number; name: string; permissions: RolePermissions }[];
}

export interface Workspace {
  user: { id: number; name: string; role: string };
  allowedPanels: string[];
  allowedActions: string[];
  roleOptions: string[];
  roleSettings: WorkspaceRoleSettings | null;
  moduleFields: Record<string, RecordField[]>;
  selectedModule: string | null;
  panel: string;
  media: PortfolioMedia[];
  uploadedMediaId: string | null;
  submissions: (Submission & { module: string })[];
  published: (AcademicRecord & { key: number; module: string })[];
  messages: {
    id: number;
    name: string;
    email: string;
    subject: string;
    message: string;
    read_at: string | null;
  }[];
  users: {
    id: number;
    name: string;
    username: string | null;
    email: string;
    role: string;
  }[];
  credentials: {
    id: number;
    mode: string;
    expires_at: string;
    revoked_at: string | null;
    expired: boolean;
  }[];
  issuedCode: string | null;
  cvModes: string[];
  directoryPageSize: number;
  voices: Voice[];
}
