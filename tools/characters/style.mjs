// Shared character rig: every character is drawn from a trait spec, so all
// of them share one style. Classic cartoon look: big head, expressive eyes,
// heavy outer contour, thin inner lines, two-tone cel shading lit top-left.

export const SIZE = 512;
export const VIEWS = ['front', 'back', 'back-left', 'back-right'];

const INK = '#2b1a30';
const OUTER = 7; // extra contour around the whole silhouette
const INNER = 3.5; // lines inside the silhouette

// Every kart is the same blue and carries the owner's logo.
export const KART = '#049fff';
const LOGO_W =
  '-0.552,-0.49 -0.221,-0.49 -0.147,-0.189 -0.011,-0.447 0.008,-0.447 0.147,-0.189 0.221,-0.49 0.55,-0.49 0.282,0.547 0.263,0.547 0,0.076 -0.266,0.547 -0.282,0.547';

// ---------- colour helpers ----------

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => {
  const [x, y] = [rgb(a), rgb(b)];
  return hex(x.map((v, i) => v + (y[i] - v) * t));
};
const shade = (c) => mix(c, '#4a1f5c', 0.3);
const tint = (c, t = 0.45) => mix(c, '#ffffff', t);

// ---------- path helpers ----------

const ell = (cx, cy, rx, ry) =>
  `M ${cx - rx},${cy} a ${rx},${ry} 0 1 0 ${2 * rx},0 a ${rx},${ry} 0 1 0 ${-2 * rx},0 Z`;
const rrect = (x, y, w, h, r) =>
  `M ${x + r},${y} h ${w - 2 * r} a ${r},${r} 0 0 1 ${r},${r} v ${h - 2 * r} a ${r},${r} 0 0 1 ${-r},${r} h ${-(w - 2 * r)} a ${r},${r} 0 0 1 ${-r},${-r} v ${-(h - 2 * r)} a ${r},${r} 0 0 1 ${r},${-r} Z`;
const line = (d, w = INNER, color = INK) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const poly = (pts) => 'M ' + pts.map((p) => p.join(',')).join(' L ');

// ---------- scene: collects parts, renders contour layer + colour layer ----------

function scene(idPrefix) {
  const parts = [];
  const stack = [];
  let n = 0;
  const tf = () => stack.join(' ');
  return {
    // run fn with an extra transform applied to everything it adds
    group(transform, fn) {
      stack.push(transform);
      fn();
      stack.pop();
    },
    // filled shape with cel shading; `inside` is extra SVG clipped to the shape
    shape(d, fill, o = {}) {
      parts.push({ kind: 'shape', d, fill, tf: tf(), shade: o.shade ?? shade(fill), off: o.off ?? [7, 9], line: o.line ?? INNER, outline: o.outline ?? true, inside: o.inside ?? '' });
    },
    // thick stroked path (arms, steering wheel, bars)
    limb(d, width, fill, o = {}) {
      parts.push({ kind: 'limb', d, width, fill, tf: tf(), shade: o.shade ?? shade(fill), outline: o.outline ?? true });
    },
    // details drawn as-is, no contour
    raw(svg) {
      parts.push({ kind: 'raw', svg, tf: tf() });
    },
    render() {
      const wrap = (p, s) => (p.tf ? `<g transform="${p.tf}">${s}</g>` : s);
      const contour = parts
        .filter((p) => p.kind !== 'raw' && p.outline)
        .map((p) =>
          wrap(
            p,
            p.kind === 'shape'
              ? `<path d="${p.d}" fill="${INK}" stroke="${INK}" stroke-width="${2 * OUTER}" stroke-linejoin="round"/>`
              : line(p.d, p.width + 2 * OUTER),
          ),
        );
      const colour = parts.map((p) => {
        if (p.kind === 'raw') return wrap(p, p.svg);
        const id = `${idPrefix}-${n++}`;
        if (p.kind === 'shape') {
          return wrap(
            p,
            `<clipPath id="${id}"><path d="${p.d}"/></clipPath>` +
              `<g clip-path="url(#${id})"><path d="${p.d}" fill="${p.shade}"/>` +
              `<path d="${p.d}" fill="${p.fill}" transform="translate(${-p.off[0]},${-p.off[1]})"/>${p.inside}</g>` +
              (p.line ? `<path d="${p.d}" fill="none" stroke="${INK}" stroke-width="${p.line}" stroke-linejoin="round"/>` : ''),
          );
        }
        const w = p.width - INNER;
        const o = Math.max(3, p.width * 0.17);
        return wrap(
          p,
          line(p.d, p.width + INNER) +
            `<mask id="${id}" maskUnits="userSpaceOnUse" x="${-SIZE}" y="${-SIZE}" width="${3 * SIZE}" height="${3 * SIZE}">${line(p.d, w, '#fff')}</mask>` +
            `<g mask="url(#${id})">${line(p.d, w, p.shade)}<g transform="translate(${-o},${-o * 1.2})">${line(p.d, w, p.fill)}</g></g>`,
        );
      });
      return contour.join('') + colour.join('');
    },
  };
}

// Logo roundel, drawn flat (no shading) with a white keyline so it reads on blue.
function logo(sc, cx, cy, r) {
  const k = r - 4;
  sc.group(`translate(${cx},${cy})`, () => {
    sc.shape(ell(0, 0, r, r), '#ffffff', {
      off: [0, 0],
      inside: `<circle r="${k}" fill="${KART}"/><polygon points="${LOGO_W}" fill="#fff" transform="scale(${k})"/>`,
    });
  });
}

// ---------- lettering: a small stroke alphabet, so names render the same on every machine ----------

