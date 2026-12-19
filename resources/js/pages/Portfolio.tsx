import TestimonialSubmission from '../features/testimonials/TestimonialSubmission';
import { Head } from '@inertiajs/react';
import { lazy, Suspense } from 'react';
import type { PortfolioProps } from '../types/academic';
import { PublicLayout } from '../layouts/PublicLayout';
import Home from '../features/profile/Home';
import About from '../features/profile/About';
import Directory from '../features/academic/Directory';
import { PageHeader, Stats, Voices } from '../components/shared';
const Dashboard = lazy(() => import('../features/dashboard/Dashboard'));
const Cv = lazy(() => import('../features/cv/Cv'));
const Contact = lazy(() => import('../features/contact/Contact'));
export default function Portfolio(p: PortfolioProps) {
  const title =
    p.section === 'home'
      ? 'Research, Education & Impact'
      : p.section === 'profile'
        ? 'Professional Profile'
        : (p.catalog[p.section]?.title ??
          p.section[0].toUpperCase() + p.section.slice(1));
  let content;
  if (p.section === 'dashboard') content = <Dashboard {...p} />;
  else if (p.section === 'home') content = <Home {...p} />;
  else if (p.section === 'profile') content = <About {...p} />;
  else if (p.section === 'cv') content = <Cv {...p} />;
  else if (p.section === 'contact')
    content = <Contact profile={p.profile} captcha={p.contactCaptcha} />;
  else if (p.section === 'statistics')
    content = (
      <>
        <PageHeader
          title="Academic Statistics"
          description="An overview of published academic work."
        />
        <div className="container section">
          <Stats statistics={p.statistics} />
        </div>
      </>
    );
  else if (p.section === 'voices')
    content = (
      <>
        <PageHeader
          title="Voices & Perspectives"
          description="Perspectives on collaboration, mentorship, and shared academic purpose."
        />
        <div className="container section">
          <Voices voices={p.voices ?? []} />
          <TestimonialSubmission captcha={p.testimonialCaptcha} />
        </div>
      </>
    );
  else content = <Directory key={p.section + String(p.detail)} {...p} />;
  const body = (
    <Suspense
      fallback={
        <div className="container section" role="status">
          <div className="loading-skeleton" />
          Loading academic portfolio…
        </div>
      }
    >
      {content}
    </Suspense>
  );
  return (
    <>
      <Head title={title}>
        <meta
          head-key="description"
          name="description"
          content={
            p.section === 'dashboard'
              ? 'Academic workspace.'
              : 'Explore the academic portfolio of Ismail Yusuf: research, publications, teaching, and professional contribution.'
          }
        />
        <link
          head-key="canonical"
          rel="canonical"
          href={window.location.origin + window.location.pathname}
        />
        <meta property="og:title" content={title + ' | Ismail Yusuf'} />
        <meta
          property="og:description"
          content="Academic research, publications, teaching, and professional contributions."
        />
        {(p.section === 'dashboard' || (p.cvMode && p.cvMode !== 'public')) && (
          <meta name="robots" content="noindex,nofollow" />
        )}
      </Head>
      {p.section === 'dashboard' ? (
        body
      ) : (
        <PublicLayout profile={p.profile}>{body}</PublicLayout>
      )}
    </>
  );
}
