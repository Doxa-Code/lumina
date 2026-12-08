import { z } from 'zod';
import { ValidationError } from '../../../../../shared/app-error.js';
import { type Either, left, right } from '../../../../../shared/either.js';

const DEFAULT_PORT = '3000';

/** What the server reads from the environment, validated once, when it starts. */
export interface Env {
  production: boolean;
  /** Public address of the app, used in the links sent by email. Only production can be without one. */
  appUrl: string | null;
  /** Null unless RESEND_API_KEY and RESEND_FROM_EMAIL are both set. */
  resend: { apiKey: string; fromEmail: string } | null;
}

/** It names the variables, never their values: some of them are secrets. */
export class InvalidEnvironmentError extends ValidationError<'ENVIRONMENT_INVALID'> {
  constructor(variables: readonly string[]) {
    super('ENVIRONMENT_INVALID', `Invalid environment variables: ${variables.join(', ')}.`, {
      variables: variables.join(', '),
    });
  }
}

/** An empty variable is the same as a variable that is not set. */
const optional = <Schema extends z.ZodTypeAny>(schema: Schema) =>
  z.preprocess((value) => (typeof value === 'string' && value.trim() === '' ? undefined : value), schema.optional());

const variables = z.object({
  NODE_ENV: optional(z.string()),
  PORT: optional(z.string().regex(/^\d+$/)),
  APP_URL: optional(
    z
      .string()
      .url()
      .regex(/^https?:\/\//),
  ),
  RESEND_API_KEY: optional(z.string()),
  RESEND_FROM_EMAIL: optional(z.string().refine(isSender)),
});

/** A bare address or, as Resend also takes it, `Name <address>`. */
function isSender(value: string): boolean {
  const address = /^[^<>]*<([^<>]+)>$/.exec(value.trim())?.[1] ?? value;
  return z.string().email().safeParse(address.trim()).success;
}

export function loadEnv(source: Record<string, string | undefined>): Either<InvalidEnvironmentError, Env> {
  const parsed = variables.safeParse(source);
  if (!parsed.success) {
    const invalid = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))];
    return left(new InvalidEnvironmentError(invalid));
  }

  const { NODE_ENV, PORT, APP_URL, RESEND_API_KEY, RESEND_FROM_EMAIL } = parsed.data;
  const production = NODE_ENV === 'production';
  return right({
    production,
    appUrl: APP_URL ?? (production ? null : `http://localhost:${PORT ?? DEFAULT_PORT}`),
    resend: RESEND_API_KEY && RESEND_FROM_EMAIL ? { apiKey: RESEND_API_KEY, fromEmail: RESEND_FROM_EMAIL } : null,
  });
}
