// The frost flower (light mode), in a box of radius ~100 around 0 0.
//
// Measured from the reference: four flared, round-cornered petals (narrow at
// the base, broad at the end) with deep V notches at ~0.55 R; a lavender-grey
// side showing below the face; a dark navy outline; a long four-point star
// whose cyan core runs right into the white centre dot and whose pink rim is
// thickest towards each outer tip.

import { poly, rotPts, sample } from './geom.mjs'

export const f = n => {
  const v = Math.round(n * 100) / 100
  return (Object.is(v, -0) ? 0 : v).toString()
}
const P = ([x, y]) => `${f(x)} ${f(y)}`
const rot = ([x, y], deg) => {
  const a = (deg * Math.PI) / 180
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]
}

// Four round lobes (circles of radius r, centres d out) whose cusps between
// them are softened by small fillet circles.
export function quatrefoil(d, r, fr) {
  const s = (2 * d + Math.sqrt(4 * d * d - 8 * (d * d - (r + fr) ** 2))) / 4
  const petal = k => rot([0, -d], 90 * k)
  const fillet = k => rot([s, -s], 90 * k)
  const toward = (c, t, len) => {
    const vx = t[0] - c[0]
    const vy = t[1] - c[1]
    const m = Math.hypot(vx, vy)
    return [c[0] + (vx / m) * len, c[1] + (vy / m) * len]
  }
  let path = ''
  for (let k = 0; k < 4; k++) {
    const p = petal(k)
    const tin = toward(p, fillet(k - 1), r)
    const tout = toward(p, fillet(k), r)
    const next = toward(petal(k + 1), fillet(k), r)
    if (k === 0) path += `M${P(tin)}`
    path += `A${f(r)} ${f(r)} 0 1 1 ${P(tout)}`
    path += `A${f(fr)} ${f(fr)} 0 0 0 ${P(next)}`
  }
  return path + 'Z'
}

// Measured from the clean reference, outer pink edge = 100 in every direction.
// Face lobes r 37 at d 57, notch fillet 6.5 puts the face notch at ~0.5 R.
export const FROST = { d: 57, r: 37, fillet: 6.5, outline: 7 }

// An arm along -y from r0 to L: half-width w0 at the base, swelling to wp at
// m, then tapering to a point; sampled so the profile can be measured.
export function arm(r0, L, w0, m, wp, p = 1.15, n = 22) {
  const hw = r =>
    r < m
      ? w0 + (wp - w0) * Math.sin(((r - r0) / (m - r0)) * (Math.PI / 2))
      : wp * Math.cos(((r - m) / (L - m)) * (Math.PI / 2)) ** p
  const side = []
  for (let i = 0; i <= n; i++) {
    const r = r0 + ((L - r0) * i) / n
    side.push([hw(r), -r])
  }
  side[n] = [0, -L]
  const right = side.map(P).join('L')
  const left = side.slice(0, n).reverse().map(([x, y]) => P([-x, y])).join('L')
  return `M${right}L${left}Z`
}

// A blade from r0 to L along -y, widest (half-width w) at distance m.
export function blade(r0, L, w, m, { inner = 0.35, outer = 0.3 } = {}) {
  const a1 = [w * inner, -(r0 + (m - r0) * 0.3)]
  const a2 = [w, -(m - (m - r0) * 0.45)]
  const b1 = [w, -(m + (L - m) * 0.4)]
  const b2 = [w * outer, -(L - (L - m) * 0.25)]
  const mir = ([x, y]) => [-x, y]
  return (
    `M0 ${f(-r0)}C${P(a1)} ${P(a2)} ${f(w)} ${f(-m)}C${P(b1)} ${P(b2)} 0 ${f(-L)}` +
    `C${P(mir(b2))} ${P(mir(b1))} ${f(-w)} ${f(-m)}C${P(mir(a2))} ${P(mir(a1))} 0 ${f(-r0)}Z`
  )
}

// Kept for the crimson flower.
export function lens(r0, L, w, bias = 0.45) {
  const c = w / 0.75
  const a = -(r0 + (L - r0) * (bias - 0.28))
  const b = -(r0 + (L - r0) * (bias + 0.22))
  return `M0 ${f(-r0)}C${f(c)} ${f(a)} ${f(c)} ${f(b)} 0 ${f(-L)}C${f(-c)} ${f(b)} ${f(-c)} ${f(a)} 0 ${f(-r0)}Z`
}

export const four = (inner, offset = 0) =>
  [0, 90, 180, 270].map(a => `<g transform="rotate(${a + offset})">${inner}</g>`).join('')

export const FROST_COLORS = {
  outline: '#e9a8d3',
  side: '#ada3c9',
  face: '#efedf1',
  shine: '#faf9fb',
  pink: '#e9a8d3',
  cyan: '#8cecfa',
  dot: '#efedf1',
}

// One path holding an arm in all four directions: four times cheaper to draw.
const allFour = d => {
  const [arm] = sample(d, 100) // the arm is already a polyline: keep its points
  return poly(...[0, 90, 180, 270].map(deg => rotPts(arm.pts, deg)))
}

export function frostSymbol(id = 'frost', c = FROST_COLORS, o = FROST) {
  const d = quatrefoil(o.d, o.r, o.fillet)
  // The face sits a little up and is a little short, so the lavender side
  // shows below it; the shine is the rim of the face above a slightly
  // smaller, lower grey face.
  const face = 'translate(0 -5.5) scale(1 0.955)'
  const pink = arm(4, 71, 7.5, 36, 12.6, 1.15)
  const cyan = arm(4, 53, 5.6, 28, 9.4, 1.1)
  // The base (outline, side, face) keeps the light from one direction; the
  // star on top is four-fold symmetric, so it can spin a quarter turn alone.
  return `<symbol id="${id}-base" viewBox="-106 -106 212 212" overflow="visible">
<path d="${d}" fill="${c.outline}" stroke="${c.outline}" stroke-width="${o.outline * 2}" stroke-linejoin="round"/>
<path d="${d}" fill="${c.side}"/>
<g transform="${face}"><path d="${d}" fill="${c.shine}"/><path d="${d}" transform="translate(1.2 2.6) scale(0.955)" fill="${c.face}"/></g>
</symbol>
<symbol id="${id}-star" viewBox="-106 -106 212 212" overflow="visible">
<path d="${allFour(pink)}" fill="${c.pink}"/>
<path d="${allFour(cyan)}" fill="${c.cyan}"/>
<circle r="10" fill="${c.dot}"/>
</symbol>
<symbol id="${id}" viewBox="-106 -106 212 212" overflow="visible">
<use href="#${id}-base" x="-106" y="-106" width="212" height="212"/><use href="#${id}-star" x="-106" y="-106" width="212" height="212"/>
</symbol>
<!-- lite: for small far flowers, a filled outline instead of a wide stroke and no shine layer -->
<symbol id="${id}-lite" viewBox="-106 -106 212 212" overflow="visible">
<path d="${quatrefoil(o.d, o.r + o.outline, 0.5)}" fill="${c.outline}"/>
<path d="${d}" fill="${c.side}"/>
<path d="${d}" transform="${face}" fill="${c.face}"/>
<use href="#${id}-star" x="-106" y="-106" width="212" height="212"/>
</symbol>`
}

export const frostDefs = frostSymbol()
