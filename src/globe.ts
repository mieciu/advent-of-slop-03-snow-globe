import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createBuildings } from './buildings';
import { createTerrain } from './terrain';
import { createLandmarks } from './landmarks';
import { createFootbridge } from './footbridge';
import { createMarina } from './marina';
import { createRiverfrontHouses } from './riverfront-houses';
import { createStJohn } from './st-john';

const views = {
  bridge: { direction: [-1, 0.23, -0.33], distance: 10.4 },
  cathedral: { direction: [0.44, 0.85, 0.92], distance: 2.95 },
  piwna: { direction: [0.65, 0.41, 0.92], distance: 1.53 },
  seminary: { direction: [0.23, 0.73, 1], distance: 1.93 },
  palace: { direction: [0.93, 0.38, -0.5], distance: 1.45 },
  marina: { direction: [0.06, 0.32, -1], distance: 1.92 },
  'st-john': { direction: [-0.79, 0.32, 0.68], distance: 0.92 },
  footbridge: { direction: [0.58, 0.29, -1], distance: 0.87 },
} as const;
export type Place = 'globe' | keyof typeof views;
const homeDirection = new THREE.Vector3(-0.32, 0.35, -1.02).normalize();
const homeTarget = new THREE.Vector3(0, 2.35, 0);
const globeRadius = 5.85;
const glassCenter = 2.96;
const glassHeight = 0.83;
const glassBottom = -0.09;

function turnedMesh(profile: number[][], material: THREE.Material) {
  const shape = profile.map(([radius, y]) => new THREE.Vector2(radius!, y!));
  return new THREE.Mesh(new THREE.LatheGeometry(shape, 160), material);
}

function makeWalnut() {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  const pixels = ctx.createImageData(canvas.width, canvas.height);
  // Grain follows the turned profile, with broad figuring and fine pores.
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const t = (x / canvas.width) * Math.PI * 2;
      const grain =
        y + 5 * Math.sin(t * 3 + y / 30) + 2.4 * Math.sin(t * 7 - y / 19);
      const fleck = Math.sin(x * 43.11 + y * 27.1) * 4321;
      const light =
        Math.sin(grain * 0.19) * 6 +
        Math.sin(grain * 1.53) * 4 +
        Math.sin(grain * 3.2) * 3 +
        (fleck - Math.floor(fleck)) * 4;
      const i = (y * canvas.width + x) * 4;
      pixels.data.set(
        [80 + light, 45 + light * 0.65, 29 + light * 0.46, 255],
        i,
      );
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.37,
    metalness: 0.1,
  });
}

