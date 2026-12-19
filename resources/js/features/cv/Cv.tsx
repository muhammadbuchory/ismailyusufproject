import { PasswordInput } from '../../components/ui/PasswordInput';
import { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { Printer, KeyRound, ArrowUpRight } from 'lucide-react';
import type { PortfolioProps, Visibility } from '../../types/academic';
import { PageHeader } from '../../components/shared';
import { Button } from '../../components/ui/button';
import { Dialog } from '../../components/ui/dialog';
export default function Cv(p: PortfolioProps) {
  const [dialog, setDialog] = useState(false);
  const [target, setTarget] = useState<Visibility>('extended');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  function unlock(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    router.post(
      '/cv/access',
      { code, mode: target },
      {
        preserveState: true,
        onError: (errors) =>
          setError(
            String(
              errors.code ?? errors.mode ?? 'Access could not be verified.',
            ),
          ),
        onSuccess: () => {
          setDialog(false);
          setCode('');
        },
        onFinish: () => setBusy(false),
      },
    );
  }
  return (
    <>
      <div className="no-print">
        <PageHeader
          title="Curriculum Vitae"
          description="An academic journey, thoughtfully presented. View, explore, or print the CV."
        />
        <div className="container cv-controls">
          <div className="inline-tags">
            <Link
              href="/cv"
              className={
                'button ' +
                (p.cvMode === 'public' ? 'button-primary' : 'button-outline')
              }
            >
              Public CV
            </Link>
            {p.cvModes?.includes('extended') && (
              <Button
                variant="outline"
                onClick={() => {
                  setTarget('extended');
                  setDialog(true);
                  setCode('');
                  setError('');
                }}
              >
                <KeyRound size={16} />
                Extended CV
              </Button>
            )}
            {p.cvModes?.includes('private') && (
              <Button
                variant="outline"
                onClick={() => {
                  setTarget('private');
                  setDialog(true);
                  setCode('');
                  setError('');
                }}
              >
                <KeyRound size={16} />
                Private CV
              </Button>
            )}
          </div>
          <Button onClick={() => window.print()}>
            <Printer size={16} />
            Print / Save PDF
          </Button>
        </div>
      </div>
      <article className="cv-paper">
        <header className="cv-header">
          <div>
            <span className="eyebrow">
              CURRICULUM VITAE · {p.cvMode?.toUpperCase()}
            </span>
            <h1>{p.profile.name}</h1>
            <p>
              {p.profile.role} · {p.profile.institution}
            </p>
            <span>
              {p.profile.email} · {p.profile.country}
            </span>
          </div>
        </header>
        <section className="print-section">
          <h2>Academic summary</h2>
          <p>{p.profile.bio}</p>
          <small>{p.profile.notice}</small>
        </section>
        {Object.entries(p.cvSections ?? {}).map(([key, records]) => (
          <section className="print-section" key={key}>
            <h2>{p.catalog[key]?.title ?? key.replaceAll('-', ' ')}</h2>
            {records.map((r) => (
              <div className="cv-record" key={r.id}>
                <span>{r.period ?? r.year}</span>
                <div>
                  <h3>{r.title}</h3>
                  <p>{r.institution ?? r.journal ?? r.category}</p>
                  <p>{r.summary}</p>
                  {r.citation && <small>{r.citation}</small>}
                </div>
              </div>
            ))}
          </section>
        ))}
        <footer>{p.profile.name} · Curriculum vitae</footer>
      </article>
      <Dialog
        open={dialog}
        onOpenChange={setDialog}
        title="CV access"
        description="Enter the access code issued for this CV view."
      >
        <form onSubmit={unlock}>
          <label htmlFor="demo-code">Access code</label>
          <PasswordInput
            id="demo-code"
            visibilityLabel="access code"
            required
            autoComplete="off"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            aria-describedby="code-hint code-error"
            aria-invalid={!!error}
          />
          <p id="code-hint" className="small muted">
            Enter the code for the {target} CV.
          </p>
          <p id="code-error" role="alert" className="form-error">
            {error}
          </p>
          <Button type="submit" disabled={busy}>
            Open {target} CV <ArrowUpRight size={16} />
          </Button>
        </form>
      </Dialog>
    </>
  );
}
