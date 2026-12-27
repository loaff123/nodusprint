const common = {
  width: 260,
  height: 180,
  margin: 10,
  depth: 48,
  tolerance: 4,
  year: 2027,
  start: 8,
  end: 16,
}
export const examples = {
  melbourne: { ...common, lat: -37.8136, lon: 144.9631, offset: 600, bearing: 15 },
  paris: { ...common, lat: 48.8566, lon: 2.3522, offset: 60, bearing: 205, year: 2028 },
  delhi: { ...common, lat: 28.6139, lon: 77.209, offset: 330, bearing: 100, start: 6, end: 14 },
}
