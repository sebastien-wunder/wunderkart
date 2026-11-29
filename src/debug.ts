// Tuning overlay (T): live readouts plus an editable list of every constant.
import { config, defaults, type Config } from './config';
import { forwardSpeed, speedOf, type KartState } from './physics';

export interface Debug {
  toggle(): void;
  update(k: KartState, fps: number, track: string): void;
}

export function buildDebug(root: HTMLElement): Debug {
  const stats = document.createElement('pre');
  const changed = document.createElement('textarea');
  changed.readOnly = true;
  changed.title = 'Changed values, ready to copy';
  root.append(stats);

  const keys = Object.keys(config) as (keyof Config)[];
  const rows = new Map<keyof Config, { label: HTMLLabelElement; input: HTMLInputElement }>();

  const refresh = () => {
    const diff: Partial<Config> = {};
    for (const key of keys) {
      const isChanged = config[key] !== defaults[key];
      rows.get(key)!.label.classList.toggle('changed', isChanged);
      if (isChanged) diff[key] = config[key];
    }
    changed.value = JSON.stringify(diff, null, 1);
  };

  for (const key of keys) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'number';
    input.step = String(Math.abs(defaults[key]) >= 10 ? 1 : 0.1);
    input.value = String(config[key]);
    input.addEventListener('input', () => {
      const v = Number(input.value);
      if (input.value !== '' && Number.isFinite(v)) config[key] = v;
      refresh();
    });
    label.append(key, input);
    root.append(label);
    rows.set(key, { label, input });
  }

  const reset = document.createElement('button');
  reset.textContent = 'Reset to defaults';
  reset.addEventListener('click', () => {
    Object.assign(config, defaults);
    for (const key of keys) rows.get(key)!.input.value = String(config[key]);
    refresh();
    reset.blur();
  });
  root.append(reset, changed);
  refresh();

  return {
    toggle() {
      root.hidden = !root.hidden;
    },
    update(k, fps, track) {
      if (root.hidden) return;
      const vf = forwardSpeed(k);
      const slip = speedOf(k) > 1 ? Math.atan2(k.vx * -Math.cos(k.heading) + k.vz * Math.sin(k.heading), Math.abs(vf)) : 0;
      stats.textContent =
        `fps    ${fps.toFixed(0)}\n` +
        `speed  ${speedOf(k).toFixed(1)} m/s  (${(speedOf(k) * 3.6).toFixed(0)} km/h)\n` +
        `fwd    ${vf.toFixed(1)} m/s\n` +
        `slip   ${((slip * 180) / Math.PI).toFixed(0)}°\n` +
        `yaw    ${k.yawRate.toFixed(2)} rad/s\n` +
        `grip   ${k.grip.toFixed(1)}\n` +
        `drift  ${k.drifting ? (k.driftDir > 0 ? 'RIGHT' : 'LEFT') : '-'}\n` +
        `pos    ${k.x.toFixed(0)}, ${k.z.toFixed(0)}\n` +
        `track  ${track}`;
    },
  };
}