const O_GLYPH = [[1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0]];
const P_GLYPH = [[0, 6], [0, 0], [2.8, 0], [3.8, 0.9], [3.8, 2.5], [2.8, 3.4], [0, 3.4]];
// each glyph: [width, ...strokes] on a grid 6 units tall
const GLYPHS = {
  A: [4, [[0, 6], [2, 0], [4, 6]], [[0.8, 3.8], [3.2, 3.8]]],
  B: [3.8, [[0, 0], [0, 6]], [[0, 0], [2.5, 0], [3.5, 0.8], [3.5, 2.2], [2.5, 3], [0, 3]], [[2.5, 3], [3.8, 3.9], [3.8, 5.1], [2.8, 6], [0, 6]]],
  C: [4, [[4, 1], [3, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5]]],
  D: [4, [[0, 0], [0, 6], [2.5, 6], [4, 4.5], [4, 1.5], [2.5, 0], [0, 0]]],
  E: [3.6, [[3.6, 0], [0, 0], [0, 6], [3.6, 6]], [[0, 3], [2.8, 3]]],
  F: [3.6, [[3.6, 0], [0, 0], [0, 6]], [[0, 3], [2.8, 3]]],
  G: [4, [[4, 1], [3, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 3], [2.2, 3]]],
  H: [4, [[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3], [4, 3]]],
  I: [0, [[0, 0], [0, 6]]],
  J: [3, [[3, 0], [3, 5], [2, 6], [1, 6], [0, 5]]],
  K: [4, [[0, 0], [0, 6]], [[4, 0], [0, 3.4]], [[1.4, 2.4], [4, 6]]],
  L: [3.4, [[0, 0], [0, 6], [3.4, 6]]],
  M: [5, [[0, 6], [0, 0], [2.5, 3.6], [5, 0], [5, 6]]],
  N: [4, [[0, 6], [0, 0], [4, 6], [4, 0]]],
  O: [4, O_GLYPH],
  P: [3.8, P_GLYPH],
  Q: [4, O_GLYPH, [[2.6, 4.4], [4.2, 6.2]]],
  R: [3.8, P_GLYPH, [[2, 3.4], [3.9, 6]]],
  S: [4, [[4, 1], [3, 0], [1, 0], [0, 1], [0, 2.2], [1, 3], [3, 3], [4, 3.8], [4, 5], [3, 6], [1, 6], [0, 5]]],
  T: [4, [[0, 0], [4, 0]], [[2, 0], [2, 6]]],
  U: [4, [[0, 0], [0, 5], [1, 6], [3, 6], [4, 5], [4, 0]]],
  V: [4, [[0, 0], [2, 6], [4, 0]]],
  W: [5.5, [[0, 0], [1.3, 6], [2.75, 1.6], [4.2, 6], [5.5, 0]]],
  X: [4, [[0, 0], [4, 6]], [[4, 0], [0, 6]]],
  Y: [4, [[0, 0], [2, 3], [4, 0]], [[2, 3], [2, 6]]],
  Z: [4, [[0, 0], [4, 0], [0, 6], [4, 6]]],
};
const GAP = 1.7;

// name centred on (cx, cy), fitted inside maxW x maxH
function lettering(text, cx, cy, maxW, maxH, color = INK) {
  const glyphs = [...text.toUpperCase()].map((ch) => GLYPHS[ch]).filter(Boolean);
  const total = glyphs.reduce((a, g) => a + g[0], 0) + GAP * (glyphs.length - 1);
  const u = Math.min(maxH / 7, maxW / (total + 1));
  let x = cx - (total * u) / 2;
  const y = cy - 3 * u;
  const d = glyphs
    .map(([w, ...strokes]) => {
      const out = strokes.map((st) => poly(st.map(([px, py]) => [(x + px * u).toFixed(1), (y + py * u).toFixed(1)]))).join(' ');
      x += (w + GAP) * u;
      return out;
    })
    .join(' ');
  return line(d, u, color);
}

// white name plate with the driver's name
function plate(sc, name, x, y, w, h) {
  sc.shape(rrect(x, y, w, h, h * 0.24), '#ffffff', { off: [0, 0], inside: lettering(name, x + w / 2, y + h / 2, w - h * 0.5, h * 0.74) });
}

// Rear of the kart, drawn over a back view: big rear tyres, seat back, rear panel with the name plate.
function kartBack(sc, name) {
  const tyre = '#3a3944';
  sc.limb('M 104,476 H 408', 14, '#b9c2d0');
  for (const s of [-1, 1]) {
    const x = 256 + s * 168 - 46;
    const tread = Array.from({ length: 8 }, (_, i) => `M ${x + 6},${420 + i * 16} L ${x + 46},${412 + i * 16} L ${x + 86},${420 + i * 16}`).join(' ');
    sc.shape(rrect(x, 398, 92, 150, 28), tyre, { off: [6, 8], inside: line(tread, 3, mix(tyre, '#ffffff', 0.22)) });
  }
  sc.shape('M 160,540 L 166,444 C 168,422 204,412 256,412 C 308,412 344,422 346,444 L 352,540 Z', mix(KART, INK, 0.5), { off: [8, 10] });
  sc.shape(rrect(126, 452, 260, 90, 16), KART, {
    off: [8, 10],
    inside: `<path d="M 140,500 V 474 C 140,466 146,462 154,462" fill="none" stroke="${tint(KART, 0.5)}" stroke-width="7" stroke-linecap="round"/>`,
  });
  plate(sc, name, 160, 461, 192, 42);
}

// ---------- hair ----------
// Each style draws in head-local coordinates (head centre at 0,0).
//   front(sc, col, skin)      on the head, front view
//   frontBehind / frontOver   optional: long hair behind the body / over the shoulders
//   back(sc, col, skin)       head from behind
//   coversEars                long styles hide the ears from behind
//   earsFront                 which ears show in the front view (-1 left, 1 right)
// A parting or quiff is mirrored between front and back so it stays on the
// same side of the head.

const strands = (ds, col) => ds.map((d) => line(d, INNER * 0.8, col)).join('');
const luma = (c) => rgb(c).reduce((a, v, i) => a + v * [0.3, 0.59, 0.11][i], 0);
// strand colour: darker on light hair, lighter on dark hair
const detail = (col) => (luma(col) < 90 ? tint(col, 0.25) : shade(col));
const gloss = (d, col, w = 10) => line(d, w, tint(col, 0.5));
const BOTH = [-1, 1];

function shortBack(sc, col, d, lines) {
  sc.shape(d, col, {
    off: [9, 11],
    inside:
      `<path d="M -130,-2 C -60,34 60,34 130,-2 V 100 H -130 Z" fill="${mix(col, INK, 0.2)}"/>` +
      line('M -100,-6 C -56,24 56,24 100,-6', INNER * 0.8) +
      gloss('M -66,-90 C -44,-112 -6,-122 30,-116', col) +
      strands(lines),
  });
}

