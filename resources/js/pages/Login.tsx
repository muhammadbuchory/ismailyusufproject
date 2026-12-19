import { PasswordInput } from '../components/ui/PasswordInput';
import { Head, Link, useForm } from '@inertiajs/react';
import { GraduationCap } from 'lucide-react';
import { Button } from '../components/ui/button';

export default function Login() {
  const form = useForm({ identifier: '', password: '' });

  return (
    <main className="workspace-login">
      <Head title="Workspace sign in">
        <meta name="robots" content="noindex,nofollow" />
      </Head>
      <div className="workspace-login-card">
        <div className="workspace-login-header">
          <span className="workspace-brand-mark">
            <GraduationCap size={24} aria-hidden="true" />
          </span>
          <h1>Academic workspace</h1>
          <p>Sign in to manage your academic portfolio.</p>
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            form.post('/login', { onFinish: () => form.reset('password') });
          }}
        >
          <label>
            Username or email
            <input
              type="text"
              autoCapitalize="none"
              spellCheck={false}
              autoComplete="username"
              required
              value={form.data.identifier}
              onChange={(event) =>
                form.setData('identifier', event.target.value)
              }
            />
          </label>
          <PasswordInput
            label="Password"
            visibilityLabel="password"
            autoComplete="current-password"
            required
            value={form.data.password}
            onChange={(event) => form.setData('password', event.target.value)}
          />
          {(form.errors.identifier || form.errors.password) && (
            <p className="form-error" role="alert">
              {form.errors.identifier || form.errors.password}
            </p>
          )}
          <div className="inline-tags">
            <Button type="submit" disabled={form.processing}>
              Sign in
            </Button>
            <Link href="/">Return to portfolio</Link>
          </div>
        </form>
      </div>
    </main>
  );
}
