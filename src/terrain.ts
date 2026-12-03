import * as THREE from 'three';
import rawMap from './data/wloclawek.json';
import streetMap from './data/streets.json';
import winterOrthophoto from './data/winter-ortho.webp';

type Point = [number, number];
type Ring = Point[];
type Polygon = Ring[];
type Vertex = [number, number, number];
type MapExtract = {
  land: Polygon[];
  water: Polygon[];
  lawns: Polygon[];
  trees: [number, number, number][];
};

const map = rawMap as MapExtract;
const riverLevel = -0.074;
const riverFloor = -0.16;

export function projectLocation(longitude: number, latitude: number): Point {
  return [
    ((longitude - 19.0694) * 67550) / 116,
    ((52.6637 - latitude) * 111260) / 116,
  ];
}

function randomSequence(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const colorCache = new Map<string, THREE.Color>();
function color(hex: string): THREE.Color {
  let result = colorCache.get(hex);
  if (!result) {
    result = new THREE.Color(hex);
    colorCache.set(hex, result);
  }
  return result;
}

// One geometry per material keeps the miniature's hundreds of small features inexpensive to draw.
class Surfaces {
  positions: number[] = [];
  colors: number[] = [];

  triangle(a: Vertex, b: Vertex, c: Vertex, tint: string) {
    const { r, g, b: blue } = color(tint);
    this.positions.push(...a, ...b, ...c);
    this.colors.push(r, g, blue, r, g, blue, r, g, blue);
  }

  quad(a: Vertex, b: Vertex, c: Vertex, d: Vertex, tint: string) {
    this.triangle(a, b, d, tint);
    this.triangle(b, c, d, tint);
  }

  polygon(rings: Polygon, height: number, tint: string) {
    const loops = rings.map((ring) =>
      ring.map(([x, z]) => new THREE.Vector2(x / 1000, z / 1000)),
    );
    const [outline, ...holes] = loops;
    if (!outline) return;
    const points = loops.flat();
    const vertex = (i: number): Vertex => [points[i]!.x, height, points[i]!.y];
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outline, holes)) {
      this.triangle(vertex(c!), vertex(b!), vertex(a!), tint);
    }
  }

  mesh(material: THREE.Material, georeferenced = false) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(this.positions, 3),
    );
    geometry.setAttribute(
      'color',
      new THREE.Float32BufferAttribute(this.colors, 3),
    );
    if (georeferenced) {
      const uv = new Float32Array((this.positions.length / 3) * 2);
      for (let i = 0, j = 0; i < this.positions.length; i += 3, j += 2) {
        uv[j] = 0.5 + this.positions[i]! / 10;
        uv[j + 1] = 0.5 - this.positions[i + 2]! / 10;
      }
      geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    geometry.computeVertexNormals();
    return new THREE.Mesh(geometry, material);
  }
}

function inside(ring: Ring, x: number, z: number): boolean {
  let contained = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i]!;
    const [bx, bz] = ring[j]!;
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax)
      contained = !contained;
  }
  return contained;
}

function banks(
  surfaces: Surfaces,
  polygon: Polygon,
  top: number,
  tint: string,
) {
  for (const ring of polygon) {
    for (let i = 0; i < ring.length; i++) {
      const [ax, az] = ring[i]!;
      const [bx, bz] = ring[(i + 1) % ring.length]!;
      const x = ax / 1000,
        z = az / 1000,
        nx = bx / 1000,
        nz = bz / 1000;
      surfaces.quad(
        [x, top, z],
        [nx, top, nz],
        [nx, riverFloor, nz],
        [x, riverFloor, z],
        tint,
      );
    }
  }
}

function addRiver(surface: Surfaces, ripples: Surfaces) {
  for (const poly of map.water) {
    surface.polygon(poly, riverLevel, '#dde6e1');
    banks(surface, poly, riverLevel, '#879f9b');
  }
  const rng = randomSequence(12451);
  const tints = ['#466566', '#587574', '#536f73', '#647b79', '#4f676a'];
  for (let i = 0; i < 2600; i++) {
    const x = rng() * 10 - 5,
      z = rng() * 10 - 5;
    const length = 0.015 + rng() ** 2 * 0.18;
    const ex = x + length,
      ez = z - length * (0.31 + rng() * 0.18);
    const inWater = (px: number, pz: number) =>
      map.water.some(
        (p) =>
          inside(p[0]!, px * 1000, pz * 1000) &&
          !p.slice(1).some((h) => inside(h, px * 1000, pz * 1000)),
      );
    if (!inWater(x, z) || !inWater(ex, ez)) continue;
    const width = 0.001 + rng() * 0.0032;
    const y = riverLevel + 0.001;
    const tint = tints[Math.floor(rng() * tints.length)]!;
    ripples.quad(
      [x, y, z],
      [x + length * 0.48, y + 0.001, z + (ez - z) * 0.48 - width],
      [ex, y, ez],
      [x + length * 0.54, y, z + (ez - z) * 0.54 + width],
      tint,
    );
  }
}

