// Generates the four-petal backdrop scenes and writes them as a TS module.
// Usage: node tools/gen-scene.mjs <out.ts> [preview.html]
//
// Two flowers, both redrawn as vector:
//   frost  - a white quatrefoil with a pink and cyan four-point star (light mode)
//   crimson - red ogee petals around a silver star ornament (dark mode)
// Motion follows the m3-expressive look: each flower drifts round a slow
// closed loop without ever stopping, leans gently, now and then squashes and
// stretches like a spring, and the bigger ones now and then spin a quarter
// turn with a springy overshoot (a four-petal flower looks the same after
// 90 degrees, so the loop is seamless).
import { writeFileSync } from 'node:fs'

const f = n => {
  const v = Math.round(n * 100) / 100
  return (Object.is(v, -0) ? 0 : v).toString()
}

import { frostDefs } from './frost.mjs'

import { crimsonDefs } from './crimson.mjs'

// ---------------------------------------------------------------- clock
// The desktop draws the scene as an image: whenever anything in it changes,
// the whole image is drawn again. So every animation steps on one shared
// 24 Hz clock (steps() within each keyframe segment; every segment, duration
// and delay a whole number of ticks), and between ticks nothing changes and
// nothing is redrawn: at most 24 redraws a second however many flowers move,
// instead of one per display refresh (60 or 120). Measured: cost scales with
// redraws, not with how many flowers move.
const HZ = 24
const KNOT = 4 // ticks between keyframes of a squash or a spin
const snap = sec => Math.round(sec * HZ) / HZ
const knotTimes = span => Array.from({ length: Math.round((span * HZ) / KNOT) + 1 }, (_, k) => (k * KNOT) / HZ)
// Keyframe offsets to 1e-4 %, so a boundary never drifts off the tick grid.
const pct = (t, dur) => `${Number(((t / dur) * 100).toFixed(4))}%`
const f3 = n => Number(n.toFixed(3)).toString()

