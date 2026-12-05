// The crimson flower (dark mode), in a box of radius ~100 around 0 0.
//
// Read from the reference: four flame-shaped petals in a pinwheel, each an
// onion dome with a thin spire tip, separated by narrow V gaps at ~0.42 R;
// a thin dark-maroon contour, a raised bright-red rim and a recessed face
// that glows brightest by the centre and darkens toward the tips; a warm
// silver ornament of needle spikes aimed at the tips, each rising out of an
// onion-dome loop that holds a slim grey leaf, around a small light ring.

import { four } from './frost.mjs'
import { f1, mirrorSub, offsetSub, parseCubic, ribbonPath, rotPts, rotSub, subPath } from './geom.mjs'

// Petal pointing up, clockwise from its base.
export const PETAL =
  'M0 -4' +
  'C20 -9 37 -28 37 -54' + // right flank out to the bulb
  'C37 -71 27 -83 13 -89' + // over the shoulder
  'C5 -93 -1 -101 -5 -112' + // spire up to the tip
  'C-8 -102 -15 -95 -25 -88' + // concave neck under the tip
  'C-38 -80 -44 -62 -40 -44' + // left bulb
  'C-35 -26 -16 -8 0 -4Z'

// Onion-dome loop round each spike's base (one side; mirrored).
const LOOP = 'M3.5 -5C20 -8 23 -25 16 -34C11 -39 5 -40 1.2 -47'
const LEAF = 'M0 -8.5C4.4 -13 4.8 -22 0 -29C-4.8 -22 -4.4 -13 0 -8.5Z'
// A thin stem inside the loop, widest where the loop closes, then a needle.
const SPIKE = 'M0 -28C1.4 -34 1.8 -42 3 -47C2.5 -55 1.2 -62 0 -70C-1.2 -62 -2.5 -55 -3 -47C-1.8 -42 -1.4 -34 0 -28Z'

const DRIP =
  'M-19 76C-16 96 -13 112 -13 128C-14 135 -17 139 -17 144C-17 151 -7 151 -7 144C-7 139 -9 135 -9 128C-8 110 -5 94 -2 84Z' +
  'M1 88C3 96 4 103 4 108C3 112 1 114 1 117C1 122 8 122 8 117C8 114 6 112 6 108C6 101 8 95 11 89Z'

export const CRIMSON_COLORS = {
  outline: '#4a070b',
  rimLine: '#4a0c09',
  silverDark: '#5a2a28',
  silverMid: '#c2b3b0',
  silver: '#f6eeeb',
  leaf: '#ab9c99',
}

const FACE_STOPS = [
  [0, '#e83a2a'], [0.32, '#dc3529'], [0.45, '#bf2d22'], [0.58, '#a5251c'], [0.71, '#861b14'], [0.85, '#6b1611'], [1, '#55110e'],
]
const RIM_STOPS = [[0, '#ea3a2c'], [0.6, '#cc3830'], [0.85, '#a32a20'], [1, '#8a2119']]

// Mix hex a toward hex b by t.
function mix(a, b, t) {
  const h = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16))
  const [p, q] = [h(a), h(b)]
  return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join('')
}
const radial = (id, stops) =>
  `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="112">${stops.map(([o, col]) => `<stop offset="${o}" stop-color="${col}"/>`).join('')}</radialGradient>`

