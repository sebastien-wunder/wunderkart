# Wunder Kart — plan

Solo time trial arcade kart racer for desktop browsers (keyboard).
V1: choose a character → 3-2-1 countdown → 3 laps on one track → results
screen with restart. Best time saved in the browser. No opponents, items or
multiplayer.

One milestone per session. Each milestone ends with something you can play
and a short test list. Status: ☐ not started · ◐ in progress · ☑ approved.

---

## Milestone 0 — Foundations (no game code) ☑

- ☑ Character art pipeline: shared SVG rig + PNG export (`npm run characters`).
- ☑ Style approved on all eight characters, four views each in
  `Characters/<name>/`. Owner's decisions: every kart is the same light
  blue with the owner's logo (on the kart only) and the driver's name on
  the back; casual clothes; no hats or sunglasses; height shows in the
  sprites. The rig was rebuilt from the
  description in `CLAUDE.md` because `tools/characters/` and the earlier
  `_style-test` output were not in the repository.
- ☑ Trait list for every photo → `docs/character-traits.md`.
- ☑ `PLAN.md`, `CLAUDE.md`.

**Look at:** `art/characters/lineup.png` and `lineup-back.png` (everyone
in their kart, front and back) and
`art/characters/<name>/sheet.png` (top row: the four views; bottom row: the
same back views seated in a kart mock-up).

**Done when:** you approve the style on one real character.

---

## Milestone 1 — Driving feel ☑

Built; the owner asked to move on to milestone 2 without tuning changes.
The flat test area and cones were replaced by the circuit. Screenshots:
`docs/screenshots/m1-*.png`.

Flat test area, placeholder kart, chase camera.

- Vite + TypeScript + Three.js project; `npm run dev` / `npm run build`.
- Fixed-timestep (60 Hz) arcade physics, hand-rolled: acceleration, top
  speed, braking/reverse, speed-dependent steering, grip vs. slide.
- Drift: hold the drift key while steering to hop into a slide; steer to
  tighten or widen the line; release to straighten. (Mini-boost comes in
  milestone 5.)
- Low-poly kart built in code (body, four wheels, seat, steering wheel);
  front wheels turn, body rolls a little in corners.
- Chase camera with smoothing, slight lag in turns, FOV widening with speed.
- Checkered ground and a few cones so speed and sliding are readable.
- Debug overlay (toggle key): speed, drift state, FPS, tunable constants.
- Build check script: fails if `dist/` contains any image that is not an
  approved exported character PNG.

**Playable:** drive around the test area and drift around cones.
**You test:** does it feel fun and responsive? Top speed, turning radius,
drift entry/exit, camera comfort.

Default controls (physical key positions, so they work on any keyboard
layout): `↑`/`W` accelerate · `↓`/`S` brake, then reverse · `←` `→`/`A` `D`
steer · `Space` or `Shift` drift · `R` restart · `Esc` pause · `T` tuning
overlay.

---

## Milestone 2 — Track ◐

Built, waiting for the owner's driving test. Lap length 1,125 m; simulated
laps take 38–40 s. Corners: Long Sweep, The Pinch (hairpin), Lucky Loop,
the S-section, Home Bend. Screenshots: `docs/screenshots/m2-*.png`.

One closed circuit, working title **"Clover Coast"** (original layout: a
long start straight, a wide sweeping bend, a tight hairpin, an S-section and
a fast final curve; ~35–45 s per lap).

- Track defined by a closed spline + width; road mesh, kerbs and start/finish
  line generated from it in code.
- Off-road (grass/sand) slows the kart and is visually distinct.
- Barriers on the outside of tricky corners: bounce and lose speed, never
  get stuck. Soft reset to the track if the kart ends up out of bounds.
- Scenery from simple low-poly shapes: trees, rocks, hills, start gantry,
  signs with original names, sky gradient and clouds.
- Bright, high-contrast palette so the road edge reads at speed.

**Playable:** drive full laps of the circuit.
**You test:** is the layout fun, is the road edge always readable, do
barriers and off-road feel fair?

---

## Milestone 3 — Characters ☐

- ☑ All characters drawn (four views each) and exported to
  `Characters/<name>/` (done early, approved).
- Character select screen: front views, names, keyboard navigation.
- Driver in the kart as a camera-facing sprite: `back` when driving
  straight, `back-left` / `back-right` when steering (with a short hold so
  it doesn't flicker).
- The 3D kart is the shared light blue with the owner's logo on the nose
  and the driver's name plate (`plate.png`) on the back.

**Playable:** pick any character and drive the track as them.
**You test:** likeness and flattery of each character, sprite seating in the
kart, lean switching, select screen navigation.

---

## Milestone 4 — Time trial ☐

- Flow: title → character select → 3-2-1-GO (input locked) → 3 laps →
  results → restart or change character.
- Checkpoints around the track so laps only count when driven properly;
  wrong-way hint.
- HUD: current lap time, lap counter, total time, best time, speed.
- Results: three lap times, total, best lap, "new record" highlight, front
  view of the character.
- Best total time and best lap saved in `localStorage` (per track).
- Pause menu (resume / restart / quit to select).

**Playable:** the complete V1 loop from start screen to results.
**You test:** countdown timing, lap counting (try cutting corners and driving
backwards), records surviving a page reload.

---

## Milestone 5 — Polish ☐

- Sound, all synthesised with WebAudio (no audio files): engine pitch
  following speed, drift squeal, countdown beeps, lap and finish jingles,
  mute key.
- Drift sparks in two stages and a mini-boost on release.
- Ghost of the best run (semi-transparent kart replaying saved positions),
  with an on/off toggle.
- Juice: speed lines, dust off-road, camera shake on barrier hits, small
  kart squash on drift hop.
- Performance pass and final check of the static build.

**Playable:** the finished V1.
**You test:** does the boost reward good drifting, is the ghost accurate, is
the sound pleasant at length?

---

## Out of scope for V1

Opponents, items, multiplayer, more tracks, gamepad/touch, backend.