// long wavy hair from behind; partX is where the parting starts on top
function wavyBack(sc, col, partX) {
  sc.shape(
    'M 0,-130 C 66,-132 112,-90 112,-24 C 112,10 128,34 123,66 C 118,94 134,118 126,148 C 122,162 110,168 99,163 C 90,153 78,157 68,168 C 56,159 44,159 34,170 C 22,159 8,159 -2,170 C -12,159 -26,159 -36,170 C -46,159 -60,159 -70,168 C -80,157 -92,153 -101,163 C -112,168 -124,162 -128,148 C -136,118 -120,94 -125,66 C -130,34 -114,10 -112,-24 C -112,-90 -66,-132 0,-130 Z',
    col,
    {
      off: [10, 12],
      inside:
        gloss('M -74,-90 C -52,-114 -16,-124 20,-120', col) +
        gloss('M -112,50 C -120,76 -106,100 -114,128', col, 8) +
        strands([`M ${partX},-129 C ${partX - 4},-90 ${partX},-60 ${partX - 8},-24`], INK) +
        strands(
          [
            'M -40,-20 C -62,24 -34,58 -56,96 C -66,118 -62,138 -70,158',
            'M -6,-40 C -24,10 10,48 -10,92 C -18,116 -8,138 -2,160',
            'M 38,-50 C 22,0 58,44 38,88 C 30,114 40,136 34,160',
            'M 82,-30 C 74,14 104,52 88,94 C 82,116 92,136 98,156',
          ],
          detail(col),
        ),
    },
  );
}