// Everything is a plain fill: the outline, the raised rim and the crease
// inside it are offsets of the petal; the silver bands are ribbons along
// their centrelines, and each silver part of all four arms is one path.
export function crimsonSymbol(id = 'crimson', c = CRIMSON_COLORS) {
  const [petal] = parseCubic(PETAL)
  const [P0, P1, P2, P3] = [0.55, -0.55, -3.5, -4.7].map(d => subPath(offsetSub(petal, d)))

  const AXES = [0, 90, 180, 270]
  const [loop] = parseCubic(LOOP)
  const band = w => AXES.flatMap(deg => [ribbonPath(rotSub(loop, deg), w), ribbonPath(rotSub(mirrorSub(loop), deg), w)]).join('')
  const [leaf] = parseCubic(LEAF)
  const leafAt = d => AXES.map(deg => subPath(rotSub(d ? offsetSub(leaf, d) : leaf, deg))).join('')
  const [spike] = parseCubic(SPIKE)
  const spikes = AXES.map(deg => subPath(rotSub(spike, deg))).join('')
  const spikeEdge = AXES.map(deg => subPath(rotSub(offsetSub(spike, 0.45), deg))).join('')
  const shine = AXES.map(deg => rotPts([[0.4, -46], [0.1, -64]], deg))
    .map(([a, b]) => `M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}`)
    .join('')
  const leafCore = leafAt(-2.1)
  const allPetals = d => AXES.map(deg => subPath(rotSub(offsetSub(petal, d), deg))).join('')

  return `${radial(`${id}-face`, FACE_STOPS)}
${radial(`${id}-crease`, FACE_STOPS.map(([o, col]) => [o, mix(col, c.rimLine, 0.55)]))}
${radial(`${id}-rim`, RIM_STOPS)}
<radialGradient id="${id}-sv" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="70"><stop offset="0.35" stop-color="#fff6f3"/><stop offset="0.75" stop-color="#ddd0cd"/><stop offset="1" stop-color="#9a8684"/></radialGradient>
<clipPath id="${id}-half"><rect x="-120" y="-120" width="120" height="240"/></clipPath>
<g id="${id}-petal"><path d="${P0}" fill="${c.outline}"/><path d="${P1}" fill="url(#${id}-rim)"/><path d="${P2}" fill="url(#${id}-crease)"/><path d="${P3}" fill="url(#${id}-face)"/></g>
<!-- each petal covers its counter-clockwise neighbour, the top one too, so a quarter turn looks the same -->
<symbol id="${id}-petals" viewBox="-106 -106 212 212" overflow="visible">
${[0, 90, 180, 270].map(a => `<use href="#${id}-petal" transform="rotate(${a})"/>`).join('')}<use href="#${id}-petal" clip-path="url(#${id}-half)"/>
</symbol>
<symbol id="${id}-orn" viewBox="-106 -106 212 212" overflow="visible">
<g transform="rotate(-5)">
<circle r="8" fill="${c.silver}"/>
<path d="${band(6.6)}" fill="${c.silverDark}"/><path d="${band(5.8)}" fill="${c.silverMid}"/><path d="${band(2.8)}" fill="${c.silver}"/>
<path d="${leafAt(2.1)}" fill="${c.silverDark}"/><path d="${leafAt(1.2)}" fill="${c.silver}"/><path d="${leafAt(-1.2)}" fill="${c.silverDark}"/><path d="${leafCore}" fill="${c.leaf}"/>
<path d="${spikeEdge}" fill="${c.silverDark}"/><path d="${spikes}" fill="url(#${id}-sv)"/>
<path d="${shine}" stroke="#ffffff" stroke-width="0.5" stroke-linecap="round"/>
<circle r="3" fill="#8a7e7c"/><circle r="2.55" fill="#e6dbd9"/><circle r="1.5" fill="#c9bdbb"/>
</g>
</symbol>
<symbol id="${id}" viewBox="-106 -106 212 212" overflow="visible">
<use href="#${id}-petals" x="-106" y="-106" width="212" height="212"/><use href="#${id}-orn" x="-106" y="-106" width="212" height="212"/>
</symbol>
<!-- lite: for small far flowers, each layer of all four petals is one path, and the ornament is one band, the spikes and the hub -->
<symbol id="${id}-lite" viewBox="-106 -106 212 212" overflow="visible">
<path d="${allPetals(0.55)}" fill="${c.outline}"/><path d="${allPetals(-0.55)}" fill="url(#${id}-rim)"/><path d="${allPetals(-4.2)}" fill="url(#${id}-face)"/>
<g transform="rotate(-5)"><path d="${band(5.2)}" fill="${c.silverMid}"/><path d="${spikes}" fill="${c.silver}"/><circle r="7" fill="${c.silver}"/></g>
</symbol>
<linearGradient id="${id}-dr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b1611"/><stop offset="1" stop-color="#b52a20"/></linearGradient>
<symbol id="drip" viewBox="-106 -106 212 212" overflow="visible">
<path d="${DRIP}" fill="url(#${id}-dr)" stroke="${c.outline}" stroke-width="1.4" stroke-linejoin="round"/>
</symbol>`
}

export const crimsonDefs = crimsonSymbol()
