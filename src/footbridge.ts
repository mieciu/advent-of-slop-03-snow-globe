import * as THREE from 'three';

const west = new THREE.Vector2(-238.999, 25.289);
const east = new THREE.Vector2(-200.225, 13.763);
const length = east.distanceTo(west);
const steel = 0xe9ebe5;
const stainless = 0x929b99;
const beam = 0x666d68;
const up = new THREE.Vector3(0, 1, 0);
const vertex = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const deckHeight = (x: number) => 0.37 + 0.43 * (1 - ((2 * x) / length) ** 2);

class Arch extends THREE.Curve<THREE.Vector3> {
  constructor(private side: number) {
    super();
  }
  getPoint(t: number, result = new THREE.Vector3()) {
    const bow = 4 * t * (1 - t);
    return result.set(
      (t - 0.5) * length,
      -0.75 + 6.05 * bow,
      this.side * (2.53 + 1.53 * bow),
    );
  }
}

class Fittings {
  private matrices: THREE.Matrix4[] = [];
  private colors: number[] = [];
  constructor(private geometry: THREE.BufferGeometry) {}
  add(
    position: THREE.Vector3,
    rotation: THREE.Quaternion,
    scale: THREE.Vector3,
    color: number,
  ) {
    this.matrices.push(new THREE.Matrix4().compose(position, rotation, scale));
    this.colors.push(color);
  }
  finish(material: THREE.Material) {
    const mesh = new THREE.InstancedMesh(
      this.geometry,
      material,
      this.matrices.length,
    );
    this.matrices.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, new THREE.Color(this.colors[i]!));
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}

/** Most Zakochanych, aligned to the surveyed river mouth and OSM way 245262514. */
export function createFootbridge() {
  const group = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({
    roughness: 0.52,
    metalness: 0.32,
  });
  const boxes = new Fittings(new THREE.BoxGeometry());
  const rods = new Fittings(new THREE.CylinderGeometry(1, 1, 1, 8));
  const planks = new Fittings(new THREE.BoxGeometry());
  const identity = new THREE.Quaternion();
  function rod(
    a: THREE.Vector3,
    b: THREE.Vector3,
    radius: number,
    color: number,
  ) {
    const direction = b.clone().sub(a);
    const distance = direction.length();
    rods.add(
      a.clone().lerp(b, 0.5),
      new THREE.Quaternion().setFromUnitVectors(up, direction.normalize()),
      vertex(radius, distance, radius),
      color,
    );
  }
  const plankTones = [0x92877a, 0x8d8377, 0x9a8f80, 0x938b80, 0x8e867a];
  const count = 212,
    pitch = length / count;
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * pitch - length / 2;
    planks.add(
      vertex(x, deckHeight(x) - 0.065, 0),
      identity,
      vertex(pitch - 0.008, 0.13, 3.9),
      plankTones[(i * 13 + Math.floor(i / 7)) % plankTones.length]!,
    );
  }
  const enamel = new THREE.MeshStandardMaterial({
    color: steel,
    roughness: 0.45,
    metalness: 0.26,
  });
  for (const side of [-1, 1]) {
    const arch = new Arch(side);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(arch, 60, 0.2, 12, false),
      enamel,
    );
    tube.castShadow = tube.receiveShadow = true;
    group.add(tube);
    for (const end of [0, 1]) {
      const socket = arch.getPoint(end);
      boxes.add(socket, identity, vertex(1.2, 1.65, 1.2), 0x9c9b8e);
    }
    const bays = 20;
    for (let i = 0; i <= bays; i++) {
      const t = i / bays,
        x = (t - 0.5) * length,
        y = deckHeight(x);
      const railZ = side * 1.9;
      boxes.add(
        vertex(x, y + 0.52, railZ),
        identity,
        vertex(0.083, 1.21, 0.067),
        steel,
      );
      if (i < bays) {
        const nextX = x + length / bays,
          nextY = deckHeight(nextX);
        for (const h of [0.2, 0.39, 0.58, 0.77, 0.96, 1.13]) {
          const cap = h === 1.13;
          rod(
            vertex(x, y + h, railZ),
            vertex(nextX, nextY + h, railZ),
            cap ? 0.043 : 0.0105,
            cap ? beam : stainless,
          );
        }
        boxes.add(
          vertex((x + nextX) / 2, (y + nextY) / 2 - 0.27, side * 1.83),
          identity,
          vertex(length / bays + 0.008, 0.38, 0.14),
          steel,
        );
      }
      if (i > 1 && i < bays - 1) {
        const anchor = vertex(x, y - 0.31, side * 2.3);
        rod(vertex(x, y - 0.33, 0), anchor, 0.075, beam);
        const upper = arch.getPoint(t + (0.5 - t) * 0.09);
        rod(anchor, upper, 0.037, stainless);
        rod(anchor, anchor.clone().lerp(upper, 0.12), 0.06, steel);
      }
      if ((i * 7 + side) % 4 === 1) {
        const lockZ = railZ + side * 0.045;
        boxes.add(
          vertex(x + 0.34, y + 0.713, lockZ),
          identity,
          vertex(0.064, 0.084, 0.031),
          0xb9a069,
        );
        rod(
          vertex(x + 0.34, y + 0.75, lockZ),
          vertex(x + 0.34, y + 0.793, lockZ),
          0.012,
          stainless,
        );
      }
    }
  }
  for (const x of [-14.6, 14.6]) {
    const top = deckHeight(x) - 0.44;
    boxes.add(
      vertex(x, top - 3.2, 0),
      identity,
      vertex(1.0, 6.4, 3.7),
      0xaaa79a,
    );
    boxes.add(
      vertex(x, top - 0.22, 0),
      identity,
      vertex(1.4, 0.44, 4.1),
      0xb9b7ac,
    );
  }
  const left = new Arch(-1),
    right = new Arch(1);
  for (let i = 6; i <= 14; i++)
    rod(left.getPoint(i / 20), right.getPoint(i / 20), 0.038, steel);
  group.add(
    rods.finish(metal),
    boxes.finish(metal),
    planks.finish(new THREE.MeshStandardMaterial({ roughness: 0.89 })),
  );
  group.rotation.y = -Math.atan2(east.y - west.y, east.x - west.x);
  group.scale.setScalar(1 / 116);
  group.position.set((west.x + east.x) / 232, 0, (west.y + east.y) / 232);
  group.name = 'footbridge';
  return group;
}
