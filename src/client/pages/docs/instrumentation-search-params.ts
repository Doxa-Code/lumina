import { createSerializer, parseAsString, useQueryStates } from 'nuqs';
import { INSTRUMENTATION_LANGUAGES } from './instrumentation-examples';

/** The language and example open on the instrumentation page, kept in the URL so a link opens the same one. */
export const instrumentationSearchParams = {
  language: parseAsString.withDefault(INSTRUMENTATION_LANGUAGES[0].id),
  example: parseAsString,
};

export function useInstrumentationSearchParams() {
  return useQueryStates(instrumentationSearchParams, { history: 'replace' });
}

export const serializeInstrumentationSearchParams = createSerializer(instrumentationSearchParams);
