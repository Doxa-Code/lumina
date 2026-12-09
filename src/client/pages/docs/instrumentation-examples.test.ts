import { describe, expect, it } from 'vitest';
import { INSTRUMENTATION_LANGUAGES, instrumentationExampleOf, instrumentationLanguages } from './instrumentation-examples';
import { INSTRUMENTATION_EXAMPLES_PT, INSTRUMENTATION_LANGUAGES_PT } from './instrumentation-examples-pt';

describe('instrumentationExampleOf', () => {
  it('gives the language and the example named in the address', () => {
    const { language, example } = instrumentationExampleOf('go', 'go-grpc');
    expect(language.id).toBe('go');
    expect(example.id).toBe('go-grpc');
  });

  it('opens the first example of the language when none is named, or the one named is unknown', () => {
    expect(instrumentationExampleOf('python', null).example.id).toBe('python-basic');
    expect(instrumentationExampleOf('python', 'nope').example.id).toBe('python-basic');
  });

  it('never opens an example of another language than the one named', () => {
    const { language, example } = instrumentationExampleOf('python', 'go-grpc');
    expect(language.id).toBe('python');
    expect(example.id).toBe('python-basic');
  });

  it('opens the first language when the one named is unknown', () => {
    const { language, example } = instrumentationExampleOf('cobol', 'go-grpc');
    expect(language.id).toBe(INSTRUMENTATION_LANGUAGES[0].id);
    expect(example.id).toBe(INSTRUMENTATION_LANGUAGES[0].examples[0].id);
  });
});

describe('INSTRUMENTATION_LANGUAGES', () => {
  it('gives every language at least one example, and every example an id of its own', () => {
    const ids = INSTRUMENTATION_LANGUAGES.flatMap((language) => language.examples.map((example) => example.id));
    expect(INSTRUMENTATION_LANGUAGES.every((language) => language.examples.length > 0)).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('the instrumentation examples in Portuguese', () => {
  const examples = INSTRUMENTATION_LANGUAGES.flatMap((language) => language.examples);

  it('describes every language and every example, and nothing else', () => {
    expect(Object.keys(INSTRUMENTATION_LANGUAGES_PT).sort()).toEqual(INSTRUMENTATION_LANGUAGES.map((language) => language.id).sort());
    expect(Object.keys(INSTRUMENTATION_EXAMPLES_PT).sort()).toEqual(examples.map((example) => example.id).sort());
  });

  it('keeps the code and translates the notes one by one', () => {
    const portuguese = instrumentationLanguages('pt').flatMap((language) => language.examples);
    examples.forEach((english, index) => {
      expect(portuguese[index].id).toBe(english.id);
      expect(portuguese[index].code).toBe(english.code);
      expect(portuguese[index].highlightLines).toEqual(english.highlightLines);
      expect(portuguese[index].tips?.length, english.id).toBe(english.tips?.length);
    });
  });

  it('opens the example the address names, described in Portuguese', () => {
    const { language, example } = instrumentationExampleOf('browser', 'browser-react', 'pt');
    expect(language.title).toBe('Navegador / Frontend');
    expect(example.title).toBe('Integração com React');
  });
});
