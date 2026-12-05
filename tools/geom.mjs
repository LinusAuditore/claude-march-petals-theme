// Small path geometry kit: turns strokes and clipped insets into plain filled
// polygons, which rasterise several times faster than stroked, clipped paths.
// Supports absolute M, L, C and Z, which is all the flower paths use.

export const f1 = n => {
  const v = Math.round(n * 10) / 10
  return (Object.is(v, -0) ? 0 : v).toString()
}

// -> array of subpaths, each { pts: [[x, y], ...], closed }
export function sample(d, step = 1.2) {
  const toks = d.match(/[MLCZ]|-?\d*\.?\d+(?:e-?\d+)?/gi)
  const subs = []
  let cur = null
  let i = 0
  let p = [0, 0]
  const num = () => Number(toks[i++])
  while (i < toks.length) {
    const c = toks[i++]
    if (c === 'M') {
      p = [num(), num()]
      cur = { pts: [p], closed: false }
      subs.push(cur)
    } else if (c === 'L') {
      const q = [num(), num()]
      const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / step))
      for (let k = 1; k <= n; k++) cur.pts.push([p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n])
      p = q
    } else if (c === 'C') {
      const c1 = [num(), num()]
      const c2 = [num(), num()]
      const q = [num(), num()]
      const len = Math.hypot(c1[0] - p[0], c1[1] - p[1]) + Math.hypot(c2[0] - c1[0], c2[1] - c1[1]) + Math.hypot(q[0] - c2[0], q[1] - c2[1])
      const n = Math.max(2, Math.ceil(len / step))
      for (let k = 1; k <= n; k++) {
        const t = k / n
        const u = 1 - t
        const a = u * u * u
        const b = 3 * u * u * t
        const cc = 3 * u * t * t
        const e = t * t * t
        cur.pts.push([a * p[0] + b * c1[0] + cc * c2[0] + e * q[0], a * p[1] + b * c1[1] + cc * c2[1] + e * q[1]])
      }
      p = q
    } else if (c.toUpperCase() === 'Z') {
      cur.closed = true
      const first = cur.pts[0]
      const last = cur.pts.at(-1)
      if (Math.hypot(first[0] - last[0], first[1] - last[1]) < 1e-6) cur.pts.pop()
    } else {
      throw new Error(`unsupported path command ${c}`)
    }
  }
  return subs
}

const area = pts => {
  let a = 0
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i]
    const [x2, y2] = pts[(i + 1) % pts.length]
    a += x1 * y2 - x2 * y1
  }
  return a / 2
}

function segDist(p, a, b) {
  const vx = b[0] - a[0]
  const vy = b[1] - a[1]
  const l2 = vx * vx + vy * vy || 1e-12
  let t = ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / l2
  t = Math.max(0, Math.min(1, t))
  return Math.hypot(p[0] - a[0] - t * vx, p[1] - a[1] - t * vy)
}
const distTo = (p, poly, closed) => {
  let m = Infinity
  const n = poly.length
  for (let i = 0; i < (closed ? n : n - 1); i++) m = Math.min(m, segDist(p, poly[i], poly[(i + 1) % n]))
  return m
}

// Offset a closed contour: d > 0 grows it, d < 0 shrinks it. Points that
// crossed over (closer to the original than |d|) are dropped, which trims
// the little loops a sharp tip would otherwise leave.
export function offsetClosed(pts, d) {
  const n = pts.length
  const s = Math.sign(area(pts)) // +1: clockwise on screen (y down)
  const out = []
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 1 + n) % n]
    const b = pts[(i + 1) % n]
    let tx = b[0] - a[0]
    let ty = b[1] - a[1]
    const l = Math.hypot(tx, ty) || 1
    tx /= l
    ty /= l
    // outward normal for a clockwise (y-down) contour is (-ty, tx) * -1 ... pick by orientation
    const nx = ty * s
    const ny = -tx * s
    out.push([pts[i][0] + nx * d, pts[i][1] + ny * d])
  }
  const keep = out.filter(p => distTo(p, pts, true) > Math.abs(d) - 0.15)
  // sanity: growing must grow, shrinking must shrink
  if (Math.abs(area(keep)) > Math.abs(area(pts)) !== d > 0) throw new Error('offset went the wrong way')
  return keep
}

