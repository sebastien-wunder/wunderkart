// Rules of the ground: what each surface does to the kart, and what stops it
// (barriers, trees and rocks, the edge of the world).
import { config } from './config';
import type { Ground, KartState } from './physics';
import { barrierOffset, locate, surfaceAt, type Location, type Surface, type Track } from './track';

const KART_RADIUS = 0.8;

export interface Obstacle {
  x: number;
  z: number;
  r: number;
}

export function groundFor(surface: Surface): Ground {
  if (surface === 'grass') return { speed: config.grassSpeed, grip: config.offroadGrip };
  if (surface === 'sand') return { speed: config.sandSpeed, grip: config.offroadGrip };
  return { speed: 1, grip: 1 };
}

// push the kart out along (nx, nz) and bounce its velocity; never leaves it stuck
function bounce(k: KartState, nx: number, nz: number, depth: number): void {
  k.x += nx * depth;
  k.z += nz * depth;
  const vn = k.vx * nx + k.vz * nz;
  if (vn >= 0) return; // already moving away
  const tx = k.vx - vn * nx;
  const tz = k.vz - vn * nz;
  k.vx = tx * config.barrierScrub - vn * config.barrierBounce * nx;
  k.vz = tz * config.barrierScrub - vn * config.barrierBounce * nz;
}

export type Contact = 'none' | 'bounce' | 'reset';

// Call after the kart has moved. `before` is where it was before the step.
export function contain(track: Track, obstacles: Obstacle[], k: KartState, before: Location): { loc: Location; contact: Contact } {
  let contact: Contact = 'none';

  for (const o of obstacles) {
    const dx = k.x - o.x;
    const dz = k.z - o.z;
    const reach = o.r + KART_RADIUS;
    if (Math.abs(dx) > reach || Math.abs(dz) > reach) continue;
    const d = Math.hypot(dx, dz);
    if (d >= reach) continue;
    if (d > 1e-3) bounce(k, dx / d, dz / d, reach - d);
    else bounce(k, -Math.sin(k.heading), -Math.cos(k.heading), reach);
    contact = 'bounce';
  }

  let loc = locate(track, k.x, k.z);

  // barriers only stop a kart coming from the track side
  const side = Math.sign(loc.offset) || 1;
  const limit = barrierOffset(track, loc) - KART_RADIUS;
  const wasInside = Math.sign(before.offset) !== side || Math.abs(before.offset) <= barrierOffset(track, before) - KART_RADIUS + 0.5;
  if (Math.abs(loc.offset) > limit && wasInside) {
    // inward normal: left of travel is (tz, -tx)
    bounce(k, -side * loc.tz, side * loc.tx, Math.abs(loc.offset) - limit);
    // turn the nose along the barrier so holding the throttle slides the kart free
    const along = Math.atan2(loc.tx, loc.tz);
    const toTangent = Math.atan2(Math.sin(along - k.heading), Math.cos(along - k.heading));
    const target = Math.abs(toTangent) <= Math.PI / 2 ? toTangent : toTangent - Math.sign(toTangent) * Math.PI;
    k.heading += Math.sign(target) * Math.min(Math.abs(target), 0.06);
    loc = locate(track, k.x, k.z);
    contact = 'bounce';
  }

  // too far from the road: back onto the centre line, facing the right way
  if (Math.abs(loc.offset) > config.resetDistance) {
    Object.assign(k, { x: loc.x, z: loc.z, heading: Math.atan2(loc.tx, loc.tz), vx: 0, vz: 0, y: 0.6, vy: 0, drifting: false, steer: 0 });
    loc = locate(track, k.x, k.z);
    contact = 'reset';
  }
  return { loc, contact };
}

export { surfaceAt };
