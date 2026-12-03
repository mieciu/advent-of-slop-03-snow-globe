import * as THREE from 'three';

type Point = [number, number, number];
type Tone = number;

const up = new THREE.Vector3(0, 1, 0);
const cube = new THREE.BoxGeometry(1, 1, 1);
const whiteStone = 0xcbb99a;
const brick = 0xc06440;
const brickTrim = 0xd78052;
const brickShadow = 0x9b4832;
const copper = 0x78a38a;
const snow = 0xf1eedd;
const slate = 0x4a3838;
const gold = 0xcbaa62;

// Bake the repeated masonry, glazing, steel and trim into a few draw calls.
class Batch {
  private positions: number[] = [];
  private colors: number[] = [];
  private uvs: number[] = [];
  private color = new THREE.Color();

  add(shape: THREE.BufferGeometry, matrix: THREE.Matrix4, tone: Tone) {
    const source = shape.getAttribute('position');
    const index = shape.getIndex();
    const p = new THREE.Vector3();
    const vertices = index?.count ?? source.count;
    this.color.setHex(tone);
    for (let i = 0; i < vertices; i++) {
      p.fromBufferAttribute(source, index ? index.getX(i) : i).applyMatrix4(
        matrix,
      );
      this.positions.push(p.x, p.y, p.z);
      this.colors.push(this.color.r, this.color.g, this.color.b);
      this.uvs.push((p.x + p.z) / 4, p.y / 4);
    }
  }

  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tone: Tone,
    ry = 0,
  ) {
    const matrix = new THREE.Matrix4().makeRotationY(ry);
    matrix.scale(new THREE.Vector3(w, h, d)).setPosition(x, y, z);
    this.add(cube, matrix, tone);
  }

  beam(a: Point, b: Point, w: number, d: number, tone: Tone) {
    const start = new THREE.Vector3(...a);
    const vector = new THREE.Vector3(...b).sub(start);
    const length = vector.length();
    const rotation = new THREE.Quaternion().setFromUnitVectors(
      up,
      vector.clone().normalize(),
    );
    this.add(
      cube,
      new THREE.Matrix4().compose(
        start.addScaledVector(vector, 0.5),
        rotation,
        new THREE.Vector3(w, length, d),
      ),
      tone,
    );
  }

  taper(
    x: number,
    y: number,
    z: number,
    bottom: number,
    top: number,
    height: number,
    sides: number,
    tone: Tone,
    angle = 0,
    depth = 1,
  ) {
    const shape = new THREE.CylinderGeometry(
      top,
      bottom,
      height,
      sides,
      1,
      false,
      angle,
    );
    this.add(
      shape,
      new THREE.Matrix4()
        .makeScale(1, 1, depth)
        .setPosition(x, y + height / 2, z),
      tone,
    );
    shape.dispose();
  }

  triangle(a: Point, b: Point, c: Point, tone: Tone) {
    this.color.setHex(tone);
    for (const point of [a, b, c]) {
      this.positions.push(...point);
      this.colors.push(this.color.r, this.color.g, this.color.b);
      this.uvs.push((point[0] + point[2]) / 4, point[1] / 4);
    }
  }

  quad(a: Point, b: Point, c: Point, d: Point, tone: Tone) {
    this.triangle(a, b, c, tone);
    this.triangle(a, c, d, tone);
  }

  mesh(texture?: THREE.Texture) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(this.positions, 3),
    );
    geometry.setAttribute(
      'color',
      new THREE.Float32BufferAttribute(this.colors, 3),
    );
    if (texture)
      geometry.setAttribute(
        'uv',
        new THREE.Float32BufferAttribute(this.uvs, 2),
      );
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.79,
        side: THREE.DoubleSide,
        map: texture ?? null,
      }),
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}

function masonry() {
  const size = 128;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const row = Math.floor(y / 8);
    for (let x = 0; x < size; x++) {
      const along = x + (row % 2) * 8;
      const stone = Math.floor(along / 16) % 8;
      const mortar = along % 16 === 0 || y % 8 === 0;
      const value = mortar
        ? 177
        : 230 +
          Math.sin(stone * 74 + row * 259) * 18 +
          Math.sin(x * 91 + y * 31) * 5;
      const i = (y * size + x) * 4;
      pixels.set([value, value, value, 255], i);
    }
  }
  const tile = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat);
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
  tile.magFilter = THREE.LinearFilter;
  tile.minFilter = THREE.LinearMipmapLinearFilter;
  tile.generateMipmaps = true;
  tile.needsUpdate = true;
  return tile;
}

