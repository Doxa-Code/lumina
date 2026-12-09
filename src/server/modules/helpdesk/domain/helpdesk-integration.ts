import { ValidationError } from '../../../../shared/app-error.js';
import { type Either, left, right } from '../../../../shared/either.js';

export class InvalidHelpdeskWebhookError extends ValidationError<'HELPDESK_WEBHOOK_INVALID'> {
  constructor() {
    super('HELPDESK_WEBHOOK_INVALID', 'The help desk webhook must be an https URL (http only on localhost).', { field: 'webhookUrl' });
  }
}

export interface HelpdeskIntegrationSnapshot {
  projectId: string;
  webhookUrl: string;
  /** Signs every request (HMAC-SHA256), so the help desk knows it came from Tracklime. */
  signingSecret: string;
  enabled: boolean;
  updatedAt: Date;
}

const URL_MAX_LENGTH = 2000;
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** An https address, or http on the machine itself, where tests and local tools listen. */
function validWebhookUrl(text: string): Either<InvalidHelpdeskWebhookError, string> {
  const trimmed = text.trim();
  if (trimmed.length === 0 || trimmed.length > URL_MAX_LENGTH || !URL.canParse(trimmed)) return left(new InvalidHelpdeskWebhookError());
  const url = new URL(trimmed);
  const secure = url.protocol === 'https:' || (url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname));
  return secure ? right(trimmed) : left(new InvalidHelpdeskWebhookError());
}

/** Where the project's help desk receives tickets: a webhook Tracklime signs. One per project. */
export class HelpdeskIntegration {
  private constructor(private props: HelpdeskIntegrationSnapshot) {}

  static create(
    projectId: string,
    webhookUrl: string,
    signingSecret: string,
    enabled: boolean,
    now: Date,
  ): Either<InvalidHelpdeskWebhookError, HelpdeskIntegration> {
    const url = validWebhookUrl(webhookUrl);
    if (!url.ok) return url;
    return right(new HelpdeskIntegration({ projectId, webhookUrl: url.value, signingSecret, enabled, updatedAt: now }));
  }

  static restore(snapshot: HelpdeskIntegrationSnapshot): HelpdeskIntegration {
    return new HelpdeskIntegration({ ...snapshot });
  }

  change(webhookUrl: string, enabled: boolean, now: Date): Either<InvalidHelpdeskWebhookError, HelpdeskIntegration> {
    const url = validWebhookUrl(webhookUrl);
    if (!url.ok) return url;
    this.props = { ...this.props, webhookUrl: url.value, enabled, updatedAt: now };
    return right(this);
  }

  /** A new secret: the old one stops verifying at once. */
  rotateSecret(signingSecret: string, now: Date): void {
    this.props = { ...this.props, signingSecret, updatedAt: now };
  }

  get enabled(): boolean {
    return this.props.enabled;
  }

  get webhookUrl(): string {
    return this.props.webhookUrl;
  }

  get signingSecret(): string {
    return this.props.signingSecret;
  }

  snapshot(): HelpdeskIntegrationSnapshot {
    return { ...this.props };
  }
}
