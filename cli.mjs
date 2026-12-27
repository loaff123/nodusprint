import { statSync, readFileSync } from 'node:fs'
import { examples } from './examples.mjs'
import { solve, verify } from './engine.mjs'
import { dial, zone } from './dial.mjs'
const help =
  'node cli.mjs [--demo|--json|--svg] [melbourne|paris|delhi|input.json] or node cli.mjs --verify report.json'
function read(path, limit) {
  const s = statSync(path)
  if (!s.isFile() || s.size > limit) throw Error('file type or size')
  return JSON.parse(new TextDecoder('utf8', { fatal: true }).decode(readFileSync(path)))
}
function run([action = '--demo', path, ...extra]) {
  if (extra.length) throw Error(help)
  if (action === '--help') return console.log(help)
  if (action === '--verify' && path) {
    verify(read(path, 6000000))
    return console.log('Verified schedule, coverage and pin.')
  }
  if (!['--demo', '--json', '--svg'].includes(action)) throw Error(help)
  path ??= 'melbourne'
  const d = solve(Object.hasOwn(examples, path) ? examples[path] : read(path, 30000))
  if (action === '--json') return console.log(JSON.stringify(d))
  const { input: c, pin, stats, center, nominal } = d
  if (action === '--svg' && !pin.count) throw Error('No covered shadows')
  const { svg, labels, nearPin } = dial(d)
  if (nearPin)
    console.error('Possible mount obstruction within 3 mm of pin: ' + nearPin + ' nominal points')
  if (action === '--svg') return console.log(svg)
  console.log(
    c.year +
      ' ' +
      zone(c.offset) +
      ' | ' +
      c.width +
      ' x ' +
      c.height +
      ' mm | ' +
      c.bearing +
      '° ± ' +
      c.tolerance +
      '°',
  )
  console.log(
    pin.count
      ? 'Pin from top left (mm) ' + pin.x + ', ' + pin.y + ' | depth ' + c.depth
      : 'No covered shadows',
  )
  console.log(
    'Covered ' +
      pin.count +
      '/' +
      stats.total +
      ' | center ' +
      center.count +
      ' | zero-tolerance design ' +
      nominal.count,
  )
  console.log('Hours labeled ' + labels.join(', '))
}
try {
  run(process.argv.slice(2))
} catch (e) {
  console.error(e instanceof SyntaxError ? 'Invalid JSON' : e.code || e.message)
  process.exitCode = 1
}