function roof(
  batch: Batch,
  start: number,
  end: number,
  w: number,
  eave: number,
  ridge: number,
) {
  const half = w / 2;
  for (const sign of [-1, 1]) {
    const z = sign * half;
    batch.quad(
      [start, eave, z],
      [end, eave, z],
      [end, ridge, 0],
      [start, ridge, 0],
      sign < 0 ? 0x9db6a0 : copper,
    );
    // Standing seams and pockets of settled snow on the sheltered pitch.
    for (let x = start + 0.7; x < end; x += 1.35) {
      batch.beam(
        [x, eave + 0.07, z],
        [x, ridge + 0.07, 0],
        0.105,
        0.105,
        0x5d8979,
      );
      if (sign < 0) {
        const extent = 0.35 + (1 + Math.sin(x * 0.31) * Math.cos(x)) * 0.19;
        const sz = z * extent;
        const sy = ridge + (eave - ridge) * extent;
        batch.quad(
          [x - 0.62, sy + 0.12, sz],
          [Math.min(end, x + 0.53), sy + 0.12, sz],
          [Math.min(end, x + 0.53), ridge + 0.12, 0],
          [x - 0.62, ridge + 0.12, 0],
          0xdfe4d8,
        );
      }
    }
  }
  for (const x of [start, end])
    batch.triangle(
      [x, eave, -half],
      [x, eave, half],
      [x, ridge, 0],
      brickShadow,
    );
  batch.beam([start, ridge + 0.14, 0], [end, ridge + 0.14, 0], 0.5, 0.5, snow);
}

// u runs along the wall, v upward and n toward the observer.
function facade(x: number, y: number, z: number, angle: number) {
  return (u: number, v: number, n = 0): Point => [
    x + Math.cos(angle) * u + Math.sin(angle) * n,
    y + v,
    z - Math.sin(angle) * u + Math.cos(angle) * n,
  ];
}

function lancet(
  detail: Batch,
  x: number,
  y: number,
  z: number,
  angle: number,
  w: number,
  h: number,
  glass = 0x384041,
  tracery = true,
) {
  const p = facade(x, y, z, angle);
  const arch = (
    width: number,
    height: number,
    base: number,
    n: number,
    tint: Tone,
  ) => {
    const half = width / 2;
    const spring = height - width * 0.75;
    const ring = [
      p(-half, base, n),
      p(half, base, n),
      p(half, spring, n),
      p(half * 0.83, spring + width * 0.28, n),
      p(half * 0.45, spring + width * 0.56, n),
      p(0, height, n),
      p(-half * 0.45, spring + width * 0.56, n),
      p(-half * 0.83, spring + width * 0.28, n),
      p(-half, spring, n),
    ];
    for (let i = 1; i < ring.length - 1; i++)
      detail.triangle(ring[0]!, ring[i]!, ring[i + 1]!, tint);
  };
  arch(w + 0.7, h + 0.5, -0.27, 0.12, brickTrim);
  arch(w, h, 0, 0.19, brickShadow);
  arch(w * 0.84, h - 0.23, 0.16, 0.24, glass);
  if (!tracery) return;
  const mullion = Math.max(0.1, w * 0.047);
  for (const side of [-1, 1]) {
    const u = side * w * 0.16;
    detail.beam(
      p(u, 0.2, 0.28),
      p(u, h - w * 0.69, 0.28),
      mullion,
      mullion,
      whiteStone,
    );
    detail.beam(
      p(u, h - w * 0.69, 0.28),
      p(0, h - w * 0.37, 0.28),
      mullion,
      mullion,
      whiteStone,
    );
  }
  for (let v = 1.5; v < h - w * 0.65; v += 1.55)
    detail.beam(
      p(-w * 0.39, v, 0.27),
      p(w * 0.39, v, 0.27),
      0.075,
      0.075,
      0x89958b,
    );
}

function cross(batch: Batch, x: number, base: number, z: number, h: number) {
  batch.box(x, base + h / 2, z, h * 0.075, h, h * 0.075, gold);
  batch.box(x, base + h * 0.69, z, h * 0.075, h * 0.08, h * 0.6, gold);
}

