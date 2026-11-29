// Everything generated from the track spline: road, lines, kerbs, sand
// run-off, barriers, start line and gantry.
import * as THREE from 'three';
import type { Obstacle } from './ground';
import { KERB, ROAD_HALF, type Sample, type Track } from './track';

const ROAD = 0x596070;
const VERGE = 0xc6ccd6;
const SAND = 0xf3d98b;

// point at `offset` metres left of sample s
const at = (s: Sample, offset: number): [number, number] => [s.x + s.tz * offset, s.z - s.tx * offset];

// Coloured strips: each quad spans one sample step between two offsets.
class Strips {
  private pos: number[] = [];
  private col: number[] = [];
  private c = new THREE.Color();

  quad(a: Sample, b: Sample, a0: number, a1: number, b0: number, b1: number, y: number, color: number): void {
    const [p0, p1, p2, p3] = [at(a, a0), at(a, a1), at(b, b0), at(b, b1)];
    // two triangles, facing up
    for (const p of [p0, p2, p1, p1, p2, p3]) this.pos.push(p[0], y, p[1]);
    this.c.setHex(color, THREE.SRGBColorSpace);
    for (let i = 0; i < 6; i++) this.col.push(this.c.r, this.c.g, this.c.b);
  }

  mesh(): THREE.Mesh {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  }
}

function banner(text: string, w: number, h: number, bg: string, fg: string): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = Math.round((1024 * h) / w);
  const g = c.getContext('2d')!;
  g.fillStyle = bg;
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = c.height * 0.62;
  g.font = `900 ${size}px system-ui, 'Segoe UI', Arial, sans-serif`;
  const fit = (c.width * 0.84) / g.measureText(text).width;
  if (fit < 1) g.font = `900 ${(size *= fit)}px system-ui, 'Segoe UI', Arial, sans-serif`;
  g.fillText(text, c.width / 2, c.height / 2 + size * 0.04);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
}

const lambert = (color: number) => new THREE.MeshLambertMaterial({ color, flatShading: true });