// Evergreen tiers and the snow-striped branches of leafless broadleaf trees share a single mesh.
function branch(
  s: Surfaces,
  start: Vertex,
  end: Vertex,
  base: number,
  tip: number,
  tint: string,
  snowy = false,
) {
  const sides = 5;
  for (let i = 0; i < sides; i++) {
    const a = (2 * Math.PI * i) / sides,
      b = (2 * Math.PI * (i + 1)) / sides;
    const edge = (p: Vertex, width: number, angle: number): Vertex => [
      p[0] + width * Math.cos(angle),
      p[1],
      p[2] + width * Math.sin(angle),
    ];
    s.quad(
      edge(start, base, a),
      edge(end, tip, a),
      edge(end, tip, b),
      edge(start, base, b),
      snowy && i < 2 ? '#c2c9bc' : tint,
    );
  }
}

function addTrees(s: Surfaces) {
  const rng = randomSequence(98321);
  const needles = ['#4b6759', '#385849', '#567262', '#526d5d'];
  for (const [tx, tz, conifer] of map.trees) {
    const x = tx / 1000,
      z = tz / 1000,
      h = 0.09 + rng() * 0.16;
    branch(s, [x, 0, z], [x, h * 0.92, z], h * 0.052, h * 0.009, '#6d6658');
    if (conifer) {
      const needle = needles[Math.floor(rng() * needles.length)]!;
      for (let tier = 0; tier < 4; tier++) {
        const y = h * (0.16 + tier * 0.17),
          tip = h * (0.66 + tier * 0.12),
          radius = h * (0.235 - tier * 0.044);
        branch(s, [x, y, z], [x, tip, z], radius, 0, needle);
        branch(
          s,
          [x, y + h * 0.08, z],
          [x, tip + 0.001, z],
          radius * 0.87,
          0,
          '#cad7ca',
        );
      }
    } else {
      for (let twig = 0; twig < 8; twig++) {
        const a = twig * 2.399 + rng() * 0.5,
          y = h * (0.24 + 0.055 * twig);
        const length = h * (0.12 + rng() * 0.15),
          top = y + h * (0.15 + rng() * 0.13);
        const fork: Vertex = [
          x + length * Math.cos(a),
          top,
          z + length * Math.sin(a),
        ];
        const bud: Vertex = [
          x + length * 1.35 * Math.cos(a),
          top + h * 0.17,
          z + length * 1.35 * Math.sin(a),
        ];
        branch(s, [x, y, z], fork, h * 0.018, h * 0.01, '#766f62', true);
        branch(s, fork, bud, h * 0.014, 0, '#a5a598', true);
        branch(
          s,
          fork,
          [
            fork[0] + h * 0.09 * Math.cos(a + 1),
            top + h * 0.13,
            fork[2] + h * 0.09 * Math.sin(a + 1),
          ],
          h * 0.009,
          0,
          '#989688',
        );
      }
    }
  }
}

