import { ValidationError } from '../../../../shared/app-error.js';
import { type Either, left, right } from '../../../../shared/either.js';

/** What a search term looks like, which decides where the global search looks for it. */
export type SearchTermKind = 'trace-id' | 'span-id' | 'email' | 'text';

const MIN_LENGTH = 2;
const MAX_LENGTH = 200;

export class InvalidSearchTermError extends ValidationError<'SEARCH_TERM_INVALID'> {
  constructor() {
    super('SEARCH_TERM_INVALID', `A search term has from ${MIN_LENGTH} to ${MAX_LENGTH} characters.`);
  }
}

export class SearchTerm {
  private constructor(
    readonly kind: SearchTermKind,
    readonly text: string,
  ) {}

  static create(input: string): Either<InvalidSearchTermError, SearchTerm> {
    const text = input.trim();
    if (text.length < MIN_LENGTH || text.length > MAX_LENGTH) return left(new InvalidSearchTermError());
    if (/^[0-9a-f]{32}$/i.test(text)) return right(new SearchTerm('trace-id', text.toLowerCase()));
    if (/^[0-9a-f]{16}$/i.test(text)) return right(new SearchTerm('span-id', text.toLowerCase()));
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return right(new SearchTerm('email', text));
    return right(new SearchTerm('text', text));
  }
}
