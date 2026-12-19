import { BookOpen, GraduationCap, Linkedin, Network } from 'lucide-react';

export const socialProfiles = [
  { key: 'googleScholar', label: 'Google Scholar', icon: GraduationCap },
  { key: 'scopus', label: 'Scopus', icon: BookOpen },
  { key: 'researchGate', label: 'ResearchGate', icon: Network },
  { key: 'linkedIn', label: 'LinkedIn', icon: Linkedin },
] as const;
