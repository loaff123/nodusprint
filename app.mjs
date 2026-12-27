import { examples } from './examples.mjs'
import { solve, limits } from './engine.mjs'
import { dial, zone, dateFor } from './dial.mjs'
const $ = (id) => document.getElementById(id)
const names = {
  lat: ['Latitude ° N', '纬度 ° 北为正'],
  lon: ['Longitude ° E', '经度 ° 东为正'],
  year: ['Year', '年份'],
  offset: ['UTC offset (min)', 'UTC 时差（分）'],
  bearing: ['Wall bearing °', '墙向 °'],
  tolerance: ['Uncertainty ±°', '墙向容差 ±°'],
  width: ['Width', '宽度'],
  height: ['Height', '高度'],
  depth: ['Pin length', '针长'],
  margin: ['Edge inset', '边距'],
  start: ['First hour', '起始时'],
  end: ['Last hour', '结束时'],
}
let zh = false,
  report,
  print,
  error
const t = (en, cn) => (zh ? cn : en)
const time = (h) => String(h).padStart(2, '0') + ':00'
for (const [group, keys] of Object.entries({
  location: ['lat', 'lon', 'year', 'offset', 'bearing', 'tolerance'],
  panel: ['width', 'height', 'depth', 'margin'],
  hours: ['start', 'end'],
})) {
  for (const id of keys) {
    const label = document.createElement('label'),
      [lo, hi] = limits[id]
    label.innerHTML =
      '<span data-z="' +
      names[id][1] +
      '">' +
      names[id][0] +
      '</span><input id="' +
      id +
      '" type="number" min="' +
      lo +
      '" max="' +
      hi +
      '" step="' +
      (['lat', 'lon', 'bearing', 'tolerance'].includes(id) ? 'any' : '1') +
      '">'
    $(group).append(label)
    $(id).oninput = () => {
      report = print = error = null
      $('example').value = 'custom'
      render()
    }
  }
}
function language() {
  document.documentElement.lang = t('en', 'zh-CN')
  $('lang').textContent = t('简体中文', 'English')
  for (const el of document.querySelectorAll('[data-z]')) {
    el.dataset.en ??= el.textContent
    el.textContent = t(el.dataset.en, el.dataset.z)
  }
  render()
}
function inspect() {
  if (!report) return
  const day = Number($('day').value),
    focus = Number($('hour').value)
  const date = dateFor(report.input.year, day)
  $('date').textContent = date
  $('day').setAttribute('aria-valuetext', date)
  for (const g of document.querySelectorAll('#canvas g[data-hour]'))
    g.setAttribute('opacity', focus < 0 || +g.dataset.hour === focus ? '1' : '0.13')
  const out = $('readout')
  const list = report.marks.filter((m) => m.day === day && (focus < 0 || m.hour === focus))
  const reasons = {
    below: t('Sun below 5°', '太阳低于 5°'),
    oblique: t('Behind / grazing', '背面或掠射'),
    outside: t('Outside inset', '超出安全区'),
    fragile: t('At risk', '容差内可能越界'),
  }
  out.replaceChildren()
  const header = document.createElement('p')
  header.textContent = t('Tip from top left · right, down (mm)', '针影距左上角 · 向右、向下（毫米）')
  out.append(header)
  const overlay = []
  for (const p of list) {
    const cell = document.createElement('div'),
      mark = document.createElement('b')
    mark.textContent = time(p.hour)
    cell.append(
      mark,
      p.status === 'covered' ? p.x.toFixed(1) + ', ' + p.y.toFixed(1) : reasons[p.status],
    )
    out.append(cell)
    if (p.status !== 'covered') continue
    const [l, u, r, b] = p.bounds
    overlay.push(
      '<rect x="' +
        l +
        '" y="' +
        u +
        '" width="' +
        (r - l) +
        '" height="' +
        (b - u) +
        '" fill="#d86820" fill-opacity=".18" stroke="#a33010" stroke-width=".24"/><circle cx="' +
        p.x +
        '" cy="' +
        p.y +
        '" r="1.55" fill="#f48725" stroke="#602509" stroke-width=".45"/>',
    )
    if (focus >= 0) {
      const span = document.createElement('div')
      span.textContent =
        t('Envelope ', '误差外包范围 ') +
        'X ' +
        l.toFixed(1) +
        '–' +
        r.toFixed(1) +
        '  Y ' +
        u.toFixed(1) +
        '–' +
        b.toFixed(1) +
        ' mm'
      out.append(span)
    }
  }
  $('overlay').innerHTML = overlay.join('')
}
function render() {
  const ok = !!report
  $('result').hidden = !$('canvas').firstChild && !ok
  $('result').inert = $('json').disabled = !ok
  $('result').dataset.note = t(
    'Previous design · recalculate after editing',
    '上次结果 · 修改后请重新计算',
  )
  $('svg').disabled = !report?.pin.count
  $('status').dataset.ready = String(ok)
  $('error').hidden = !error
  if (error) {
    $('error').textContent =
      error === 'hours'
        ? t('End hour must not precede start.', '结束时不能早于起始时。')
        : names[error]
          ? t(...names[error]) +
            t(' · range ', ' · 范围 ') +
            limits[error].join(' … ') +
            ($(error).step === '1' ? t(' (integer)', '（整数）') : '')
          : t('Calculation failed', '计算失败')
  }
  if (!report) {
    $('status').textContent = error
      ? t('Check input', '请检查输入')
      : t('Calculate to apply changes', '请重新计算')
    return
  }
  const { input: c, pin, nominal, stats: s, center } = report
  $('status').textContent = zone(c.offset) + ' · ' + c.bearing + '° ± ' + c.tolerance + '°'
  $('count').textContent = pin.count + ' / ' + s.total
  $('center').textContent = center.count
  $('nominal').textContent = nominal.count
  $('position').textContent = pin.count
    ? t('Pin from top left · ', '针脚距左上角 · ') +
      pin.x +
      t(' mm right, ', ' 毫米向右，') +
      pin.y +
      t(' mm down', ' 毫米向下')
    : t(
        'No usable samples. Try a different wall or shorter pin.',
        '没有可用整点，请更换墙向或缩短直针。',
      )
  $('why').textContent = t(
    'Each score tests the same bearing interval. The ideal-angle design optimizes for zero error first. ' +
      nominal.ideal +
      ' samples fit at its assumed angle.',
    '三种针位均按同一容差评估。假设墙向精确设计的针位在零误差时可覆盖 ' + nominal.ideal + ' 个样本。',
  )
  $('loss').textContent =
    t('Excluded at the selected pin · ', '所选针位未计入 · ') +
    [
      s.below + t(' low sun', ' 太阳过低'),
      s.oblique + t(' behind or grazing', ' 背面或掠射'),
      s.outside + t(' beyond inset', ' 超出安全区'),
      s.fragile + t(' at risk under rotation', ' 容差内可能失效'),
    ].join(' / ')
  $('clearance').hidden = !print.nearPin
  $('clearance').textContent =
    print.nearPin +
    t(
      ' covered points lie within 3 mm of the pin at the assumed bearing. The mount may obscure them. Try a longer pin.',
      ' 个计入覆盖的名义针影距针脚不足 3 毫米，可能被底座遮挡。可试用更长的针。',
    )
  const missing = [
    ...new Set(
      report.marks
        .filter((p) => p.status === 'covered' && !print.labels.includes(p.hour))
        .map((p) => time(p.hour)),
    ),
  ]
  $('unlabelled').textContent = missing.length
    ? t('No space for printed labels at ', '图纸无足够空间标注 ') + missing.join(', ')
    : ''
  $('canvas').innerHTML = print.svg.replace('</svg>', '<g id="overlay"></g></svg>')
  const focus = $('hour').value
  $('hour').replaceChildren(new Option(t('All hours', '全部'), -1))
  for (let i = c.start; i <= c.end; i++) $('hour').add(new Option(time(i), i))
  if (focus !== '' && Number(focus) >= c.start && Number(focus) <= c.end) $('hour').value = focus
  $('day').max = report.marks.at(-1).day
  inspect()
}
function compute() {
  error = null
  report = print = null
  try {
    const data = Object.fromEntries(Object.keys(limits).map((id) => [id, $(id).valueAsNumber]))
    report = solve(data)
    print = dial(report)
  } catch (e) {
    report = null
    error = e.message
  }
  render()
}
function preset(id) {
  $('example').value = id
  for (const [key, v] of Object.entries(examples[id])) $(key).value = v
  $('day').value = 172
  $('hour').value = -1
  compute()
}
function download(kind) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([kind === 'svg' ? print.svg : JSON.stringify(report)], {
      type: kind === 'svg' ? 'image/svg+xml' : 'application/json',
    }),
  )
  a.download = 'nodusprint-' + report.input.year + '.' + kind
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 15000)
}
$('day').oninput = inspect
$('hour').onchange = inspect
$('lang').onclick = () => {
  zh = !zh
  language()
}
$('example').onchange = (e) => preset(e.target.value)
$('reset').onclick = () => preset('melbourne')
$('solve').onclick = () => {
  compute()
  $(error ? 'error' : 'status').scrollIntoView({ block: 'start' })
}
for (const id of ['svg', 'json']) $(id).onclick = () => download(id)
language()
preset('melbourne')
