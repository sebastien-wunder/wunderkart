// "Clover Coast": the circuit as data. A closed spline through control
// points, sampled every couple of metres, plus the queries the game needs
// (where am I on the track, what surface is under me). No rendering here.
// Ground plane is x/z; with heading 0 = +z, the kart's left is +x.

export const ROAD_HALF = 6.5; // half the road width
export const KERB = 1.3;
const SPACING = 1.5; // metres between samples

// Original layout: long start straight, wide sweep along the coast, tight
// hairpin, a right-hand loop, an S-section and a fast final curve.
const CONTROL: [number, number][] = [
  [0, -60], [0, 0], [0, 50], [3, 88],
  [24, 138], [82, 172], [150, 160], [186, 108], // coast sweep
  [189, 45], [183, 5],
  [179, -30], [176.9, -38], [171, -43.9], [163, -46], [155, -43.9], [149.1, -38], [147, -30], // hairpin
  [147, 5], [146, 30], [136, 60], [110, 80], [78, 76], [56, 54], // right-hand loop
  [54, 22], [68, -14], [56, -50], [70, -84], // S-section
  [72, -112], [67.2, -130], [54, -143.2], [36, -148], [18, -143.2], [4.8, -130], [0, -112], // final curve
  [0, -88],
];

// Run-off zones on the outside of corners: sand, then a barrier.
// from/to are control-point positions (fractions allowed); side 1 = left, -1 = right.
const ZONES: { from: number; to: number; side: 1 | -1; sand: number; name: string }[] = [
  { from: 3.2, to: 7.8, side: -1, sand: 9, name: 'Long Sweep' },
  { from: 9.3, to: 17.5, side: -1, sand: 8, name: 'The Pinch' },
  { from: 18.6, to: 23.0, side: 1, sand: 7, name: 'Lucky Loop' },
  { from: 26.6, to: 33.8, side: -1, sand: 8, name: 'Home Bend' },
];

export type Surface = 'road' | 'kerb' | 'sand' | 'grass';

export interface Sample {
  x: number;
  z: number;
  tx: number; // unit tangent
  tz: number;
  d: number; // distance from the start line
  curv: number; // signed curvature, positive = left turn
  sandL: number; // sand width beyond the kerb on each side (0 = none)
  sandR: number;
}

export interface Corner {
  name: string;
  d: number; // where the zone starts
  side: 1 | -1;
}

export interface Track {
  samples: Sample[];
  length: number;
  corners: Corner[];
}

export interface Location {
  index: number; // nearest sample
  d: number; // distance along the track
  offset: number; // metres from the centre line, positive = left
  x: number; // closest point on the centre line
  z: number;
  tx: number;
  tz: number;
}

