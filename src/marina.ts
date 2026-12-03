import * as THREE from 'three';

type Pt = [number, number, number];

// Local coordinates are metres. +x runs from the hangars toward the Zgłowiączka;
// +z runs inland, perpendicular to the long, river-facing elevation.
const centre = [-342.896, -41.048] as const;
const bearing = Math.atan2(0.3563, 0.9344);
const water = -0.074 * 116;
const floor = 1.15;
const deck = floor + 0.12;
const boxShape = new THREE.BoxGeometry(1, 1, 1);
const roundShape = new THREE.CylinderGeometry(1, 1, 1, 10);
const up = new THREE.Vector3(0, 1, 0);
const concrete = 0xaaa99e,
  steel = 0xe2e1d7,
  darkSteel = 0x566367;

class Parts {
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];
  private tint = new THREE.Color();

  private add(
    shape: THREE.BufferGeometry,
    matrix: THREE.Matrix4,
    tone: number,
  ) {
    const start = this.positions.length / 3;
    const points = shape.getAttribute('position'),
      normals = shape.getAttribute('normal');
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(matrix);
    const v = new THREE.Vector3();
    this.tint.setHex(tone);
    for (let i = 0; i < points.count; i++) {
      v.fromBufferAttribute(points, i).applyMatrix4(matrix);
      this.positions.push(v.x, v.y, v.z);
      v.fromBufferAttribute(normals, i).applyNormalMatrix(normalMatrix);
      this.normals.push(v.x, v.y, v.z);
      this.colors.push(this.tint.r, this.tint.g, this.tint.b);
    }
    const ix = shape.index;
    for (let i = 0; i < (ix?.count ?? points.count); i++)
      this.indices.push(start + (ix ? ix.getX(i) : i));
  }

  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
  ) {
    this.add(
      boxShape,
      new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z),
      color,
    );
  }

  gangway(a: Pt, b: Pt, width: number) {
    const start = new THREE.Vector3(...a),
      dir = new THREE.Vector3(...b).sub(start);
    const length = dir.length();
    const lengthwise = dir.clone().normalize();
    const across = up.clone().cross(lengthwise).normalize();
    const normal = lengthwise.clone().cross(across).normalize();
    const frame = new THREE.Matrix4()
      .makeBasis(across, normal, lengthwise)
      .scale(new THREE.Vector3(width, 0.22, length))
      .setPosition(start.addScaledVector(dir, 0.5));
    this.add(boxShape, frame, 0x979e99);
  }

  beam(a: Pt, b: Pt, width: number, tone: number, round = true, depth = width) {
    const start = new THREE.Vector3(...a),
      dir = new THREE.Vector3(...b).sub(start);
    const len = dir.length();
    const rot = new THREE.Quaternion().setFromUnitVectors(
      up,
      dir.clone().normalize(),
    );
    const scale = round
      ? new THREE.Vector3(width / 2, len, width / 2)
      : new THREE.Vector3(width, len, depth);
    this.add(
      round ? roundShape : boxShape,
      new THREE.Matrix4().compose(start.addScaledVector(dir, 0.5), rot, scale),
      tone,
    );
  }

  mesh(material: THREE.Material) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(this.positions, 3),
    );
    geo.setAttribute(
      'normal',
      new THREE.Float32BufferAttribute(this.normals, 3),
    );
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geo.setIndex(this.indices);
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

function railing(p: Parts, a: Pt, b: Pt, height = 1.08) {
  const count = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 2.45);
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const x = a[0] + (b[0] - a[0]) * t,
      y = a[1] + (b[1] - a[1]) * t,
      z = a[2] + (b[2] - a[2]) * t;
    p.beam([x, y, z], [x, y + height, z], 0.086, steel, false);
  }
  for (const fraction of [0.29, 0.56, 0.81, 1]) {
    const offset = fraction * height;
    p.beam(
      [a[0], a[1] + offset, a[2]],
      [b[0], b[1] + offset, b[2]],
      fraction === 1 ? 0.091 : 0.034,
      steel,
    );
  }
}

