export interface Point {
  x: number;
  y: number;
  z: number;
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export const lengthOf = (p: Point) => Math.hypot(p.x, p.y, p.z);

const scale = (p: Point, factor: number): Point => ({ x: p.x * factor, y: p.y * factor, z: p.z * factor });

/** `count` points spread evenly over a sphere, from the north pole (+y) to the south pole. */
export function fibonacciSphere(count: number, radius: number): Point[] {
  return Array.from({ length: count }, (_, index) => {
    const y = count === 1 ? 1 : 1 - (index / (count - 1)) * 2;
    const ring = Math.sqrt(1 - y * y);
    const theta = GOLDEN_ANGLE * index;
    return scale({ x: Math.cos(theta) * ring, y, z: Math.sin(theta) * ring }, radius);
  });
}

/**
 * The shortest path over the sphere between two points of its surface, raised above it by `lift`
 * (a fraction of the radius) at the middle, in `segments` steps.
 */
export function greatArc(from: Point, to: Point, lift: number, segments: number): Point[] {
  const radius = lengthOf(from);
  const a = scale(from, 1 / radius);
  const b = scale(to, 1 / lengthOf(to));
  const cos = Math.min(1, Math.max(-1, a.x * b.x + a.y * b.y + a.z * b.z));
  const angle = Math.acos(cos);
  const sin = Math.sin(angle);

  return Array.from({ length: segments + 1 }, (_, index) => {
    const t = index / segments;
    const wa = sin < 1e-6 ? 1 - t : Math.sin((1 - t) * angle) / sin;
    const wb = sin < 1e-6 ? t : Math.sin(t * angle) / sin;
    const direction = { x: a.x * wa + b.x * wb, y: a.y * wa + b.y * wb, z: a.z * wa + b.z * wb };
    const height = radius * (1 + lift * Math.sin(Math.PI * t));
    return scale(direction, height / lengthOf(direction));
  });
}