// A ribbon of width w along an open centreline, with round caps.
export function ribbon(pts, w) {
  const h = w / 2
  const n = pts.length
  const left = []
  const right = []
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)]
    const b = pts[Math.min(n - 1, i + 1)]
    let tx = b[0] - a[0]
    let ty = b[1] - a[1]
    const l = Math.hypot(tx, ty) || 1
    tx /= l
    ty /= l
    left.push([pts[i][0] - ty * h, pts[i][1] + tx * h])
    right.push([pts[i][0] + ty * h, pts[i][1] - tx * h])
  }
  // A half circle round c from side vector `side` (length h) through `ahead`.
  const cap = (c, side, ahead, steps = 6) => {
    const res = []
    for (let k = 1; k < steps; k++) {
      const a = (Math.PI * k) / steps
      res.push([c[0] + side[0] * Math.cos(a) + ahead[0] * h * Math.sin(a), c[1] + side[1] * Math.cos(a) + ahead[1] * h * Math.sin(a)])
    }
    return res
  }
  const unit = (a, b) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
  }
  const tEnd = unit(pts[n - 2], pts[n - 1])
  const tStart = unit(pts[1], pts[0])
  const end = pts[n - 1]
  const start = pts[0]
  const endSide = [left[n - 1][0] - end[0], left[n - 1][1] - end[1]]
  const startSide = [right[0][0] - start[0], right[0][1] - start[1]]
  return [...left, ...cap(end, endSide, tEnd), ...[...right].reverse(), ...cap(start, startSide, tStart)]
}

export const rotPts = (pts, deg) => {
  const a = (deg * Math.PI) / 180
  const c = Math.cos(a)
  const s = Math.sin(a)
  return pts.map(([x, y]) => [x * c - y * s, x * s + y * c])
}
export const mirrorX = pts => pts.map(([x, y]) => [-x, y])

// Polygons -> one path string (each its own subpath).
// Each polygon is turned to the same winding first, so overlapping
// subpaths add up under nonzero instead of punching holes.
export const poly = (...polys) =>
  polys
    .map(p => (area(p) < 0 ? [...p].reverse() : p))
    .map(p => {
      // Absolute start, then relative steps between the rounded points, so
      // the rounding never drifts and the numbers stay short.
      const r = p.map(([x, y]) => [Math.round(x * 10), Math.round(y * 10)])
      const d = r.slice(1).map(([x, y], i) => `${f1((x - r[i][0]) / 10)} ${f1((y - r[i][1]) / 10)}`)
      return `M${f1(r[0][0] / 10)} ${f1(r[0][1] / 10)}l${d.join(' ')}z`
    })
    .join('')

// ---------------------------------------------------------------- curves
// The same offsets kept as cubic Béziers: a handful of control points
// instead of hundreds of polygon vertices, which the scene must re-record
// every frame it moves.

// -> [{ start, segs: [[c1, c2, p], ...], closed }]
export function parseCubic(d) {
  const toks = d.match(/[MLCZ]|-?\d*\.?\d+(?:e-?\d+)?/gi)
  const subs = []
  let cur = null
  let i = 0
  let p = [0, 0]
  const num = () => Number(toks[i++])
  while (i < toks.length) {
    const c = toks[i++]
    if (c === 'M') {
      p = [num(), num()]
      cur = { start: p, segs: [], closed: false }
      subs.push(cur)
    } else if (c === 'L') {
      const q = [num(), num()]
      cur.segs.push([lerp(p, q, 1 / 3), lerp(p, q, 2 / 3), q])
      p = q
    } else if (c === 'C') {
      const seg = [[num(), num()], [num(), num()], [num(), num()]]
      cur.segs.push(seg)
      p = seg[2]
    } else if (c.toUpperCase() === 'Z') {
      cur.closed = true
      const s = cur.start
      if (Math.hypot(p[0] - s[0], p[1] - s[1]) > 1e-6) cur.segs.push([lerp(p, s, 1 / 3), lerp(p, s, 2 / 3), s])
      p = s
    }
  }
  return subs
}
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

export const mapSub = (sub, fn) => ({ ...sub, start: fn(sub.start), segs: sub.segs.map(s => s.map(fn)) })
export const rotSub = (sub, deg) => mapSub(sub, p => rotPts([p], deg)[0])
export const mirrorSub = sub => mapSub(sub, ([x, y]) => [-x, y])

const unitDir = (a, b) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1])
  return l < 1e-9 ? null : [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
}
function lineX(p, u, q, v) {
  // intersection of p + s*u and q + t*v
  const den = u[0] * v[1] - u[1] * v[0]
  if (Math.abs(den) < 1e-6) return null
  const s = ((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]) / den
  return [p[0] + u[0] * s, p[1] + u[1] * s]
}