function cathedral() {
  const walls = new Batch();
  const trim = new Batch();
  // Local +x follows the nave from its northwest towers to the polygonal choir.
  walls.box(-6, 11.8, 0, 49, 23.6, 13.2, brick);
  walls.box(-7.4, 6.6, 0, 46.6, 13.2, 27.2, brick);
  roof(trim, -29.5, 17.1, 14.4, 23.3, 36.4);
  const apseRadius = 7.65,
    choir = 30;
  walls.box(20, 10.45, 0, 20, 20.9, apseRadius * 2, brick);
  roof(trim, 10, choir, 16.3, 21.1, 32.2);
  const corners: Point[] = [];
  for (let i = 0; i <= 4; i++) {
    const a = (i * Math.PI) / 4;
    corners.push([
      choir + apseRadius * Math.sin(a),
      0,
      apseRadius * Math.cos(a),
    ]);
  }
  for (let i = 0; i < 4; i++) {
    const [x0, , z0] = corners[i]!,
      [x1, , z1] = corners[i + 1]!;
    walls.quad([x0, 0, z0], [x0, 20.9, z0], [x1, 20.9, z1], [x1, 0, z1], brick);
    trim.triangle([x0, 21.1, z0], [choir, 32.2, 0], [x1, 21.1, z1], copper);
    trim.beam([x0, 21.2, z0], [choir, 32.2, 0], 0.18, 0.18, 0xaec4a8);
    const angle = Math.atan2(x0 + x1 - 2 * choir, z0 + z1);
    lancet(trim, (x0 + x1) / 2, 6.5, (z0 + z1) / 2, angle, 2.4, 11.7);
    trim.box(x0, 8.5, z0, 0.86, 17, 0.86, brickShadow, angle);
  }
  cross(trim, choir, 32.2, 0, 2);
  for (const sign of [-1, 1]) {
    const angle = sign === 1 ? 0 : Math.PI;
    const z = sign * 13.85,
      inner = sign * 6.7;
    trim.quad(
      [-30.5, 13.25, z],
      [15.9, 13.25, z],
      [15.9, 18.3, inner],
      [-30.5, 18.3, inner],
      sign < 0 ? 0xc8d7c6 : copper,
    );
    trim.beam([-30.6, 13.25, z], [16, 13.25, z], 0.5, 0.5, snow);
    for (let i = 0; i < 6; i++) {
      const x = -24.5 + i * 7;
      lancet(trim, x, 4.2, z + sign * 0.02, angle, 3.0, 7.8);
      lancet(trim, x, 18.3, inner, angle, 2.7, 4.7);
      const bx = x + 3.45;
      walls.box(bx, 6.6, sign * 14.15, 0.95, 13.2, 2.2, brickShadow);
      trim.box(bx, 10.8, sign * 14.55, 1.05, 0.23, 1.55, snow);
      trim.box(bx, 13.1, sign * 14.18, 1.12, 0.32, 2.3, copper);
    }
    for (const x of [20.4, 26.8]) {
      lancet(trim, x, 6.5, sign * apseRadius, angle, 2.6, 11.7);
      walls.box(
        x + 3.15,
        9.3,
        sign * (apseRadius + 0.32),
        0.74,
        18.6,
        1.2,
        brickTrim,
      );
    }
    trim.beam([-30, 23.6, inner], [16.8, 23.6, inner], 0.6, 0.55, brickTrim);
    trim.beam(
      [16.3, 20.7, sign * 7.7],
      [30, 20.7, sign * 7.7],
      0.54,
      0.55,
      brickTrim,
    );
  }
  // The Renaissance chapel projects from the south aisle with a small copper lantern.
  walls.box(3, 5.6, 15.2, 10.0, 11.2, 6.4, 0xbb6847);
  for (const x of [-1.6, 3, 7.6])
    trim.box(x, 5.6, 18.45, 0.56, 11.3, 0.48, whiteStone);
  trim.box(3, 11.3, 15.2, 10.6, 1.0, 6.95, whiteStone);
  trim.box(3, 11.92, 15.2, 10.3, 0.26, 6.6, snow);
  trim.taper(3, 12, 15.2, 2.1, 1.5, 2.4, 12, whiteStone);
  trim.taper(3, 14.4, 15.2, 1.75, 1, 1.3, 12, copper);
  trim.taper(3, 15.7, 15.2, 1, 0.18, 0.8, 12, copper);
  cross(trim, 3, 16.5, 15.2, 1.4);
  // West front with four-storey brick towers, paired belfry openings and corner pinnacles.
  for (const side of [-1, 1]) {
    const x = -29.8,
      z = side * 9.15,
      size = 8.95;
    walls.box(x, 21, z, size, 42, size, brick);
    for (const h of [2.4, 17.7, 26.0, 39.9, 41.4]) {
      trim.box(
        x,
        h,
        z,
        size + 0.66,
        0.62,
        size + 0.66,
        h === 41.4 ? 0x71605c : brickTrim,
      );
      trim.box(x, h + 0.36, z, size + 0.72, 0.16, size + 0.72, 0xd3c2a9);
    }
    for (let f = 0; f < 4; f++) {
      const angle = (f * Math.PI) / 2;
      const p = facade(x, 0, z, angle);
      for (const u of [-2.0, 2.0]) {
        const [px, , pz] = p(u, 0, size / 2 + 0.02);
        lancet(trim, px, 27.7, pz, angle, 2.05, 10.2, 0x242a2b, false);
        const frame = facade(px, 27.7, pz, angle);
        for (let l = 0.65; l < 8.4; l += 0.68)
          trim.beam(
            frame(-0.74, l, 0.32),
            frame(0.74, l, 0.32),
            0.13,
            0.13,
            0x766056,
          );
      }
      const [fx, , fz] = p(0, 0, size / 2 + 0.05);
      lancet(trim, fx, 7.5, fz, angle, 2.8, 8.7, 0x6a483d);
      const profile = facade(fx, 0, fz, angle);
      // Clock-like circular rose opening on the face immediately below the belfry.
      for (let s = 0; s < 16; s++) {
        const a = (s * Math.PI) / 8,
          b = ((s + 1) * Math.PI) / 8;
        trim.triangle(
          profile(0, 22.0, 0.13),
          profile(Math.cos(a) * 1.2, 22 + Math.sin(a) * 1.2, 0.14),
          profile(Math.cos(b) * 1.2, 22 + Math.sin(b) * 1.2, 0.14),
          0x554847,
        );
      }
      trim.beam(
        profile(0, 22.0, 0.18),
        profile(0.43, 22.6, 0.18),
        0.13,
        0.13,
        gold,
      );
      trim.beam(
        profile(0, 22.0, 0.18),
        profile(-0.68, 22.2, 0.18),
        0.1,
        0.1,
        gold,
      );
      walls.triangle(
        profile(-4.4, 41.6),
        profile(4.4, 41.6),
        profile(0, 52.8),
        brickTrim,
      );
      lancet(trim, fx, 42.4, fz, angle, 1.7, 6.0, brickShadow, false);
    }
    trim.taper(x, 42, z, 6.05, 0.14, 29.3, 4, slate, Math.PI / 4);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        const px = x + a * 4.05,
          pz = z + b * 4.05;
        walls.box(px, 43.9, pz, 1.38, 4.6, 1.38, brick);
        trim.taper(px, 46.2, pz, 1.05, 0.07, 4.5, 4, brickTrim, Math.PI / 4);
        trim.taper(px, 50.7, pz, 0.24, 0, 1.2, 5, slate);
      }
    trim.taper(x, 71.25, z, 0.46, 0.26, 0.9, 8, gold);
    cross(trim, x, 72.05, z, 2.7);
  }
  walls.box(-31.0, 11.9, 0, 6.0, 23.8, 12.4, brick);
  const front = facade(-34.2, 0, 0, -Math.PI / 2);
  walls.triangle(
    front(-6.5, 23.75),
    front(6.5, 23.75),
    front(0, 34.4),
    brickTrim,
  );
  for (let i = -3; i <= 3; i++) {
    const h = 32.4 - Math.abs(i) * 2.65;
    const [x, , z] = front(i * 1.72, 0, 0.1);
    trim.box(x, h + 0.3, z, 0.85, 2.4, 0.7, brickTrim);
    trim.taper(x, h + 1.5, z, 0.59, 0, 1.8, 4, slate, Math.PI / 4);
  }
  lancet(trim, -34.25, 12.5, 0, -Math.PI / 2, 5.1, 10.1);
  walls.box(-34.9, 3.4, 0, 2.4, 6.8, 8.4, brickShadow);
  trim.triangle(
    [-36.14, 6.75, -4.2],
    [-36.14, 6.75, 4.2],
    [-36.14, 11.2, 0],
    brickTrim,
  );
  lancet(trim, -36.18, 0.25, 0, -Math.PI / 2, 4.25, 7.1, 0x49332b, false);
  for (const sign of [-1, 1])
    lancet(
      trim,
      -34.34,
      0.25,
      sign * 9.15,
      -Math.PI / 2,
      2.6,
      5.2,
      0x53362e,
      false,
    );
  const group = new THREE.Group();
  group.name = 'cathedral';
  group.add(walls.mesh(masonry()), trim.mesh());
  // Register the portal and choir tip to the 67.55 m mapped longitudinal extent.
  // Local +x points southeast and the choir centreline fixes the lateral offset.
  group.scale.set(0.915 / 116, 1 / 116, 1 / 116);
  group.rotation.y = (-30 * Math.PI) / 180;
  // The choir wall sits 0.64 m behind the tip of its eastern buttress.
  group.position.set(-94.99 / 116, 0.002, 295.4 / 116);
  return group;
}

