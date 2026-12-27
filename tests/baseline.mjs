// Fixed central pin and a layout that assumes a perfectly measured bearing.
export function center(c) {
  return { x: Math.floor(c.width / 2), y: Math.floor(c.height / 2) }
}
export function nominal(c, suns, place) {
  return place({ ...c, tolerance: 0 }, suns)
}