// ---------------------------------------------------------------- motion
// Float: a closed loop, never a stop. Each flower travels round a smooth
// closed curve (an ellipse with two small harmonics, sampled at 24 points, linear in
// time, last point = first), so it keeps moving at a near-even pace. Its
// lean rides in the same keyframes (two gentle sways per lap), one animated
// group per flower rather than two: half the style work every frame. Near
// flowers (depth 1) travel wider loops, at about 4-5 px/s; far ones narrower.
// Harmonics kept small (<= 0.14) so no loop has a cusp: a cusp would read
// as a stop and a sharp turn, the very thing the loop is meant to avoid.
const LOOP_SHAPES = {
  la: t => [Math.sin(t) + 0.14 * Math.sin(2 * t + 1.1), 0.8 * Math.cos(t) + 0.1 * Math.sin(3 * t + 0.4)],
  lb: t => [Math.cos(t) + 0.1 * Math.cos(3 * t + 0.7), 0.9 * Math.sin(t + 0.5) + 0.14 * Math.sin(2 * t)],
  lc: t => [Math.sin(t + 0.3) + 0.08 * Math.sin(3 * t), Math.cos(t) + 0.14 * Math.cos(2 * t + 0.9)],
}
const LOOP_SIZE = { 1: 30, 2: 22, 3: 15 } // px, radius of the unit loop
const LOOP_STEPS = 24
// Points spaced evenly along the curve's length (not its parameter), so with
// even keyframe times the flower moves at one steady speed all the way round.
function evenLoop(shape) {
  const N = 2000
  const pts = Array.from({ length: N + 1 }, (_, i) => shape((i / N) * 2 * Math.PI))
  const cum = [0]
  for (let i = 1; i <= N; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const out = []
  let j = 0
  for (let k = 0; k < LOOP_STEPS; k++) {
    const target = (cum[N] * k) / LOOP_STEPS
    while (cum[j + 1] < target) j++
    const u = (target - cum[j]) / (cum[j + 1] - cum[j] || 1)
    out.push([pts[j][0] + (pts[j + 1][0] - pts[j][0]) * u, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * u])
  }
  return [...out, out[0]] // last = first: seamless
}
// The lean, as a function of how far round the lap the flower is (0..1):
// whole-number harmonics, so it too ends where it began.
const LEAN_DEG = 5
const LEAN_PHASE = { la: 0.6, lb: 2.1, lc: 4.0 }
const leanAt = (name, u) => LEAN_DEG * (Math.sin(2 * Math.PI * 2 * u + LEAN_PHASE[name]) + 0.3 * Math.sin(2 * Math.PI * 3 * u))
const loopCss = Object.entries(LOOP_SHAPES)
  .flatMap(([name, shape]) =>
    Object.entries(LOOP_SIZE).map(([depth, k]) => {
      const stops = evenLoop(shape).map(
        ([x, y], i) =>
          `${Number(((i / LOOP_STEPS) * 100).toFixed(4))}%{transform:translate(${f(x * k)}px,${f(y * k)}px) rotate(${f(leanAt(name, (i % LOOP_STEPS) / LOOP_STEPS))}deg)}`,
      )
      return `@keyframes ${name}${depth}{${stops.join('')}}.${name}${depth}{animation:${name}${depth} 45s linear infinite}`
    }),
  )
  .join('\n')
const floatCss = loopCss

// Squash and stretch: a damped spring, sampled every KNOT ticks, late in
// each cycle; the rest of the cycle holds still.
const SQUASH_DURS = [36, 44] // s
const SQUASH_SPAN = 2.5 // s
const squashAt = t => 0.11 * Math.sin((2 * Math.PI * t) / 1.2) * Math.exp(-t / 0.7)
const squashCss = SQUASH_DURS.map(dur => {
  const t0 = snap(dur * 0.88)
  const knots = knotTimes(SQUASH_SPAN).map((t, k, all) => {
    const a = k === all.length - 1 ? 0 : squashAt(t)
    return `${pct(t0 + t, dur)}{transform:scale(${f3(1 + a)},${f3(1 - 0.9 * a)})}`
  })
  return `@keyframes sp${dur}{0%{transform:scale(1,1)}${knots.join('')}100%{transform:scale(1,1)}}.sp${dur}{animation:sp${dur} ${dur}s steps(${KNOT}) infinite}`
}).join('\n')

// Quarter turn: hold, then a damped spring to 90 degrees (about 12%
// overshoot) over 2.5 s. 90 degrees looks like 0, so jumping back at the end
// of the cycle is invisible.
const SPINS = [72, 90, 108] // s; the turn starts half way through
const SPIN_SPAN = 2.5 // s
const spinAt = t => {
  const z = 0.55
  const w = 4.2
  const wd = w * Math.sqrt(1 - z * z)
  return 90 * (1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t)))
}
const spinCss = SPINS.map(dur => {
  const t0 = dur / 2
  const knots = knotTimes(SPIN_SPAN).map((t, k, all) => `${pct(t0 + t, dur)}{transform:rotate(${f(k === all.length - 1 ? 90 : spinAt(t))}deg)}`)
  return `@keyframes sn${dur}{0%{transform:rotate(0deg)}${knots.join('')}100%{transform:rotate(90deg)}}.sn${dur}{animation:sn${dur} ${dur}s steps(${KNOT}) infinite}`
}).join('\n')

const motionCss = [floatCss, squashCss, spinCss].join('\n')

