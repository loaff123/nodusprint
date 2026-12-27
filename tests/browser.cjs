const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')
const { execFileSync } = require('node:child_process')
const { chromium } = require('playwright')

const here = path.resolve(__dirname, '..')
const root = process.env.STATIC_ROOT || here
const capture = process.env.CAPTURE
const prefix = '/nodusprint/'
const files = new Set([
  'index.html',
  'style.css',
  'app.mjs',
  'engine.mjs',
  'dial.mjs',
  'examples.mjs',
  '.nojekyll',
  'LICENSE',
  'NOTICE.md',
])
const mime = {
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
}
const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://127.0.0.1').pathname
  const file = pathname.slice(prefix.length) || 'index.html'
  if (req.method !== 'GET' || !pathname.startsWith(prefix) || !files.has(file))
    return res.writeHead(404).end()
  fs.readFile(path.join(root, file), (err, buf) => {
    if (err) return res.writeHead(404).end()
    res.setHeader('Content-Type', (mime[path.extname(file)] || 'text/plain') + '; charset=utf-8')
    res.end(buf)
  })
})

async function exercise(browser, url, width, model, cli) {
  const mobile = width < 500
  const page = await browser.newPage({
    viewport: { width, height: mobile ? 844 : 940 },
    isMobile: mobile,
    hasTouch: mobile,
  })
  page.setDefaultTimeout(20000)
  const get = (id) => page.locator('#' + id)
  const click = (el) => (mobile ? el.tap() : el.click())
  const save = (name, bytes) => {
    if (capture) fs.writeFileSync(path.join(capture, width + '-' + name), bytes)
  }
  const errors = [],
    issues = [],
    requests = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('requestfailed', (r) => errors.push([r.url(), r.failure()?.errorText]))
  page.on('response', (r) => {
    if (!r.ok() && r.status() !== 304) errors.push([r.status(), r.url()])
  })
  page.on('request', (r) => requests.push([r.method(), r.url()]))
  async function checkView(label) {
    assert.deepEqual(
      await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth <= innerWidth]),
      [width, true],
      label + ' viewport or overflow',
    )
    const violations = await page.evaluate(async () => {
      const report = await window.axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
      })
      return report.violations.map((v) => [v.id, v.nodes.map((n) => [n.target, n.failureSummary])])
    })
    if (violations.length) issues.push({ label, violations })
    if (capture) save(label + '.png', await page.screenshot({ fullPage: true, animations: 'disabled' }))
  }
  const ready = () =>
    page.waitForFunction(() => document.querySelector('#status')?.dataset.ready === 'true')
  async function stale() {
    for (const id of ['json', 'svg']) {
      assert(await get(id).isDisabled(), 'stale ' + id + ' download available')
    }
  }
  async function download(label, id) {
    // Allow repeated user-initiated downloads within Chromium's burst limits.
    await new Promise((resolve) => setTimeout(resolve, 200))
    const pending = page.waitForEvent('download')
    await click(get(id))
    const file = await pending
    assert(
      file
        .suggestedFilename()
        .toLowerCase()
        .endsWith('.' + id),
    )
    const bytes = fs.readFileSync(await file.path())
    save(label + '.' + id, bytes)
    return bytes.toString('utf8')
  }
  async function verify(label) {
    await ready()
    assert(await page.locator('svg#canvas, #canvas svg').first().isVisible())
    const report = JSON.parse(await download(label, 'json'))
    const { input } = report
    // Compare the serialized model so -0 is treated consistently in JSON.
    const expected = JSON.parse(JSON.stringify(model.solve(input)))
    assert.deepEqual(report, expected, label + ' browser download vs Node')
    if (label === 'demo') assert.deepEqual(report, cli, 'default case vs CLI')
    const svg = await download(label, 'svg')
    const meta = await page.evaluate((source) => {
      const doc = new DOMParser().parseFromString(source, 'image/svg+xml')
      const root = doc.documentElement
      function mm(attr) {
        const raw = root.getAttribute(attr) || ''
        return /^\d+(?:\.\d+)?mm$/.test(raw) ? parseFloat(raw) : null
      }
      return {
        name: root.localName,
        namespace: root.namespaceURI,
        width: mm('width'),
        height: mm('height'),
        pins: doc.querySelectorAll('#pin').length,
        scales: doc.querySelectorAll('#scale').length,
        unsafe: !!doc.querySelector('parsererror,script,foreignObject,image'),
        invalidNumber: /\b(?:NaN|Infinity|undefined)\b/.test(source),
      }
    }, svg)
    assert.deepEqual(
      meta,
      {
        name: 'svg',
        namespace: 'http://www.w3.org/2000/svg',
        width: input.width,
        height: input.height,
        pins: 1,
        scales: 1,
        unsafe: false,
        invalidNumber: false,
      },
      label + ' standalone SVG',
    )
    return input
  }
  async function reject(id, value, name) {
    await get(id).fill(value)
    await stale()
    await click(get('solve'))
    await get('error').waitFor({ state: 'visible' })
    assert.equal(await get('error').getAttribute('role'), 'alert')
    assert((await get('error').innerText()).trim())
    await stale()
    await checkView(name)
    await click(get('reset'))
    await ready()
    assert(await get('error').isHidden())
    assert.equal(await get('example').inputValue(), 'melbourne')
  }
  try {
    await page.goto(url)
    await ready()
    assert.equal(await get('example').inputValue(), 'melbourne')
    assert.match(await page.locator('html').getAttribute('lang'), /^en/)
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })
    await checkView('demo')
    const demo = await verify('demo')
    const day = get('day')
    assert.equal(await day.getAttribute('type'), 'range')
    await day.press('Home')
    assert.equal(await day.inputValue(), '1')
    const start = (await get('date').textContent()).trim()
    assert(start)
    await day.press('End')
    assert(Number(await day.inputValue()) >= 365)
    await page.waitForFunction(
      (first) => document.querySelector('#date').textContent.trim() !== first,
      start,
    )
    await day.fill('172')
    assert.equal(await day.inputValue(), '172')
    assert.equal(await page.locator('#overlay circle').count(), 8)
    await get('hour').selectOption('12')
    assert.equal(await page.locator('#overlay circle').count(), 1)
    assert.match(await get('readout').innerText(), /Envelope X/)
    await checkView('focus')
    await get('hour').selectOption('-1')
    if (mobile) await click(get('lang'))
    else await get('lang').press('Enter')
    assert.equal(await page.locator('html').getAttribute('lang'), 'zh-CN')
    assert.match(await page.locator('body').innerText(), /[一-鿿]{4}/)
    await checkView('zh')
    for (const name of ['paris', 'delhi']) {
      await get('example').selectOption(name)
      const preset = await verify(name)
      assert.notDeepEqual(preset, demo)
      await checkView(name)
    }
    await get('bearing').fill('35')
    await stale()
    await get('tolerance').fill('6')
    await stale()
    await click(get('solve'))
    const custom = await verify('custom')
    assert.equal(custom.bearing, 35)
    assert.equal(custom.tolerance, 6)
    await checkView('custom')
    await reject('bearing', '400', 'invalid')
    await reject('tolerance', '45', 'tolerance')
    await get('example').selectOption('paris')
    for (const id of ['start', 'end']) await get(id).fill('12')
    await get('bearing').fill('0')
    await click(get('solve'))
    await ready()
    assert(await get('svg').isDisabled())
    assert(await get('json').isEnabled())
    assert.match(await get('count').innerText(), /^0 \/ 366$/)
    await checkView('empty')
    await get('example').selectOption('melbourne')
    await get('example').selectOption('paris')
    for (const [id, n] of Object.entries({ start: 0, end: 23, depth: 5, width: 120, height: 90 }))
      await get(id).fill(String(n))
    await click(get('solve'))
    await ready()
    assert.match(await get('clearance').innerText(), /^489 /)
    await checkView('short')
    await page.reload()
    await ready()
    assert.equal(await get('example').inputValue(), 'melbourne')
    assert(await get('error').isHidden())
    assert(
      requests.every(([method, u]) => {
        if (method !== 'GET' || !u.startsWith(url)) return false
        const resource = new URL(u).pathname.slice(prefix.length)
        return resource === '' || files.has(resource)
      }),
    )
    assert.deepEqual(errors, [])
    assert.deepEqual(issues, [])
  } finally {
    console.log(JSON.stringify({ width, requests: requests.length, errors, issues }))
    await page.close()
  }
}

async function main() {
  const model = await import('../engine.mjs')
  const cli = JSON.parse(
    execFileSync(process.execPath, ['cli.mjs', '--json'], {
      cwd: here,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    }),
  )
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' })
  try {
    let url = process.argv[2]
    if (!url) {
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
      url = 'http://127.0.0.1:' + server.address().port + prefix
    }
    assert.equal(new URL(url).pathname, prefix)
    if (capture) fs.mkdirSync(capture, { recursive: true })
    for (const width of [1280, 390]) await exercise(browser, url, width, model, cli)
  } finally {
    await browser.close()
    if (server.listening) server.close()
  }
}

main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
