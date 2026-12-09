import { SourceMapConsumer } from 'source-map-js';
import type { OriginalPosition, SourceMapReader } from '../../../application/usecases/browser-ports.js';

/** Parsed maps kept between symbolications: the same release is read again and again while an error repeats. */
const CACHED_MAPS = 20;

export class SourceMapJsReader implements SourceMapReader {
  private readonly consumers = new Map<string, SourceMapConsumer>();

  originalPositionOf(sourceMap: string, line: number, column: number): OriginalPosition | null {
    const consumer = this.consumerOf(sourceMap);
    if (!consumer) return null;
    // Browsers print 1-based columns; source maps count them from 0.
    const position = consumer.originalPositionFor({ line, column: Math.max(column - 1, 0) });
    if (position.source === null || position.line === null || position.column === null) return null;
    return { source: position.source, line: position.line, column: position.column + 1, name: position.name ?? null };
  }

  private consumerOf(sourceMap: string): SourceMapConsumer | null {
    const cached = this.consumers.get(sourceMap);
    if (cached) return cached;
    const consumer = (() => {
      try {
        return new SourceMapConsumer(JSON.parse(sourceMap));
      } catch {
        return null;
      }
    })();
    if (!consumer) return null;
    if (this.consumers.size >= CACHED_MAPS) this.consumers.delete(this.consumers.keys().next().value as string);
    this.consumers.set(sourceMap, consumer);
    return consumer;
  }
}
