// ENU solar direction, approximate apparent Sun, no atmospheric bending.
const rad = Math.PI / 180
const sin = (x) => Math.sin(rad * x),
  cos = (x) => Math.cos(rad * x),
  tan = (x) => Math.tan(rad * x)
const wrap = (x) => ((x % 360) + 360) % 360
export function sunAt(ms, lat, lon) {
  const t = (ms / 86400000 - 10957.5) / 36525
  const L = wrap(280.46646 + t * (36000.76983 + 0.0003032 * t))
  const M = 357.52911 + t * (35999.05029 - 0.0001537 * t)
  const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t)
  const C =
    (1.914602 - t * (0.004817 + 0.000014 * t)) * sin(M) +
    (0.019993 - 0.000101 * t) * sin(2 * M) +
    0.000289 * sin(3 * M)
  const node = 125.04 - 1934.136 * t
  const lambda = L + C - 0.00569 - 0.00478 * sin(node)
  const eps =
    23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - 0.001813 * t))) / 60) / 60 + 0.00256 * cos(node)
  const decl = Math.asin(sin(eps) * sin(lambda)) / rad
  const y = tan(eps / 2) ** 2
  const eq =
    (y * sin(2 * L) -
      2 * e * sin(M) +
      4 * e * y * sin(M) * cos(2 * L) -
      0.5 * y * y * sin(4 * L) -
      1.25 * e * e * sin(2 * M)) /
    rad
  const H = (ms % 86400000) / 240000 + lon + eq - 180
  const east = -cos(decl) * sin(H)
  const north = cos(lat) * sin(decl) - sin(lat) * cos(decl) * cos(H)
  const up = sin(lat) * sin(decl) + cos(lat) * cos(decl) * cos(H)
  return { az: wrap(Math.atan2(east, north) / rad), alt: Math.atan2(up, Math.hypot(north, east)) / rad }
}
// Outward normal clockwise from north. Viewer looks toward the wall.
export function project(c, { az, alt }) {
  const theta = wrap(az - c.bearing + 180) - 180
  const reach = Math.abs(theta) + c.tolerance
  if (alt < 5 || reach >= 90 || cos(alt) * cos(reach) < 0.1) return null
  const z = c.depth,
    v = z * tan(alt)
  return {
    dx: z * tan(theta),
    dy: v / cos(theta),
    left: z * tan(theta - c.tolerance),
    right: z * tan(theta + c.tolerance),
    top: v / cos(Math.max(0, Math.abs(theta) - c.tolerance)),
    bottom: v / cos(reach),
  }
}
// Accept a 1e-9 mm edge slack for floating-point roundoff.
const edgeSlack = 1e-9
function box(c, p) {
  if (!p) return null
  const m = c.margin
  const l = Math.max(m, Math.ceil(m - p.left - edgeSlack)),
    r = Math.min(c.width - m, Math.floor(c.width - m - p.right + edgeSlack))
  const t = Math.max(m, Math.ceil(m - p.top - edgeSlack)),
    b = Math.min(c.height - m, Math.floor(c.height - m - p.bottom + edgeSlack))
  return l <= r && t <= b ? { l, r, t, b } : null
}
function inside(q, { x, y }) {
  return !!q && q.l <= x && x <= q.r && q.t <= y && y <= q.b
}
export function place(c, suns) {
  const stride = c.width + 2,
    m = c.margin
  const grid = new Int32Array(stride * (c.height + 2))
  for (const s of suns) {
    const q = box(c, project(c, s))
    if (!q) continue
    const { l, r, t, b } = q
    grid[t * stride + l]++
    grid[t * stride + r + 1]--
    grid[(b + 1) * stride + l]--
    grid[(b + 1) * stride + r + 1]++
  }
  let best = { count: -1 },
    distance = Infinity
  for (let y = m; y <= c.height - m; y++) {
    let row = 0
    for (let x = m; x <= c.width - m; x++) {
      const i = y * stride + x
      row += grid[i]
      const count = (grid[i] = row + (y === 0 ? 0 : grid[i - stride]))
      if (count < best.count) continue
      const d = (2 * x - c.width) ** 2 + (2 * y - c.height) ** 2
      if (count > best.count || d < distance) {
        best = { x, y, count }
        distance = d
      }
    }
  }
  return best
}
export const limits = {
  lat: [-75, 75],
  lon: [-180, 180],
  year: [2000, 2050],
  offset: [-720, 840],
  bearing: [0, 360],
  tolerance: [0, 20],
  start: [0, 23],
  end: [0, 23],
  width: [120, 1200],
  height: [90, 800],
  margin: [10, 40],
  depth: [5, 200],
}
function validate(c) {
  if (!c || Object.keys(c).length !== Object.keys(limits).length) throw Error('schema')
  for (const [key, [lo, hi]] of Object.entries(limits)) {
    const n = c[key]
    if (
      !Number.isFinite(n) ||
      n < lo ||
      n > hi ||
      (!['lat', 'lon', 'bearing', 'tolerance'].includes(key) && !Number.isInteger(n))
    )
      throw Error(key)
  }
  if (c.end < c.start) throw Error('hours')
}
export function yearSuns(c) {
  validate(c)
  const start = Date.UTC(c.year, 0, 1),
    end = Date.UTC(c.year + 1, 0, 1)
  const list = []
  for (let ms = start; ms < end; ms += 86400000) {
    const day = 1 + (ms - start) / 86400000
    for (let hour = c.start; hour <= c.end; hour++) {
      const utc = ms + (hour * 60 - c.offset) * 60000
      list.push({ day, hour, ...sunAt(utc, c.lat, c.lon) })
    }
  }
  return list
}
export function score(c, suns, pin) {
  return suns.reduce((n, s) => n + Number(inside(box(c, project(c, s)), pin)), 0)
}
const rounded = (v) => Number(v.toFixed(6))
export function solve(input) {
  const suns = yearSuns(input)
  const pin = place(input, suns)
  const exact = { ...input, tolerance: 0 }
  const middle = { x: Math.floor(input.width / 2), y: Math.floor(input.height / 2) }
  const nominal = place(exact, suns)
  const stats = { total: suns.length, below: 0, oblique: 0, outside: 0, fragile: 0, covered: 0 }
  const marks = suns.map((s) => {
    const { day, hour, az, alt } = s
    const row = { day, hour, az: rounded(az), alt: rounded(alt) }
    const p = project(input, s)
    const nominalPoint = project(exact, s)
    const status =
      alt < 5
        ? 'below'
        : !nominalPoint
          ? 'oblique'
          : !inside(box(exact, nominalPoint), pin)
            ? 'outside'
            : !inside(box(input, p), pin)
              ? 'fragile'
              : 'covered'
    stats[status]++
    if (status === 'covered' || status === 'fragile') {
      row.x = rounded(pin.x + nominalPoint.dx)
      row.y = rounded(pin.y + nominalPoint.dy)
      if (p) row.bounds = [pin.x + p.left, pin.y + p.top, pin.x + p.right, pin.y + p.bottom].map(rounded)
    }
    return { ...row, status }
  })
  if (stats.covered !== pin.count) throw Error('inconsistent')
  return {
    format: 'nodusprint/1',
    input: structuredClone(input),
    pin,
    stats,
    center: { ...middle, count: score(input, suns, middle) },
    nominal: { x: nominal.x, y: nominal.y, ideal: nominal.count, count: score(input, suns, nominal) },
    marks,
  }
}
export function verify(report) {
  if (report?.format !== 'nodusprint/1') throw Error('report')
  function equal(a, b) {
    if (!a || typeof a !== 'object') return a === b
    return (
      b &&
      typeof b === 'object' &&
      Array.isArray(a) === Array.isArray(b) &&
      Object.keys(a).length === Object.keys(b).length &&
      Object.keys(a).every((k) => Object.hasOwn(b, k) && equal(a[k], b[k]))
    )
  }
  if (!equal(solve(report.input), report)) throw Error('report')
  return true
}
