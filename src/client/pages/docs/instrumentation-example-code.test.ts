import { describe, expect, it } from 'vitest';
import { instrumentationExampleCode } from './instrumentation-example-code';

describe('instrumentationExampleCode', () => {
  it('points the endpoints of an example at the origin the docs are served from', () => {
    const code = `url: 'http://localhost:3000/v1/traces',\nendpoint: 'http://localhost:3000'`;
    expect(instrumentationExampleCode(code, 'https://tracklime.io')).toBe(
      `url: 'https://tracklime.io/v1/traces',\nendpoint: 'https://tracklime.io'`,
    );
  });

  it('gives the host alone where an exporter takes a host, and leaves other addresses alone', () => {
    const code = `otlptracehttp.WithEndpoint("localhost:3000"),\ngrpc.Dial("localhost:50051")`;
    expect(instrumentationExampleCode(code, 'https://tracklime.io')).toBe(
      `otlptracehttp.WithEndpoint("tracklime.io"),\ngrpc.Dial("localhost:50051")`,
    );
  });
});