function timberHall(
  p: Parts,
  glass: Parts,
  left: number,
  right: number,
  front: number,
  back: number,
  base: number,
  roof: number,
  hangar = false,
) {
  const centreX = (left + right) / 2,
    centreZ = (front + back) / 2;
  const w = right - left,
    d = back - front,
    h = roof - base;
  p.box(centreX, base + h / 2, centreZ, w - 0.22, h, d - 0.22, 0x655f53);
  p.box(centreX, roof - 0.08, centreZ, w, 0.4, d, 0xc3c5bf);
  p.box(centreX, roof + 0.14, centreZ, w - 0.35, 0.12, d - 0.35, 0x949b98);
  const wood = [0x917d66, 0xa18d74, 0x897a68, 0x998670];
  // Continuous horizontal Siberian larch sun screens sit forward of the glazing.
  for (const side of [-1, 1]) {
    const end = centreZ + (side * d) / 2;
    const endX = centreX + (side * w) / 2;
    const bayCount = Math.max(2, Math.round(w / 3.2));
    for (let i = 0; i < bayCount; i++) {
      const x = left + ((i + 0.5) * w) / bayCount;
      const isDoor = hangar && side > 0 && i % 4 !== 3;
      glass.box(
        x,
        base + h * 0.48,
        end + side * 0.01,
        w / bayCount - 0.1,
        h * 0.86,
        0.06,
        isDoor ? 0x73766e : [0x435857, 0x536566, 0x4e6060][i % 3]!,
      );
      p.box(
        x - (w / bayCount) * 0.5 + 0.02,
        base + h * 0.48,
        end + side * 0.11,
        0.095,
        h * 0.91,
        0.15,
        0x766b5d,
      );
    }
    glass.box(
      endX + side * 0.02,
      base + h * 0.48,
      centreZ,
      0.06,
      h * 0.86,
      d - 0.16,
      0x4c5f60,
    );
    for (let i = 0; i < Math.floor(d / 3.18); i++)
      p.box(
        endX + side * 0.1,
        base + h * 0.48,
        front + 1.35 + i * 3.18,
        0.15,
        h * 0.91,
        0.095,
        0x776b59,
      );
    const courses = Math.max(2, Math.round((h - 0.62) / 0.28));
    for (let i = 0; i < courses; i++) {
      const y = base + 0.23 + (i * (h - 0.7)) / courses;
      p.box(
        centreX,
        y,
        end + side * 0.19,
        w,
        0.095,
        0.16,
        wood[i % wood.length]!,
      );
      p.box(
        endX + side * 0.19,
        y,
        centreZ,
        0.16,
        0.095,
        d,
        wood[(i + 2) % wood.length]!,
      );
    }
    p.box(centreX, roof - 0.29, end + side * 0.18, w, 0.36, 0.15, steel);
    p.box(endX + side * 0.18, roof - 0.29, centreZ, 0.15, 0.36, d, steel);
  }
  // Three rolling boat doors interrupt the south wall of the western stores.
  if (hangar)
    for (let i = 0; i < 3; i++) {
      const x = left + 4.0 + i * 8.15,
        doorW = 6.7;
      p.box(x, base + 1.88, back + 0.31, doorW, 3.8, 0.12, 0x535b59);
      for (let k = 0; k < 12; k++)
        p.box(
          x,
          base + 0.24 + k * 0.291,
          back + 0.39,
          doorW - 0.2,
          0.09,
          0.08,
          0x737b77,
        );
      p.box(x, base + 3.85, back + 0.4, doorW + 0.16, 0.17, 0.22, 0x9e9c90);
    }
}

function buildHalls(p: Parts, glass: Parts) {
  // GUGiK gives the ends and the two through-passages independently of the aerial roof.
  for (const [left, right] of [
    [-43.85, -19.35],
    [-16.85, 19.65],
    [22.05, 43.85],
  ] as const) {
    p.box(
      (left + right) / 2,
      floor - 0.31,
      0,
      right - left,
      0.6,
      25.55,
      concrete,
    );
    timberHall(p, glass, left, right, -12.76, 12.76, floor, 5.87, left < -40);
  }
  // The roofline descends towards the street in the architects' transverse section.
  timberHall(p, glass, -16.55, 19.4, -12.4, -1.9, 5.98, 9.12);
  timberHall(p, glass, 22.3, 43.55, -12.45, -2.16, 5.98, 8.52);
  // Raised plant screens, roof hatches and dark vents follow the aerial view.
  for (const [x, z, w, d] of [
    [16.1, -7.0, 12.1, 4.6],
    [32.5, 4.6, 14.4, 3.5],
  ] as const) {
    const y = z < 0 ? 9.38 : 6.14;
    p.box(x, y + 0.24, z, w, 0.53, d, 0x69716e);
    for (let i = 0; i < 3; i++) {
      const vx = x - w * 0.31 + i * w * 0.31;
      p.box(vx, y + 0.64, z, d * 0.67, 0.29, d * 0.62, 0xa8aaa3);
      p.beam([vx, y + 0.74, z], [vx, y + 0.86, z], d * 0.44, 0x626b68);
    }
  }
  for (const x of [-35, -26, -9, 4, 36]) {
    p.box(x, 6.09, 7, 1.05, 0.25, 0.72, 0x778481);
    p.box(x, 6.12, 2, 1.05, 0.25, 0.72, 0xa2aca6);
  }
}

