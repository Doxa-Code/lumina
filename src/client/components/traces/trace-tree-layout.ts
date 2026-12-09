/** The fields of a span the tree layout needs. */
export interface LayoutSpan {
  spanId: string;
  parentSpanId?: string | null;
  startTime: string;
}

export interface Point {
  x: number;
  y: number;
}

/** A span placed on the canvas: `x` and `y` are its top-left corner. */
export interface PlacedSpan<T extends LayoutSpan> extends Point {
  span: T;
}

/** The line from a parent's bottom centre to a child's top centre. */
export interface TraceEdge {
  id: string;
  from: Point;
  to: Point;
}

export interface TraceTreeLayout<T extends LayoutSpan> {
  nodes: PlacedSpan<T>[];
  edges: TraceEdge[];
  width: number;
  height: number;
}

/** Every node has the same size; rows and columns are this far apart. */
export const TRACE_NODE_SIZE = { width: 232, height: 44, columnGap: 16, rowGap: 48 } as const;

interface TreeNode<T extends LayoutSpan> {
  span: T;
  children: TreeNode<T>[];
}

/**
 * The outline of a subtree, row by row, relative to the centre of its root: how far it reaches
 * to the left and to the right on each row below it (row 0 is the root itself).
 */
interface Contour {
  left: number[];
  right: number[];
}

const byStart = (left: LayoutSpan, right: LayoutSpan) =>
  new Date(left.startTime).getTime() - new Date(right.startTime).getTime();

function buildForest<T extends LayoutSpan>(spans: T[]): TreeNode<T>[] {
  const ids = new Set(spans.map((span) => span.spanId));
  const childrenOf = new Map<string, T[]>();
  for (const span of spans) {
    if (span.parentSpanId && ids.has(span.parentSpanId)) {
      childrenOf.set(span.parentSpanId, [...(childrenOf.get(span.parentSpanId) ?? []), span]);
    }
  }

  const build = (span: T): TreeNode<T> => ({
    span,
    children: [...(childrenOf.get(span.spanId) ?? [])].sort(byStart).map(build),
  });

  return spans
    .filter((span) => !span.parentSpanId || !ids.has(span.parentSpanId))
    .sort(byStart)
    .map(build);
}

/**
 * Puts subtrees side by side, each as close to the previous ones as their outlines allow, so a
 * small sibling sits right next to a subtree whose children spread wider below.
 * Returns the centre of each subtree, the first at 0, and the outline of the row they make.
 */
function pack(contours: Contour[]): { centres: number[]; outline: Contour } {
  const { columnGap } = TRACE_NODE_SIZE;
  const outline: Contour = { left: [...contours[0].left], right: [...contours[0].right] };
  const centres = [0];

  for (const contour of contours.slice(1)) {
    let centre = -Infinity;
    for (let row = 0; row < Math.min(outline.right.length, contour.left.length); row += 1) {
      centre = Math.max(centre, outline.right[row] - contour.left[row] + columnGap);
    }
    centres.push(centre);
    contour.left.forEach((reach, row) => {
      outline.left[row] = Math.min(outline.left[row] ?? Infinity, reach + centre);
      outline.right[row] = Math.max(outline.right[row] ?? -Infinity, contour.right[row] + centre);
    });
  }
  return { centres, outline };
}

/**
 * Lays a trace out as a top-down tree: each span one row below its parent, siblings side by side
 * in the order they started, each parent centred over its children, and subtrees packed tight.
 */
export function layoutTraceTree<T extends LayoutSpan>(spans: T[]): TraceTreeLayout<T> {
  const { width, height, rowGap } = TRACE_NODE_SIZE;
  const forest = buildForest(spans);
  if (!forest.length) return { nodes: [], edges: [], width: 0, height: 0 };

  /** Where each child's centre sits, relative to its parent's centre. */
  const childOffsets = new Map<TreeNode<T>, number[]>();
  const measure = (node: TreeNode<T>): Contour => {
    const own: Contour = { left: [-width / 2], right: [width / 2] };
    if (!node.children.length) return own;

    const { centres, outline } = pack(node.children.map(measure));
    const middle = (centres[0] + centres[centres.length - 1]) / 2;
    childOffsets.set(node, centres.map((centre) => centre - middle));
    return {
      left: [...own.left, ...outline.left.map((reach) => reach - middle)],
      right: [...own.right, ...outline.right.map((reach) => reach - middle)],
    };
  };

  const { centres, outline } = pack(forest.map(measure));
  const shift = -Math.min(...outline.left);
  const nodes: PlacedSpan<T>[] = [];
  const edges: TraceEdge[] = [];

  const place = (node: TreeNode<T>, centre: number, depth: number) => {
    const y = depth * (height + rowGap);
    nodes.push({ span: node.span, x: centre - width / 2, y });
    (childOffsets.get(node) ?? []).forEach((offset, index) => {
      const child = node.children[index];
      edges.push({
        id: `${node.span.spanId}-${child.span.spanId}`,
        from: { x: centre, y: y + height },
        to: { x: centre + offset, y: y + height + rowGap },
      });
      place(child, centre + offset, depth + 1);
    });
  };
  forest.forEach((root, index) => place(root, centres[index] + shift, 0));

  const rows = outline.left.length;
  nodes.sort((a, b) => a.y - b.y || a.x - b.x);
  return {
    nodes,
    edges,
    width: Math.max(...outline.right) + shift,
    height: rows * height + (rows - 1) * rowGap,
  };
}

/**
 * The SVG path of a connector: down from the parent, across at mid-height and down into the child,
 * with rounded corners. A child right under its parent gets a straight line.
 */
export function connectorPath(from: Point, to: Point, radius = 8): string {
  const dx = to.x - from.x;
  if (Math.abs(dx) < 0.5) return `M ${from.x} ${from.y} V ${to.y}`;

  const midY = from.y + (to.y - from.y) / 2;
  const r = Math.min(radius, Math.abs(dx) / 2, (to.y - from.y) / 2);
  const side = Math.sign(dx);
  return [
    `M ${from.x} ${from.y}`,
    `V ${midY - r}`,
    `Q ${from.x} ${midY} ${from.x + side * r} ${midY}`,
    `H ${to.x - side * r}`,
    `Q ${to.x} ${midY} ${to.x} ${midY + r}`,
    `V ${to.y}`,
  ].join(' ');
}