// ---------------------------------------------------------------- layouts
// [x, y, size (local radius 100 = size 1), rotation, depth 1..3, loop, delay s, drip]
const WIDE = [
  [125, 150, 0.82, 14, 1],
  [318, 70, 0.3, -20, 3],
  [262, 340, 0.44, 32, 2],
  [92, 545, 0.6, -8, 1],
  [352, 610, 0.27, 18, 3],
  [190, 820, 0.92, -14, 1, 'drip'],
  [410, 925, 0.36, -28, 2],
  [436, 248, 0.2, 40, 3],
  [1478, 165, 0.98, -12, 1],
  [1290, 82, 0.34, 25, 2],
  [1352, 392, 0.48, -35, 2],
  [1535, 575, 0.64, 10, 1],
  [1236, 640, 0.28, -16, 3],
  [1420, 832, 0.88, -10, 1, 'drip'],
  [1196, 930, 0.33, 30, 2],
  [1176, 290, 0.2, -42, 3],
]
// Phone: a 440-wide box, narrower than any phone, so slice crops top and
// bottom rather than the sides; flowers hug the side edges between y 200
// and 800, which stay on screen from tall phones to tablets.
const TALL = [
  [34, 250, 0.5, 12, 1],
  [410, 215, 0.36, -22, 2],
  [420, 470, 0.28, 30, 2],
  [22, 520, 0.24, -12, 3],
  [404, 700, 0.44, -12, 1, 'drip'],
  [38, 760, 0.38, 20, 2],
  [330, 140, 0.13, 38, 3],
  [112, 128, 0.12, -30, 3],
]

// Spread everything through time with golden-ratio offsets, so no two
// flowers float, squash or spin in step.
function flowers(list, symbol, offset = 0) {
  return list
    .map(([x, y, s, r, depth, drip], k) => {
      const i = k + offset
      const phase = (i * 0.618034) % 1
      const sz = f(212 * s)
      const half = f(106 * s)
      const use = id => `<use href="#${id}" x="-${half}" y="-${half}" width="${sz}" height="${sz}"/>`
      const loop = Object.keys(LOOP_SHAPES)[i % 3] + depth
      // Whole seconds: a loop segment is then ld/24 s, exactly ld ticks.
      const ld = 38 + Math.round((i * 7.3) % 14) // 38-52 s round the loop
      const sd = SQUASH_DURS[i % SQUASH_DURS.length]
      const spin = depth < 3 ? SPINS[i % SPINS.length] : 0
      // Frost: the base keeps the light from one side, only the star spins,
      // and the flower stays nearly upright. Crimson: the whole flower spins,
      // except one with drips, which must keep hanging down.
      // Far flowers (depth 3) are small and never spin: they draw the lite
      // symbol, a fraction of the paths, where the detail could not be seen.
      const lite = depth === 3
      const still = lite ? use(`${symbol}-lite`) : symbol === 'frost' ? use('frost-base') : drip ? use('crimson-petals') : ''
      const turning = lite ? '' : symbol === 'frost' ? use('frost-star') : drip ? use('crimson-orn') : use('crimson-petals') + use('crimson-orn')
      const spinPhase = (i * 0.754877 + 0.31) % 1 // its own sequence, so spins don't march in order
      const spun = spin ? `<g class="sn${spin}" style="animation-delay:${-snap(spinPhase * spin) || 0}s">${turning}</g>` : turning
      const drips = drip && symbol === 'crimson' ? use('drip') : ''
      const tilt = symbol === 'frost' ? f(r * 0.2) : r
      return (
        `<g class="o${depth}" transform="translate(${f(x)} ${f(y)})">` +
        `<g class="${loop}" style="animation-duration:${ld}s;animation-timing-function:steps(${ld});animation-delay:${-snap(phase * ld) || 0}s">` +
        `<g class="sp${sd}" style="animation-delay:${-snap(((phase + 0.3) % 1) * sd) || 0}s">` +
        `<g transform="rotate(${tilt})">${drips}${still}${spun}</g></g></g></g>`
      )
    })
    .join('\n')
}