const frontZ = -32.9,
  backZ = -12.9;
const arch = (z: number) =>
  4.2 + 3.65 * Math.sin((Math.PI * (z - frontZ)) / (backZ - frontZ));

function awnings(p: Parts) {
  const xyz: number[] = [],
    indices: number[] = [];
  // Each panel has an arched transverse profile with shallow sag between cable ribs.
  // Narrow slots between the panels let the gangways and the water show through.
  for (const [left, right, panels] of [
    [-18.7, 19.55, 3],
    [21.4, 43.65, 2],
  ] as const) {
    const pitch = (right - left) / panels;
    for (let i = 0; i < panels; i++) {
      const x0 = left + i * pitch + 0.22,
        x1 = left + (i + 1) * pitch - 0.22,
        start = xyz.length / 3;
      for (let u = 0; u <= 8; u++)
        for (let v = 0; v <= 20; v++) {
          const s = u / 8,
            t = v / 20,
            x = x0 + (x1 - x0) * s;
          const inset = 0.68 + 1.22 * Math.sin(Math.PI * s) ** 2;
          const z = frontZ + inset + t * (backZ - frontZ - 2 * inset);
          const y =
            arch(z) -
            0.63 * Math.sin(Math.PI * s) * Math.sin(Math.PI * t) -
            0.17;
          xyz.push(x, y, z);
          if (u && v) {
            const a = start + u * 21 + v;
            indices.push(a - 22, a - 21, a - 1, a - 21, a, a - 1);
          }
        }
    }
    for (let i = 0; i <= panels; i++) {
      const x = left + i * pitch;
      for (let k = 0; k < 18; k++) {
        const a = frontZ + ((backZ - frontZ) * k) / 18,
          b = frontZ + ((backZ - frontZ) * (k + 1)) / 18;
        p.beam([x, arch(a), a], [x, arch(b), b], 0.21, steel);
      }
    }
  }
  for (const x of [-19.45, 20.45, 43.85]) {
    // The white side girder changes curvature at the building line.
    for (let i = 0; i < 36; i++) {
      const z = frontZ + (i * (12.7 - frontZ)) / 36,
        z1 = frontZ + ((i + 1) * (12.7 - frontZ)) / 36;
      const wave = (v: number) =>
        v <= backZ
          ? arch(v)
          : 4.2 - 2.65 * Math.sin((Math.PI * (v - backZ)) / (12.7 - backZ));
      p.beam([x, wave(z), z], [x, wave(z1), z1], 0.36, steel);
      if (i % 2 === 0)
        p.beam([x, wave(z), z], [x, deck + 1.12, z], 0.045, steel);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      color: 0xe9e9df,
      roughness: 0.78,
      side: THREE.DoubleSide,
    }),
  );
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function galleries(p: Parts) {
  // Timber galleries trace the perimeter and the transverse access strips rather
  // than filling the two water courts with a continuous slab.
  for (const z of [-32.65, -13.7]) {
    p.box(12.1, deck - 0.16, z, 65.6, 0.33, 1.63, 0x9b8165);
    p.box(12.1, deck - 0.33, z - 0.7, 65.6, 0.29, 0.16, steel);
    railing(p, [-20.65, deck, z - 0.75], [44.9, deck, z - 0.75]);
    railing(p, [-20.65, deck, z + 0.75], [44.9, deck, z + 0.75]);
    p.beam([-20.7, 4.18, z], [45.0, 4.18, z], 0.29, steel);
  }
  for (const x of [-19.5, 20.55, 43.75]) {
    p.box(x, deck - 0.16, -22.9, 1.9, 0.33, 18.55, 0xa38d71);
    for (const side of [-1, 1]) {
      const x2 = x + side * 0.89;
      railing(p, [x2, deck, -31.85], [x2, deck, -14.5]);
    }
  }
  for (let i = 0; i <= 6; i++) {
    const x = -19.55 + i * 10.54;
    for (const z of [-32.65, -13.7]) {
      p.beam([x, water - 0.7, z], [x, deck - 0.25, z], 0.68, concrete);
      p.beam([x, deck, z], [x, 4.24, z], 0.21, steel);
    }
  }
  // Normal water level is below the promenade, exposing the stepped riverbank stands.
  for (let i = 0; i < 4; i++) {
    const z = -9.15 - i * 1.48,
      y = 0.0 - i * 0.8;
    p.box(11.25, (water + y) / 2, z, 59.8, y - water, 1.52, concrete);
    p.box(11.25, y + 0.07, z - 0.42, 59.8, 0.16, 0.54, 0x9a836b);
  }
}

