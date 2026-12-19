import { SocialLinks } from '../../components/SocialLinks';
import { Link } from '@inertiajs/react';
import { MapPin } from 'lucide-react';
import type { PortfolioProps } from '../../types/academic';
import { PageHeader, SectionHeader } from '../../components/shared';
export default function About(p: PortfolioProps) {
  return (
    <>
      <PageHeader
        title="Professional Profile"
        description="The person, principles, and perspectives behind the academic work."
      />
      <div className="container section about-grid">
        <aside className="profile-panel">
          {p.profile.portrait && (
            <img
              src={p.profile.portrait}
              width="400"
              height="420"
              alt={'Portrait of ' + p.profile.name}
            />
          )}
          <div className="profile-panel-content">
            <div className="profile-panel-identity">
              <h2>{p.profile.name}</h2>
              {p.profile.role && (
                <p className="profile-role">{p.profile.role}</p>
              )}
              {p.profile.institution && <p>{p.profile.institution}</p>}
              {p.profile.country && (
                <p className="small profile-location">
                  <MapPin size={14} aria-hidden="true" />
                  <span>{p.profile.country}</span>
                </p>
              )}
            </div>
            <SocialLinks
              label="Professional profile social links"
              links={p.profile.socialLinks}
            />
            <nav aria-label="Profile sections">
              <a href="#biography">Biography</a>
              <a href="#interests">Research interests</a>
              <a href="#education">Education</a>
              <Link href="/appointments">Current appointments</Link>
            </nav>
          </div>
        </aside>
        <div>
          <section id="biography">
            <SectionHeader
              eyebrow="A LIFE IN SCHOLARSHIP"
              title="Curiosity, with a sense of purpose."
            />
            <p className="lead">{p.profile.bio}</p>
            <p className="demo-note">{p.profile.notice}</p>
          </section>
          <section id="interests" className="profile-section">
            <SectionHeader
              eyebrow="AREAS OF FOCUS"
              title="Research interests"
            />
            <div className="interest-grid">
              {p.profile.interests.map((interest, i) => (
                <div key={interest}>
                  <span>0{i + 1}</span>
                  <h3>{interest}</h3>
                </div>
              ))}
            </div>
          </section>
          <section id="education" className="profile-section">
            <SectionHeader
              title="Education & qualifications"
              href="/education"
              link="Full education history"
            />
            <div className="timeline">
              {p.education?.map((r) => (
                <article key={r.id}>
                  <span>{r.period}</span>
                  <h3>{r.title}</h3>
                  <p>{r.institution}</p>
                  <p className="muted">{r.summary}</p>
                </article>
              ))}
            </div>
          </section>
          <section className="profile-section">
            <SectionHeader title="Academic connections" />

            <div className="social-grid">
              {p.profile.socials.map((name) => (
                <span key={name}>{name}</span>
              ))}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
