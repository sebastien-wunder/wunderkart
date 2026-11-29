// Sky, ground, sea and the low-poly decoration around the circuit.
import * as THREE from 'three';
import type { Obstacle } from './ground';
import { KERB, locate, ROAD_HALF, sandWidth, type Track } from './track';

const SKY_TOP = '#2f9bf0';
const SKY_HORIZON = '#d6f1ff';
const SHORE = 196; // z of the waterline side: beach starts here

// small seeded generator so the scenery is the same on every run
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const lambert = (color: number) => new THREE.MeshLambertMaterial({ color, flatShading: true });

// Huge flat ground layers. They are drawn first, in the order given, and do
// not write depth: giant triangles have poor depth precision and would
// otherwise flicker through the road lying just above them.
function flat(w: number, d: number, x: number, z: number, order: number, material: THREE.Material): THREE.Mesh {
  material.depthWrite = false;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0, z);
  m.renderOrder = order;
  return m;
}

export function buildScenery(scene: THREE.Scene, track: Track): Obstacle[] {
  const obstacles: Obstacle[] = [];
  const rand = rng(20261129);

  scene.background = canvasTexture(4, 256, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, SKY_TOP);
    grad.addColorStop(0.55, SKY_HORIZON);
    grad.addColorStop(1, SKY_HORIZON);
    g.fillStyle = grad;
    g.fillRect(0, 0, 4, 256);
  });
  scene.fog = new THREE.Fog(SKY_HORIZON, 180, 520);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x7fbf5f, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(-60, 90, -30);
  scene.add(sun);

  // grass with mowing stripes, so speed reads off-road too
  const grass = canvasTexture(64, 64, (g) => {
    g.fillStyle = '#6fd14f';
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#62c444';
    g.fillRect(0, 0, 32, 64);
  });
  grass.wrapS = grass.wrapT = THREE.RepeatWrapping;
  grass.magFilter = THREE.NearestFilter;
  grass.repeat.set(1400 / 24, 1);
  scene.add(flat(1400, 1400, 95, 0, -30, new THREE.MeshLambertMaterial({ map: grass })));

  // the coast: beach, then sea with a line of foam
  scene.add(flat(1400, 30, 95, SHORE + 15, -29, new THREE.MeshLambertMaterial({ color: 0xf3d98b })));
  scene.add(flat(1400, 700, 95, SHORE + 30 + 350, -28, new THREE.MeshLambertMaterial({ color: 0x1f8fe0 })));
  scene.add(flat(1400, 3, 95, SHORE + 31.5, -27, new THREE.MeshBasicMaterial({ color: 0xffffff })));

  // clear of the road, kerb, sand and barrier?
  const clear = (x: number, z: number, margin: number) => {
    if (z > SHORE - 4) return false;
    const loc = locate(track, x, z);
    return Math.abs(loc.offset) > ROAD_HALF + KERB + sandWidth(track, loc) + margin;
  };

  // trees: a trunk and two cones each, drawn as instances
  const trees: { x: number; z: number; s: number }[] = [];
  for (let tries = 0; trees.length < 230 && tries < 4000; tries++) {
    const x = -130 + rand() * 450;
    const z = -260 + rand() * 450;
    if (!clear(x, z, 7)) continue;
    trees.push({ x, z, s: 0.8 + rand() * 0.9 });
  }
  const parts: [THREE.BufferGeometry, number, number][] = [
    [new THREE.CylinderGeometry(0.28, 0.36, 1.6, 6), 0x8a5a3c, 0.8],
    [new THREE.ConeGeometry(1.9, 2.8, 7), 0x2fa84f, 2.6],
    [new THREE.ConeGeometry(1.35, 2.4, 7), 0x3cbb5c, 4.2],
  ];
  const m = new THREE.Matrix4();
  for (const [geo, color, y] of parts) {
    const mesh = new THREE.InstancedMesh(geo, lambert(color), trees.length);
    trees.forEach((t, i) => {
      m.makeScale(t.s, t.s, t.s).setPosition(t.x, y * t.s, t.z);
      mesh.setMatrixAt(i, m);
    });
    scene.add(mesh);
  }
  for (const t of trees) obstacles.push({ x: t.x, z: t.z, r: 0.45 * t.s });

  // rocks
  const rocks: { x: number; z: number; s: number }[] = [];
  for (let tries = 0; rocks.length < 40 && tries < 1500; tries++) {
    const x = -110 + rand() * 410;
    const z = -240 + rand() * 440;
    if (!clear(x, z, 5) || trees.some((t) => Math.hypot(t.x - x, t.z - z) < 4)) continue;
    rocks.push({ x, z, s: 0.7 + rand() * 1.3 });
  }
  const rockMesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), lambert(0x9aa3b2), rocks.length);
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  rocks.forEach((r, i) => {
    q.setFromEuler(e.set(rand() * 3, rand() * 3, rand() * 3));
    m.compose(new THREE.Vector3(r.x, r.s * 0.35, r.z), q, new THREE.Vector3(r.s, r.s * 0.75, r.s));
    rockMesh.setMatrixAt(i, m);
    obstacles.push({ x: r.x, z: r.z, r: r.s * 0.85 });
  });
  scene.add(rockMesh);

  // hills in a ring on the land side, a few islands out at sea
  const hillColors = [0x4fb85a, 0x5cc466, 0x45aa52];
  for (let i = 0; i < 26; i++) {
    const a = Math.PI + (i / 25) * Math.PI; // southern half-circle
    const dist = 330 + rand() * 90;
    const r = 55 + rand() * 60;
    const hill = new THREE.Mesh(new THREE.ConeGeometry(r, 26 + rand() * 46, 7), lambert(hillColors[i % 3]));
    hill.position.set(95 + Math.cos(a) * dist * 1.25, hill.geometry.parameters.height / 2, 10 + Math.sin(a) * dist);
    hill.rotation.y = rand() * 3;
    scene.add(hill);
  }
  for (let i = 0; i < 5; i++) {
    const r = 22 + rand() * 30;
    const isle = new THREE.Mesh(new THREE.ConeGeometry(r, 14 + rand() * 18, 7), lambert(hillColors[i % 3]));
    isle.position.set(-260 + i * 170 + rand() * 60, isle.geometry.parameters.height / 2, SHORE + 190 + rand() * 160);
    scene.add(isle);
  }

  // clouds: clumps of flattened blobs, unaffected by fog
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  const blob = new THREE.IcosahedronGeometry(1, 0);
  for (let i = 0; i < 14; i++) {
    const cloud = new THREE.Group();
    const size = 10 + rand() * 12;
    for (let k = 0; k < 4; k++) {
      const part = new THREE.Mesh(blob, cloudMat);
      part.scale.set(size * (0.7 + rand() * 0.6), size * 0.35, size * (0.6 + rand() * 0.5));
      part.position.set((k - 1.5) * size * 0.8, rand() * size * 0.2, rand() * size * 0.5);
      cloud.add(part);
    }
    const a = rand() * Math.PI * 2;
    const dist = 220 + rand() * 260;
    cloud.position.set(95 + Math.cos(a) * dist, 90 + rand() * 60, 10 + Math.sin(a) * dist);
    scene.add(cloud);
  }
  return obstacles;
}
