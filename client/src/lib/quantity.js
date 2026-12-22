// "How much do I need?": a rough amount from a wall or window size. All lengths in cm.
import { specLengthCm, specValue } from './swatch.js'

const TRIM = 10 // cut off each wallpaper strip, top and bottom together
const HEMS = 30
const FULLNESS = 2 // curtain fabric is twice as wide as the window
const up = (value) => Math.ceil(value - 1e-6) // 280 / 70 must stay 4

// How this product is sold, from its specs; null when they don't say enough to count with.
export function quantityBasis(fabric) {
  const categories = fabric?.categories || []
  const use = categories.includes('Wallpaper') ? 'wall' : categories.includes('Curtains') ? 'curtain' : null
  if (!use) return null

  const heightText = String(specValue(fabric, 'height') || '')
  const repeatText = String(specValue(fabric, 'repeat') || '')
  const matchText = `${specValue(fabric, 'match') || ''} ${repeatText}`
  let width = specLengthCm(specValue(fabric, 'width'))
  let length = specLengthCm(heightText)
  // Some imports put both in Height: "10.05 x 0.53 m", or "Width 120 cm, sold by the linear metre".
  const both = heightText.match(/([\d.,]+)\s*x\s*([\d.,]+)\s*m\b/i)
  if (both) [length, width] = [specLengthCm(`${both[1]} m`), specLengthCm(`${both[2]} m`)]
  else if (/^\s*width/i.test(heightText)) [width, length] = [width || length, 0]

  // The narrowest roll is 52 cm; anything smaller is a tile or a typing mistake.
  if (width <= 50) return null
  const repeat = specLengthCm(repeatText)
  const basis = {
    use,
    width,
    length,
    repeat,
    drop: /drop|offset/i.test(matchText),
    repeatKnown: repeatText !== '' || /free/i.test(matchText),
  }
  if (use === 'curtain') return { ...basis, sold: 'metre' }
  if (length > 500) return { ...basis, sold: 'roll' }
  if (length >= 250) return { ...basis, sold: 'panel' }
  // A short height is the pattern's, so it's sold by the metre. Very wide with no height could be a mural.
  return width <= 160 ? { ...basis, length: 0, sold: 'metre' } : null
}

// Length to cut for one strip so the pattern lines up with the strip beside it.
// With a drop match the next strip starts half a repeat lower.
const cutLength = (needed, { repeat, drop }) => {
  if (!repeat) return needed
  const half = drop ? repeat / 2 : 0
  return Math.max(0, up((needed - half) / repeat)) * repeat + half
}

const wholeOrHalfMetres = (cm) => up(cm / 50) / 2

// { amount, strips } or { tooTall: true }
// shortcut: doors and windows aren't subtracted and no spare is added, the studio confirms the real quantity.
export function estimateQuantity(basis, widthCm, heightCm) {
  if (basis.use === 'curtain') {
    // Extra-wide fabric is turned sideways: its width becomes the curtain's height, with no joins.
    if (basis.width >= 280 && heightCm + HEMS <= basis.width) return { amount: wholeOrHalfMetres(widthCm * FULLNESS), strips: 0 }
    const strips = up((widthCm * FULLNESS) / basis.width)
    return { amount: wholeOrHalfMetres(strips * cutLength(heightCm + HEMS, basis)), strips }
  }
  const strips = up(widthCm / basis.width)
  if (basis.sold === 'panel') return heightCm > basis.length ? { tooTall: true } : { amount: strips, strips: 0 }
  const cut = cutLength(heightCm + TRIM, basis)
  if (basis.sold === 'metre') return { amount: wholeOrHalfMetres(strips * cut), strips }
  const perRoll = Math.floor(basis.length / cut + 1e-6)
  return perRoll ? { amount: up(strips / perRoll), strips } : { tooTall: true }
}

// "2,7", "2.7" or "٢٫٧" metres → 270 cm; null for anything that isn't 0.3 to 30 m.
export function parseMetres(text) {
  const plain = String(text).trim()
    .replace(/[٠-٩]/g, (digit) => digit.charCodeAt(0) - 0x660)
    .replace(/[,٫،]/g, '.')
  if (!/^\d+(\.\d*)?$|^\.\d+$/.test(plain)) return null
  const cm = Math.round(Number(plain) * 100)
  return cm >= 30 && cm <= 3000 ? cm : null
}
