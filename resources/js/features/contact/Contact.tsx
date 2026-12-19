import { useState } from 'react';
import { router } from '@inertiajs/react';
import { Mail, MapPin, ArrowUpRight, CheckCircle } from 'lucide-react';
import { z } from 'zod';
import type { AcademicProfile } from '../../types/academic';
import { PageHeader } from '../../components/shared';
import { Button } from '../../components/ui/button';
import ContactCaptcha from './ContactCaptcha';

const schema = z.object({
  name: z.string().trim().min(2, 'Please enter your full name.'),
  email: z.email('Please enter a valid email address.'),
  subject: z.string().trim().min(3, 'Please enter a subject.'),
  message: z.string().trim().min(20, 'Please enter at least 20 characters.'),
  consent: z.literal(true, {
    error: 'Please agree to the use of your contact details.',
  }),
});
export default function Contact({
  profile,
  captcha,
}: {
  profile: AcademicProfile;
  captcha?: {
    required: boolean;
    siteKey: string | null;
    question?: string | null;
  };
}) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [token, setToken] = useState('');
  const [attempt, setAttempt] = useState(0);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const result = schema.safeParse({
      ...Object.fromEntries(form),
      consent: form.get('consent') === 'on',
    });
    if (!result.success) {
      setErrors(
        Object.fromEntries(
          result.error.issues.map((i) => [String(i.path[0]), i.message]),
        ),
      );
      return;
    }
    if (captcha?.required && !token) {
      setErrors({ captcha: 'Please complete the reCAPTCHA verification.' });
      return;
    }
    setErrors({});
    setBusy(true);
    router.post(
      '/contact',
      {
        ...result.data,
        captcha: captcha?.question
          ? String(form.get('challenge') ?? '')
          : token,
        website: String(form.get('website') ?? ''),
      },
      {
        preserveScroll: true,
        onSuccess: (page) => setSent(page.props.contactSent === true),
        onError: (failure) =>
          setErrors(
            Object.fromEntries(
              Object.entries(failure).map(([key, value]) => [
                key,
                String(value),
              ]),
            ),
          ),
        onFinish: () => {
          setBusy(false);
          setToken('');
          setAttempt((value) => value + 1);
        },
      },
    );
  }
  return (
    <>
      <PageHeader
        title="Let's connect"
        description="Good ideas begin with a conversation. Explore opportunities for research, teaching, and collaboration."
      />
      <div className="container section contact-grid">
        <div>
          <span className="eyebrow">CONTACT & COLLABORATION</span>
          <h2>
            A conversation can
            <br />
            open new possibilities.
          </h2>
          <p className="muted">
            For research partnerships, academic enquiries, or speaking
            invitations, use the contact form.
          </p>
          <div className="contact-method">
            <Mail />
            <div>
              <h3>Academic enquiries</h3>
              <span>{profile.email}</span>
            </div>
          </div>
          <div className="contact-method">
            <MapPin />
            <div>
              <h3>Address</h3>
              <p>{profile.office}</p>
            </div>
          </div>
        </div>
        <div className="contact-form">
          {sent ? (
            <div
              role="status"
              className="success-state"
              tabIndex={-1}
              ref={(element) => {
                element?.focus();
              }}
            >
              <CheckCircle size={42} />
              <h2>Thank you for reaching out.</h2>
              <p>Your message was successfully sent.</p>
              <Button variant="outline" onClick={() => setSent(false)}>
                Send another message
              </Button>
            </div>
          ) : (
            <form onSubmit={submit} noValidate>
              <h2>Start a conversation</h2>
              {[
                ['name', 'Full name'],
                ['email', 'Email address'],
                ['subject', 'Subject'],
                ['message', 'Your message'],
              ].map(([key, label]) => (
                <div className="field" key={key}>
                  <label htmlFor={key}>
                    {label} <span aria-hidden="true">*</span>
                  </label>
                  {key === 'message' ? (
                    <textarea
                      id={key}
                      name={key}
                      rows={5}
                      required
                      aria-invalid={!!errors[key]}
                      aria-describedby={key + '-error'}
                    />
                  ) : (
                    <input
                      id={key}
                      name={key}
                      type={key === 'email' ? 'email' : 'text'}
                      required
                      aria-invalid={!!errors[key]}
                      aria-describedby={key + '-error'}
                    />
                  )}
                  <span id={key + '-error'} role="alert" className="form-error">
                    {errors[key]}
                  </span>
                </div>
              ))}
              <label className="checkbox-label">
                <input
                  name="consent"
                  type="checkbox"
                  aria-describedby="consent-error"
                />
                I agree to have my contact details used to respond to this
                message.
              </label>
              <p id="consent-error" role="alert" className="form-error">
                {errors.consent}
              </p>
              {errors.website && (
                <p role="alert" className="form-error">
                  {errors.website}
                </p>
              )}
              <input
                type="text"
                name="website"
                autoComplete="off"
                tabIndex={-1}
                hidden
              />
              {(captcha?.required || captcha?.question) && (
                <div className="contact-captcha">
                  {captcha.siteKey ? (
                    <ContactCaptcha
                      siteKey={captcha.siteKey}
                      onToken={setToken}
                      attempt={attempt}
                    />
                  ) : captcha.question ? (
                    <label key={captcha.question} className="contact-challenge">
                      {captcha.question}
                      <input
                        name="challenge"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={2}
                        aria-required="true"
                      />
                    </label>
                  ) : (
                    <p role="alert" className="form-error">
                      Verification is temporarily unavailable. Please try again
                      later.
                    </p>
                  )}
                  {errors.captcha && !token && (
                    <p role="alert" className="form-error">
                      {errors.captcha}
                    </p>
                  )}
                </div>
              )}
              <Button
                type="submit"
                disabled={busy || (captcha?.required && !captcha.siteKey)}
              >
                {busy ? 'Sending?' : 'Submit'} <ArrowUpRight size={16} />
              </Button>
            </form>
          )}
        </div>
      </div>
    </>
  );
}
