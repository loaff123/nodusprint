import assert from 'node:assert/strict'
import { place, solve, verify, limits, yearSuns, sunAt, project } from '../engine.mjs'
import { examples } from '../examples.mjs'
import { dial, dateFor, zone } from '../dial.mjs'
import { writeFileSync } from 'node:fs'
const c = examples.melbourne
const big = { ...c, year: 2028, width: 1200, height: 800, start: 0, end: 23 }
const start = performance.now()
const stress = solve(big)
const ms = performance.now() - start
const memory = process.resourceUsage().maxRSS / 1024
assert.equal(stress.stats.total, 8784)
if (process.platform === 'linux') assert(memory < 384)
assert(ms < 5000)
assert(verify(stress))
const sample = solve(c)
assert.deepEqual(sample.stats, {
  total: 3285,
  below: 55,
  oblique: 308,
  outside: 563,
  fragile: 179,
  covered: 2180,
})
assert.deepEqual(sample.pin, { x: 145, y: 10, count: 2180 })
assert.equal(sample.nominal.count, 2162)
assert.equal(sample.center.count, 1634)
assert.equal(dateFor(2028, 60), '2028-02-29')
assert.equal(zone(-210), 'UTC−03:30')
for (const offset of [-720, 330, 840]) {
  const [first] = yearSuns({ ...big, offset })
  assert.deepEqual(first, { day: 1, hour: 0, ...sunAt(Date.UTC(2028, 0, 1, 0, -offset), c.lat, c.lon) })
}
const p = project({ ...c, bearing: 0, tolerance: 15 }, { az: 45, alt: 45 })
assert(Math.abs(p.dx - 48) < 1e-9 && Math.abs(p.dy - 48 * Math.SQRT2) < 1e-9)
assert(Math.abs(p.bottom - 96) < 1e-9)
assert.equal(project(c, { az: 100, alt: 8 }), null)
for (const input of Object.values(examples)) {
  const d = solve(input)
  assert(verify(JSON.parse(JSON.stringify(d))))
  const { stats: s } = d
  assert.equal(s.total, s.covered + s.below + s.oblique + s.outside + s.fragile)
  for (const [idx, m] of d.marks.entries()) {
    const n = input.end - input.start + 1
    assert.equal(m.day, 1 + Math.floor(idx / n))
    assert.equal(m.hour, input.start + (idx % n))
    if (m.status !== 'covered') continue
    const [l, t, r, b] = m.bounds
    assert(l <= m.x && m.x <= r && t <= m.y && m.y <= b)
    assert(
      l >= input.margin &&
        t >= input.margin &&
        r <= input.width - input.margin &&
        b <= input.height - input.margin,
    )
  }
  assert(dial(d).svg.includes('id="scale"'))
}
const edge = { width: 120, height: 90, margin: 10, depth: 8, tolerance: 0, bearing: 0 }
const altitude = (Math.atan2(70, 8) * 180) / Math.PI
assert.equal(place(edge, [{ az: 0, alt: altitude }]).count, 1)
assert.equal(place(edge, [{ az: 0, alt: altitude + 1e-7 }]).count, 0)
assert.equal(
  dial(solve({ ...examples.paris, start: 0, end: 23, depth: 5, margin: 10, width: 120, height: 90 }))
    .nearPin,
  489,
)
assert.equal(dial(sample).nearPin, 0)
let rejected = 0
for (const [key, [lo, hi]] of Object.entries(limits)) {
  for (const value of [lo - 1, hi + 1, NaN, null, String(lo)]) {
    assert.throws(() => solve({ ...c, [key]: value }))
    rejected++
  }
}
for (const bad of [
  null,
  {},
  { ...c, year: 2024.2 },
  { ...c, offset: 330.5 },
  { ...c, start: 20 },
  { ...c, extra: 0 },
]) {
  assert.throws(() => solve(bad))
  rejected++
}
for (const corrupt of [
  (d) => d.pin.y++,
  (d) => d.stats.total--,
  (d) => d.input.lon++,
  (d) => d.nominal.count++,
  (d) => d.marks.pop(),
  (d) => d.marks[0].az++,
  (d) => d.marks.find((m) => m.bounds).bounds[0]++,
  (d) => d.marks.reverse(),
  (d) => (d.extra = true),
  (d) => delete d.center,
]) {
  const clone = structuredClone(sample)
  corrupt(clone)
  assert.throws(() => verify(clone), /report/)
  rejected++
}
const log = {
  node: process.version,
  platform: process.platform,
  stress: stress.stats,
  elapsedMs: ms,
  peakMiB: memory,
  rejected,
}
console.log(log)
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(log, null, 2) + '\n')
