// Which catalogue items the home page shows. Only existing catalogue images are used.
import { canShowFabric3D, getScenesForFabric, mainTexture } from './swatch.js'

const FEATURED_COUNT = 3
const TILE_COUNT = 3

// The featured row changes by itself every ROTATION_DAYS, with no cron or admin
// work: the date picks a "window" number, and that number seeds the choice, so
// every visitor sees the same three designs until the next window starts.
export const ROTATION_DAYS = 5
const DAY_MS = 24 * 60 * 60 * 1000
const DAMASCUS_OFFSET_MS = 3 * 60 * 60 * 1000 // windows turn over at midnight in Damascus
// A design added in the last few weeks is far more likely to be picked.
const FRESH_HALF_LIFE_DAYS = 21
const FRESH_BOOST = 8

export function rotationWindow(now = Date.now()) {
  return Math.floor((Number(now) + DAMASCUS_OFFSET_MS) / (ROTATION_DAYS * DAY_MS))
}

// Small seeded random number generator (mulberry32), so a window always gives the same picks.
function seededRandom(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const collectionKey = (fabric) => String(fabric.collection || fabric.id).trim().toLowerCase()

function freshness(fabric, now) {
  const added = new Date(fabric.created_at || 0).getTime()
  const ageDays = Number.isFinite(added) && added > 0 ? Math.max(0, (now - added) / DAY_MS) : Infinity
  return 1 + FRESH_BOOST * Math.pow(0.5, ageDays / FRESH_HALF_LIFE_DAYS)
}

// Weighted draw without replacement, one design per collection while possible.
function drawFresh(pool, count, random, now, usedCollections) {
  const left = pool.map((fabric) => ({ fabric, weight: freshness(fabric, now) }))
  const picks = []
  const draw = (allowRepeat) => {
    while (picks.length < count) {
      const options = left.filter(({ fabric }) => allowRepeat || !usedCollections.has(collectionKey(fabric)))
      if (options.length === 0) return
      let roll = random() * options.reduce((sum, { weight }) => sum + weight, 0)
      const chosen = options.find(({ weight }) => (roll -= weight) <= 0) || options[options.length - 1]
      left.splice(left.indexOf(chosen), 1)
      usedCollections.add(collectionKey(chosen.fabric))
      picks.push(chosen.fabric)
    }
  }
  draw(false)
  draw(true)
  return picks
}

function pickForWindow(fabrics, window, now, avoid) {
  const withImage = fabrics.filter((fabric) => fabric.image)
  if (withImage.length === 0) return []
  const random = seededRandom(window * 2654435761)
  const picks = []
  const usedCollections = new Set()

  // Designs pinned in the admin ("Featured") keep one place in the row and take
  // turns in it, one per window, so pins stay visible without freezing the row.
  const pinned = withImage.filter((fabric) => fabric.featured)
  if (pinned.length > 0) {
    const pin = pinned[((window % pinned.length) + pinned.length) % pinned.length]
    picks.push(pin)
    usedCollections.add(collectionKey(pin))
  }

  // The other places go to unpinned designs, leaning hard towards new arrivals,
  // and skipping what the previous window showed when there are enough others.
  const others = withImage.filter((fabric) => !picks.includes(fabric))
  const unpinned = others.filter((fabric) => !fabric.featured)
  const base = unpinned.length >= FEATURED_COUNT - picks.length ? unpinned : others
  const notRepeated = base.filter((fabric) => !avoid.has(fabric.id))
  const pool = notRepeated.length >= FEATURED_COUNT - picks.length ? notRepeated : base
  picks.push(...drawFresh(pool, FEATURED_COUNT - picks.length, random, now, usedCollections))
  return picks
}

// Block 1: three designs that change every few days (see ROTATION_DAYS).
export function pickFeatured(fabrics = [], now = Date.now()) {
  const window = rotationWindow(now)
  const previous = pickForWindow(fabrics, window - 1, now - ROTATION_DAYS * DAY_MS, new Set())
  return pickForWindow(fabrics, window, now, new Set(previous.map((fabric) => fabric.id)))
}

// Block 6: the newest designs with a picture that block 1 doesn't already show.
export function pickTileImages(fabrics = [], now = Date.now()) {
  const shown = new Set(pickFeatured(fabrics, now).map((fabric) => fabric.id))
  return [...fabrics]
    .filter((fabric) => fabric.image && !shown.has(fabric.id))
    .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
    .slice(0, TILE_COUNT)
    .map((fabric) => fabric.image)
}

// The 3D block: fabrics that can be shown in 3D, a different object (couch,
// curtain, wall…) each time while there is one. A proper 3D swatch looks better
// than a photo, so those come first, then the featured designs.
export function pickFor3D(fabrics = [], count = 4) {
  const rank = (fabric) => (mainTexture(fabric).photo ? 2 : 0) + (fabric.featured ? 0 : 1)
  const able = fabrics.filter(canShowFabric3D).sort((a, b) => rank(a) - rank(b))
  const seen = new Set()
  const fresh = able.filter((fabric) => {
    const [{ scene }] = getScenesForFabric(fabric)
    return !seen.has(scene) && seen.add(scene)
  })
  return [...fresh, ...able.filter((fabric) => !fresh.includes(fabric))].slice(0, count)
}