const HAIR = {
  'short-swept': {
    earsFront: BOTH,
    front(sc, col) {
      sc.shape(
        'M -93,2 C -106,-52 -88,-112 -26,-126 C 8,-140 56,-140 80,-124 C 90,-131 103,-128 108,-115 C 98,-114 92,-106 94,-94 C 104,-66 102,-28 93,2 L 82,-6 C 84,-30 80,-52 64,-68 C 40,-52 -12,-50 -46,-76 C -64,-62 -80,-40 -82,-6 Z',
        col,
        {
          off: [9, 11],
          inside: gloss('M -68,-92 C -46,-114 -8,-122 28,-116', col) + strands(['M -46,-76 C -30,-100 14,-112 58,-102', 'M 8,-62 C 30,-78 54,-84 76,-80']),
        },
      );
    },
    back(sc, col) {
      shortBack(
        sc,
        col,
        'M 95,-8 C 106,-56 88,-112 26,-126 C -8,-140 -56,-140 -80,-124 C -90,-131 -103,-128 -108,-115 C -98,-114 -92,-106 -94,-94 C -104,-66 -104,-36 -95,-8 C -96,22 -84,50 -58,64 C -30,76 30,76 58,64 C 84,50 96,22 95,-8 Z',
        ['M -84,-104 C -40,-100 4,-76 22,-34', 'M -40,-124 C 6,-112 44,-84 56,-44'],
      );
    },
  },

  // neat short hair with a side parting
  'short-side': {
    earsFront: BOTH,
    front(sc, col) {
      sc.shape(
        'M -93,2 C -106,-52 -90,-116 -24,-128 C 40,-136 100,-104 98,-40 C 98,-24 96,-10 93,2 L 83,-6 C 84,-28 82,-46 74,-60 C 40,-58 -10,-64 -40,-84 C -62,-70 -80,-44 -83,-6 Z',
        col,
        {
          off: [9, 11],
          inside: gloss('M -20,-112 C 10,-120 44,-112 66,-94', col) + strands(['M -40,-84 C -46,-98 -48,-112 -46,-124', 'M -10,-76 C 20,-84 50,-80 72,-68']),
        },
      );
    },
    back(sc, col) {
      shortBack(
        sc,
        col,
        'M 95,-8 C 106,-56 90,-116 24,-128 C -40,-136 -100,-104 -98,-40 C -100,-30 -98,-18 -95,-8 C -96,22 -84,50 -58,64 C -30,76 30,76 58,64 C 84,50 96,22 95,-8 Z',
        ['M 46,-124 C 40,-92 44,-62 38,-32', 'M 10,-100 C -20,-88 -44,-64 -56,-34'],
      );
    },
  },

  // short crop with a slightly spiky top
  crew: {
    earsFront: BOTH,
    front(sc, col) {
      sc.shape(
        'M -93,0 C -104,-48 -92,-98 -52,-114 L -45,-126 L -34,-119 L -22,-131 L -10,-122 L 2,-133 L 14,-122 L 26,-130 L 36,-119 L 46,-125 L 53,-114 C 92,-98 104,-48 93,0 L 83,-8 C 84,-34 78,-58 58,-72 C 30,-82 -30,-82 -58,-72 C -78,-58 -84,-34 -83,-8 Z',
        col,
        { off: [9, 11], inside: gloss('M -70,-88 C -50,-106 -16,-112 16,-108', col, 9) },
      );
    },
    back(sc, col) {
      shortBack(
        sc,
        col,
        'M 95,-8 C 104,-48 92,-98 52,-114 L 45,-126 L 34,-119 L 22,-131 L 10,-122 L -2,-133 L -14,-122 L -26,-130 L -36,-119 L -46,-125 L -53,-114 C -92,-98 -104,-48 -95,-8 C -96,22 -84,50 -58,64 C -30,76 30,76 58,64 C 84,50 96,22 95,-8 Z',
        ['M -20,-112 C -10,-90 -8,-60 -12,-34', 'M 30,-108 C 34,-86 30,-60 22,-36'],
      );
    },
  },

  // shaved very short: a shadow of hair close to the skull
  buzz: {
    earsFront: BOTH,
    front(sc, col, skin) {
      const c = mix(skin, col, 0.62);
      sc.shape(
        'M -95,-2 C -100,-58 -62,-105 0,-105 C 62,-105 100,-58 95,-2 L 86,-12 C 86,-40 74,-62 52,-72 C 20,-80 -20,-80 -52,-72 C -74,-62 -86,-40 -86,-12 Z',
        c,
        { off: [9, 11], shade: mix(c, INK, 0.3), line: 2.5, inside: gloss('M -62,-80 C -44,-94 -20,-100 4,-98', c, 7) },
      );
    },
    back(sc, col, skin) {
      const c = mix(skin, col, 0.62);
      sc.shape(
        'M 96,-6 C 100,-58 62,-105 0,-105 C -62,-105 -100,-58 -96,-6 C -96,22 -84,50 -58,62 C -30,72 30,72 58,62 C 84,50 96,22 96,-6 Z',
        c,
        {
          off: [9, 11],
          shade: mix(c, INK, 0.3),
          line: 2.5,
          inside: gloss('M -62,-80 C -44,-94 -20,-100 4,-98', c, 7) + line('M -56,44 C -28,54 28,54 56,44', 2.5, mix(c, INK, 0.3)),
        },
      );
    },
  },

  // long loose waves, side parting, one lock forward over a shoulder
  'long-wavy': {
    coversEars: true,
    earsFront: [],
    frontBehind(sc, col) {
      sc.shape(
        'M 0,-128 C 70,-130 114,-84 114,-20 C 114,20 128,50 120,88 C 116,118 130,140 118,172 C 96,188 66,180 52,160 L -40,160 C -50,196 -96,210 -128,190 C -142,158 -124,128 -130,94 C -136,52 -114,20 -114,-20 C -114,-84 -70,-130 0,-128 Z',
        mix(col, INK, 0.16),
        { off: [10, 12] },
      );
    },
    frontOver(sc, col) {
      sc.shape(
        'M -92,20 C -124,60 -108,104 -122,146 C -128,180 -112,206 -86,212 C -60,206 -44,184 -50,152 C -54,116 -70,92 -66,50 Z',
        col,
        {
          off: [8, 10],
          inside: strands(['M -96,60 C -104,104 -92,140 -100,186', 'M -78,70 C -84,110 -68,150 -72,196'], detail(col)) + gloss('M -108,84 C -114,112 -106,136 -112,160', col, 8),
        },
      );
      sc.shape('M 92,24 C 116,60 104,96 114,130 C 108,150 92,156 78,150 C 70,120 76,90 68,52 Z', col, {
        off: [5, 8],
        inside: strands(['M 94,60 C 100,92 92,118 98,144'], detail(col)),
      });
    },
    front(sc, col) {
      sc.shape(
        'M -102,34 C -120,-40 -98,-120 -22,-132 C 44,-140 108,-104 106,-30 C 108,0 106,22 100,38 C 94,12 92,-20 80,-44 C 64,-68 46,-78 32,-82 C 12,-50 -48,-34 -84,-40 C -90,-16 -94,10 -102,34 Z',
        col,
        {
          off: [9, 11],
          inside:
            gloss('M -76,-92 C -54,-116 -18,-124 16,-120', col) +
            strands(['M 32,-82 C 30,-100 28,-116 24,-130', 'M 14,-64 C -20,-48 -56,-44 -84,-50', 'M 50,-70 C 72,-52 84,-24 88,6']),
        },
      );
    },
    back(sc, col) {
      wavyBack(sc, col, -28);
    },
  },

  // long, full waves with a centre parting, over both shoulders
  'long-full': {
    coversEars: true,
    earsFront: [],
    frontBehind(sc, col) {
      sc.shape(
        'M 0,-134 C 76,-136 124,-88 122,-22 C 122,14 140,44 132,84 C 126,116 144,142 128,178 C 104,196 70,188 54,166 L -54,166 C -70,188 -104,196 -128,178 C -144,142 -126,116 -132,84 C -140,44 -122,14 -122,-22 C -124,-88 -76,-136 0,-134 Z',
        mix(col, INK, 0.16),
        { off: [10, 12] },
      );
    },
    frontOver(sc, col) {
      for (const s of BOTH) {
        sc.shape(
          `M ${s * 94},16 C ${s * 128},54 ${s * 110},100 ${s * 126},142 C ${s * 134},176 ${s * 116},204 ${s * 90},208 C ${s * 64},204 ${s * 48},182 ${s * 56},150 C ${s * 62},114 ${s * 76},90 ${s * 70},46 Z`,
          col,
          {
            off: s < 0 ? [8, 10] : [4, 8],
            inside: strands([`M ${s * 98},60 C ${s * 108},100 ${s * 92},140 ${s * 102},184`, `M ${s * 80},70 C ${s * 88},110 ${s * 70},150 ${s * 76},194`], detail(col)) + (s < 0 ? gloss('M -112,84 C -118,112 -108,136 -116,160', col, 8) : ''),
          },
        );
      }
    },
    front(sc, col) {
      sc.shape(
        'M -104,40 C -128,-30 -106,-126 -2,-136 C 106,-126 128,-30 104,40 C 100,6 90,-30 70,-56 C 50,-76 26,-86 4,-92 C -26,-86 -50,-76 -70,-56 C -90,-30 -100,6 -104,40 Z',
        col,
        {
          off: [9, 11],
          inside:
            gloss('M -80,-90 C -60,-114 -30,-124 -6,-126', col) +
            strands(['M 4,-92 C 2,-108 0,-122 -2,-136'], INK) +
            strands(['M -20,-96 C -50,-84 -78,-56 -90,-16', 'M 28,-96 C 58,-84 84,-56 94,-16'], detail(col)),
        },
      );
    },
    back(sc, col) {
      sc.group('scale(1.07,1.02)', () => wavyBack(sc, col, 0));
    },
  },

  // long and straight, centre parting, one side tucked behind the ear
  'long-straight': {
    coversEars: true,
    earsFront: [1],
    frontBehind(sc, col) {
      sc.shape(
        'M 0,-128 C 68,-130 110,-86 110,-22 C 112,40 116,100 114,180 C 96,190 70,188 54,176 L -54,176 C -70,188 -96,190 -114,180 C -116,100 -112,40 -110,-22 C -110,-86 -68,-130 0,-128 Z',
        mix(col, INK, 0.16),
        { off: [10, 12] },
      );
    },
    frontOver(sc, col) {
      const ends = mix(col, '#ffd27a', 0.4);
      sc.shape('M -96,10 C -114,60 -112,130 -114,200 C -98,210 -74,208 -62,198 C -62,140 -70,90 -70,40 Z', col, {
        off: [8, 10],
        inside:
          `<path d="M -130,150 C -100,140 -70,140 -50,150 V 230 H -130 Z" fill="${ends}"/>` +
          strands(['M -98,60 C -100,110 -98,150 -98,200', 'M -82,60 C -82,110 -78,150 -78,200'], detail(col)) +
          gloss('M -106,70 C -108,100 -108,124 -108,150', col, 7),
      });
      sc.shape('M 92,36 C 106,80 106,140 108,192 C 96,200 82,198 74,190 C 76,140 78,96 76,56 Z', col, {
        off: [4, 8],
        inside: `<path d="M 60,150 C 80,140 100,140 120,150 V 230 H 60 Z" fill="${ends}"/>` + strands(['M 92,70 C 94,110 92,150 92,192'], detail(col)),
      });
    },
    front(sc, col) {
      sc.shape(
        'M -100,40 C -118,-36 -100,-120 -4,-130 C 96,-124 116,-44 101,-8 L 86,-14 C 84,-44 60,-74 4,-88 C -40,-76 -74,-50 -84,-10 C -88,10 -92,26 -100,40 Z',
        col,
        {
          off: [9, 11],
          inside:
            gloss('M -78,-88 C -58,-112 -30,-122 -8,-124', col) +
            strands(['M 4,-88 C 2,-104 0,-118 -4,-130'], INK) +
            strands(['M -18,-94 C -48,-80 -76,-50 -90,-8', 'M 28,-92 C 56,-82 82,-56 92,-22'], detail(col)),
        },
      );
    },
    back(sc, col) {
      sc.shape(
        'M 0,-130 C 66,-132 112,-90 112,-24 C 114,30 124,90 120,148 C 118,170 104,180 88,178 C 76,184 64,178 52,184 C 36,178 18,186 0,182 C -18,186 -36,178 -52,184 C -64,178 -76,184 -88,178 C -104,180 -118,170 -120,148 C -124,90 -114,30 -112,-24 C -112,-90 -66,-132 0,-130 Z',
        col,
        {
          off: [10, 12],
          inside:
            `<path d="M -140,116 C -60,98 60,98 140,116 V 220 H -140 Z" fill="${mix(col, '#ffd27a', 0.4)}"/>` +
            gloss('M -74,-90 C -52,-114 -16,-124 20,-120', col) +
            gloss('M -104,30 C -108,70 -108,100 -108,140', col, 8) +
            strands(['M 0,-130 C -2,-96 0,-66 -2,-30'], INK) +
            strands(['M -60,-10 C -64,60 -62,120 -62,178', 'M -22,0 C -24,60 -22,120 -22,182', 'M 20,0 C 22,60 20,120 22,182', 'M 62,-10 C 66,60 64,120 66,178'], detail(col)),
        },
      );
    },
  },

  // hair gathered back into a high wavy ponytail, loose curls by the ears
  ponytail: {
    earsFront: BOTH,
    frontBehind(sc, col) {
      sc.shape(
        'M -10,-122 C 20,-148 84,-146 110,-108 C 134,-70 130,-10 124,40 C 120,70 130,96 116,118 C 102,106 98,84 100,60 C 102,20 102,-30 84,-70 Z',
        col,
        { off: [8, 10], inside: strands(['M 40,-134 C 90,-120 116,-60 112,10 C 110,50 116,80 112,104'], detail(col)) + gloss('M 20,-134 C 50,-140 78,-132 96,-112', col, 8) },
      );
    },
    front(sc, col) {
      sc.shape(
        'M -93,4 C -106,-50 -92,-116 -10,-128 C 70,-128 106,-70 93,4 L 84,-6 C 84,-36 72,-62 44,-76 C 14,-86 -30,-84 -56,-70 C -76,-56 -86,-32 -84,-6 Z',
        col,
        {
          off: [9, 11],
          inside:
            gloss('M -70,-92 C -50,-112 -22,-120 6,-118', col) +
            strands(['M -30,-82 C -24,-98 -10,-112 8,-122', 'M 10,-84 C 20,-98 36,-108 54,-112', 'M 46,-74 C 60,-84 74,-88 88,-86', 'M -62,-66 C -62,-84 -54,-100 -40,-112'], detail(col)),
        },
      );
      for (const s of BOTH) {
        sc.shape(`M ${s * 90},-12 C ${s * 106},8 ${s * 88},26 ${s * 100},46 C ${s * 102},60 ${s * 90},66 ${s * 83},56 C ${s * 76},40 ${s * 86},22 ${s * 80},2 Z`, col, { off: s < 0 ? [4, 5] : [2, 4] });
      }
    },
    back(sc, col) {
      sc.shape(
        'M 0,-128 C 64,-130 106,-88 100,-20 C 98,20 84,50 58,64 C 30,76 -30,76 -58,64 C -84,50 -98,20 -100,-20 C -106,-88 -64,-130 0,-128 Z',
        col,
        {
          off: [9, 11],
          inside:
            gloss('M -72,-88 C -52,-110 -24,-120 4,-120', col) +
            strands(['M -92,-10 C -70,-40 -40,-62 -14,-74', 'M 92,-10 C 70,-40 40,-62 14,-74', 'M -60,56 C -44,10 -24,-40 -8,-70', 'M 60,56 C 44,10 24,-40 8,-70'], detail(col)),
        },
      );
      sc.shape(
        'M -20,-84 C -8,-96 8,-96 20,-84 C 44,-50 50,0 44,40 C 40,70 52,96 36,124 C 22,116 10,126 0,136 C -10,126 -22,116 -36,124 C -52,96 -40,70 -44,40 C -50,0 -44,-50 -20,-84 Z',
        col,
        {
          off: [8, 10],
          inside: gloss('M -26,-40 C -34,0 -24,40 -32,80', col, 8) + strands(['M -6,-70 C -18,-10 6,40 -8,110', 'M 16,-66 C 8,-10 30,40 18,104'], detail(col)),
        },
      );
      sc.shape(rrect(-22, -96, 44, 18, 9), '#ff5d73', { off: [3, 4] });
    },
  },
};

