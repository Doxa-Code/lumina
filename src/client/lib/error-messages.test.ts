import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '../../shared/error-codes';
import { ERROR_MESSAGES, REQUEST_FAILED_MESSAGE, errorCodeOf, errorMessageOf } from './error-messages';

const serverError = (code: string) => ({ data: { appError: { code } } });

describe('error messages', () => {
  it('has a message for every error code the server answers with', () => {
    const withoutMessage = ERROR_CODES.filter((code) => !ERROR_MESSAGES[code]?.trim());

    expect(withoutMessage).toEqual([]);
  });

  it('has no message for a code that left the catalog', () => {
    const leftover = Object.keys(ERROR_MESSAGES).filter((code) => !(ERROR_CODES as readonly string[]).includes(code));

    expect(leftover).toEqual([]);
  });

  it('shows the message of the code of an application error', () => {
    expect(errorMessageOf(serverError('PASSWORD_RESET_TOKEN_EXPIRED'))).toBe(ERROR_MESSAGES.PASSWORD_RESET_TOKEN_EXPIRED);
  });

  it('shows the request failure message when the answer carries no application error', () => {
    expect(errorMessageOf({ data: { appError: null } })).toBe(REQUEST_FAILED_MESSAGE);
    expect(errorMessageOf({ data: null })).toBe(REQUEST_FAILED_MESSAGE);
    expect(errorMessageOf({})).toBe(REQUEST_FAILED_MESSAGE);
  });

  it('shows the request failure message for a code this version of the client does not know', () => {
    expect(errorMessageOf(serverError('CODE_OF_A_NEWER_SERVER'))).toBe(REQUEST_FAILED_MESSAGE);
    expect(errorMessageOf(serverError('toString'))).toBe(REQUEST_FAILED_MESSAGE);
  });

  it('tells the code of an application error', () => {
    expect(errorCodeOf(serverError('EMAIL_INVALID'))).toBe('EMAIL_INVALID');
  });

  it('tells no code when there is none, or when the client does not know it', () => {
    expect(errorCodeOf({})).toBeNull();
    expect(errorCodeOf({ data: { appError: null } })).toBeNull();
    expect(errorCodeOf(serverError('CODE_OF_A_NEWER_SERVER'))).toBeNull();
  });
});