function createPedestal() {
  const group = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({
    color: 0xc49958,
    metalness: 0.82,
    roughness: 0.28,
  });
  group.add(
    turnedMesh(
      [
        [0, -1.23],
        [4.9, -1.23],
        [5.16, -1.18],
        [5.26, -1.09],
        [5.26, -1.01],
        [5.15, -0.94],
        [5.06, -0.9],
        [5, -0.79],
        [4.99, -0.48],
        [5.04, -0.39],
        [5.18, -0.34],
        [5.22, -0.27],
        [5.15, -0.17],
        [5.04, -0.13],
        [0, -0.13],
      ],
      makeWalnut(),
    ),
  );
  for (const [radius, y, thickness] of [
    [5.24, -1.065, 0.024],
    [5.08, -0.925, 0.013],
    [5.17, -0.295, 0.039],
    [5.1, -0.19, 0.014],
  ]) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius!, thickness!, 8, 160),
      gold,
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y!;
    group.add(ring);
  }
  // An engraved brass cartouche follows the curved front of the wooden plinth.
  const label = document.createElement('canvas');
  label.width = 1024;
  label.height = 160;
  const ctx = label.getContext('2d')!;
  const sheen = ctx.createLinearGradient(0, 0, 1024, 140);
  sheen.addColorStop(0, '#9d7849');
  sheen.addColorStop(0.4, '#dfc58b');
  sheen.addColorStop(1, '#a5804f');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 1024, 160);
  ctx.strokeStyle = '#786039';
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 10, 1000, 140);
  ctx.fillStyle = '#382c20';
  ctx.font = '56px Georgia';
  ctx.textAlign = 'center';
  ctx.fillText('W Ł O C Ł A W E K', 512, 101);
  for (const x of [38, 986]) {
    ctx.beginPath();
    ctx.arc(x, 80, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(label);
  texture.colorSpace = THREE.SRGBColorSpace;
  const width = 0.57,
    angle = Math.atan2(homeDirection.x, homeDirection.z);
  const plaque = new THREE.Mesh(
    new THREE.CylinderGeometry(
      5.022,
      5.022,
      0.395,
      48,
      1,
      true,
      angle - width / 2,
      width,
    ),
    new THREE.MeshStandardMaterial({
      map: texture,
      metalness: 0.48,
      roughness: 0.37,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  plaque.position.y = -0.64;
  group.add(plaque);
  return group;
}

function createGlass() {
  // Analytic reflections keep the glass clear enough to see the miniatures from every angle.
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { opacity: { value: 1 } },
    vertexShader: `
      varying vec3 vNormal; varying vec3 vView;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position,1.);
        vNormal = normalize(normalMatrix * normal); vView = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 vNormal; varying vec3 vView; uniform float opacity;
      void main() {
        vec3 n=normalize(vNormal); vec3 v=normalize(vView);
        float f=1.-clamp(dot(n,v),0.,1.);
        vec3 r=reflect(-v,n);
        vec2 p=r.xy;
        // A broad softbox and a narrow strip light reflected in the blown glass.
        float panel=exp(-pow(abs((p.x+.54)/.15),4.)-pow(abs((p.y-.53)/.29),4.))*smoothstep(-.05,.35,r.z);
        float strip=exp(-pow(abs((p.x-.83)/.052),2.)-pow(abs((p.y-.24)/.28),4.))*smoothstep(-.15,.22,r.z);
        float glint=pow(f,4.4);
        float alpha=.008+.23*pow(f,1.9)+.53*glint+.18*panel+.12*strip;
        vec3 c=mix(vec3(.44,.67,.75),vec3(.90,.96,1.),clamp(glint+panel+strip,0.,1.));
        float edge=pow(f,15.);
        c+=vec3(.16,.18,.17)*edge;
        gl_FragColor=vec4(c,alpha*opacity);
        #include <colorspace_fragment>
      }`,
  });
  const maxAngle = Math.acos(
    (glassBottom / glassHeight - glassCenter) / globeRadius,
  );
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(globeRadius, 128, 80, 0, Math.PI * 2, 0, maxAngle),
    material,
  );
  mesh.position.y = glassCenter * glassHeight;
  mesh.scale.y = glassHeight;
  mesh.renderOrder = 5;
  return mesh;
}

function createSnow() {
  const count = 1400,
    positions = new Float32Array(count * 3),
    seeds = new Float32Array(count * 3);
  let seed = 38127;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < count; i++)
    seeds.set([random(), random(), random()], i * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage),
  );
  geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { density: { value: 0.54 }, pixelScale: { value: 1 } },
    vertexShader: `attribute vec3 seed; uniform float pixelScale; varying float alpha; uniform float density;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;
      gl_PointSize=clamp(pixelScale*(17.+seed.z*40.)/-p.z,1.,7.);
      alpha=step(seed.y,density)*(.32+.62*seed.x);}`,
    fragmentShader: `varying float alpha; void main(){float r=length(gl_PointCoord-.5)*2.;
      gl_FragColor=vec4(.90,.96,1.,alpha*(1.-smoothstep(.15,1.,r)));}`,
  });
  const flakes = new THREE.Points(geometry, material);
  flakes.frustumCulled = false;
  flakes.renderOrder = 3;
  function update(time: number, energy: number) {
    for (let i = 0; i < count; i++) {
      const n = i * 3,
        a = seeds[n]!,
        b = seeds[n + 1]!,
        c = seeds[n + 2]!;
      const angle = a * 394 + time * (0.025 + c * 0.035);
      const h = (b * 37 - time * (0.06 + c * 0.043)) % 1;
      const y = 0.03 + ((h + 1) % 1) * 7.08;
      const radius =
        Math.sqrt(
          Math.max(0, globeRadius ** 2 - (y / glassHeight - glassCenter) ** 2),
        ) *
        0.96 *
        Math.sqrt(c);
      positions[n] = Math.cos(angle) * radius;
      positions[n + 1] = y;
      positions[n + 2] = Math.sin(angle) * radius;
    }
    geometry.attributes.position!.needsUpdate = true;
    material.uniforms.density!.value = 0.4 + 0.6 * energy;
  }
  return { flakes, update, material };
}