// ---------- facial hair ----------

// jaw band + chin + moustache; `d` is the beard outline
const beard = (d) => ({
  front(sc, col) {
    sc.shape(d, col, { off: [6, 8] });
  },
  moustache(sc, col) {
    sc.shape('M 0,34 C 10,27 28,27 42,40 C 28,46 12,45 0,41 C -12,45 -28,46 -42,40 C -28,27 -10,27 0,34 Z', tint(col, 0.12), { off: [3, 4], outline: false });
  },
  // jaw tuft seen from behind on side s (-1 left, 1 right)
  side(sc, col, s) {
    sc.shape(`M ${s * 84},44 C ${s * 97},50 ${s * 92},76 ${s * 70},84 C ${s * 74},70 ${s * 78},56 ${s * 84},44 Z`, col, { off: [3, 4] });
  },
});

const FACIAL_HAIR = {
  none: { front() {}, side() {} },
  // light stubble along the jaw and a slim moustache; drawn inside the face, no contour
  'beard-light': {
    light: true,
    inside(col, skin) {
      return `<path d="M -110,-2 L -110,110 L 110,110 L 110,-2 L 83,4 C 82,40 66,62 40,70 C 28,74 12,76 0,76 C -12,76 -28,74 -40,70 C -66,62 -82,40 -83,4 Z" fill="${mix(skin, col, 0.45)}"/>`;
    },
    front() {},
    moustache(sc, col, skin) {
      sc.shape('M 0,36 C 10,30 26,31 38,40 C 26,44 12,43 0,40.5 C -12,43 -26,44 -38,40 C -26,31 -10,30 0,36 Z', mix(skin, col, 0.7), { off: [2, 3], outline: false, line: 2 });
    },
    side() {},
  },
  'beard-short': beard(
    'M -95,0 C -98,54 -64,98 0,98 C 64,98 98,54 95,0 L 80,2 C 80,26 72,42 54,42 C 44,42 40,32 26,31 C 16,30 8,35 0,35 C -8,35 -16,30 -26,31 C -40,32 -44,42 -54,42 C -72,42 -80,26 -80,2 Z',
  ),
  'beard-full': beard(
    'M -95,-10 C -99,54 -64,100 0,100 C 64,100 99,54 95,-10 L 83,-8 C 82,12 76,26 60,29 C 48,30 40,26 26,27 C 16,28 8,33 0,33 C -8,33 -16,28 -26,27 C -40,26 -48,30 -60,29 C -76,26 -82,12 -83,-8 Z',
  ),
};

