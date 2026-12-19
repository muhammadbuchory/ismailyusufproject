import { useEffect, useRef, useState } from 'react';

interface CaptchaApi {
  ready: (callback: () => void) => void;
  render: (
    element: HTMLElement,
    options: {
      sitekey: string;
      size: 'compact' | 'normal';
      callback: (token: string) => void;
      'expired-callback': () => void;
      'error-callback': () => void;
    },
  ) => number;
  reset: (id: number) => void;
}

let apiRequest: Promise<CaptchaApi> | undefined;

function loadCaptcha() {
  apiRequest ??= new Promise<CaptchaApi>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://www.google.com/recaptcha/api.js?render=explicit';
    script.async = true;
    script.onload = () => {
      const api = (window as Window & { grecaptcha?: CaptchaApi }).grecaptcha;
      if (api) api.ready(() => resolve(api));
      else reject();
    };
    script.onerror = () => {
      script.remove();
      reject();
    };
    document.head.append(script);
  }).catch(() => {
    apiRequest = undefined;
    throw new Error('Could not load reCAPTCHA.');
  });
  return apiRequest;
}

export default function ContactCaptcha({
  siteKey,
  onToken,
  attempt,
}: {
  siteKey: string;
  onToken: (token: string) => void;
  attempt: number;
}) {
  const container = useRef<HTMLDivElement>(null);
  const widget = useRef<{ api: CaptchaApi; id: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    const host = container.current;
    loadCaptcha()
      .then((api) => {
        if (!active || !host) return;
        const id = api.render(host, {
          sitekey: siteKey,
          size: host.clientWidth < 304 ? 'compact' : 'normal',
          callback: (token) => {
            if (active) {
              setFailed(false);
              onToken(token);
            }
          },
          'expired-callback': () => {
            if (active) onToken('');
          },
          'error-callback': () => {
            if (active) {
              onToken('');
              setFailed(true);
            }
          },
        });
        widget.current = { api, id };
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      widget.current = null;
      host?.replaceChildren();
    };
  }, [siteKey, onToken, retry]);

  useEffect(() => {
    const current = widget.current;
    if (current) current.api.reset(current.id);
  }, [attempt]);

  return (
    <>
      <div ref={container} />
      {failed && (
        <p role="alert" className="form-error">
          Could not load verification.{' '}
          <button
            type="button"
            onClick={() => {
              setFailed(false);
              setRetry((value) => value + 1);
            }}
          >
            Try again
          </button>
        </p>
      )}
    </>
  );
}
