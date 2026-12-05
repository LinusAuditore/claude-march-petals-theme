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

// ---------------------------------------------------------------- motion
// Float: a closed loop, never a stop. Each flower travels round a smooth
// closed curve (an ellipse with two small harmonics, sampled at 24 points, linear in
// time, last point = first), so it keeps moving at a near-even pace. Its
// lean is a separate sway on its own group with a period that doesn't line
// up with the loop, so path and lean never repeat together. Near flowers
// (depth 1) travel wider loops, at about 4-5 px/s; far ones narrower.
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
const loopCss = Object.entries(LOOP_SHAPES)
  .flatMap(([name, shape]) =>
    Object.entries(LOOP_SIZE).map(([depth, k]) => {
      const stops = evenLoop(shape).map(([x, y], i) => `${f((i / LOOP_STEPS) * 100)}%{transform:translate(${f(x * k)}px,${f(y * k)}px)}`)
      return `@keyframes ${name}${depth}{${stops.join('')}}.${name}${depth}{animation:${name}${depth} 45s linear infinite}`
    }),
  )
  .join('\n')
// The lean: a gentle closed sway, also linear and seamless.
const LEAN_DEG = 5
const leanCss = (() => {
  const stops = []
  for (let i = 0; i <= LOOP_STEPS; i++) {
    const t = ((i % LOOP_STEPS) / LOOP_STEPS) * 2 * Math.PI
    stops.push(`${f((i / LOOP_STEPS) * 100)}%{transform:rotate(${f(LEAN_DEG * (Math.sin(t) + 0.3 * Math.sin(2 * t + 0.8)))}deg)}`)
  }
  return `@keyframes ln{${stops.join('')}}.ln{animation:ln 27s linear infinite}`
})()
const floatCss = loopCss + '\n' + leanCss

// Squash and stretch: a damped spring's turning points, eased between, late
// in each cycle (the cycle is 30-50 s, so the bounce lasts 2-4 s).
const squashCss =
  `@keyframes sp{0%,88%{transform:scale(1,1)}89.5%{transform:scale(1.07,0.94)}91%{transform:scale(0.96,1.04)}92.5%{transform:scale(1.02,0.985)}94%{transform:scale(0.993,1.006)}95.5%,100%{transform:scale(1,1)}}` +
  `.sp{animation:sp 40s ease-in-out infinite}`

// Quarter turn: hold, then spring to 90 degrees over ~2.6 s. 90 degrees looks
// like 0, so jumping back at the end of the cycle is invisible.
const SPRING = [0, 1.1, 0.965, 1.015, 0.995, 1]
const SPINS = [71, 89, 107]
const SPIN_SPAN = 2.6 // s
const spinCss = SPINS.map(dur => {
  const t0 = 0.5
  const step = SPIN_SPAN / (SPRING.length - 1) / dur
  const stops = SPRING.map((v, i) => `${f((t0 + i * step) * 100)}%{transform:rotate(${f(v * 90)}deg)}`).join('')
  return `@keyframes sn${dur}{0%,${f(t0 * 100)}%{transform:rotate(0deg)}${stops}100%{transform:rotate(90deg)}}.sn${dur}{animation:sn${dur} ${dur}s ease-in-out infinite}`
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
      const ld = 38 + ((i * 7.3) % 14) // 38-52 s round the loop
      const lean = 23 + ((i * 3.7) % 8) // 23-31 s per sway
      const sd = 30 + ((i * 5.1) % 20) // squash cycle 30-50 s
      const spin = depth < 3 ? SPINS[i % SPINS.length] : 0
      // Frost: the base keeps the light from one side, only the star spins,
      // and the flower stays nearly upright. Crimson: the whole flower spins,
      // except one with drips, which must keep hanging down.
      const still = symbol === 'frost' ? use('frost-base') : drip ? use('crimson-petals') : ''
      const turning = symbol === 'frost' ? use('frost-star') : drip ? use('crimson-orn') : use('crimson-petals') + use('crimson-orn')
      const spinPhase = (i * 0.754877 + 0.31) % 1 // its own sequence, so spins don't march in order
      const spun = spin ? `<g class="sn${spin}" style="animation-delay:${f(-spinPhase * spin)}s">${turning}</g>` : turning
      const drips = drip && symbol === 'crimson' ? use('drip') : ''
      const tilt = symbol === 'frost' ? f(r * 0.2) : r
      return (
        `<g class="o${depth}" transform="translate(${f(x)} ${f(y)})">` +
        `<g class="${loop}" style="animation-duration:${f(ld)}s;animation-delay:${f(-phase * ld)}s">` +
        `<g class="ln" style="animation-duration:${f(lean)}s;animation-delay:${f(-((phase + 0.43) % 1) * lean)}s">` +
        `<g class="sp" style="animation-duration:${f(sd)}s;animation-delay:${f(-((phase + 0.3) % 1) * sd)}s">` +
        `<g transform="rotate(${tilt})">${drips}${still}${spun}</g></g></g></g></g>`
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
