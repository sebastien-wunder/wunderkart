// Keyboard state by physical key position (KeyboardEvent.code).
const down = new Set<string>();
const pressed: string[] = [];

const GAME_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'Space', 'ShiftLeft', 'ShiftRight', 'KeyR', 'KeyT', 'Escape',
]);

const typing = (e: KeyboardEvent) => e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;

export function initInput(): void {
  window.addEventListener('keydown', (e) => {
    if (typing(e) || !GAME_KEYS.has(e.code)) return;
    e.preventDefault();
    if (!down.has(e.code)) pressed.push(e.code);
    down.add(e.code);
  });
  window.addEventListener('keyup', (e) => down.delete(e.code));
  window.addEventListener('blur', () => down.clear());
}

export interface Controls {
  throttle: boolean;
  brake: boolean;
  steer: number; // -1 left … 1 right
  drift: boolean;
}

const any = (...codes: string[]) => codes.some((c) => down.has(c));

export function readControls(): Controls {
  return {
    throttle: any('ArrowUp', 'KeyW'),
    brake: any('ArrowDown', 'KeyS'),
    steer: (any('ArrowRight', 'KeyD') ? 1 : 0) - (any('ArrowLeft', 'KeyA') ? 1 : 0),
    drift: any('Space', 'ShiftLeft', 'ShiftRight'),
  };
}

// Keys that went down since the last call (for one-shot actions).
export function takePressed(): string[] {
  return pressed.splice(0);
}