function docks(p: Parts) {
  const y = water + 0.54;
  // Floating segments extend west from the waterside galleries, following the aerial.
  for (let i = 0; i < 12; i++) {
    const x = -104.7 + 6.05 + i * 12.1;
    p.box(x, y - 0.35, -34.35, 12.02, 0.52, 3.18, 0x444c4b);
    p.box(
      x,
      y - 0.085,
      -34.35,
      11.98,
      0.2,
      3.3,
      i % 3 === 0 ? 0xa38e71 : 0xb39d7f,
    );
    p.box(x, y - 0.16, -36.0, 11.92, 0.17, 0.12, 0x494848);
    for (const offset of [-4.25, 4.25]) {
      p.beam(
        [x + offset, y, -35.61],
        [x + offset, y + 0.33, -35.61],
        0.15,
        0x3e4543,
      );
      p.box(x + offset, y + 0.33, -35.61, 0.39, 0.09, 0.13, 0x424845);
    }
  }
  for (const x of [-102.3, -77.6, -53.4, -29.3, -5.1, 19.3, 37.8])
    p.beam([x, water - 0.28, -32.8], [x, -1.45, -32.8], 0.28, 0x616d6a);
  // Access to the floating pontoon is by an inclined grated gangway from the east.
  const a: Pt = [51.2, 0.23, -26.85],
    b: Pt = [38.8, y, -34.35];
  p.gangway(a, b, 1.47);
  const dx = b[0] - a[0],
    dz = b[2] - a[2],
    run = Math.hypot(dx, dz);
  for (const side of [-1, 1]) {
    const ox = (-dz / run) * 0.66 * side,
      oz = (dx / run) * 0.66 * side;
    railing(
      p,
      [a[0] + ox, a[1] + 0.08, a[2] + oz],
      [b[0] + ox, b[1] + 0.08, b[2] + oz],
    );
  }
  // Three outdoor stair flights are positioned at the mapped step ways on the
  // east side. Their land ends meet the simplified common ground plane.
  for (const [from, to] of [
    [0.42, 4.1],
    [5.4, 9.21],
    [10.48, 14.27],
  ] as const) {
    for (let i = 0; i < 7; i++) {
      const z = from + ((to - from) * (i + 0.5)) / 7;
      const h = 0.08 + Math.max(0, z) * 0.078;
      p.box(52.55, h / 2, z, 3.7, h, (to - from) / 7 + 0.015, 0xaca99f);
    }
    railing(
      p,
      [54.22, 0.08 + from * 0.078, from],
      [54.22, 0.08 + to * 0.078, to],
      0.93,
    );
  }
}

/** Przystań wodna im. Jerzego Bojańczyka, projected at the survey scale. */
export function createMarina(): THREE.Group {
  const group = new THREE.Group(),
    p = new Parts(),
    glass = new Parts();
  buildHalls(p, glass);
  galleries(p);
  docks(p);
  const canopy = awnings(p);
  const general = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.69,
    metalness: 0.16,
  });
  const glazing = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.21,
    metalness: 0.4,
  });
  group.add(p.mesh(general), glass.mesh(glazing), canopy);
  group.rotation.y = -bearing;
  group.scale.setScalar(1 / 116);
  group.position.set(centre[0] / 116, 0, centre[1] / 116);
  group.name = 'marina';
  return group;
}
