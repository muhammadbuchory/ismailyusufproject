import { SocialLinks } from '../components/SocialLinks';
import { usePageMotion } from '../hooks/usePageMotion';
import { BackToTop } from '../components/BackToTop';
import { Link, usePage } from '@inertiajs/react';
import { ArrowUpRight, GraduationCap, Menu, ChevronDown } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { PortfolioProps } from '../types/academic';
import { Dialog } from '../components/ui/dialog';
const groups = [
  {
    label: 'About',
    items: [
      ['Professional profile', 'profile'],
      ['Education', 'education'],
      ['Academic appointments', 'appointments'],
    ],
  },
  {
    label: 'Academic Activities',
    items: [
      ['Teaching', 'teaching'],
      ['Supervision', 'supervision'],
      ['Publishing experience', 'publishing'],
      ['Conferences', 'conferences'],
      ['Intellectual property', 'intellectual-property'],
      ['Community services', 'community'],
      ['Academic involvement', 'involvement'],
      ['Voices', 'voices'],
      ['Academic statistics', 'statistics'],
    ],
  },
  {
    label: 'Experience & Honours',
    items: [
      ['Work experience', 'work-experience'],
      ['Industry experience', 'industry-experience'],
      ['Professional memberships', 'memberships'],
      ['Awards and honours', 'awards'],
      ['Certifications', 'certifications'],
      ['Consultancy and advisory', 'consultancy'],
    ],
  },
];
export function PublicLayout({
  children,
  profile,
}: {
  children: ReactNode;
  profile: PortfolioProps['profile'];
}) {
  const [mobile, setMobile] = useState(false);
  const { url } = usePage();
  const activeSection = url.split(/[/?#]/)[1];
  const pageMotionRef = usePageMotion(url);
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <div
        className={
          Object.values(profile.socialLinks ?? {}).some(Boolean)
            ? 'utility-bar utility-bar-with-socials'
            : 'utility-bar'
        }
      >
        <div className="container">
          <span>Innovator, educator, reseacher, technologist</span>
          <SocialLinks
            label="Header social profiles"
            links={profile.socialLinks}
          />
        </div>
      </div>
      <header className="site-header">
        <div className="container identity-row">
          <Link href="/" className="brand">
            <span className="brand-crest">
              <GraduationCap size={29} />
            </span>
            <span>
              <strong>{profile.brandName}</strong>
            </span>
          </Link>
          <div className="header-actions">
            <span className="institution">
              {profile.institution}
              <small>Advancing knowledge. Inspiring future generations.</small>
            </span>
            <Link
              href="/contact"
              aria-current={activeSection === 'contact' ? 'page' : undefined}
              className="button button-outline desktop-contact"
            >
              Get in touch <ArrowUpRight size={15} />
            </Link>
            <button
              className="icon-button mobile-toggle"
              aria-label="Open navigation"
              onClick={() => setMobile(true)}
            >
              <Menu />
            </button>
          </div>
        </div>
        <nav className="container desktop-nav" aria-label="Main navigation">
          <Link
            href="/"
            aria-current={
              !activeSection || activeSection === 'home' ? 'page' : undefined
            }
          >
            Home
          </Link>
          {groups.slice(0, 1).map((g) => (
            <NavGroup key={g.label} group={g} activeSection={activeSection} />
          ))}
          <Link
            href="/research"
            aria-current={activeSection === 'research' ? 'page' : undefined}
          >
            Research
          </Link>
          <Link
            href="/publications"
            aria-current={activeSection === 'publications' ? 'page' : undefined}
          >
            Publications
          </Link>
          {groups.slice(1).map((g) => (
            <NavGroup key={g.label} group={g} activeSection={activeSection} />
          ))}
          <Link
            href="/news"
            aria-current={activeSection === 'news' ? 'page' : undefined}
          >
            News & Events
          </Link>
          <Link
            href="/cv"
            aria-current={activeSection === 'cv' ? 'page' : undefined}
          >
            Curriculum Vitae
          </Link>
        </nav>
      </header>
      <Dialog
        open={mobile}
        onOpenChange={setMobile}
        title="Explore the portfolio"
        description="Academic work, experience, and connections"
      >
        <nav className="mobile-nav" aria-label="Mobile navigation">
          {[
            ['Home', ''],
            ['Research', 'research'],
            ['Publications', 'publications'],
            ...groups.flatMap((g) => g.items),
            ['News & Events', 'news'],
            ['Curriculum Vitae', 'cv'],
            ['Contact', 'contact'],
          ].map(([name, href]) => (
            <Link
              key={href}
              href={'/' + href}
              aria-current={
                activeSection === href || (!href && activeSection === 'home')
                  ? 'page'
                  : undefined
              }
              onClick={() => setMobile(false)}
            >
              {name}
              <ArrowUpRight size={14} />
            </Link>
          ))}
        </nav>
      </Dialog>
      <main id="main" tabIndex={-1}>
        <div key={url} ref={pageMotionRef} className="page-transition">
          {children}
        </div>
      </main>
      <footer className="site-footer">
        <div className="container footer-grid">
          <div>
            <Link href="/" className="brand">
              <span className="brand-crest">
                <GraduationCap size={27} />
              </span>
              <span>
                <strong>{profile.brandName}</strong>
              </span>
            </Link>
            <p>
              Connecting knowledge, people, and possibilities
              <br />
              through research and education.
            </p>
            <small>{profile.notice}</small>
            <SocialLinks
              label="Footer social profiles"
              links={profile.socialLinks}
            />
          </div>
          <div>
            <h3>Explore</h3>
            <Link
              href="/profile"
              aria-current={activeSection === 'profile' ? 'page' : undefined}
            >
              Professional profile
            </Link>
            <Link
              href="/research"
              aria-current={activeSection === 'research' ? 'page' : undefined}
            >
              Research
            </Link>
            <Link
              href="/publications"
              aria-current={
                activeSection === 'publications' ? 'page' : undefined
              }
            >
              Publications
            </Link>
            <Link
              href="/cv"
              aria-current={activeSection === 'cv' ? 'page' : undefined}
            >
              Curriculum Vitae
            </Link>
          </div>
          <div>
            <h3>Connect</h3>
            <Link
              href="/contact"
              aria-current={activeSection === 'contact' ? 'page' : undefined}
            >
              Contact & collaboration
            </Link>
            <Link
              href="/news"
              aria-current={activeSection === 'news' ? 'page' : undefined}
            >
              News & events
            </Link>
            <Link
              href="/voices"
              aria-current={activeSection === 'voices' ? 'page' : undefined}
            >
              Voices
            </Link>
          </div>
        </div>
        <div className="container footer-bottom">
          <span>
            © {new Date().getFullYear()} {profile.brandName}.
          </span>
        </div>
      </footer>
      <BackToTop />
    </>
  );
}
function NavGroup({
  group,
  activeSection,
}: {
  group: (typeof groups)[number];
  activeSection: string;
}) {
  const active = group.items.some(([, path]) => path === activeSection);
  return (
    <details
      className="nav-dropdown"
      data-active={active || undefined}
      name="public-navigation"
    >
      <summary>
        {group.label}
        <ChevronDown size={12} />
      </summary>
      <div>
        {group.items.map(([name, path]) => (
          <Link
            key={path}
            href={'/' + path}
            aria-current={path === activeSection ? 'page' : undefined}
            onClick={(e) =>
              e.currentTarget.closest('details')?.removeAttribute('open')
            }
          >
            {name}
          </Link>
        ))}
      </div>
    </details>
  );
}
