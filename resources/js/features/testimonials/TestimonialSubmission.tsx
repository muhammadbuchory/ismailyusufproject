import { useForm } from '@inertiajs/react';
import { Fragment, useId, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/button';
import { Dialog } from '../../components/ui/dialog';

import type { PortfolioProps } from '../../types/academic';
import ContactCaptcha from '../contact/ContactCaptcha';

export default function TestimonialSubmission({
  captcha,
}: {
  captcha?: PortfolioProps['testimonialCaptcha'];
}) {
  const formId = useId();
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [token, setToken] = useState('');
  const form = useForm({
    name: '',
    position: '',
    institution: '',
    quote: '',
    captcha: '',
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (form.processing) return;
    const errors: Partial<Record<keyof typeof form.data, string>> = {};
    if (!form.data.name.trim()) errors.name = 'Please enter your name.';
    if (!form.data.position.trim())
      errors.position = 'Please enter your position.';
    if (!form.data.institution.trim())
      errors.institution = 'Please enter your institution.';
    if (!form.data.quote.trim())
      errors.quote = 'Please enter your testimonial.';
    if (captcha?.question && !form.data.captcha.trim()) {
      errors.captcha = 'Please answer the verification question.';
    } else if (captcha?.siteKey && !token) {
      errors.captcha = 'Please complete the reCAPTCHA verification.';
    }
    form.clearErrors();
    if (Object.keys(errors).length > 0) {
      form.setError(errors);
      return;
    }

    form.transform((data) => ({
      ...data,
      captcha: captcha?.siteKey ? token : data.captcha,
    }));
    form.post('/testimonials', {
      preserveScroll: true,
      onError: () => {
        form.setData('captcha', '');
        setToken('');
        setAttempt((value) => value + 1);
      },
      onSuccess: () => {
        form.reset();
        setSent(true);
      },
    });
  }

  function fieldError(field: keyof typeof form.data) {
    const error = form.errors[field];
    return error ? (
      <span id={formId + '-' + field} role="alert" className="form-error">
        {error}
      </span>
    ) : null;
  }

  return (
    <div className="testimonial-submission">
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          setSent(false);
          setToken('');
          setOpen(true);
        }}
      >
        Submit a testimonial
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!form.processing) setOpen(next);
        }}
        title="Submit a testimonial"
        description="Your testimonial will be reviewed before it appears on the site."
      >
        {sent ? (
          <>
            <p role="status">
              Thank you. Your testimonial was sent for review.
            </p>
            <Button type="button" onClick={() => setOpen(false)}>
              Done
            </Button>
          </>
        ) : (
          <form noValidate onSubmit={submit}>
            {(
              [
                ['name', 'Name', 150],
                ['position', 'Position', 150],
                ['institution', 'Institution', 200],
              ] as const
            ).map(([field, label, length]) => (
              <Fragment key={field}>
                <label>
                  {label}
                  <input
                    required
                    maxLength={length}
                    value={form.data[field]}
                    onChange={(event) =>
                      form.setData(field, event.target.value)
                    }
                    aria-invalid={Boolean(form.errors[field])}
                    aria-describedby={
                      form.errors[field] ? formId + '-' + field : undefined
                    }
                  />
                </label>
                {fieldError(field)}
              </Fragment>
            ))}
            <label>
              Testimonial
              <textarea
                required
                rows={4}
                maxLength={2000}
                value={form.data.quote}
                onChange={(event) => form.setData('quote', event.target.value)}
                aria-invalid={Boolean(form.errors.quote)}
                aria-describedby={
                  form.errors.quote ? formId + '-quote' : undefined
                }
              />
            </label>
            {fieldError('quote')}
            {(captcha?.question || captcha?.required) && (
              <div className="contact-captcha">
                {captcha.siteKey ? (
                  <ContactCaptcha
                    siteKey={captcha.siteKey}
                    onToken={setToken}
                    attempt={attempt}
                  />
                ) : captcha.question ? (
                  <label className="contact-challenge">
                    {captcha.question}
                    <input
                      required
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={2}
                      value={form.data.captcha}
                      onChange={(event) =>
                        form.setData('captcha', event.target.value)
                      }
                      aria-invalid={Boolean(form.errors.captcha)}
                      aria-describedby={
                        form.errors.captcha ? formId + '-captcha' : undefined
                      }
                    />
                  </label>
                ) : (
                  <p role="alert" className="form-error">
                    Verification is temporarily unavailable. Please try again
                    later.
                  </p>
                )}
                {fieldError('captcha')}
              </div>
            )}
            <div className="inline-tags">
              <Button
                type="submit"
                disabled={
                  form.processing || (captcha?.required && !captcha.siteKey)
                }
              >
                {form.processing ? 'Sending…' : 'Send testimonial'}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
