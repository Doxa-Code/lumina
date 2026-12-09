import { describe, expect, it } from 'vitest';
import { fibonacciSphere, greatArc, lengthOf, type Point } from './globe-geometry';

const close = (actual: Point, expected: Point) => {
  expect(actual.x).toBeCloseTo(expected.x, 6);
  expect(actual.y).toBeCloseTo(expected.y, 6);
  expect(actual.z).toBeCloseTo(expected.z, 6);
};

describe('fibonacciSphere', () => {
  it('spreads the requested number of points on the surface of the sphere', () => {
    const points = fibonacciSphere(200, 2);

    expect(points).toHaveLength(200);
    for (const point of points) expect(lengthOf(point)).toBeCloseTo(2, 6);
  });

  it('goes from one pole to the other', () => {
    const points = fibonacciSphere(500, 1);

    expect(points[0]!.y).toBeGreaterThan(0.99);
    expect(points[points.length - 1]!.y).toBeLessThan(-0.99);
  });

  it('gives no point for an empty sphere', () => {
    expect(fibonacciSphere(0, 1)).toEqual([]);
  });
});

describe('greatArc', () => {
  const from = { x: 1, y: 0, z: 0 };
  const to = { x: 0, y: 0, z: 1 };

  it('starts at the first point and ends at the second', () => {
    const arc = greatArc(from, to, 0.3, 32);

    expect(arc).toHaveLength(33);
    close(arc[0]!, from);
    close(arc[arc.length - 1]!, to);
  });

  it('rises above the surface by the lift at the middle', () => {
    const arc = greatArc(from, to, 0.3, 32);

    expect(lengthOf(arc[16]!)).toBeCloseTo(1.3, 6);
  });

  it('follows the surface when there is no lift', () => {
    for (const point of greatArc(from, to, 0, 10)) expect(lengthOf(point)).toBeCloseTo(1, 6);
  });
});
