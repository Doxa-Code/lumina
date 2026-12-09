/**
 * SQL for ClickHouse, written like Drizzle's `sql`: fragments compose, and every value travels as a typed
 * query parameter (`{p0:UUID}`), never inside the text. Only `raw` puts text as it is, for trusted constants.
 */

/** A value with the ClickHouse type it is sent as. */
export class Param {
  constructor(
    readonly value: unknown,
    readonly type: string,
  ) {}
}

/** A piece of SQL: text with parameters, and other fragments, in order. */
export class Fragment {
  constructor(readonly parts: ReadonlyArray<string | Param | Fragment>) {}
}

export function sql(strings: TemplateStringsArray, ...values: ReadonlyArray<Fragment | Param>): Fragment {
  const parts: Array<string | Param | Fragment> = [];
  strings.forEach((text, index) => {
    if (text) parts.push(text);
    const value = values[index];
    if (value) parts.push(value);
  });
  return new Fragment(parts);
}

/** Text taken as it is: identifiers and keywords written in the code, never user input. */
export const raw = (text: string): Fragment => new Fragment([text]);

export function join(fragments: readonly Fragment[], separator: string): Fragment {
  return new Fragment(fragments.flatMap((fragment, index) => (index === 0 ? [fragment] : [separator, fragment])));
}

/** A moment as a DateTime64(3, 'UTC') parameter reads it: `2026-12-09 13:05:07.042`. */
export const utcMilliseconds = (moment: Date): string => moment.toISOString().replace('T', ' ').replace('Z', '');

export const param = {
  string: (value: string) => new Param(value, 'String'),
  uuid: (value: string) => new Param(value, 'UUID'),
  time: (value: Date) => new Param(utcMilliseconds(value), "DateTime64(3, 'UTC')"),
  float: (value: number) => new Param(value, 'Float64'),
  int: (value: number) => new Param(value, 'Int64'),
  strings: (values: readonly string[]) => new Param([...values], 'Array(String)'),
};

export interface CompiledQuery {
  query: string;
  params: Record<string, unknown>;
}

export function compile(fragment: Fragment): CompiledQuery {
  const params: Record<string, unknown> = {};
  const write = (part: string | Param | Fragment): string => {
    if (typeof part === 'string') return part;
    if (part instanceof Fragment) return part.parts.map(write).join('');
    const name = `p${Object.keys(params).length}`;
    params[name] = part.value;
    return `{${name}:${part.type}}`;
  };
  return { query: write(fragment), params };
}
