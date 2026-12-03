import { ValidationError } from '../../../../shared/app-error.js';
import { type Either, left, right } from '../../../../shared/either.js';
import { ValueObject } from '../../../kernel/domain/value-object.js';

interface EmailProps {
  value: string;
}

export class InvalidEmailError extends ValidationError<'EMAIL_INVALID'> {
  constructor() {
    super('EMAIL_INVALID', 'The email address is not valid.');
  }
}

export class Email extends ValueObject<EmailProps> {
  private constructor(props: EmailProps) {
    super(props);
  }

  get value(): string {
    return this.props.value;
  }

  static create(email: string): Either<InvalidEmailError, Email> {
    const normalized = email.trim().toLowerCase();

    if (!Email.isValid(normalized)) {
      return left(new InvalidEmailError());
    }

    return right(new Email({ value: normalized }));
  }

  /** Rebuilds an email that was already validated when it was stored. */
  static restore(email: string): Email {
    return new Email({ value: email });
  }

  static isValid(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  toString(): string {
    return this.props.value;
  }
}