export async function mountGlobe(
  canvas: HTMLCanvasElement,
  onFocus: (place: Place) => void,
) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(29, 1, 0.05, 160);
  const environment = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(environment, 0.04).texture;
  scene.environmentIntensity = 0.35;
  environment.dispose();
  pmrem.dispose();
  const hemi = new THREE.HemisphereLight(0xc0d9fa, 0x897d78, 0.68);
  const key = new THREE.DirectionalLight(0xffdda8, 2.35);
  key.position.set(-6, 7, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {
    left: -6,
    right: 6,
    top: 6,
    bottom: -6,
    near: 0.5,
    far: 25,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.0025;
  key.shadow.bias = -0.00015;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const rim = new THREE.DirectionalLight(0xb6ddff, 0.86);
  rim.position.set(6, 7, -4);
  scene.add(hemi, key, rim);
  const object = new THREE.Group();
  scene.add(object);
  const glass = createGlass(),
    snow = createSnow(),
    city = createTerrain(),
    landmarks = createLandmarks();
  const [buildings, houses, church] = await Promise.all([
    createBuildings(),
    createRiverfrontHouses(),
    createStJohn(),
  ]);
  landmarks.add(houses, church, createMarina(), createFootbridge());
  object.add(createPedestal(), city, landmarks, snow.flakes, glass, buildings);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.085;
  controls.minPolarAngle = 0.16;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.rotateSpeed = 0.64;
  controls.zoomSpeed = 0.85;
  let homeDistance = 25,
    active: Place = 'globe',
    energy = 0,
    t = 0,
    previous = 0;
  let flight: null | { target: THREE.Vector3; position: THREE.Vector3 } = null;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const homePosition = () =>
    homeTarget.clone().addScaledVector(homeDirection, homeDistance);
  function frame(place: Place, animated = true) {
    active = place;
    controls.enablePan = place !== 'globe';
    onFocus(place);
    const target = homeTarget.clone();
    let position = homePosition();
    if (place !== 'globe') {
      if (place === 'seminary') {
        // The seminary is part of the shared town mesh. Aim into its surveyed courtyard.
        target.set(-137 / 116, 8 / 116, 410 / 116);
      } else if (place === 'marina') {
        // The pontoon extends well beyond the building and its viewing galleries.
        target.set(-342.9 / 116, 0.025, -41.1 / 116);
      } else {
        const landmark = landmarks.getObjectByName(place)!;
        new THREE.Box3().setFromObject(landmark).getCenter(target);
      }
      const view = views[place];
      const direction = new THREE.Vector3(...view.direction);
      const distance = view.distance;
      position = target
        .clone()
        .addScaledVector(
          direction.normalize(),
          distance * Math.max(1, 1 / camera.aspect),
        );
    }
    controls.minDistance =
      place === 'globe' ? 7 : Math.min(2.1, views[place].distance * 0.48);
    controls.maxDistance = homeDistance * 1.52;
    if (animated && !motion.matches) flight = { target, position };
    else {
      flight = null;
      controls.target.copy(target);
      camera.position.copy(position);
      controls.update();
    }
  }
  controls.addEventListener('start', () => {
    flight = null;
  });
  let previousWidth = 0;
  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const dpr = Math.min(window.devicePixelRatio, 1.8);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    snow.material.uniforms.pixelScale!.value = (dpr * height) / 560;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    homeDistance = Math.max(24.1, 25.9 / camera.aspect);
    if (width !== previousWidth) {
      frame(active, false);
      previousWidth = width;
    }
  }
  new ResizeObserver(resize).observe(canvas);
  resize();
  function draw(now: number) {
    const dt = Math.min(0.05, (now - previous) / 1000);
    previous = now;
    if (document.hidden) return;
    if (flight) {
      const blend = 1 - Math.exp(-dt * 5.5);
      controls.target.lerp(flight.target, blend);
      camera.position.lerp(flight.position, blend);
      if (camera.position.distanceTo(flight.position) < 0.006) {
        controls.target.copy(flight.target);
        camera.position.copy(flight.position);
        flight = null;
      }
    }
    energy = Math.max(0, energy - dt * 0.17);
    t += dt * (motion.matches ? 0 : 1 + energy * 5.8);
    const sway = motion.matches ? 0 : Math.max(0, (energy - 0.75) * 4) ** 2;
    object.rotation.z = Math.sin(now * 0.024) * sway * 0.049;
    object.rotation.x = Math.sin(now * 0.018) * sway * 0.028;
    snow.update(t, energy);
    glass.material.uniforms.opacity!.value = THREE.MathUtils.smoothstep(
      camera.position.length(),
      7,
      17,
    );
    controls.update();
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(draw);
  return {
    frame: (place: Place) => frame(place),
    shake: () => {
      energy = 1;
      if (motion.matches) t += 3;
    },
    zoom: (factor: number) => {
      flight = null;
      const delta = camera.position.clone().sub(controls.target);
      const next = Math.max(
        controls.minDistance,
        Math.min(controls.maxDistance, delta.length() * factor),
      );
      camera.position.copy(controls.target).add(delta.setLength(next));
      controls.update();
    },
    rotate: (angle: number) => {
      flight = null;
      const delta = camera.position
        .clone()
        .sub(controls.target)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
      camera.position.copy(controls.target).add(delta);
      controls.update();
    },
  };
}
