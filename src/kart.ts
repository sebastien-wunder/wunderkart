// Low-poly kart built from primitives. Faces +z.
import * as THREE from 'three';
import { forwardSpeed, type KartState } from './physics';

const BLUE = 0x049fff;
const NAVY = 0x0a4f8f;
const TYRE = 0x2f2e38;
const METAL = 0xb9c2d0;
const DARK = 0x4a4955;

const mat = (color: number) => new THREE.MeshLambertMaterial({ color, flatShading: true });

function box(w: number, h: number, d: number, color: number, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y, z);
  return m;
}

// side profile (z, y) extruded across the kart's width
function profile(points: [number, number][], width: number, color: number): THREE.Mesh {
  const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
  geo.rotateY(-Math.PI / 2);
  geo.translate(width / 2, 0, 0);
  return new THREE.Mesh(geo, mat(color));
}

function wheel(radius: number, width: number): THREE.Group {
  const g = new THREE.Group();
  const tyre = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 14), mat(TYRE));
  tyre.rotation.z = Math.PI / 2;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.5, radius * 0.5, width + 0.02, 8), mat(METAL));
  hub.rotation.z = Math.PI / 2;
  // a bar across the hub so wheel spin is visible
  const bar = box(width + 0.04, radius * 1.5, radius * 0.22, DARK, 0, 0, 0);
  g.add(tyre, hub, bar);
  return g;
}

export interface Kart {
  root: THREE.Group;
  update(k: KartState, dt: number): void;
}

export function buildKart(): Kart {
  const root = new THREE.Group();
  const body = new THREE.Group(); // rolls and pitches; wheels stay flat
  root.add(body);

  body.add(box(0.9, 0.08, 1.95, DARK, 0, 0.22, 0)); // floor
  body.add(profile([[0.1, 0.26], [1.1, 0.26], [1.1, 0.36], [0.8, 0.5], [0.4, 0.62], [0.1, 0.62]], 0.56, BLUE)); // nose
  for (const s of [-1, 1]) body.add(box(0.24, 0.2, 0.95, BLUE, s * 0.5, 0.34, -0.1)); // side pods
  body.add(box(0.5, 0.08, 0.5, NAVY, 0, 0.3, -0.3)); // seat base
  const seatBack = box(0.54, 0.62, 0.1, NAVY, 0, 0.6, -0.6);
  seatBack.rotation.x = -0.2;
  body.add(seatBack);
  body.add(box(0.5, 0.3, 0.34, DARK, 0, 0.42, -0.88)); // engine
  body.add(box(1.0, 0.1, 0.1, METAL, 0, 0.3, -1.08)); // rear bumper
  body.add(box(1.12, 0.1, 0.12, METAL, 0, 0.27, 1.14)); // front bumper

  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.4, 6), mat(DARK));
  column.position.set(0, 0.66, 0.28);
  column.rotation.x = -0.9;
  const steering = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 6, 12), mat(DARK));
  steering.position.set(0, 0.79, 0.12);
  steering.rotation.x = -0.9 + Math.PI / 2;
  body.add(column, steering);

  // wheels: front pair sits in pivots so it can steer
  const FRONT = { r: 0.24, w: 0.22, z: 0.74 };
  const REAR = { r: 0.29, w: 0.3, z: -0.64 };
  const pivots: THREE.Group[] = [];
  const spinners: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.64, FRONT.r, FRONT.z);
    const front = wheel(FRONT.r, FRONT.w);
    pivot.add(front);
    const rear = wheel(REAR.r, REAR.w);
    rear.position.set(s * 0.66, REAR.r, REAR.z);
    root.add(pivot, rear);
    pivots.push(pivot);
    spinners.push(front, rear);
  }
  root.add(box(1.3, 0.06, 0.06, METAL, 0, REAR.r, REAR.z), box(1.26, 0.06, 0.06, METAL, 0, FRONT.r, FRONT.z));

  // soft blob shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1, 20),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.95, 1.4, 1);
  root.add(shadow);

  let roll = 0;
  let pitch = 0;
  let lastForward = 0;
  let slideYaw = 0;

  return {
    root,
    update(k, dt) {
      const vf = forwardSpeed(k);
      const ease = (rate: number) => 1 - Math.exp(-rate * dt);

      // front wheels follow the steering; all wheels spin with speed
      // (heading 0 faces +z, so a right turn is a negative rotation around y)
      for (const p of pivots) p.rotation.y = -k.steer * 0.45;
      for (const w of spinners) w.rotation.x += (vf / 0.26) * dt;
      steering.rotation.z = k.steer * 0.9;

      // body leans out of the corner and pitches with acceleration
      const lateral = k.yawRate * vf;
      roll += (THREE.MathUtils.clamp(-lateral * 0.0035, -0.13, 0.13) - roll) * ease(8);
      const accel = dt > 0 ? (vf - lastForward) / dt : 0;
      lastForward = vf;
      pitch += (THREE.MathUtils.clamp(-accel * 0.0022, -0.05, 0.07) - pitch) * ease(6);
      body.rotation.set(pitch, 0, roll);

      // in a drift the kart points a little further into the corner than it travels
      slideYaw += ((k.drifting ? -k.driftDir * 0.22 : 0) - slideYaw) * ease(k.drifting ? 10 : 6);
      // squash on landing, stretch in the air
      const air = Math.min(1, k.y / 0.25);
      body.scale.set(1 - air * 0.04, 1 + air * 0.06, 1 - air * 0.04);

      root.position.set(k.x, k.y, k.z);
      root.rotation.y = k.heading + slideYaw;
      shadow.position.y = 0.12 - k.y;
      const shrink = 1 - Math.min(0.3, k.y * 0.5);
      shadow.scale.set(0.95 * shrink, 1.4 * shrink, 1);
    },
  };
}