function addStreets(ground: Surfaces, pavement: Surfaces) {
  const { paths, asphalt, setts, crossings, aprons, junction } = streetMap;
  const roadLevel = 0.004;
  for (const polygon of paths as Polygon[])
    ground.polygon(polygon, 0.003, '#dbd8cb');
  for (const polygon of asphalt as Polygon[])
    pavement.polygon(polygon, roadLevel, '#696e70');
  for (const polygon of setts as Polygon[])
    pavement.polygon(polygon, roadLevel - 0.0002, '#a6998d');

  // Crossing bars follow the road heading at each mapped crossing node.
  for (const [px, pz, heading, width] of crossings as [
    number,
    number,
    number,
    number,
  ][]) {
    const x = px / 1000,
      z = pz / 1000;
    const dx = Math.cos(heading) / 116,
      dz = Math.sin(heading) / 116;
    const mark = (along: number, across: number): Vertex => [
      x + along * dx - across * dz,
      roadLevel + 0.001,
      z + along * dz + across * dx,
    ];
    for (let side = -(width - 1) / 2; side + 0.5 < width / 2; side += 1) {
      pavement.quad(
        mark(-1.6, side),
        mark(1.6, side),
        mark(1.6, side + 0.5),
        mark(-1.6, side + 0.5),
        '#dddccf',
      );
    }
  }

  for (const [a, b] of streetMap.dashes as [Point, Point][]) {
    const dx = b[0] - a[0],
      dz = b[1] - a[1];
    const halfWidth = 0.11 / (116 * Math.hypot(dx, dz));
    const corner = (p: Point, side: number): Vertex => [
      p[0] / 1000 - dz * halfWidth * side,
      roadLevel + 0.0007,
      p[1] / 1000 + dx * halfWidth * side,
    ];
    pavement.quad(
      corner(a, -1),
      corner(a, 1),
      corner(b, 1),
      corner(b, -1),
      '#c9c8b9',
    );
  }

  const [jx, jz] = junction as Point;
  const island = Array.from({ length: 28 }, (_, i): Point => {
    const radians = (2 * Math.PI * i) / 28;
    return [jx + 18 * Math.cos(radians), jz + 18 * Math.sin(radians)];
  });
  pavement.polygon([island], roadLevel + 0.0012, '#c5c6b8');

  // The display bridge is wider than its mapped carriageway. Connect its existing
  // deck and sidewalks to the street over the first 19 m beyond each abutment.
  for (const [abutment, street] of aprons as [Point, Point][]) {
    const dx = street[0] - abutment[0],
      dz = street[1] - abutment[1];
    const length = Math.hypot(dx, dz);
    const edge = (point: Point, offset: number, y: number): Vertex => {
      const bridgeLength = Math.hypot(2.574, 6.093);
      const sign = abutment[1] > 0 ? 1 : -1;
      const nx =
        point === abutment ? (-sign * 6.093) / bridgeLength : -dz / length;
      const nz =
        point === abutment ? (-sign * 2.574) / bridgeLength : dx / length;
      return [
        point[0] / 1000 + (nx * offset) / 116,
        y,
        point[1] / 1000 + (nz * offset) / 116,
      ];
    };
    const deck = 0.008 + (0.6 * 1.85) / 116;
    const ramp = (
      left: number,
      right: number,
      leftEnd: number,
      rightEnd: number,
      y: number,
      tint: string,
    ) =>
      pavement.quad(
        edge(abutment, left, deck + y),
        edge(abutment, right, deck + y),
        edge(street, rightEnd, roadLevel + 0.0007 + y),
        edge(street, leftEnd, roadLevel + 0.0007 + y),
        tint,
      );
    ramp(-9.81, 9.81, -3.6, 3.6, 0, '#686f72');
    ramp(-14.43, -9.81, -5.0, -3.6, 0.001, '#c2c2b9');
    ramp(9.81, 14.43, 3.6, 5.0, 0.001, '#c2c2b9');
  }
}

export function createTerrain(): THREE.Group {
  const ground = new Surfaces(),
    river = new Surfaces(),
    ripples = new Surfaces(),
    trees = new Surfaces();
  for (const polygon of map.land) {
    ground.polygon(polygon, 0, '#fbfcfa');
    banks(ground, polygon, 0, '#b3b0a2');
  }
  for (const polygon of map.lawns) ground.polygon(polygon, 0.002, '#eef2ed');
  const pavement = new Surfaces();
  addStreets(ground, pavement);
  addRiver(river, ripples);
  addTrees(trees);
  const group = new THREE.Group();
  const matte = new THREE.MeshStandardMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.88,
  });
  const aerial = new THREE.TextureLoader().load(winterOrthophoto);
  aerial.colorSpace = THREE.SRGBColorSpace;
  aerial.anisotropy = 4;
  const snowyGround = matte.clone();
  snowyGround.map = aerial;
  const water = new THREE.MeshStandardMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    map: aerial,
    roughness: 0.37,
    metalness: 0.16,
    envMapIntensity: 0.35,
  });
  const glints = new THREE.MeshStandardMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.5,
  });
  const landscape = ground.mesh(snowyGround, true),
    treeMesh = trees.mesh(matte);
  landscape.receiveShadow = true;
  treeMesh.castShadow = true;
  treeMesh.receiveShadow = true;
  const waterMesh = river.mesh(water, true),
    current = ripples.mesh(glints);
  waterMesh.receiveShadow = true;
  current.receiveShadow = true;
  const roadMaterial = matte.clone();
  roadMaterial.map = aerial;
  roadMaterial.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      vec3 groundTone = texture2D(map, vMapUv).rgb;
      diffuseColor.rgb *= mix(vec3(1.), groundTone, .24);
    `,
    );
  };
  const roads = pavement.mesh(roadMaterial, true);
  roads.name = 'Road surfaces and crossings';
  roads.receiveShadow = true;
  group.add(landscape, waterMesh, current, roads, treeMesh);
  group.name = 'Mapped Włocławek waterfront';
  return group;
}
