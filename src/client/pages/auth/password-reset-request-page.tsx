import { type FormEvent, useState } from 'react';
import { AuthShell } from '../../components/layout/auth-shell';
import { Button } from '../../components/ui/button';
import { FormField } from '../../components/ui/form-field';
import { Input } from '../../components/ui/input';
import { Notice } from '../../components/ui/notice';
import { TextLink } from '../../components/ui/text-link';
import { errorMessageOf } from '../../lib/error-messages';
import { trpc } from '../../lib/trpc';
import { type FieldErrors, validatePasswordResetRequest } from './password-reset-form';

export function PasswordResetRequestPage() {
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<FieldErrors<'email'>>({});
  const request = trpc.passwordReset.request.useMutation();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const form = validatePasswordResetRequest({ email });
    setErrors(form.ok ? {} : form.error);
    if (form.ok) request.mutate(form.value);
  };

  if (request.isSuccess) {
    return (
      <AuthShell
        title="Check your email"
        description="The reset link is on its way"
        footer={<TextLink to="/login">Back to sign in</TextLink>}
      >
        <div className="space-y-4">
          <Notice tone="success">
            If there is an account for <strong>{email.trim()}</strong>, you will get an email with a link to choose a new
            password. It can take a few minutes. Check the spam folder too.
          </Notice>
          <Button type="button" variant="outline" className="w-full" onClick={() => request.reset()}>
            Use another email
          </Button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Reset your password"
      description="We will email you a link to choose a new one"
      footer={
        <>
          Remembered your password? <TextLink to="/login">Sign in</TextLink>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {request.error && <Notice tone="error">{errorMessageOf(request.error)}</Notice>}
        <FormField label="Email" error={errors.email}>
          {(control) => (
            <Input
              {...control}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              autoFocus
            />
          )}
        </FormField>
        <Button type="submit" className="w-full" disabled={request.isPending}>
          {request.isPending ? 'Sending link...' : 'Send reset link'}
        </Button>
      </form>
    </AuthShell>
  );
}
