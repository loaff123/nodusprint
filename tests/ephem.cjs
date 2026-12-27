// Independent comparison of directions, not azimuths alone (undefined at zenith).
const assert = require('node:assert/strict')
const astro = require('astronomy-engine')
const seed = 937601
const limitDeg = 0.05
const rad = Math.PI / 180
const melbourne = [-37.8136, 144.9631]

function* samples() {
  let state = seed
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 2 ** 32
  }
  // Noon on every civil date at fixed UTC+10, including 29 February.
  for (let d = 1; d <= 366; d++) yield [Date.UTC(2024, 0, d, 2), ...melbourne]
  for (let year = 2000; year <= 2050; year++) {
    const start = Date.UTC(year, 0)
    const duration = Date.UTC(year + 1, 0) - start
    for (let i = 0; i < 48; i++) {
      const ms = start + Math.floor((duration * (i + random())) / 48)
      yield [
        ms,
        Math.round(random() * 1500000 - 750000) / 10000,
        Math.round(random() * 3600000 - 1800000) / 10000,
      ]
    }
  }
  yield [Date.UTC(2000, 0, 1), -75, 180]
  yield [Date.UTC(2050, 11, 31, 23, 59, 59), 75, -180]
  yield [Date.UTC(2024, 2, 20, 12, 7), 0, 0]
}

function reference(ms, lat, lon) {
  const observer = new astro.Observer(lat, lon, 0)
  const date = new Date(ms)
  const eq = astro.Equator(astro.Body.Sun, date, observer, true, true)
  const hor = astro.Horizon(date, observer, eq.ra, eq.dec)
  return { az: hor.azimuth, alt: hor.altitude }
}

function enu({ az, alt }) {
  assert(Number.isFinite(az) && Number.isFinite(alt) && Math.abs(alt) <= 90)
  const h = Math.cos(alt * rad)
  return [h * Math.sin(az * rad), h * Math.cos(az * rad), Math.sin(alt * rad)]
}

function assess([ms, lat, lon], actual) {
  const expected = reference(ms, lat, lon)
  const a = enu(actual),
    b = enu(expected)
  const chord = Math.hypot(...a.map((v, i) => v - b[i]))
  const errorDeg = (2 * Math.asin(Math.min(1, chord / 2))) / rad
  return {
    utc: new Date(ms).toISOString(),
    lat,
    lon,
    expected,
    actual: { az: actual.az, alt: actual.alt },
    errorDeg,
  }
}

function check(sample) {
  assert(sample.errorDeg <= limitDeg, 'direction outside tolerance ' + JSON.stringify(sample))
}

async function main() {
  const { sunAt } = await import('../engine.mjs')
  const cases = Array.from(samples())
  const results = cases.map((args) => assess(args, sunAt(...args)))
  results.sort((a, b) => b.errorDeg - a.errorDeg)
  const [ms, lat, lon] = cases[59]
  const shifted = assess(cases[59], sunAt(ms + 60000, lat, lon))
  assert.throws(() => check(shifted), /direction outside tolerance/)
  const summary = {
    seed,
    limitDeg,
    cases: results.length,
    above5Deg: results.filter((r) => r.expected.alt >= 5).length,
    maxDeg: results[0].errorDeg,
    rmsDeg: Math.sqrt(results.reduce((s, x) => s + x.errorDeg ** 2, 0) / results.length),
    worst: results.slice(0, 3),
    shiftedOneMinute: shifted,
  }
  console.log(JSON.stringify(summary, (_, x) => (typeof x === 'number' ? +x.toFixed(8) : x)))
  results.forEach(check)
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