// ---------- head ----------

const headPath = (j) =>
  `M 0,-96 C 56,-96 94,-62 94,-6 C 94,${40 + 12 * j} ${60 + 14 * j},92 0,92 C ${-60 - 14 * j},92 -94,${40 + 12 * j} -94,-6 C -94,-62 -56,-96 0,-96 Z`;
const jawOf = (spec) => spec.face?.jaw ?? (spec.build === 'strong' ? 1 : 0.4);

function ear(sc, x, y, s, skin) {
  sc.shape(ell(x, y, 15, 21), skin, { off: [4, 5], inside: line(`M ${x - s * 4},${y - 10} C ${x + s * 5},${y - 6} ${x + s * 5},${y + 6} ${x - s * 4},${y + 10}`, 2.5, shade(skin)) });
}

function eye(x, iris, lashes) {
  const s = Math.sign(x);
  return (
    `<ellipse cx="${x}" cy="-6" rx="20" ry="24" fill="#fff" stroke="${INK}" stroke-width="${INNER}"/>` +
    `<circle cx="${x + 3}" cy="-3" r="13.5" fill="${iris}" stroke="${INK}" stroke-width="2.5"/>` +
    `<circle cx="${x + 3}" cy="-3" r="7" fill="${INK}"/>` +
    `<circle cx="${x - 2}" cy="-9" r="4.5" fill="#fff"/>` +
    line(`M ${x - 21},-14 C ${x - 12},-34 ${x + 12},-34 ${x + 21},-14`, 6) +
    (lashes ? line(`M ${x + s * 20},-17 l ${s * 10},-7 M ${x + s * 15},-24 l ${s * 8},-9`, 4) : '')
  );
}

function headFront(sc, spec) {
  const { skin, eyes, hair, facialHair = { style: 'none' }, face = {} } = spec;
  const style = HAIR[hair.style];
  for (const s of BOTH) ear(sc, s * 95, 8, s, skin);
  const blush = mix(skin, '#ff6b6b', 0.35);
  const fh = FACIAL_HAIR[facialHair.style];
  sc.shape(headPath(jawOf(spec)), skin, {
    off: [10, 12],
    inside:
      (fh.inside?.(facialHair.color, skin) ?? '') +
      `<ellipse cx="-58" cy="24" rx="17" ry="11" fill="${blush}" opacity="0.6"/><ellipse cx="58" cy="24" rx="17" ry="11" fill="${blush}" opacity="0.6"/>`,
  });
  fh.front(sc, facialHair.color);
  // mouth: open grin with teeth, optional lip colour
  sc.raw(
    (face.lips
      ? `<path d="M -31,46 C -16,41 -6,45 0,47 C 6,45 16,41 31,46 C 29,77 -29,77 -31,46 Z" fill="${face.lips}" stroke="${INK}" stroke-width="${INNER}" stroke-linejoin="round"/>`
      : '') +
      `<path d="M -27,47 C -12,52 12,52 27,47 C 25,70 -25,70 -27,47 Z" fill="#7a2233" stroke="${INK}" stroke-width="${face.lips ? 2.5 : INNER}" stroke-linejoin="round"/>` +
      `<path d="M -23,49 C -10,53 10,53 23,49 C 22,56 -22,56 -23,49 Z" fill="#fff"/>` +
      `<path d="M -13,65 C -6,59 6,59 13,65 C 6,69 -6,69 -13,65 Z" fill="#ff8f8f"/>`,
  );
  fh.moustache?.(sc, facialHair.color, skin);
  sc.raw(`<path d="M -9,14 C -14,28 10,32 12,18" fill="${shade(skin)}" opacity="0.55"/>` + line('M -9,16 C -12,28 9,31 11,18'));
  const browCol = mix(hair.color, INK, 0.35);
  const browW = face.lashes ? 5.5 : 8;
  sc.raw(eye(-38, eyes, face.lashes) + eye(38, eyes, face.lashes));
  style.front(sc, hair.color, skin);
  // brows go over the hair so a fringe never hides the expression
  sc.raw(line('M -62,-40 C -50,-52 -30,-52 -18,-44', browW, browCol) + line('M 18,-46 C 30,-56 52,-54 62,-42', browW, browCol));
  if (spec.earrings) {
    for (const s of style.earsFront) {
      sc.raw(`<circle cx="${s * 99}" cy="36" r="8" fill="none" stroke="${INK}" stroke-width="7"/><circle cx="${s * 99}" cy="36" r="8" fill="none" stroke="${spec.earrings}" stroke-width="3.5"/>`);
    }
  }
}

// Head from behind. turn: -1 looking left, 0 straight, 1 looking right.
function headBack(sc, spec, turn) {
  const { skin, hair, facialHair = { style: 'none' } } = spec;
  const j = jawOf(spec);
  const fh = FACIAL_HAIR[facialHair.style];
  const style = HAIR[hair.style];
  if (!turn) {
    for (const s of BOTH) fh.side(sc, facialHair.color, s);
    sc.shape(headPath(j), skin, { off: [10, 12] });
    style.back(sc, hair.color, skin);
    if (!style.coversEars) for (const s of BOTH) ear(sc, s * 95, 10, s, skin);
    return;
  }
  // Turned: the hair mass swings away and the near cheek comes into view.
  const s = turn;
  sc.shape(`M ${s * 76},-40 C ${s * 110},-34 ${s * 118},8 ${s * 110},40 C ${s * 104},64 ${s * 88},78 ${s * 66},80 Z`, skin, { off: [5, 6] });
  sc.shape(headPath(j), skin, { off: [10, 12], line: 0 });
  if (facialHair.style !== 'none' && !fh.light) {
    sc.shape(`M ${s * 111},26 C ${s * 114},56 ${s * 96},90 ${s * 52},95 C ${s * 66},74 ${s * 80},50 ${s * 84},22 C ${s * 94},30 ${s * 104},30 ${s * 111},26 Z`, facialHair.color, { off: [3, 4] });
  }
  sc.group(`translate(${-s * 16},0)`, () => style.back(sc, hair.color, skin));
  if (!style.coversEars) ear(sc, s * 68, 10, s, skin);
}

