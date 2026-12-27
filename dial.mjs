const n = (x) => Number(x.toFixed(3))
const two = (x) => String(x).padStart(2, '0')
const stamp = (m) => n(m.x) + ' ' + n(m.y)
export const dateFor = (year, day) => new Date(Date.UTC(year, 0, day)).toISOString().slice(0, 10)
export const zone = (v) =>
  'UTC' + (v < 0 ? '−' : '+') + two(Math.floor(Math.abs(v) / 60)) + ':' + two(Math.abs(v) % 60)
export function dial(report) {
  const { input: c, pin, marks } = report
  const { width: w, height: h, margin: m } = c
  const out = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      w +
      'mm" height="' +
      h +
      'mm" viewBox="0 0 ' +
      w +
      ' ' +
      h +
      '" font-family="sans-serif" fill="#15364a">',
    '<title>Vertical dial · ' + c.year + ' · ' + zone(c.offset) + '</title>',
    '<rect width="100%" height="100%" fill="#fffdf7"/>',
    '<rect x="1" y="1" width="' +
      (w - 2) +
      '" height="' +
      (h - 2) +
      '" stroke="#496a76" stroke-width=".32" fill="none"/>',
    '<rect x="' +
      m +
      '" y="' +
      m +
      '" width="' +
      (w - 2 * m) +
      '" height="' +
      (h - 2 * m) +
      '" fill="none" stroke="#93a9ad" stroke-width=".2" stroke-dasharray="1 1.5"/>',
  ]
  const label = (x, y, t, size = 3, anchor = 'middle') =>
    '<text x="' +
    n(x) +
    '" y="' +
    n(y) +
    '" text-anchor="' +
    anchor +
    '" font-size="' +
    size +
    '">' +
    t +
    '</text>'
  for (let x = m + 10; x < w - m; x += 10)
    out.push('<path d="M' + x + ' ' + m + 'v' + (h - 2 * m) + '" stroke="#e2e7e6" stroke-width=".16"/>')
  for (let y = m + 10; y < h - m; y += 10)
    out.push('<path d="M' + m + ' ' + y + 'h' + (w - 2 * m) + '" stroke="#e2e7e6" stroke-width=".16"/>')
  out.push(
    label(5, 6, c.year + '   /   ' + zone(c.offset), 2.8, 'start'),
    label(w / 2, 6, 'AZ ' + n(c.bearing) + '° ± ' + n(c.tolerance) + '°', 2.8),
    label(w - 5, 6, '↑   TOP    ·    ' + c.depth + ' mm', 2.8, 'end'),
    '<path id="scale" d="M5 ' +
      (h - 4) +
      'h50m0 -2v4m-50 -4v4" fill="none" stroke="#15364a" stroke-width=".32"/>',
    label(58, h - 3, '50 mm', 2.8, 'start'),
    label(w - 5, h - 3, 'NODUSPRINT', 2.7, 'end'),
  )
  const covered = marks.filter((p) => p.status === 'covered')
  const claimed = []
  const labels = []
  const point = (p, r, fill, extra = '') =>
    '<circle cx="' + n(p.x) + '" cy="' + n(p.y) + '" r="' + r + '" fill="' + fill + '" ' + extra + '/>'
  for (let hour = c.start; hour <= c.end; hour++) {
    const list = covered.filter((s) => s.hour === hour)
    if (!list.length) continue
    const ink = ['#135e62', '#24458b', '#703b68'][hour % 3]
    out.push('<g data-hour="' + hour + '"><title>' + two(hour) + ':00</title>')
    let prev
    for (const p of list) {
      const d = dateFor(c.year, p.day)
      if (prev && p.day === prev.day + 1) {
        out.push(
          '<path d="M' +
            stamp(prev) +
            'L' +
            stamp(p) +
            '" stroke="' +
            ink +
            '" stroke-width=".39" fill="none"/>',
        )
      }
      const first = d.endsWith('-01')
      out.push(
        point(
          p,
          first ? 0.77 : 0.21,
          first ? '#fffdf7' : ink,
          'data-day="' + p.day + '" stroke="' + ink + '" stroke-width="' + (first ? 0.32 : 0) + '"',
        ),
      )
      prev = p
    }
    // Prefer an empty label box close to the curve, without hiding the pin.
    let best
    for (let j = 0; j < list.length; j += Math.max(1, Math.floor(list.length / 24))) {
      const a = list[j]
      for (const [u, v] of [
        [0, -5],
        [0, 5],
        [-6, 0],
        [6, 0],
        [-6, -5],
        [6, -5],
        [-6, 5],
        [6, 5],
      ]) {
        const x = a.x + u,
          y = a.y + v
        if (
          x < 6 ||
          x > w - 6 ||
          y < 11 ||
          y > h - 11 ||
          claimed.some((b) => Math.abs(x - b.x) < 8 && Math.abs(y - b.y) < 6) ||
          Math.hypot(x - pin.x, y - pin.y) < 7
        )
          continue
        let cost = Math.abs(u) + Math.abs(v)
        for (const p of covered) {
          if (Math.abs(p.x - x) < 4 && Math.abs(p.y - y) < 3) cost += 10
          if (best && cost >= best.cost) break
        }
        if (!best || cost < best.cost) best = { a, x, y, cost }
      }
    }
    if (best && best.cost < 10) {
      const { x, y, a } = best
      claimed.push({ x, y })
      out.push(
        '<path d="M' +
          stamp(a) +
          'L' +
          n(x) +
          ' ' +
          n(y) +
          '" stroke="' +
          ink +
          '" stroke-width=".2" fill="none"/>',
        '<rect x="' +
          n(x - 3.4) +
          '" y="' +
          n(y - 2.5) +
          '" width="6.8" height="5" rx="1" fill="#fffdf7" stroke="' +
          ink +
          '" stroke-width=".22"/>',
        label(x, y + 1.1, two(hour), 3.2),
      )
      labels.push(hour)
    }
    out.push('</g>')
  }
  out.push(
    '<g id="pin" transform="translate(' +
      pin.x +
      ' ' +
      pin.y +
      ')"><circle r="1.7" fill="none" stroke="#a33010" stroke-width=".4"/><path d="M-3 0H3M0 -3V3" stroke="#a33010" stroke-width=".37"/></g>',
  )
  out.push('</svg>')
  const nearPin = covered.filter((p) => Math.hypot(p.x - pin.x, p.y - pin.y) < 3).length
  return { svg: out.join(''), labels, nearPin }
}
