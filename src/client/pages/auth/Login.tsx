import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PASSWORD_RESET_REQUEST_PATH } from '../../../shared/password-reset-link';
import { AuthShell } from '../../components/layout/auth-shell';
import { Button } from '../../components/ui/button';
import { FormField } from '../../components/ui/form-field';
import { Input } from '../../components/ui/input';
import { Notice } from '../../components/ui/notice';
import { TextLink } from '../../components/ui/text-link';
import { trpc } from '../../lib/trpc';
import { OVERVIEW_PATH } from '../../lib/app-paths';
import { safeNextPath } from '../../lib/oauth-authorization';
import { useAuthStore } from '../../stores/authStore';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const [query] = useSearchParams();
  const { setAuth } = useAuthStore();

  const loginMutation = trpc.auth.login.useMutation({
    onSuccess: (data) => {
      setAuth(data.user, data.token, data.organizations);
      // Back to where signing in was asked for, such as the consent screen of an MCP app.
      navigate(safeNextPath(query.get('next')) ?? OVERVIEW_PATH);
    },
    onError: (err) => {
      setError(err.message);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    loginMutation.mutate({ email, password });
  };

  return (
    <AuthShell
      title="Welcome to Tracklime"
      description="Sign in to your account"
      footer={
        <>
          Don't have an account? <TextLink to="/register">Sign up</TextLink>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <Notice tone="error">{error}</Notice>}
        <FormField label="Email">
          {(control) => (
            <Input
              {...control}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          )}
        </FormField>
        <FormField label="Password">
          {(control) => (
            <Input
              {...control}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
            />
          )}
        </FormField>
        <p className="text-right text-sm">
          <TextLink to={PASSWORD_RESET_REQUEST_PATH}>Forgot your password?</TextLink>
        </p>
        <Button type="submit" className="w-full" disabled={loginMutation.isPending}>
          {loginMutation.isPending ? 'Signing in...' : 'Sign in'}
        </Button>
      </form>
    </AuthShell>
  );
}