// ---------- body ----------

const WIDTH = { slim: 0.92, average: 1, strong: 1.1 };
// How much lower (+) or higher (-) the driver sits, in px.
const HEIGHT = { 'very-short': 26, short: 13, average: 0, tall: -13, 'very-tall': -26 };

// Arm through shoulder, elbow, hand. Short sleeves stop above the elbow.
function arm(sc, [a, b, c], width, clothing, skin) {
  if (clothing.sleeves !== 'short') return sc.limb(poly([a, b, c]), width, clothing.top);
  sc.limb(poly([a, b, c]), width - 6, skin);
  sc.limb(poly([a, [a[0] + (b[0] - a[0]) * 0.72, a[1] + (b[1] - a[1]) * 0.72]]), width, clothing.top);
}

function fist(sc, x, y, skin) {
  sc.group(`translate(${x},${y}) rotate(-12)`, () => {
    sc.shape(rrect(-27, -26, 54, 50, 18), skin, {
      off: [5, 6],
      inside: line('M -10,-26 V -8 M 4,-26 V -8 M 17,-24 V -8', 2.5, shade(skin)),
    });
    sc.shape(rrect(-30, -4, 40, 22, 11), skin, { off: [3, 4] }); // thumb
  });
}

// Casual necklines: 'crew' (tee, sweatshirt), 'vneck', 'zip' (zip-neck over a tee), 'hoodie'.
function neckFront(sc, clothing, skin) {
  sc.shape('M 230,236 L 282,236 L 280,262 C 268,278 244,278 232,262 Z', skin, { off: [4, 16], shade: mix(skin, '#4a1f5c', 0.38) });
  const col = clothing.trim ?? tint(clothing.top, 0.14);
  if (clothing.neck === 'vneck') {
    sc.shape('M 234,262 L 278,262 L 256,298 Z', skin, { off: [3, 10], line: 0, outline: false });
    for (const s of BOTH) sc.shape(`M ${256 + s * 26},250 L ${256 + s * 38},258 L 256,312 L 256,294 Z`, col, { off: [2, 3] });
  } else if (clothing.neck === 'zip') {
    sc.shape('M 238,262 L 274,262 L 256,290 Z', clothing.under ?? '#ffffff', { off: [3, 4] });
    for (const s of BOTH) sc.shape(`M ${256 + s * 30},244 C ${256 + s * 46},250 ${256 + s * 52},262 ${256 + s * 46},276 L ${256 + s * 3},300 L ${256 + s * 3},284 Z`, col, { off: [3, 4] });
    sc.raw(line('M 256,300 V 352', 3, tint(col, 0.5)) + `<rect x="251" y="298" width="10" height="16" rx="3" fill="#b9c2d0" stroke="${INK}" stroke-width="2.5"/>`);
  } else if (clothing.neck === 'hoodie') {
    sc.shape('M 204,272 C 208,244 236,238 256,262 C 276,238 304,244 308,272 C 300,294 274,302 256,296 C 238,302 212,294 204,272 Z', col, {
      off: [5, 6],
      inside: line('M 256,262 V 298', INNER * 0.8),
    });
    sc.raw(
      line('M 244,298 C 242,312 244,322 242,334 M 268,298 C 270,312 268,322 270,334', 7, INK) +
        line('M 244,298 C 242,312 244,322 242,334 M 268,298 C 270,312 268,322 270,334', 3.5, '#ffffff'),
    );
  } else {
    sc.shape('M 224,254 C 240,276 272,276 288,254 L 296,260 C 276,292 236,292 216,260 Z', col, { off: [3, 4] });
  }
}

function neckBack(sc, clothing, skin) {
  sc.shape('M 228,262 L 284,262 L 288,308 C 270,318 242,318 224,308 Z', skin, { off: [5, 4] });
  const col = clothing.trim ?? tint(clothing.top, 0.14);
  if (clothing.neck === 'hoodie') {
    sc.shape('M 194,300 C 220,282 292,282 318,300 C 330,332 302,360 256,362 C 210,360 182,332 194,300 Z', col, {
      off: [7, 9],
      inside: line('M 214,312 C 236,330 276,330 298,312', INNER * 0.8, shade(col)),
    });
  } else if (clothing.neck === 'zip') {
    sc.shape('M 212,290 C 240,276 272,276 300,290 L 306,322 C 274,308 238,308 206,322 Z', col, { off: [4, 5] });
  } else {
    sc.shape('M 216,304 C 242,292 270,292 296,304 L 300,316 C 272,304 240,304 212,316 Z', col, { off: [3, 4] });
  }
}