export function buildTrackMesh(scene: THREE.Scene, track: Track): Obstacle[] {
  const { samples } = track;
  const n = samples.length;
  const obstacles: Obstacle[] = [];
  const strips = new Strips();

  // kerbs go where the road bends; widen each stretch a little
  const bend = samples.map((s) => Math.abs(s.curv) > 1 / 75);
  const kerbed = samples.map((_, i) => {
    for (let k = -6; k <= 6; k++) if (bend[(i + k + n) % n]) return true;
    return false;
  });

  const edge = ROAD_HALF + KERB;
  for (let i = 0; i < n; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % n];
    strips.quad(a, b, -ROAD_HALF, ROAD_HALF, -ROAD_HALF, ROAD_HALF, 0.04, ROAD);
    for (const s of [-1, 1]) {
      // white edge line, then kerb (striped in corners, plain concrete on straights)
      strips.quad(a, b, s * (ROAD_HALF - 0.55), s * (ROAD_HALF - 0.2), s * (ROAD_HALF - 0.55), s * (ROAD_HALF - 0.2), 0.07, 0xffffff);
      const kerbColor = kerbed[i] ? (Math.floor(i / 2) % 2 ? 0xff4d5e : 0xffffff) : VERGE;
      strips.quad(a, b, s * ROAD_HALF, s * edge, s * ROAD_HALF, s * edge, 0.06, kerbColor);
      const wa = s > 0 ? a.sandL : a.sandR;
      const wb = s > 0 ? b.sandL : b.sandR;
      if (wa > 0 || wb > 0) strips.quad(a, b, s * edge, s * (edge + wa), s * edge, s * (edge + wb), 0.02, SAND);
    }
    // dashed centre line: 3 samples on, 3 off
    if (Math.floor(i / 3) % 2 === 0) strips.quad(a, b, -0.16, 0.16, -0.16, 0.16, 0.07, 0xe8ebf0);
  }

  // start/finish line: two rows of checkers across the road at sample 0
  const cols = 14;
  const cell = (ROAD_HALF * 2) / cols;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < cols; c++) {
      const o0 = -ROAD_HALF + c * cell;
      strips.quad(samples[r], samples[r + 1], o0, o0 + cell, o0, o0 + cell, 0.09, (r + c) % 2 ? 0x1c1c22 : 0xffffff);
    }
  }
  scene.add(strips.mesh());

  // barriers: a row of blocks along the outside of each run-off zone
  const blocks: { x: number; z: number; yaw: number; len: number; red: boolean }[] = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const a = samples[i];
      const b = samples[(i + 1) % n];
      const wa = s > 0 ? a.sandL : a.sandR;
      const wb = s > 0 ? b.sandL : b.sandR;
      if (wa <= 0.5 || wb <= 0.5) continue;
      const p = at(a, s * (edge + wa + 0.35));
      const q = at(b, s * (edge + wb + 0.35));
      blocks.push({ x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2, yaw: Math.atan2(q[0] - p[0], q[1] - p[1]), len: Math.hypot(q[0] - p[0], q[1] - p[1]) + 0.05, red: Math.floor(i / 2) % 2 === 0 });
    }
  }
  const wall = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 0.9, 1), new THREE.MeshLambertMaterial({ flatShading: true }), blocks.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const color = new THREE.Color();
  blocks.forEach((bl, i) => {
    q.setFromAxisAngle(up, bl.yaw);
    m.compose(new THREE.Vector3(bl.x, 0.45, bl.z), q, new THREE.Vector3(1, 1, bl.len));
    wall.setMatrixAt(i, m);
    wall.setColorAt(i, color.setHex(bl.red ? 0xff4d5e : 0xffffff, THREE.SRGBColorSpace));
  });
  scene.add(wall);

  // start gantry over the line
  const s0 = samples[0];
  const yaw = Math.atan2(s0.tx, s0.tz);
  const gantry = new THREE.Group();
  const reach = edge + 1;
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7, 0.5), lambert(0x3a3944));
    post.position.set(s * reach, 3.5, 0);
    gantry.add(post);
    const [px, pz] = at(s0, s * reach);
    obstacles.push({ x: px, z: pz, r: 0.4 });
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(reach * 2 + 0.5, 1.9, 0.4), lambert(0x3a3944));
  beam.position.set(0, 6.2, 0);
  const sign = banner('CLOVER COAST', reach * 2 - 1, 1.5, '#049fff', '#ffffff');
  sign.position.set(0, 6.2, -0.22);
  sign.rotation.y = Math.PI; // faces the karts coming up to the line
  const signBack = banner('CLOVER COAST', reach * 2 - 1, 1.5, '#049fff', '#ffffff');
  signBack.position.set(0, 6.2, 0.22);
  gantry.add(beam, sign, signBack);
  gantry.position.set(s0.x, 0, s0.z);
  gantry.rotation.y = yaw;
  scene.add(gantry);

  // a name board before each corner, on the outside, with an arrow for the turn
  for (const corner of track.corners) {
    const i = Math.round(((corner.d - 30 + track.length) % track.length) / (track.length / n)) % n;
    const s = samples[i];
    const out = corner.side * (edge + 4.5);
    const [bx, bz] = at(s, out);
    const arrow = corner.side < 0 ? '◀ ' : '';
    const arrowR = corner.side > 0 ? ' ▶' : '';
    const board = banner(`${arrow}${corner.name.toUpperCase()}${arrowR}`, 7, 1.6, '#ffd23f', '#2b1a30');
    const g = new THREE.Group();
    board.position.y = 3;
    g.add(board);
    for (const e of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3.2, 0.25), lambert(0x3a3944));
      post.position.set(e * 3, 1.6, 0.1);
      g.add(post);
      obstacles.push({ x: bx + s.tz * e * 3, z: bz - s.tx * e * 3, r: 0.3 });
    }
    g.position.set(bx, 0, bz);
    g.rotation.y = Math.atan2(s.tx, s.tz) + Math.PI; // faces oncoming karts
    scene.add(g);
  }
  return obstacles;
}
