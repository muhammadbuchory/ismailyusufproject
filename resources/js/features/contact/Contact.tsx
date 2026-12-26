import { useState } from 'react';
import { router } from '@inertiajs/react';
import { Mail, MapPin, ArrowUpRight, CheckCircle } from 'lucide-react';
import { z } from 'zod';
import type { AcademicProfile } from '../../types/academic';
import { PageHeader } from '../../components/shared';
import { Button } from '../../components/ui/button';
import ContactCaptcha from './ContactCaptcha';

const limits = { name: 150, email: 255, subject: 180, message: 5000 };
const fields = [
  ['name', 'Full name'],
  ['email', 'Email address'],
  ['subject', 'Subject'],
  ['message', 'Your message'],
] as const;
const initialValues = { name: '', email: '', subject: '', message: '' };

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
  const [values, setValues] = useState(initialValues);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [token, setToken] = useState('');
  const [attempt, setAttempt] = useState(0);

  function update(field: keyof typeof limits, value: string) {
    const characters = Array.from(value);
    setValues((current) => ({
      ...current,
      [field]: characters.slice(0, limits[field]).join(''),
    }));
  }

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
        onSuccess: (page) => {
          if (page.props.contactSent === true) {
            setValues(initialValues);
            setSent(true);
          }
        },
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
              {fields.map(([key, label]) => {
                const showCount = key === 'subject' || key === 'message';
                const describedBy =
                  key + '-error' + (showCount ? ' ' + key + '-count' : '');
                const props = {
                  id: key,
                  name: key,
                  required: true,
                  value: values[key],
                  onChange: (
                    event: React.ChangeEvent<
                      HTMLInputElement | HTMLTextAreaElement
                    >,
                  ) => update(key, event.target.value),
                  'aria-invalid': !!errors[key],
                  'aria-describedby': describedBy,
                };
                return (
                  <div className="field" key={key}>
                    <label htmlFor={key}>
                      {label} <span aria-hidden="true">*</span>
                    </label>
                    {key === 'message' ? (
                      <textarea {...props} rows={5} />
                    ) : (
                      <input
                        {...props}
                        type={key === 'email' ? 'email' : 'text'}
                      />
                    )}
                    {showCount && (
                      <small id={key + '-count'} className="muted">
                        {Array.from(values[key]).length} / {limits[key]}{' '}
                        characters
                      </small>
                    )}
                    <span
                      id={key + '-error'}
                      role="alert"
                      className="form-error"
                    >
                      {errors[key]}
                    </span>
                  </div>
                );
              })}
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
