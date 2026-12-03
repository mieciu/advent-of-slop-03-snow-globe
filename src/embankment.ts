import map from './data/wloclawek.json';

type Vertex = [number, number, number];
type Axis = 0 | 2;
type Emit = (a: Vertex, b: Vertex, c: Vertex) => void;

const scale = 116;
const limits = {
  left: -278 / scale,
  right: -162 / scale,
  north: -61 / scale,
  south: 166 / scale,
};
type Segment = {
  x: number;
  z: number;
  dx: number;
  dz: number;
  lengthSq: number;
};
const edges: Segment[] = [];
for (const polygon of map.land) {
  for (const ring of polygon) {
    for (let i = 0; i < ring.length; i++) {
      const [x0, z0] = ring[i]! as [number, number];
      const [x1, z1] = ring[(i + 1) % ring.length]! as [number, number];
      if (
        Math.max(x0, x1) / 1000 < limits.left ||
        Math.min(x0, x1) / 1000 > limits.right ||
        Math.max(z0, z1) / 1000 < limits.north ||
        Math.min(z0, z1) / 1000 > limits.south
      )
        continue;
      const dx = (x1 - x0) * 0.116,
        dz = (z1 - z0) * 0.116;
      if (dx || dz)
        edges.push({
          x: x0 * 0.116,
          z: z0 * 0.116,
          dx,
          dz,
          lengthSq: dx * dx + dz * dz,
        });
    }
  }
}

/** Distance to the mapped shoreline, and a blend into the adjacent terrain. */
export function bankProfile(sx: number, sz: number): [number, number] {
  const falloff = Math.min(
    ((sx - limits.left) * scale) / 15,
    ((limits.right - sx) * scale) / 20,
    ((sz - limits.north) * scale) / 11,
    ((limits.south - sz) * scale) / 20,
    1,
  );
  if (falloff <= 0) return [15, 0];
  const x = sx * scale,
    z = sz * scale;
  let nearestSq = 15 * 15;
  for (const edge of edges) {
    const vx = x - edge.x,
      vz = z - edge.z;
    const t = Math.max(
      0,
      Math.min(1, (vx * edge.dx + vz * edge.dz) / edge.lengthSq),
    );
    nearestSq = Math.min(
      nearestSq,
      (vx - t * edge.dx) ** 2 + (vz - t * edge.dz) ** 2,
    );
  }
  return [Math.sqrt(nearestSq), falloff];
}

function lowerBank([sx, y, sz]: Vertex): Vertex {
  const [distance, weight] = bankProfile(sx, sz);
  // A low riverside path, a sloping revetment and the upper promenade.
  const slope = Math.max(0, Math.min(1, (12.8 - distance) / 9.5));
  return [sx, y - (6.8 * slope * weight) / scale, sz];
}

function split(
  polygon: Vertex[],
  axis: Axis,
  at: number,
): [Vertex[], Vertex[]] {
  const low: Vertex[] = [],
    high: Vertex[] = [];
  let previous = polygon[polygon.length - 1]!;
  for (const point of polygon) {
    const a = previous[axis] - at,
      b = point[axis] - at;
    if (a * b < 0) {
      const t = a / (a - b);
      const intersection: Vertex = [
        previous[0] + t * (point[0] - previous[0]),
        previous[1] + t * (point[1] - previous[1]),
        previous[2] + t * (point[2] - previous[2]),
      ];
      low.push(intersection);
      high.push(intersection);
    }
    if (b <= 0) low.push(point);
    if (b >= 0) high.push(point);
    previous = point;
  }
  return [low, high];
}

function triangulate(polygon: Vertex[], emit: Emit) {
  for (let i = 2; i < polygon.length; i++)
    emit(polygon[0]!, polygon[i - 1]!, polygon[i]!);
}

function strips(
  polygon: Vertex[],
  axis: Axis,
  start: number,
  end: number,
  emit: (p: Vertex[]) => void,
) {
  let rest = polygon;
  for (
    let at = start + 2.5 / scale;
    at < end && rest.length >= 3;
    at += 2.5 / scale
  ) {
    const [strip, next] = split(rest, axis, at);
    if (strip.length >= 3) emit(strip);
    rest = next;
  }
  if (rest.length >= 3) emit(rest);
}

/** Refine only triangles crossing the short engineered reach below the footbridge. */
export function shapeEmbankment(a: Vertex, b: Vertex, c: Vertex, emit: Emit) {
  const { left, right, north, south } = limits;
  if (
    Math.max(a[0], b[0], c[0]) <= left ||
    Math.min(a[0], b[0], c[0]) >= right ||
    Math.max(a[2], b[2], c[2]) <= north ||
    Math.min(a[2], b[2], c[2]) >= south
  ) {
    emit(a, b, c);
    return;
  }
  let patch: Vertex[] = [a, b, c];
  for (const [axis, bound, keep] of [
    [0, left, 1],
    [0, right, 0],
    [2, north, 1],
    [2, south, 0],
  ] as const) {
    const halves = split(patch, axis, bound);
    triangulate(halves[1 - keep]!, emit);
    patch = halves[keep];
    if (patch.length < 3) return;
  }
  strips(patch, 0, left, right, (column) =>
    strips(column, 2, north, south, (cell) =>
      triangulate(cell.map(lowerBank), emit),
    ),
  );
}