// The wide scene splits its flowers by side, so a narrow window (which crops
// the sides under slice) can pull each side in with a size query.
function sides(list, symbol, w) {
  if (w < 1000) return flowers(list, symbol)
  const left = list.filter(([x]) => x < w / 2)
  const right = list.filter(([x]) => x >= w / 2)
  return `<g class="L">${flowers(left, symbol)}</g><g class="R">${flowers(right, symbol, left.length)}</g>`
}
const NARROW_CSS = `
@media (max-aspect-ratio: 4/3){.L{transform:translate(170px,0)}.R{transform:translate(-170px,0)}}
@media (max-aspect-ratio: 1/1){.L{transform:translate(310px,0)}.R{transform:translate(-310px,0)}}
`

const BASE_CSS = `
.bg{fill:#eef2f8}
.dk{display:none}
.o1{opacity:0.8}.o2{opacity:0.62}.o3{opacity:0.44}
`
const DARK_CSS = `
.bg{fill:#140d0f}
.lt{display:none}.dk{display:inline}
.o1{opacity:0.68}.o2{opacity:0.52}.o3{opacity:0.38}
`

function scene(w, h, list, { tone = 1, force } = {}) {
  const css =
    BASE_CSS +
    NARROW_CSS +
    (force === 'dark' ? DARK_CSS : force === 'light' ? '' : `@media (prefers-color-scheme: dark){${DARK_CSS}}`) +
    motionCss +
    '\n.f{opacity:' + tone + '}'
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">` +
    `<style>${css}</style>` +
    `<defs>${frostDefs}${crimsonDefs}</defs>` +
    `<rect class="bg" x="-10" y="-10" width="${w + 20}" height="${h + 20}"/>` +
    `<g class="f"><g class="lt">${sides(list, 'frost', w)}</g><g class="dk">${sides(list, 'crimson', w)}</g></g>` +
    `</svg>`
  )
}

const SCENE_WIDE = scene(1600, 1000, WIDE)
const SCENE_TALL = scene(440, 1000, TALL, { tone: 0.75 })

const [, , out, preview] = process.argv
writeFileSync(
  out,
  `// Generated by tools/gen-scene.mjs. Do not edit by hand.\n` +
    `export const SCENE_WIDE = ${JSON.stringify(SCENE_WIDE)}\n` +
    `export const SCENE_TALL = ${JSON.stringify(SCENE_TALL)}\n`,
)
console.log('wide', SCENE_WIDE.length, 'tall', SCENE_TALL.length)

if (preview) {
  const img = svg => `<img src="data:image/svg+xml,${encodeURIComponent(svg)}">`
  const single = (sym, bg) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-120 -120 240 280" width="280"><defs>${frostDefs}${crimsonDefs}</defs><rect x="-120" y="-120" width="240" height="280" fill="${bg}"/>${sym === 'crimson' ? '<use href="#drip" x="-106" y="-106" width="212" height="212"/>' : ''}<use href="#${sym}" x="-106" y="-106" width="212" height="212"/></svg>`
  writeFileSync(
    preview,
    `<!doctype html><meta charset="utf-8"><title>four-petal preview</title><style>body{margin:0;font:14px sans-serif;background:#888}figure{margin:8px;display:inline-block;vertical-align:top}.w{width:96vw;height:60vw}.t{width:36vw;height:60vw}.w img,.t img{width:100%;height:100%;object-fit:cover}</style>` +
      `<figure>${single('frost', '#eef2f8')}<figcaption>frost</figcaption></figure>` +
      `<figure>${single('crimson', '#140d0f')}<figcaption>crimson</figcaption></figure><br>` +
      `<figure class="w">${img(scene(1600, 1000, WIDE, { force: 'light' }))}</figure>` +
      `<figure class="t">${img(scene(440, 1000, TALL, { tone: 0.75, force: 'light' }))}</figure><br>` +
      `<figure class="w">${img(scene(1600, 1000, WIDE, { force: 'dark' }))}</figure>` +
      `<figure class="t">${img(scene(440, 1000, TALL, { tone: 0.75, force: 'dark' }))}</figure>`,
  )
}
