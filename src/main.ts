import * as THREE from 'three';
import { buildCamera } from './camera';
import { buildDebug } from './debug';
import { initInput, readControls, takePressed } from './input';
import { buildKart } from './kart';
import { contain, groundFor, surfaceAt } from './ground';
import { createKart, speedOf, stepKart, type KartState } from './physics';
import { buildScenery } from './scenery';
import { buildTrack, locate, type Location } from './track';
import { buildTrackMesh } from './trackMesh';

const STEP = 1 / 60; // fixed physics timestep

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const scene = new THREE.Scene();
const track = buildTrack();
const obstacles = [...buildTrackMesh(scene, track), ...buildScenery(scene, track)];
const kart = buildKart();
scene.add(kart.root);
const chase = buildCamera();
const debug = buildDebug($('debug'));
initInput();

// on the grid, a few metres before the start line
function onGrid(): KartState {
  const s = track.samples[track.samples.length - 6];
  return createKart(s.x, s.z, Math.atan2(s.tx, s.tz));
}

let state = onGrid();
let prev: KartState = { ...state };
let where: Location = locate(track, state.x, state.z);
let paused = false;
let accumulator = 0;
let last = performance.now();
let fps = 60;

const speedValue = $('speed-value');
const driftTag = $('drift-tag');
const hint = $('hint');
const pauseScreen = $('pause');

function resize(): void {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  chase.camera.aspect = window.innerWidth / window.innerHeight;
  chase.camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

function restart(): void {
  state = onGrid();
  prev = { ...state };
  where = locate(track, state.x, state.z);
  chase.snap(state);
}
restart();

// blend the last two physics states so motion is smooth at any refresh rate
function blended(a: KartState, b: KartState, t: number): KartState {
  const mix = (x: number, y: number) => x + (y - x) * t;
  return { ...b, x: mix(a.x, b.x), z: mix(a.z, b.z), y: mix(a.y, b.y), heading: mix(a.heading, b.heading), steer: mix(a.steer, b.steer) };
}

function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  fps += (1 / Math.max(dt, 1e-4) - fps) * 0.05;

  for (const code of takePressed()) {
    if (code === 'Escape') {
      paused = !paused;
      pauseScreen.hidden = !paused;
    } else if (code === 'KeyT') debug.toggle();
    else if (code === 'KeyR') restart();
  }

  if (!paused) {
    accumulator += dt;
    while (accumulator >= STEP) {
      prev = { ...state };
      stepKart(state, readControls(), STEP, groundFor(surfaceAt(track, where)));
      const result = contain(track, obstacles, state, where);
      where = result.loc;
      if (result.contact === 'reset') {
        prev = { ...state }; // no blending across the jump
        chase.snap(state);
      }
      accumulator -= STEP;
    }
    const shown = blended(prev, state, accumulator / STEP);
    kart.update(shown, dt);
    chase.update(shown, dt);
    speedValue.textContent = String(Math.round(speedOf(state) * 3.6));
    driftTag.hidden = !state.drifting;
    if (speedOf(state) > 8) hint.classList.add('faded');
  }
  debug.update(state, fps, `${surfaceAt(track, where)}  ${where.d.toFixed(0)} / ${track.length.toFixed(0)} m  off ${where.offset.toFixed(1)}`);
  renderer.render(scene, chase.camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// test hook for automated checks (dev server only)
if (import.meta.env.DEV) Object.assign(window, { __kart: () => state });
