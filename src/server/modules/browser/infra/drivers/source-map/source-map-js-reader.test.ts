import { describe, expect, it } from 'vitest';
import { SourceMapGenerator } from 'source-map-js';
import { SourceMapJsReader } from './source-map-js-reader.js';

describe('SourceMapJsReader', () => {
  it('finds the original position of a 1-based browser line and column', () => {
    const generator = new SourceMapGenerator({ file: 'app.js' });
    generator.addMapping({ generated: { line: 1, column: 120 }, original: { line: 42, column: 6 }, source: 'src/checkout/pay.ts', name: 'chargeCard' });
    const reader = new SourceMapJsReader();

    expect(reader.originalPositionOf(generator.toString(), 1, 121)).toEqual({ source: 'src/checkout/pay.ts', line: 42, column: 7, name: 'chargeCard' });
    expect(reader.originalPositionOf('not a map', 1, 1)).toBeNull();
  });
});
