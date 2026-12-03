import { type FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { parseAsString, useQueryState } from 'nuqs';
import { PASSWORD_RESET_REQUEST_PATH, PASSWORD_RESET_TOKEN_PARAM } from '../../../shared/password-reset-link';
import { AuthShell } from '../../components/layout/auth-shell';
import { Button } from '../../components/ui/button';
import { FormField } from '../../components/ui/form-field';
import { Input } from '../../components/ui/input';
import { Notice } from '../../components/ui/notice';
import { errorMessageOf } from '../../lib/error-messages';
import { trpc } from '../../lib/trpc';
import { type FieldErrors, linkWasRejected, validateNewPassword } from './password-reset-form';

const LINK_INCOMPLETE_MESSAGE = 'This link is incomplete. Open the link of the email again, or request a new one.';

export function PasswordResetCompletionPage() {
  const [token] = useQueryState(PASSWORD_RESET_TOKEN_PARAM, parseAsString);
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [errors, setErrors] = useState<FieldErrors<'newPassword' | 'confirmation'>>({});
  const complete = trpc.passwordReset.complete.useMutation();

  if (complete.isSuccess) {
    return (
      <AuthShell title="Password changed" description="Your new password is ready to use">
        <div className="space-y-4">
          <Notice tone="success">Your password was changed. Sign in with the new one.</Notice>
          <Button asChild className="w-full">
            <Link to="/login">Sign in</Link>
          </Button>
        </div>
      </AuthShell>
    );
  }

  if (!token || linkWasRejected(complete.error)) {
    return (
      <AuthShell title="Link not valid" description="This password reset link cannot be used">
        <div className="space-y-4">
          <Notice tone="error">{complete.error ? errorMessageOf(complete.error) : LINK_INCOMPLETE_MESSAGE}</Notice>
          <Button asChild className="w-full">
            <Link to={PASSWORD_RESET_REQUEST_PATH}>Request a new link</Link>
          </Button>
        </div>
      </AuthShell>
    );
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const form = validateNewPassword({ newPassword, confirmation });
    setErrors(form.ok ? {} : form.error);
    if (form.ok) complete.mutate({ token, newPassword: form.value });
  };

  return (
    <AuthShell title="Choose a new password" description="It replaces the one you forgot">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {complete.error && <Notice tone="error">{errorMessageOf(complete.error)}</Notice>}
        <FormField label="New password" error={errors.newPassword}>
          {(control) => (
            <Input
              {...control}
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 8 characters"
              autoComplete="new-password"
              autoFocus
            />
          )}
        </FormField>
        <FormField label="Confirm new password" error={errors.confirmation}>
          {(control) => (
            <Input
              {...control}
              type="password"
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
              placeholder="Type it again"
              autoComplete="new-password"
            />
          )}
        </FormField>
        <Button type="submit" className="w-full" disabled={complete.isPending}>
          {complete.isPending ? 'Saving password...' : 'Change password'}
        </Button>
      </form>
    </AuthShell>
  );
}
