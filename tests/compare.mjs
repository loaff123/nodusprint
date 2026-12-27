import assert from 'node:assert/strict'
import { place, yearSuns, score } from '../engine.mjs'
import { examples } from '../examples.mjs'
import { center, nominal } from './baseline.mjs'
const seed = 127398
let state = seed
function int(a, b) {
  state = (Math.imul(1664525, state) + 1013904223) >>> 0
  return a + Math.floor((state / 4294967296) * (1 + b - a))
}
const cases = [...Object.values(examples), { ...examples.paris, bearing: 0, start: 12, end: 12 }]
for (let i = 0; i < 196; i++) {
  const lon = int(-165, 165)
  cases.push({
    lat: int(-75, 75),
    lon,
    offset: 60 * Math.round(lon / 15),
    year: int(2000, 2050),
    start: int(5, 10),
    end: int(14, 20),
    width: int(120, 510),
    height: int(90, 330),
    margin: int(10, 25),
    depth: int(8, 130),
    tolerance: int(0, 20),
    bearing: int(0, 359),
  })
}
const summary = {
  seed,
  cases: cases.length,
  total: 0,
  robust: 0,
  center: 0,
  nominal: 0,
  beatsCenter: 0,
  beatsNominal: 0,
  empty: 0,
}
const records = cases.map((input) => {
  const suns = yearSuns(input)
  const pin = place(input, suns),
    a = center(input),
    b = nominal(input, suns, place)
  const robust = score(input, suns, pin),
    c = score(input, suns, a),
    n = score(input, suns, b)
  assert.equal(robust, pin.count)
  assert(robust >= Math.max(c, n) && robust <= b.count)
  if (!input.tolerance) assert.deepEqual(pin, b)
  summary.total += suns.length
  summary.robust += robust
  summary.center += c
  summary.nominal += n
  summary.beatsCenter += Number(robust > c)
  summary.beatsNominal += Number(robust > n)
  summary.empty += Number(!robust)
  return {
    input,
    pin,
    center: { ...a, count: c },
    nominal: { x: b.x, y: b.y, ideal: b.count, count: n },
    gain: robust - n,
  }
})
console.log(
  JSON.stringify(
    {
      summary,
      examples: records.slice(0, 4),
      tie: records.find((r) => r.pin.count && r.input.tolerance && !r.gain),
      largestGain: records.reduce((a, b) => (a.gain >= b.gain ? a : b)),
    },
    null,
    2,
  ),
)
