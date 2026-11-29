// Hand-rolled arcade kart physics. Pure data and functions, no rendering.
// Ground plane is x/z. heading 0 faces +z; the kart's right is (-cos h, sin h).
import { config } from './config';
import type { Controls } from './input';

export interface KartState {
  x: number;
  z: number;
  y: number; // hop height
  vy: number;
  heading: number;
  vx: number;
  vz: number;
  steer: number; // smoothed steering, -1 … 1
  yawRate: number; // rad/s, positive = turning right
  grip: number;
  drifting: boolean;
  driftDir: number; // -1 left, 1 right
}

// What the surface under the kart does: multipliers on top speed and grip.
export interface Ground {
  speed: number;
  grip: number;
}

export const createKart = (x = 0, z = 0, heading = 0): KartState => ({
  x, z, y: 0, vy: 0, heading, vx: 0, vz: 0,
  steer: 0, yawRate: 0, grip: config.grip, drifting: false, driftDir: 0,
});

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export const speedOf = (k: KartState) => Math.hypot(k.vx, k.vz);
export const forwardSpeed = (k: KartState) => k.vx * Math.sin(k.heading) + k.vz * Math.cos(k.heading);

export function stepKart(k: KartState, c: Controls, dt: number, ground: Ground): void {
  const cfg = config;
  const top = cfg.topSpeed * ground.speed;
  k.steer += (c.steer - k.steer) * Math.min(1, cfg.steerResponse * dt);
  let vf = forwardSpeed(k);

  // drift: hold the key while steering to hop into a slide, release to end it
  const grounded = k.y <= 0;
  if (!k.drifting && c.drift && grounded && Math.abs(c.steer) > 0.5 && vf > cfg.driftMinSpeed) {
    k.drifting = true;
    k.driftDir = Math.sign(c.steer);
    k.vy = cfg.driftHop;
    k.grip = cfg.driftGrip;
  } else if (k.drifting && (!c.drift || vf < cfg.driftMinSpeed * 0.6)) {
    k.drifting = false;
  }

  // steering
  if (k.drifting) {
    // steering into the slide tightens it, steering out widens it
    k.yawRate = k.driftDir * (cfg.driftTurnBase + k.steer * k.driftDir * cfg.driftTurnRange);
  } else {
    const t = clamp(Math.abs(vf) / cfg.topSpeed, 0, 1);
    const rate = cfg.turnRateLow + (cfg.turnRateHigh - cfg.turnRateLow) * t;
    const fade = clamp(Math.abs(vf) / cfg.minSteerSpeed, 0, 1);
    k.yawRate = k.steer * rate * fade * Math.sign(vf);
  }
  k.heading -= k.yawRate * dt;

  // split velocity along the new heading
  const fx = Math.sin(k.heading);
  const fz = Math.cos(k.heading);
  const rx = -fz;
  const rz = fx;
  vf = k.vx * fx + k.vz * fz;
  let vl = k.vx * rx + k.vz * rz;

  // grip kills sideways speed; low grip while drifting lets the kart slide
  const target = (k.drifting ? cfg.driftGrip : cfg.grip) * ground.grip;
  k.grip += (target - k.grip) * Math.min(1, cfg.gripRecover * dt);
  const before = Math.hypot(vf, vl);
  const hadGrip = vf > 0 && Math.abs(vl) < vf;
  vl *= Math.exp(-k.grip * dt);
  // cornering turns the velocity instead of scrubbing it off; a slide costs a little
  if (hadGrip) vf = Math.sqrt(Math.max(0, before * before - vl * vl)) * (k.drifting ? Math.exp(-cfg.driftDrag * dt) : 1);
  // never let a drift turn into a spin
  if (k.drifting) {
    const slip = Math.atan2(vl, vf);
    if (Math.abs(slip) > cfg.driftMaxSlip) {
      const s = Math.hypot(vf, vl);
      vf = Math.cos(cfg.driftMaxSlip) * s;
      vl = Math.sin(cfg.driftMaxSlip) * s * Math.sign(slip);
    }
  }

  // throttle, brake, reverse
  if (c.brake) {
    vf = vf > 0.5 ? Math.max(0, vf - cfg.brake * dt) : Math.max(-cfg.reverseSpeed, vf - cfg.accel * 0.6 * dt);
  } else if (c.throttle) {
    vf += vf < 0 ? cfg.brake * dt : cfg.accel * Math.max(0, 1 - vf / top) * dt;
  } else {
    vf -= vf * cfg.coastDrag * dt;
    if (Math.abs(vf) < 0.05) vf = 0;
  }
  // grass and sand drag the kart down to their own top speed
  if (vf > top) vf -= (vf - top) * Math.min(1, cfg.offroadDrag * dt);

  k.vx = fx * vf + rx * vl;
  k.vz = fz * vf + rz * vl;
  k.x += k.vx * dt;
  k.z += k.vz * dt;

  // hop
  if (k.y > 0 || k.vy > 0) {
    k.vy -= cfg.gravity * dt;
    k.y += k.vy * dt;
    if (k.y <= 0) {
      k.y = 0;
      k.vy = 0;
    }
  }
}