function bridge() {
  const part = new Batch();
  const green = 0x327b61,
    lighterSteel = 0x599a77,
    darkSteel = 0x265c50;
  // Mapped city and Zawiśle abutments of way 29881680, in globe coordinates.
  const city = new THREE.Vector2(-0.187, 2.091),
    far = new THREE.Vector2(2.387, -4.002);
  const length = city.distanceTo(far) * 116;
  const start = -length / 2,
    finish = length / 2;
  const trussStart = start + 121.5;
  const spans = [68.8, 96.32, 96.32, 96.32, 96.32, 96.32, 68.8];
  const trussEnd = trussStart + spans.reduce((sum, n) => sum + n, 0);
  const deck = 10.1;
  const cityRamp = (x: number) =>
    0.6 + (deck - 0.6) * Math.min(1, Math.max(0, (x - start) / 105));
  const farRamp = (x: number) =>
    0.6 +
    (deck - 0.6) * Math.min(1, Math.max(0, (finish - x) / (finish - trussEnd)));
  const road = (x: number) => Math.min(cityRamp(x), farRamp(x));
  const edges = [-7.4, 7.4];
  for (let x = start; x < finish; x += 6.0) {
    const next = Math.min(finish, x + 6),
      y0 = road(x),
      y1 = road(next);
    part.quad(
      [x, y0, -7.4],
      [next, y1, -7.4],
      [next, y1, 7.4],
      [x, y0, 7.4],
      0x616969,
    );
    for (const z of edges) {
      const inner = z * 0.68;
      part.quad(
        [x, y0 + 0.2, inner],
        [next, y1 + 0.2, inner],
        [next, y1 + 0.2, z],
        [x, y0 + 0.2, z],
        0xc6cab9,
      );
      part.beam([x, y0 - 0.47, z], [next, y1 - 0.47, z], 0.95, 0.65, darkSteel);
      part.beam(
        [x, y0 + 1.55, z],
        [next, y1 + 1.55, z],
        0.27,
        0.27,
        lighterSteel,
      );
      part.beam([x, y0 + 0.8, z], [next, y1 + 0.8, z], 0.15, 0.18, darkSteel);
      part.beam([x, y0 + 0.18, z], [x, y0 + 1.55, z], 0.22, 0.22, green);
    }
    part.quad(
      [x, y0 + 0.035, -0.13],
      [x + 2.6, road(Math.min(finish, x + 2.6)) + 0.035, -0.13],
      [x + 2.6, road(Math.min(finish, x + 2.6)) + 0.035, 0.13],
      [x, y0 + 0.035, 0.13],
      snow,
    );
  }

  const pier = (x: number, truss: boolean) => {
    const h = road(x) - 1;
    // Six granite-clad river piers have tapered cutwaters and broader bearing caps.
    const bottom: Point[] = [
      [x - 2.8, -7.5, -7.5],
      [x, -7.5, -10.0],
      [x + 2.8, -7.5, -7.5],
      [x + 2.8, -7.5, 7.5],
      [x, -7.5, 10.0],
      [x - 2.8, -7.5, 7.5],
    ];
    const top: Point[] = bottom.map(([px, , z]) => [
      x + (px - x) * 0.67,
      h,
      z * 0.79,
    ]);
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      part.quad(
        bottom[i]!,
        bottom[j]!,
        top[j]!,
        top[i]!,
        i % 3 === 0 ? 0xb8a78c : 0xbaac94,
      );
    }
    part.box(x, h, 0, 4.7, 1.15, 14.4, 0xa9a89a);
    if (truss)
      for (const z of [-4.6, 4.6])
        part.box(x, h + 0.72, z, 1.5, 0.5, 1.6, darkSteel);
  };
  for (let x = start + 24; x < trussStart - 5; x += 23) pier(x, false);
  pier(trussStart, true);
  let spanStart = trussStart;
  spans.forEach((span, i) => {
    const bays = i === 0 || i === spans.length - 1 ? 10 : 14;
    const rise = (u: number) => {
      // The deep haunches are over the piers, with a low suspended midspan.
      if (i === 0) return 7.1 + 10 * Math.pow(u, 2.1);
      if (i === spans.length - 1) return 7.1 + 10 * Math.pow(1 - u, 2.1);
      return 7.1 + 10 * Math.pow(Math.abs(2 * u - 1), 1.75);
    };
    for (let bay = 0; bay < bays; bay++) {
      const u = bay / bays,
        v = (bay + 1) / bays;
      const x = spanStart + u * span,
        next = spanStart + v * span;
      const low = deck + 0.45,
        top = low + rise(u),
        nextTop = low + rise(v);
      for (const z of [-4.6, 4.6]) {
        part.beam([x, low, z], [next, low, z], 1.0, 0.86, darkSteel);
        part.beam([x, top, z], [next, nextTop, z], 0.91, 0.88, lighterSteel);
        part.beam([x, low, z], [x, top, z], 0.49, 0.52, green);
        const reverse = bay < bays / 2;
        part.beam(
          [x, reverse ? top : low, z],
          [next, reverse ? low : nextTop, z],
          0.67,
          0.58,
          green,
        );
        if (bay === 0 || bay === bays - 1)
          part.beam(
            [x, reverse ? low : top, z],
            [next, reverse ? nextTop : low, z],
            0.36,
            0.45,
            green,
          );
        part.box(x, top - 0.05, z, 1.4, 0.8, 0.93, green);
      }
      part.beam([x, top, -4.6], [x, top, 4.6], 0.68, 0.65, green);
      part.beam([x, top, -4.6], [next, nextTop, 4.6], 0.37, 0.35, lighterSteel);
      part.beam([x, top, 4.6], [next, nextTop, -4.6], 0.37, 0.35, green);
      part.beam(
        [x, low - 1.08, -7.3],
        [x, low - 1.08, 7.3],
        0.8,
        0.85,
        darkSteel,
      );
    }
    spanStart += span;
    pier(spanStart, true);
  });
  for (let x = trussStart + 20; x < trussEnd; x += 41) {
    const z = 7.1;
    part.beam([x, deck + 1, z], [x, deck + 5.25, z], 0.22, 0.22, 0x69716a);
    part.beam(
      [x, deck + 5.25, z],
      [x, deck + 5.62, z - 1.2],
      0.24,
      0.24,
      0x69716a,
    );
    part.box(x, deck + 5.63, z - 1.2, 0.58, 0.2, 0.94, 0xf6d995);
  }
  for (const [x, z, tone] of [
    [-144, -2, 0xb45343],
    [-90, 2, 0xd5d3b9],
    [24, -2, 0x526576],
    [165, 2, 0x938872],
  ] as const) {
    part.box(x, deck + 0.64, z, 4.1, 0.9, 1.85, tone);
    part.box(x - 0.1, deck + 1.31, z, 2.0, 0.62, 1.65, 0x4c6066);
    part.box(x - 0.2, deck + 1.65, z, 1.75, 0.14, 1.6, tone);
  }
  const group = new THREE.Group();
  group.name = 'bridge';
  group.add(part.mesh());
  group.scale.set(1 / 116, 1.85 / 116, 1.95 / 116);
  group.position.set((city.x + far.x) / 2, 0.008, (city.y + far.y) / 2);
  group.rotation.y = -Math.atan2(far.y - city.y, far.x - city.x);
  return group;
}

export function createLandmarks(): THREE.Group {
  const group = new THREE.Group();
  group.add(bridge(), cathedral());
  return group;
}
