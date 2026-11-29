# Wunder Kart — working rules

Arcade kart racer in the browser. Personal fun project. Desktop, keyboard.
Read this file and `PLAN.md` at the start of every session.

## Stack

- Three.js + Vite + TypeScript. No backend; the build is a static site.
- Hand-rolled arcade physics. No physics engine.
- Persistence: `localStorage` only.
- Sound (milestone 5): synthesised with WebAudio, no audio files.
- Keep dependencies minimal; ask before adding a runtime dependency.

## V1 scope

Solo time trial on one track: character select, 3-2-1 countdown, 3 laps, lap
timer, best time saved in the browser, results screen with restart.
No opponents, items or multiplayer.

## Hard constraints

- **Originality.** All art, names and track design are original. Kart-racer
  genre only. Nothing borrowed from existing games: no characters, outfits,
  caps, logos, track layouts, names, sounds or UI look.
- **Photos are inspiration only.** Never modify them. Never copy them (or
  `notes.txt`) into `src/`, `public/` or the build output. Never try to
  identify anyone in them. A character's name is the photo's file name.
- The game loads only exported character PNGs, through explicit imports
  (no globbing folders that also hold photos). `npm run build` must leave
  no photo in `dist/`; check before finishing a session.
- Text shown in the game about a character is original and friendly; don't
  paste personal details from `notes.txt`.

## Look and feel

Bright, cartoony, readable at speed. High contrast between road and
off-road. Low-poly 3D built in code; drivers are camera-facing sprites.

## Characters

One consistent style, defined in code so every character shares it:

- `tools/characters/style.mjs` — the shared rig: classic cartoon look, big
  head, expressive eyes with coloured irises, heavy dark outer contour with
  thinner inner lines, bright colours with two-tone cel shading lit from
  the top-left, a gloss streak in the hair.
- `tools/characters/roster/<name>.mjs` — one trait spec per character
  (skin, eye colour, hair style/colour, glasses, facial hair, clothing
  colours, kart colour, emblem). New hair styles, accessories or emblems go
  into `style.mjs` as reusable options, not as one-off drawings.
- `npm run characters` writes
  - `art/characters/<name>/{front,back,back-left,back-right}.svg` and a
    review `sheet.png`,
  - `Characters/<name>/{front,back,back-left,back-right}.png`
    (512×512, transparent).
- Views: `front` = driver seated in a 2D kart in their kart colour, fist
  in the air (select and results screens); `back` = driver only, for
  driving; `back-left` / `back-right` = steering. In game the back views sit
  in the 3D kart with the lower torso hidden by the seat.
- The owner's style reference is a classic kart-racer line-up. Take only its
  general qualities (drivers in karts, energy, bold shaded cartoon look);
  never its characters, outfits, caps, letter emblems or kart designs.
- Process per photo: write the visible trait list in
  `docs/character-traits.md` first (hair style and colour, facial hair,
  glasses, skin tone, clothing colours, anything distinctive, plus the
  `notes.txt` line), then design. Friendly and flattering, always.
- `_style-test` is a stand-in for style review, not a playable character.

## Code style

- TypeScript strict. Small modules, plain functions and data; no framework.
- Physics runs on a fixed timestep, separate from rendering.
- Tunable gameplay numbers live together in one config module.
- Read keys with `KeyboardEvent.code` so controls work on any layout.
- Comments: short and only where the code isn't obvious.

## Way of working

- One milestone per session. Don't start the next one without feedback.
- Commit often with clear messages and push to `main`; the owner follows
  progress on GitHub, not in the session.
- Before finishing: `npm install` and `npm run build` succeed without
  errors, and screenshots are captured when possible (commit them under
  `docs/screenshots/`).
- Finish every session with:
  1. what changed,
  2. the exact commands to run it on Windows,
  3. a short list of what to test.
- Update the status marks in `PLAN.md` when a milestone is approved.

## Commands (Windows, PowerShell or cmd)

```
npm install
npm run characters
```

From milestone 1 on: `npm run dev` (play locally), `npm run build`,
`npm run preview` (serve the built site).