// centripetal Catmull-Rom: passes through every point without overshooting tight corners
function spline(p0: number[], p1: number[], p2: number[], p3: number[], u: number): [number, number] {
  const knot = (a: number[], b: number[]) => Math.max(1e-4, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
  const t0 = 0;
  const t1 = t0 + knot(p0, p1);
  const t2 = t1 + knot(p1, p2);
  const t3 = t2 + knot(p2, p3);
  const t = t1 + (t2 - t1) * u;
  const lerp = (a: number[], b: number[], ta: number, tb: number) => [0, 1].map((i) => (a[i] * (tb - t) + b[i] * (t - ta)) / (tb - ta));
  const a1 = lerp(p0, p1, t0, t1);
  const a2 = lerp(p1, p2, t1, t2);
  const a3 = lerp(p2, p3, t2, t3);
  const b1 = lerp(a1, a2, t0, t2);
  const b2 = lerp(a2, a3, t1, t3);
  const c = lerp(b1, b2, t1, t2);
  return [c[0], c[1]];
}

export function buildTrack(): Track {
  const n = CONTROL.length;
  const at = (i: number) => CONTROL[((i % n) + n) % n];

  // dense polyline, remembering how far along each control point sits
  const FINE = 48;
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < FINE; j++) pts.push(spline(at(i - 1), at(i), at(i + 1), at(i + 2), j / FINE));
  const cum = [0];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = cum[pts.length];
  const controlD = (c: number) => {
    const f = (((c % n) + n) % n) * FINE;
    const i = Math.floor(f);
    return cum[i] + (cum[i + 1] - cum[i]) * (f - i);
  };

  // resample at even spacing
  const count = Math.round(length / SPACING);
  const step = length / count;
  const samples: Sample[] = [];
  let seg = 0;
  for (let k = 0; k < count; k++) {
    const d = k * step;
    while (cum[seg + 1] < d) seg++;
    const u = (d - cum[seg]) / (cum[seg + 1] - cum[seg]);
    const a = pts[seg];
    const b = pts[(seg + 1) % pts.length];
    samples.push({ x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, tx: 0, tz: 1, d, curv: 0, sandL: 0, sandR: 0 });
  }
  for (let k = 0; k < count; k++) {
    const prev = samples[(k - 1 + count) % count];
    const next = samples[(k + 1) % count];
    const len = Math.hypot(next.x - prev.x, next.z - prev.z);
    samples[k].tx = (next.x - prev.x) / len;
    samples[k].tz = (next.z - prev.z) / len;
  }
  for (let k = 0; k < count; k++) {
    const a = samples[(k - 2 + count) % count];
    const b = samples[(k + 2) % count];
    // heading is atan2(tx, tz) and grows to the left
    const turn = Math.atan2(a.tz * b.tx - a.tx * b.tz, a.tx * b.tx + a.tz * b.tz);
    samples[k].curv = turn / (4 * step);
  }

  const corners: Corner[] = [];
  for (const zone of ZONES) {
    const d0 = controlD(zone.from);
    const d1 = controlD(zone.to);
    corners.push({ name: zone.name, d: d0, side: zone.side });
    for (const s of samples) {
      if (s.d < d0 || s.d > d1) continue;
      // ease the sand in and out over 12 m so it has no square ends
      const w = zone.sand * Math.min(1, (s.d - d0) / 12, (d1 - s.d) / 12);
      if (zone.side === 1) s.sandL = w;
      else s.sandR = w;
    }
  }
  return { samples, length, corners };
}

export function locate(track: Track, x: number, z: number): Location {
  const { samples } = track;
  const n = samples.length;
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < n; i++) {
    const s = samples[i];
    const d = (s.x - x) * (s.x - x) + (s.z - z) * (s.z - z);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  // refine on the two segments touching the nearest sample
  let out: Location | null = null;
  let outD = Infinity;
  for (const i of [(best - 1 + n) % n, best]) {
    const a = samples[i];
    const b = samples[(i + 1) % n];
    const sx = b.x - a.x;
    const sz = b.z - a.z;
    const len = Math.hypot(sx, sz);
    const u = Math.min(1, Math.max(0, ((x - a.x) * sx + (z - a.z) * sz) / (len * len)));
    const px = a.x + sx * u;
    const pz = a.z + sz * u;
    const dist = Math.hypot(x - px, z - pz);
    if (dist < outD) {
      outD = dist;
      const tx = sx / len;
      const tz = sz / len;
      // left of the direction of travel is (tz, -tx)
      const side = (x - px) * tz - (z - pz) * tx;
      out = { index: i, d: a.d + len * u, offset: Math.sign(side) * dist, x: px, z: pz, tx, tz };
    }
  }
  return out!;
}

// how far the run-off (sand) reaches on the side the point is on; 0 if none
export function sandWidth(track: Track, loc: Location): number {
  const s = track.samples[loc.index];
  return loc.offset > 0 ? s.sandL : s.sandR;
}

export function surfaceAt(track: Track, loc: Location): Surface {
  const off = Math.abs(loc.offset);
  if (off <= ROAD_HALF) return 'road';
  if (off <= ROAD_HALF + KERB) return 'kerb';
  return off <= ROAD_HALF + KERB + sandWidth(track, loc) ? 'sand' : 'grass';
}

// distance from the centre line to the barrier on that side, or Infinity
export function barrierOffset(track: Track, loc: Location): number {
  const sand = sandWidth(track, loc);
  return sand > 0.5 ? ROAD_HALF + KERB + sand : Infinity;
}