function frontView(spec, idPrefix) {
  const sc = scene(idPrefix);
  const { clothing, skin, hair } = spec;
  const style = HAIR[hair.style];
  const w = WIDTH[spec.build ?? 'average'];
  const dy = HEIGHT[spec.height ?? 'average'];
  const X = (dx) => 256 + dx * w;
  const tyre = '#3a3944';
  const metal = '#b9c2d0';
  const HEAD = 'translate(256,150) rotate(-4)';
  // everything above the seat moves with the driver's height
  const driver = (fn) => sc.group(`translate(0,${dy})`, fn);

  // scaled a little so the tallest driver still fits the frame
  sc.group('translate(256,500) scale(0.93) translate(-256,-500)', () => {
    // behind the driver: rear wheels, seat back, long hair
    for (const s of BOTH) sc.shape(rrect(256 + s * 158 - 34, 326, 68, 96, 22), mix(tyre, INK, 0.3), { off: [4, 5] });
    sc.shape('M 150,372 L 156,262 C 158,232 200,222 256,222 C 312,222 354,232 356,262 L 362,372 Z', mix(KART, INK, 0.5), { off: [8, 10] });
    driver(() => {
      if (style.frontBehind) sc.group(HEAD, () => style.frontBehind(sc, hair.color));
      // raised arm and fist (driver's right)
      arm(sc, [[X(-66), 296], [X(-118), 282], [X(-134), 206]], 42, clothing, skin);
      fist(sc, X(-138), 172, skin);
      sc.shape(`M ${X(-84)},440 L ${X(-80)},300 C ${X(-78)},268 ${X(-44)},252 256,252 C ${X(44)},252 ${X(78)},268 ${X(80)},300 L ${X(84)},440 Z`, clothing.top, { off: [8, 10] });
      neckFront(sc, clothing, skin);
    });

    // steering wheel, then the arm and hand holding it
    sc.limb(ell(256, 350, 62, 24), 13, '#4a4955');
    arm(sc, [[X(68), 298 + dy], [X(96), 346 + dy * 0.4], [312, 338]], 40, clothing, skin);
    sc.shape(ell(304, 334, 21, 19), skin, { off: [4, 5], inside: line('M 292,326 H 316 M 291,336 H 317', 2.5, shade(skin)) });

    driver(() => {
      if (style.frontOver) sc.group(HEAD, () => style.frontOver(sc, hair.color));
      sc.group(HEAD, () => headFront(sc, spec));
    });

    // kart: axle, nose, logo, bumper, front wheels
    sc.limb('M 96,440 H 416', 14, metal);
    sc.shape('M 146,478 L 146,408 C 146,370 190,354 256,354 C 322,354 366,370 366,408 L 366,478 C 300,488 212,488 146,478 Z', KART, {
      off: [10, 12],
      inside: `<path d="M 160,470 L 160,410 C 160,386 180,372 206,366" fill="none" stroke="${tint(KART, 0.5)}" stroke-width="9" stroke-linecap="round"/>`,
    });
    logo(sc, 256, 418, 40);
    sc.shape(rrect(116, 466, 280, 28, 14), metal, { off: [4, 6] });
    for (const s of BOTH) {
      const x = 256 + s * 170 - 42;
      const tread = Array.from({ length: 6 }, (_, i) => `M ${x + 6},${402 + i * 16} L ${x + 42},${394 + i * 16} L ${x + 78},${402 + i * 16}`).join(' ');
      sc.shape(rrect(x, 384, 84, 110, 28), tyre, { off: [6, 8], inside: line(tread, 3, mix(tyre, '#ffffff', 0.22)) });
    }
  });
  return sc.render();
}

function backView(spec, turn, idPrefix) {
  const sc = scene(idPrefix);
  const { clothing, skin } = spec;
  const w = WIDTH[spec.build ?? 'average'];
  const dy = HEIGHT[spec.height ?? 'average'];
  const X = (dx) => 256 + dx * w;

  // lean into the turn; the outside elbow lifts, the inside one tucks in
  sc.group(`rotate(${6 * turn},256,512) translate(0,${dy})`, () => {
    for (const s of BOTH) {
      const lift = turn ? (s === turn ? 14 : -16) : 0;
      arm(sc, [[X(s * 84), 352], [X(s * 112), 436 + lift], [X(s * 100), 580]], 48, clothing, skin);
    }
    sc.shape(`M ${X(-88)},580 L ${X(-94)},356 C ${X(-92)},318 ${X(-50)},300 256,300 C ${X(50)},300 ${X(92)},318 ${X(94)},356 L ${X(88)},580 Z`, clothing.top, { off: [9, 11] });
    neckBack(sc, clothing, skin);
  });
  sc.group(`translate(${256 + 24 * turn},${196 + dy}) rotate(${7 * turn})`, () => headBack(sc, spec, turn));
  return sc.render();
}

// ---------- public API ----------

export function renderInner(spec, view, idPrefix = view) {
  if (view === 'front') return frontView(spec, idPrefix);
  const turn = view === 'back-left' ? -1 : view === 'back-right' ? 1 : 0;
  return backView(spec, turn, idPrefix);
}

export const renderView = (spec, view) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">${renderInner(spec, view)}</svg>\n`;

const svgOpen = (w, h) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`;
const cell = (inner, col, row) => `<svg x="${col * SIZE}" y="${row * SIZE}" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">${inner}</svg>`;

// back view seated in the kart, name on the rear plate (review pictures only)
function inKart(spec, name, view, idPrefix) {
  const sc = scene(`${idPrefix}-kart`);
  kartBack(sc, name);
  return renderInner(spec, view, idPrefix) + sc.render();
}

// Name plate for the back of the kart, as its own image.
export const PLATE = [384, 96];
export function renderPlate(name) {
  const [w, h] = PLATE;
  const sc = scene('plate');
  plate(sc, name, 8, 8, w - 16, h - 16);
  return `${svgOpen(w, h)}${sc.render()}</svg>\n`;
}

// Review sheet: the four views, then the same back views seated in the kart.
export function renderSheet(spec, name) {
  return (
    svgOpen(SIZE * 4, SIZE * 2) +
    `<rect width="100%" height="100%" fill="#fff1c9"/><rect y="${SIZE}" width="100%" height="${SIZE}" fill="#8f9aa8"/>` +
    VIEWS.map((v, i) => cell(renderInner(spec, v, `${v}-0`), i, 0)).join('') +
    cell(renderInner(spec, 'front', 'front-1'), 0, 1) +
    ['back', 'back-left', 'back-right'].map((v, i) => cell(inKart(spec, name, v, `${v}-1`), i + 1, 1)).join('') +
    `</svg>\n`
  );
}

// Line-up picture, four per row. view 'front' = in the kart from the front,
// 'back' = from behind with the name plate. entries: [{ name, spec }].
export function renderLineup(entries, view = 'front') {
  const cols = Math.min(4, entries.length);
  const rows = Math.ceil(entries.length / cols);
  const W = SIZE * cols;
  const H = SIZE + 24;
  const road = view === 'front' ? 424 : 380;
  const row = (r) =>
    `<svg y="${r * H}" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#ffe08a"/><circle cx="${W / 2}" cy="620" r="${W * 0.42}" fill="#ffd166"/>` +
    `<rect y="${road}" width="${W}" height="${H - road}" fill="#6b7280"/><rect y="${road}" width="${W}" height="8" fill="#fff"/></svg>`;
  const pic = (e, i) => (view === 'front' ? renderInner(e.spec, 'front', `lineup-${i}`) : inKart(e.spec, e.name, 'back', `lineup-${i}`));
  return (
    svgOpen(W, H * rows) +
    Array.from({ length: rows }, (_, r) => row(r)).join('') +
    entries.map((e, i) => `<g transform="translate(0,${Math.floor(i / cols) * H})">${cell(pic(e, i), i % cols, 0)}</g>`).join('') +
    `</svg>\n`
  );
}
