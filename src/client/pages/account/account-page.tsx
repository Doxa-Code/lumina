import { type FormEvent, useState } from 'react';
import { KeyRound, UserRound } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { FormField } from '../../components/ui/form-field';
import { Input } from '../../components/ui/input';
import { Notice } from '../../components/ui/notice';
import { errorMessageOf } from '../../lib/error-messages';
import { trpc } from '../../lib/trpc';
import { useAuthStore } from '../../stores/authStore';
import type { FieldErrors } from '../auth/password-reset-form';
import { emailChanged, fieldErrorsOf, validatePasswordChange, validateProfile } from './account-form';
import { PageHeader } from '../../components/ui/page-header';

/** The signed-in user's own account: the name and email others see, and the password. */
export function AccountPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Account" description="Your name, the email you sign in with, and your password." />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <ProfileCard />
        <PasswordCard />
      </div>
    </div>
  );
}

function ProfileCard() {
  const { user, updateUser } = useAuthStore();
  const [form, setForm] = useState({ name: user?.name ?? '', email: user?.email ?? '', currentPassword: '' });
  const [errors, setErrors] = useState<FieldErrors<'name' | 'email' | 'currentPassword'>>({});
  const [saved, setSaved] = useState(false);
  const update = trpc.account.updateProfile.useMutation({
    onSuccess: (profile) => {
      updateUser(profile);
      setForm({ name: profile.name, email: profile.email, currentPassword: '' });
      setSaved(true);
    },
    onError: (error) => setErrors(fieldErrorsOf(error) ?? {}),
  });

  if (!user) return null;

  const changesEmail = emailChanged(form.email, user.email);
  const unchanged = form.name.trim() === user.name && !changesEmail;
  // An error the server put under a field is shown there; any other one goes above the buttons.
  const generalError = update.error && !fieldErrorsOf(update.error) ? errorMessageOf(update.error) : null;

  const edit = (changes: Partial<typeof form>) => {
    setForm({ ...form, ...changes });
    setSaved(false);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const profile = validateProfile(form, user.email);
    setErrors(profile.ok ? {} : profile.error);
    if (profile.ok) update.mutate(profile.value);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <UserRound className="h-4 w-4" aria-hidden="true" /> Profile
        </CardTitle>
        <CardDescription>How you appear to the members of your organizations.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <FormField label="Name" error={errors.name}>
            {(control) => (
              <Input {...control} value={form.name} onChange={(e) => edit({ name: e.target.value })} autoComplete="name" />
            )}
          </FormField>
          <FormField label="Email" error={errors.email}>
            {(control) => (
              <Input
                {...control}
                type="email"
                value={form.email}
                onChange={(e) => edit({ email: e.target.value })}
                autoComplete="email"
              />
            )}
          </FormField>
          {changesEmail && (
            <FormField label="Current password" error={errors.currentPassword}>
              {(control) => (
                <Input
                  {...control}
                  type="password"
                  value={form.currentPassword}
                  onChange={(e) => edit({ currentPassword: e.target.value })}
                  placeholder="Needed to change the email"
                  autoComplete="current-password"
                />
              )}
            </FormField>
          )}
          {generalError && <Notice tone="error">{generalError}</Notice>}
          {saved && <Notice tone="success">Profile saved.</Notice>}
          <Button type="submit" disabled={unchanged || update.isPending}>
            {update.isPending ? 'Saving…' : 'Save profile'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

const EMPTY_PASSWORD_FORM = { currentPassword: '', newPassword: '', confirmation: '' };

function PasswordCard() {
  const { renewToken } = useAuthStore();
  const [form, setForm] = useState(EMPTY_PASSWORD_FORM);
  const [errors, setErrors] = useState<FieldErrors<'currentPassword' | 'newPassword' | 'confirmation'>>({});
  const [changed, setChanged] = useState(false);
  const change = trpc.account.changePassword.useMutation({
    onSuccess: ({ token }) => {
      // The old session ended with the old password: keep going with the one the server just issued.
      renewToken(token);
      setForm(EMPTY_PASSWORD_FORM);
      setChanged(true);
    },
    onError: (error) => setErrors(fieldErrorsOf(error) ?? {}),
  });
  const generalError = change.error && !fieldErrorsOf(change.error) ? errorMessageOf(change.error) : null;

  const edit = (changes: Partial<typeof form>) => {
    setForm({ ...form, ...changes });
    setChanged(false);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const passwords = validatePasswordChange(form);
    setErrors(passwords.ok ? {} : passwords.error);
    if (passwords.ok) change.mutate(passwords.value);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <KeyRound className="h-4 w-4" aria-hidden="true" /> Password
        </CardTitle>
        <CardDescription>Changing it signs you out everywhere else.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <FormField label="Current password" error={errors.currentPassword}>
            {(control) => (
              <Input
                {...control}
                type="password"
                value={form.currentPassword}
                onChange={(e) => edit({ currentPassword: e.target.value })}
                autoComplete="current-password"
              />
            )}
          </FormField>
          <FormField label="New password" error={errors.newPassword}>
            {(control) => (
              <Input
                {...control}
                type="password"
                value={form.newPassword}
                onChange={(e) => edit({ newPassword: e.target.value })}
                placeholder="At least 8 characters"
                autoComplete="new-password"
              />
            )}
          </FormField>
          <FormField label="Confirm new password" error={errors.confirmation}>
            {(control) => (
              <Input
                {...control}
                type="password"
                value={form.confirmation}
                onChange={(e) => edit({ confirmation: e.target.value })}
                placeholder="Type it again"
                autoComplete="new-password"
              />
            )}
          </FormField>
          {generalError && <Notice tone="error">{generalError}</Notice>}
          {changed && <Notice tone="success">Password changed. Your other sessions were signed out.</Notice>}
          <Button type="submit" disabled={change.isPending}>
            {change.isPending ? 'Changing password…' : 'Change password'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