// Offset one cubic by d along normal side `sgn` (Tiller-Hanson).
function offsetSeg(p0, [c1, c2, p3], d, sgn) {
  const legs = [[p0, c1], [c1, c2], [c2, p3]].map(([a, b]) => unitDir(a, b))
  // a zero-length leg borrows its neighbour's direction
  if (!legs[0]) legs[0] = legs[1] || legs[2]
  if (!legs[2]) legs[2] = legs[1] || legs[0]
  if (!legs[1]) legs[1] = unitDir(p0, p3) || legs[0]
  const nrm = u => [u[1] * sgn * d, -u[0] * sgn * d]
  const sh = (p, u) => [p[0] + nrm(u)[0], p[1] + nrm(u)[1]]
  const q0 = sh(p0, legs[0])
  const q3 = sh(p3, legs[2])
  const a1 = lineX(sh(p0, legs[0]), legs[0], sh(c1, legs[1]), legs[1]) || sh(c1, legs[0])
  const a2 = lineX(sh(c2, legs[1]), legs[1], sh(p3, legs[2]), legs[2]) || sh(c2, legs[2])
  return { q0, seg: [a1, a2, q3], tin: legs[0], tout: legs[2] }
}

// Orientation of a closed curve, from points sampled along it.
const signedArea = sub => {
  const all = [sub.start]
  let p = sub.start
  for (const [c1, c2, q] of sub.segs) {
    for (let k = 1; k <= 8; k++) {
      const t = k / 8
      const u = 1 - t
      all.push([
        u * u * u * p[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * q[0],
        u * u * u * p[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * q[1],
      ])
    }
    p = q
  }
  return area(all)
}

// Offset a closed curve: d > 0 grows, d < 0 shrinks; corners are mitred.
export function offsetSub(sub, d) {
  const sgn = Math.sign(signedArea(sub))
  let p = sub.start
  const parts = sub.segs.map(seg => {
    const o = offsetSeg(p, seg, d, sgn)
    p = seg[2]
    return o
  })
  const n = parts.length
  for (let i = 0; i < n; i++) {
    const a = parts[i]
    const b = parts[(i + 1) % n]
    const gap = Math.hypot(a.seg[2][0] - b.q0[0], a.seg[2][1] - b.q0[1])
    if (gap < 1e-3) continue
    const x = lineX(a.seg[2], a.tout, b.q0, b.tin)
    // mitre, unless it would shoot far out (a needle tip grown outwards)
    const limit = (d > 0 ? 4 : 8) * Math.abs(d)
    const j = x && Math.hypot(x[0] - a.seg[2][0], x[1] - a.seg[2][1]) < limit ? x : lerp(a.seg[2], b.q0, 0.5)
    // a control point left beyond the moved joint would make a fishtail
    if ((a.seg[1][0] - j[0]) * a.tout[0] + (a.seg[1][1] - j[1]) * a.tout[1] > 0) a.seg[1] = j
    if ((b.seg[0][0] - j[0]) * b.tin[0] + (b.seg[0][1] - j[1]) * b.tin[1] < 0) b.seg[0] = j
    a.seg[2] = j
    b.q0 = j
  }
  return { start: parts[0].q0, segs: parts.map(o => o.seg), closed: true }
}

// A ribbon of width w along an open curve, with round caps.
// A ribbon built from a mirrored centreline already has the same winding as
// the unmirrored one, so merged copies add up under nonzero.
export function ribbonPath(sub, w) {
  const h = w / 2
  const side = s => {
    let p = sub.start
    return sub.segs.map(seg => {
      const o = offsetSeg(p, seg, h, s)
      p = seg[2]
      return o
    })
  }
  const L = side(1)
  const R = side(-1)
  const end = sub.segs.at(-1)[2]
  const tEnd = L.at(-1).tout
  const sweep = (from, c, ahead) => ((from[0] - c[0]) * ahead[1] - (from[1] - c[1]) * ahead[0] > 0 ? 1 : 0)
  const P = ([x, y]) => `${f1(x)} ${f1(y)}`
  let d = `M${P(L[0].q0)}`
  for (const o of L) d += `C${o.seg.map(P).join(' ')}`
  d += `A${f1(h)} ${f1(h)} 0 0 ${sweep(L.at(-1).seg[2], end, tEnd)} ${P(R.at(-1).seg[2])}`
  // right side backwards
  for (let i = R.length - 1; i >= 0; i--) {
    const o = R[i]
    d += `C${P(o.seg[1])} ${P(o.seg[0])} ${P(o.q0)}`
  }
  const tStart = [-R[0].tin[0], -R[0].tin[1]]
  d += `A${f1(h)} ${f1(h)} 0 0 ${sweep(R[0].q0, sub.start, tStart)} ${P(L[0].q0)}Z`
  return d
}

export const subPath = sub => {
  const P = ([x, y]) => `${f1(x)} ${f1(y)}`
  return `M${P(sub.start)}` + sub.segs.map(s => `C${s.map(P).join(' ')}`).join('') + (sub.closed ? 'Z' : '')
}
