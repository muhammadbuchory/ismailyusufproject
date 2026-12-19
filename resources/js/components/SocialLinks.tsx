import type { AcademicProfile } from '../types/academic';
import { socialProfiles } from '../lib/socialProfiles';

export function SocialLinks({
  links,
  label,
}: {
  links: AcademicProfile['socialLinks'];
  label: string;
}) {
  const activeProfiles = socialProfiles.filter(({ key }) => links?.[key]);
  if (!activeProfiles.length) return null;

  return (
    <nav className="public-social-links" aria-label={label}>
      {activeProfiles.map(({ key, label: name, icon: Icon }) => (
        <a
          key={key}
          href={links?.[key]}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={name + ' (opens in a new tab)'}
          title={name}
        >
          <Icon size={16} aria-hidden="true" />
        </a>
      ))}
    </nav>
  );
}
