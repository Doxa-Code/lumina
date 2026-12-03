import { ValueObject } from '../../../kernel/domain/value-object.js';

export const PASSWORD_RESET_VALIDITY_MINUTES = 60;
export const PASSWORD_RESET_COOLDOWN_SECONDS = 60;

interface PasswordResetProps {
  tokenHash: string;
  requestedAt: Date;
  expiresAt: Date;
}

/**
 * The pending password reset of a user: the hash of the token sent by email (the token itself is never kept),
 * when it was requested and until when it can be completed.
 */
export class PasswordReset extends ValueObject<PasswordResetProps> {
  private constructor(props: PasswordResetProps) {
    super(props);
  }

  static request(tokenHash: string, now: Date): PasswordReset {
    const expiresAt = new Date(now.getTime() + PASSWORD_RESET_VALIDITY_MINUTES * 60_000);
    return new PasswordReset({ tokenHash, requestedAt: now, expiresAt });
  }

  static restore(props: PasswordResetProps): PasswordReset {
    return new PasswordReset(props);
  }

  get tokenHash(): string {
    return this.props.tokenHash;
  }

  get requestedAt(): Date {
    return this.props.requestedAt;
  }

  get expiresAt(): Date {
    return this.props.expiresAt;
  }

  matches(tokenHash: string): boolean {
    return this.props.tokenHash === tokenHash;
  }

  isExpired(now: Date): boolean {
    return now.getTime() >= this.props.expiresAt.getTime();
  }

  /** How long a new reset still has to wait after this one; 0 when it can be requested now. */
  secondsUntilNextRequest(now: Date): number {
    const cooldownEndsAt = this.props.requestedAt.getTime() + PASSWORD_RESET_COOLDOWN_SECONDS * 1000;
    return Math.max(0, Math.ceil((cooldownEndsAt - now.getTime()) / 1000));
  }
}
