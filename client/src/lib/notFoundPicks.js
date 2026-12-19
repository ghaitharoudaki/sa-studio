// Which catalogue images fill the big "404" on the not-found page.
// Only existing catalogue images are used, never the ones the home page shows,
// and each digit gets a design from a different collection where possible.
import { pickFeatured, pickTileImages } from './homePicks.js'

export const DIGIT_COUNT = 3

// Borders are narrow trims photographed on white, so they don't fill a digit.
const fillsADigit = (fabric) => (fabric.categories || []).some((category) => !/^borders?$/i.test(String(category).trim()))
// Wallpaper designs are the boldest patterns, so they come first; plain
// upholstery weaves read as flat colour inside a digit.
const isWallpaper = (fabric) => (fabric.categories || []).some((category) => /^wallpapers?$/i.test(String(category).trim()))

// seed is a number from 0 to 1 (Math.random() once per visit), so each visit
// can show other designs while one visit stays stable.
export function pickDigitFabrics(fabrics = [], seed = 0) {
  const onHome = new Set(pickFeatured(fabrics).map((fabric) => fabric.id))
  const homeTiles = new Set(pickTileImages(fabrics))
  const usable = fabrics.filter((fabric) => fabric.image && fillsADigit(fabric) && !onHome.has(fabric.id) && !homeTiles.has(fabric.image))
  const wallpapers = usable.filter(isWallpaper)
  const pool = wallpapers.length >= DIGIT_COUNT ? wallpapers : usable
  if (pool.length < DIGIT_COUNT) return []

  const start = Math.min(pool.length - 1, Math.max(0, Math.floor(seed * pool.length)))
  const rotated = [...pool.slice(start), ...pool.slice(0, start)]
  const picks = []
  const usedCollections = new Set()
  for (const fabric of rotated) {
    const collection = (fabric.collection || fabric.id).trim().toLowerCase()
    if (usedCollections.has(collection)) continue
    usedCollections.add(collection)
    picks.push(fabric)
    if (picks.length === DIGIT_COUNT) return picks
  }
  // Fewer collections than digits: fill the rest with any other design.
  for (const fabric of rotated) {
    if (!picks.includes(fabric)) picks.push(fabric)
    if (picks.length === DIGIT_COUNT) break
  }
  return picks
}

// The catalogue links under the button, in the order shoppers think of them:
// fabrics first, then wallcoverings. Only usages that exist in the data are
// linked, with the data's own spelling so the collections filter matches.
const USAGE_ORDER = ['curtains', 'upholstery', 'outdoor upholstery', 'wallpaper', 'borders']

export function pickCatalogueUsages(fabrics = []) {
  const spellings = new Map()
  for (const fabric of fabrics) {
    for (const category of fabric.categories || []) {
      const key = String(category).trim().toLowerCase()
      if (key && !spellings.has(key)) spellings.set(key, String(category).trim())
    }
  }
  if (spellings.size === 0) {
    // Catalogue not loaded (or failed): link the usages the site is known to carry.
    return ['Curtains', 'Upholstery', 'Outdoor Upholstery', 'Wallpaper', 'Borders']
  }
  return USAGE_ORDER.filter((key) => spellings.has(key)).map((key) => spellings.get(key))
}
