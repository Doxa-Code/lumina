import { describe, expect, it } from 'vitest';
import { connectorPath, layoutTraceTree, TRACE_NODE_SIZE } from './trace-tree-layout';

const { width: W, height: H, columnGap, rowGap } = TRACE_NODE_SIZE;

function span(spanId: string, parentSpanId: string | null, startTime: string) {
  return { spanId, parentSpanId, startTime };
}

describe('layoutTraceTree', () => {
  it('places a lone span at the origin, the size of one node', () => {
    const layout = layoutTraceTree([span('a', null, '2026-01-01T00:00:00Z')]);

    expect(layout.nodes).toEqual([{ span: expect.objectContaining({ spanId: 'a' }), x: 0, y: 0 }]);
    expect(layout.edges).toEqual([]);
    expect(layout.width).toBe(W);
    expect(layout.height).toBe(H);
  });

  it('puts children one row below, side by side in start order, with the parent centred over them', () => {
    const layout = layoutTraceTree([
      span('root', null, '2026-01-01T00:00:00Z'),
      span('late', 'root', '2026-01-01T00:00:02Z'),
      span('early', 'root', '2026-01-01T00:00:01Z'),
    ]);
    const at = (id: string) => layout.nodes.find((node) => node.span.spanId === id)!;

    expect(at('early')).toMatchObject({ x: 0, y: H + rowGap });
    expect(at('late')).toMatchObject({ x: W + columnGap, y: H + rowGap });
    expect(at('root')).toMatchObject({ x: (W + columnGap) / 2, y: 0 });
    expect(layout.width).toBe(2 * W + columnGap);
    expect(layout.height).toBe(2 * H + rowGap);
  });

  it('links each child to its parent, from the bottom centre of the parent to the top centre of the child', () => {
    const layout = layoutTraceTree([
      span('root', null, '2026-01-01T00:00:00Z'),
      span('child', 'root', '2026-01-01T00:00:01Z'),
    ]);

    expect(layout.edges).toEqual([
      { id: 'root-child', from: { x: W / 2, y: H }, to: { x: W / 2, y: H + rowGap } },
    ]);
  });

  it('packs a sibling right next to a subtree whose children spread wider, with no two nodes overlapping', () => {
    const layout = layoutTraceTree([
      span('root', null, '2026-01-01T00:00:00Z'),
      span('a', 'root', '2026-01-01T00:00:01Z'),
      span('b', 'root', '2026-01-01T00:00:02Z'),
      span('a1', 'a', '2026-01-01T00:00:01Z'),
      span('a2', 'a', '2026-01-01T00:00:01.5Z'),
      span('a3', 'a', '2026-01-01T00:00:01.7Z'),
    ]);

    const rows = new Map<number, number[]>();
    for (const node of layout.nodes) rows.set(node.y, [...(rows.get(node.y) ?? []), node.x]);
    for (const xs of rows.values()) {
      const sorted = [...xs].sort((left, right) => left - right);
      sorted.slice(1).forEach((x, index) => expect(x - sorted[index]).toBeGreaterThanOrEqual(W + columnGap));
    }
    const at = (id: string) => layout.nodes.find((node) => node.span.spanId === id)!;
    expect(at('b').x - at('a').x).toBe(W + columnGap);
    expect(layout.width).toBe(3 * W + 2 * columnGap);
  });

  it('treats a span whose parent is missing as a root, next to the other roots', () => {
    const layout = layoutTraceTree([
      span('root', null, '2026-01-01T00:00:00Z'),
      span('orphan', 'not-in-trace', '2026-01-01T00:00:01Z'),
    ]);

    expect(layout.nodes.map(({ span: { spanId }, x, y }) => ({ spanId, x, y }))).toEqual([
      { spanId: 'root', x: 0, y: 0 },
      { spanId: 'orphan', x: W + columnGap, y: 0 },
    ]);
  });

  it('lays out nothing for an empty trace', () => {
    expect(layoutTraceTree([])).toEqual({ nodes: [], edges: [], width: 0, height: 0 });
  });
});

describe('connectorPath', () => {
  it('draws a straight line when the child sits right under the parent', () => {
    expect(connectorPath({ x: 100, y: 44 }, { x: 100, y: 92 })).toBe('M 100 44 V 92');
  });

  it('goes down, across and down again, rounding both corners', () => {
    expect(connectorPath({ x: 100, y: 0 }, { x: 300, y: 40 }, 8)).toBe(
      'M 100 0 V 12 Q 100 20 108 20 H 292 Q 300 20 300 28 V 40',
    );
    expect(connectorPath({ x: 300, y: 0 }, { x: 100, y: 40 }, 8)).toBe(
      'M 300 0 V 12 Q 300 20 292 20 H 108 Q 100 20 100 28 V 40',
    );
  });

  it('shrinks the corners when the child is only slightly to the side', () => {
    expect(connectorPath({ x: 100, y: 0 }, { x: 104, y: 40 }, 8)).toBe(
      'M 100 0 V 18 Q 100 20 102 20 H 102 Q 104 20 104 22 V 40',
    );
  });
});
