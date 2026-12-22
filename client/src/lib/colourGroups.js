// The colour filter's rules: which of twelve colours a photo shows, and which
// photo to show for each. No browser APIs here, so it can be tested in Node;
// lib/readColours.js does the reading.
import { photoContentBox } from './photoSwatch.js'

export const COLOUR_ORDER = ['white', 'beige', 'brown', 'grey', 'black', 'red', 'pink', 'orange', 'yellow', 'green', 'blue', 'purple']

// The dot beside each colour in the filter and the admin form.
export const COLOUR_DOTS = {
  white: '#ffffff', beige: '#d8c7a8', brown: '#7a5236', grey: '#9a9a98', black: '#1d1d1d', red: '#a8242f',
  pink: '#e3a3b1', orange: '#d5742d', yellow: '#e6c04e', green: '#4f7a52', blue: '#345f97', purple: '#74488f',
}

const COLOUR_LABELS = {
  en: {
    white: 'White', beige: 'Beige', brown: 'Brown', grey: 'Grey', black: 'Black', red: 'Red',
    pink: 'Pink', orange: 'Orange', yellow: 'Yellow', green: 'Green', blue: 'Blue', purple: 'Purple',
  },
  ar: {
    white: 'أبيض', beige: 'بيج', brown: 'بني', grey: 'رمادي', black: 'أسود', red: 'أحمر',
    pink: 'وردي', orange: 'برتقالي', yellow: 'أصفر', green: 'أخضر', blue: 'أزرق', purple: 'بنفسجي',
  },
}

export const colourLabel = (group, language = 'en') => COLOUR_LABELS[language]?.[group] || COLOUR_LABELS.en[group] || group

const toLinear = (value) => {
  const v = value / 255
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
}
const labCurve = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)

// sRGB to lightness (0-100), chroma (0 = grey) and hue angle, in CIELAB,
// where equal distances look about equally different.
const toLch = (red, green, blue) => {
  const [r, g, b] = [toLinear(red), toLinear(green), toLinear(blue)]
  const x = labCurve((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047)
  const y = labCurve(0.2126 * r + 0.7152 * g + 0.0722 * b)
  const z = labCurve((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883)
  const a = 500 * (x - y)
  const bb = 200 * (y - z)
  return { l: 116 * y - 16, c: Math.hypot(a, bb), h: (Math.atan2(bb, a) * 180 / Math.PI + 360) % 360 }
}

// Limits tuned by eye on photos from the live catalogue.
export function colourGroupOf(red, green, blue) {
  const { l, c, h } = toLch(red, green, blue)
  if (l < 12 || (l < 22 && c < 8)) return 'black'
  // Teals and blues read as a colour with very little chroma.
  const cool = h >= 170 && h < 290
  if (c < (cool ? 3.5 : 5)) return l > 86 ? 'white' : l > 25 ? 'grey' : 'black'
  if (l > 86 && c < 9) return 'white'
  // Muted warm tones: sand above, taupe, wood and earth below.
  if ((h >= 40 && h < 98 && c < 28) || (h >= 20 && h < 40 && c < 11)) {
    if (l > 67) return 'beige'
    return c < 7 ? 'grey' : 'brown'
  }
  // Greenish: cream and stone, then sage and olive.
  if (h >= 98 && h < 110 && c < 28) {
    if (l > 86) return 'beige'
    return c < 9 ? 'grey' : 'green'
  }
  if (!cool && c < (h >= 110 && h < 170 ? 6 : 8)) return 'grey'
  if (h < 45 || h >= 345) return l > 65 || (l > 50 && c < 25) ? 'pink' : 'red'
  if (h < 70) return l < 50 && c < 42 ? 'brown' : 'orange'
  if (h < 102) return l < 50 ? 'brown' : 'yellow'
  if (h < 195) return 'green'
  if (h < 295) return 'blue'
  if (h < 325) return 'purple'
  return l > 62 ? 'pink' : 'purple'
}

const SECOND_COLOUR_SHARE = 0.25
// Beige and grey are the ground of many patterns, so they need half the photo.
const NEUTRAL_SHARE = 0.5
const isGround = ({ group, share }) => (group === 'beige' || group === 'grey') && share < NEUTRAL_SHARE
// Trims are photographed as a thin band across a wide white picture.
const MIN_CONTENT_SHARE = 0.05
const BACKGROUND_TOLERANCE = 18

// The one or two main colours of an RGBA picture, largest first:
// [{ group, share }]. Plain margins, and the same background showing through
// gaps in a trim, don't count.
export function groupsFromPixels(data, width, height) {
  const box = photoContentBox(data, width, height, MIN_CONTENT_SHARE)
  const trimmed = box.width < width || box.height < height
  const isBackground = (i) => [0, 1, 2].every((channel) => Math.abs(data[i + channel] - data[channel]) <= BACKGROUND_TOLERANCE)

  const count = (skipBackground) => {
    const counts = new Map()
    let total = 0
    for (let y = box.y; y < box.y + box.height; y += 1) {
      for (let x = box.x; x < box.x + box.width; x += 1) {
        const i = (y * width + x) * 4
        if (data[i + 3] < 16 || (skipBackground && isBackground(i))) continue
        const group = colourGroupOf(data[i], data[i + 1], data[i + 2])
        counts.set(group, (counts.get(group) || 0) + 1)
        total += 1
      }
    }
    return { counts, total }
  }

  let result = count(trimmed)
  // Nearly all of it matches the background: a white trim on white.
  if (trimmed && result.total < 0.25 * box.width * box.height) result = count(false)
  const main = [...result.counts.entries()]
    .map(([group, n]) => ({ group, share: n / result.total }))
    .sort((a, b) => b.share - a.share)
    .filter((entry, index) => index === 0 || (index === 1 && entry.share >= SECOND_COLOUR_SHARE))
  const strict = main.filter((entry) => !isGround(entry))
  return strict.length ? strict : main.slice(0, 1)
}

const inOrder = (map) => Object.fromEntries(COLOUR_ORDER.filter((group) => group in map).map((group) => [group, map[group]]))

// Joins what the photos show into { colour: photo }, where '' is the main
// photo. main: its groupsFromPixels result; colours: [{ image, found }].
// With colourways, the main photo only gives its largest colour: it is often a
// room, whose walls and floor aren't the fabric.
export function buildColourMap(main = [], colours = []) {
  const best = {}
  for (const { image, found } of colours) {
    for (const { group, share } of found || []) {
      if (!best[group] || share > best[group].share) best[group] = { image, share }
    }
  }
  const map = Object.fromEntries(Object.entries(best).map(([group, { image }]) => [group, image]))
  for (const { group } of colours.length ? main.slice(0, 1) : main) map[group] = ''
  return inOrder(map)
}

// The database value, cleaned. null means the fabric hasn't been sorted yet.
export function normalizeColourMap(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return inOrder(Object.fromEntries(Object.entries(value).map(([group, image]) => [group, typeof image === 'string' ? image.trim() : ''])))
}

export const getFabricColours = (fabric) => Object.keys(fabric?.color_groups || {})

// The photo a catalogue card shows while colours are picked in the filter.
export function cardPhoto(fabric, selected = []) {
  const map = fabric?.color_groups || {}
  const matches = selected.filter((group) => typeof map[group] === 'string')
  if (!matches.length || matches.some((group) => !map[group])) return fabric?.image || ''
  return map[matches[0]]
}
