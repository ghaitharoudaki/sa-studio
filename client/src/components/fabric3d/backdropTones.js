// The viewer's backdrop shade, which the visitor sets with a slider: 0 is the
// light warm cream, 100 a deep warm grey. Light fabrics stand out on a darker
// shade, dark ones on a lighter one. Colours are mixed in sRGB, as CSS does,
// so the page behind the canvas matches the 3D sky. `wall` is the paint on
// the curtain wall and on the room view's walls, which follow the same slider.
const LIGHT = { sky: '#F3EEE6', haze: '#E4DDD1', floor: '#D9D2C5', wall: '#ECE6DC' }
const DARK = { sky: '#45403A', haze: '#3B3731', floor: '#34302B', wall: '#4A453E' }

export const DEFAULT_SHADE = 0

// Daylight behind the room view's terrace, whatever the slider says; there
// the slider paints the garden wall instead.
export const OUTDOOR_SKY = { sky: '#DCE4E8', haze: '#E8E3D9' }

const channels = (hex) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16))
const toHex = (values) => `#${values.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`
const mix = (from, to, amount) => {
  const a = channels(from)
  const b = channels(to)
  return toHex(a.map((value, i) => value + (b[i] - value) * amount))
}

export function clampShade(value) {
  const number = Number(value)
  return Number.isFinite(number) ? Math.min(100, Math.max(0, Math.round(number))) : DEFAULT_SHADE
}

// { sky, haze, floor, wall } as '#rrggbb' for a shade from 0 to 100.
export function backdropTones(shade) {
  const amount = clampShade(shade) / 100
  return {
    sky: mix(LIGHT.sky, DARK.sky, amount),
    haze: mix(LIGHT.haze, DARK.haze, amount),
    floor: mix(LIGHT.floor, DARK.floor, amount),
    wall: mix(LIGHT.wall, DARK.wall, amount),
  }
}
