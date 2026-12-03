import { type Either, isLeft, left, right } from '../../../../shared/either.js';
import { AggregateRoot } from '../../../kernel/domain/aggregate-root.js';
import { Email, type InvalidEmailError } from './email.js';
import { PasswordReset } from './password-reset.js';
import {
  PasswordResetRequestedTooRecentlyError,
  PasswordResetTokenExpiredError,
  PasswordResetTokenInvalidError,
} from './password-reset-errors.js';

export interface UserProps {
  id: string;
  email: Email;
  passwordHash: string;
  name: string;
  avatarUrl?: string;
  emailVerified: boolean;
  passwordReset?: PasswordReset;
  createdAt: Date;
  updatedAt: Date;
}

export class User extends AggregateRoot<string> {
  private _email: Email;
  private _passwordHash: string;
  private _name: string;
  private _avatarUrl?: string;
  private _emailVerified: boolean;
  private _passwordReset?: PasswordReset;
  private readonly _createdAt: Date;
  private _updatedAt: Date;

  private constructor(props: UserProps) {
    super(props.id);
    this._email = props.email;
    this._passwordHash = props.passwordHash;
    this._name = props.name;
    this._avatarUrl = props.avatarUrl;
    this._emailVerified = props.emailVerified;
    this._passwordReset = props.passwordReset;
    this._createdAt = props.createdAt;
    this._updatedAt = props.updatedAt;
  }

  get email(): Email {
    return this._email;
  }

  get passwordHash(): string {
    return this._passwordHash;
  }

  get name(): string {
    return this._name;
  }

  get avatarUrl(): string | undefined {
    return this._avatarUrl;
  }

  get emailVerified(): boolean {
    return this._emailVerified;
  }

  /** The password reset waiting to be completed, if one was requested. */
  get passwordReset(): PasswordReset | undefined {
    return this._passwordReset;
  }

  get createdAt(): Date {
    return this._createdAt;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  updateName(name: string): void {
    if (!name || name.trim().length === 0) {
      throw new Error('Name cannot be empty');
    }
    this._name = name.trim();
    this._updatedAt = new Date();
  }

  updateAvatar(avatarUrl: string | undefined): void {
    this._avatarUrl = avatarUrl;
    this._updatedAt = new Date();
  }

  updatePassword(passwordHash: string): void {
    this._passwordHash = passwordHash;
    this._updatedAt = new Date();
  }

  verifyEmail(): void {
    this._emailVerified = true;
    this._updatedAt = new Date();
  }

  /**
   * Starts a password reset identified by the hash of the token sent to the user. It replaces the pending
   * one (whose token stops working), unless that one was requested moments ago.
   */
  requestPasswordReset(tokenHash: string, now: Date): Either<PasswordResetRequestedTooRecentlyError, void> {
    const retryAfterSeconds = this._passwordReset?.secondsUntilNextRequest(now) ?? 0;
    if (retryAfterSeconds > 0) {
      return left(new PasswordResetRequestedTooRecentlyError(retryAfterSeconds));
    }

    this._passwordReset = PasswordReset.request(tokenHash, now);
    this._updatedAt = now;
    return right();
  }

  /** Gives up the pending password reset, e.g. when its email could not be sent. */
  withdrawPasswordReset(now: Date): void {
    this._passwordReset = undefined;
    this._updatedAt = now;
  }

  /** Replaces the password using the token of the pending reset, which can be used only once. */
  completePasswordReset(
    tokenHash: string,
    newPasswordHash: string,
    now: Date
  ): Either<PasswordResetTokenInvalidError | PasswordResetTokenExpiredError, void> {
    const pending = this._passwordReset;
    if (!pending || !pending.matches(tokenHash)) {
      return left(new PasswordResetTokenInvalidError());
    }
    if (pending.isExpired(now)) {
      return left(new PasswordResetTokenExpiredError());
    }

    this._passwordHash = newPasswordHash;
    this._passwordReset = undefined;
    this._updatedAt = now;
    return right();
  }

  static create(props: {
    email: string;
    passwordHash: string;
    name: string;
    avatarUrl?: string;
  }): Either<InvalidEmailError, User> {
    const email = Email.create(props.email);
    if (isLeft(email)) {
      return email;
    }

    const now = new Date();
    return right(
      new User({
        id: crypto.randomUUID(),
        email: email.value,
        passwordHash: props.passwordHash,
        name: props.name.trim(),
        avatarUrl: props.avatarUrl,
        emailVerified: false,
        createdAt: now,
        updatedAt: now,
      })
    );
  }

  static reconstitute(props: UserProps): User {
    return new User(props);
  }

  toJSON(): Record<string, unknown> {
    return {
      id: this._id,
      email: this._email.value,
      name: this._name,
      avatarUrl: this._avatarUrl,
      emailVerified: this._emailVerified,
      createdAt: this._createdAt.toISOString(),
      updatedAt: this._updatedAt.toISOString(),
    };
  }
}
