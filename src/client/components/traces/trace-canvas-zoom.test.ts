import { describe, expect, it } from 'vitest';
import { fitZoom, MAX_ZOOM, MIN_ZOOM, zoomIn, zoomOut } from './trace-canvas-zoom';

describe('zoomIn and zoomOut', () => {
  it('step the zoom by a quarter', () => {
    expect(zoomIn(1)).toBe(1.25);
    expect(zoomOut(1)).toBe(0.75);
  });

  it('stop at the limits', () => {
    expect(zoomIn(MAX_ZOOM)).toBe(MAX_ZOOM);
    expect(zoomOut(MIN_ZOOM)).toBe(MIN_ZOOM);
    expect(zoomOut(0.3)).toBe(MIN_ZOOM);
  });
});

describe('fitZoom', () => {
  it('shrinks a graph wider or taller than the view until it fits whole', () => {
    expect(fitZoom({ width: 2000, height: 400 }, { width: 1000, height: 600 })).toBe(0.5);
    expect(fitZoom({ width: 500, height: 1200 }, { width: 1000, height: 600 })).toBe(0.5);
  });

  it('never enlarges a graph that already fits', () => {
    expect(fitZoom({ width: 300, height: 200 }, { width: 1000, height: 600 })).toBe(1);
  });

  it('never goes below the minimum zoom', () => {
    expect(fitZoom({ width: 100000, height: 400 }, { width: 1000, height: 600 })).toBe(MIN_ZOOM);
  });

  it('keeps the zoom when there is nothing to measure', () => {
    expect(fitZoom({ width: 0, height: 0 }, { width: 1000, height: 600 })).toBe(1);
    expect(fitZoom({ width: 300, height: 200 }, { width: 0, height: 0 })).toBe(1);
  });
});
