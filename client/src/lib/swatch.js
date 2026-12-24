// Pure helpers for the 3D fabric preview. No three.js here: this file is used
// by the fabric page (to decide whether to show "View in 3D"), the viewer, the
// admin form and scripts/check-swatch-math.mjs, so it must stay tiny.
import { DEFAULT_SUPABASE_URL } from './supabaseDefaults.js'

// Category (as stored on fabrics) → the 3D object that shows it.
export const CATEGORY_SCENES = {
  upholstery: 'sofa',
  curtains: 'curtains',
  curtain: 'curtains',
  wallpaper: 'wall',
  'outdoor upholstery': 'loungeChair',
  borders: 'borders',
}

// Real-world width, in cm, covered by one swatch tile when a fabric has no
// pattern_repeat_cm. In the Borders scene it is the trim's height.
const DEFAULT_REPEAT_CM = {
  sofa: 20,
  curtains: 20,
  loungeChair: 20,
  wall: 53,
  borders: 6,
}

const MIN_REPEAT = 0.05
const MAX_REPEAT = 200

const normalizeCategory = (category = '') => String(category).trim().toLowerCase()

export const sceneForCategory = (category) => CATEGORY_SCENES[normalizeCategory(category)] || null

// One entry per 3D object, in the order of the fabric's categories.
export function getScenesForFabric(fabric) {
  const seen = new Set()
  const scenes = []
  for (const category of fabric?.categories || []) {
    const scene = sceneForCategory(category)
    if (!scene || seen.has(scene)) continue
    seen.add(scene)
    scenes.push({ category, scene })
  }
  return scenes
}

export const defaultRepeatCm = (category) => DEFAULT_REPEAT_CM[sceneForCategory(category)] ?? DEFAULT_REPEAT_CM.sofa

export function getRepeatCm(fabric, category) {
  const value = Number(fabric?.pattern_repeat_cm)
  if (fabric?.pattern_repeat_cm != null && Number.isFinite(value) && value >= 1 && value <= 500) return value
  return defaultRepeatCm(category)
}

// A length in cm from a spec value such as "3,00 m - 9.84 ft" or "300 cm";
// 0 if there is none. "90/45 cm" (a drop match) is the full repeat, 90.
export function specLengthCm(value) {
  const match = String(value ?? '').match(/(\d+(?:[.,]\d+)?)(?:\/\d+(?:[.,]\d+)?)?\s*(cm|m)\b/i)
  if (!match) return 0
  const number = Number(match[1].replace(',', '.'))
  return match[2].toLowerCase() === 'm' ? number * 100 : number
}

export const specValue = (fabric, name) => {
  const specs = fabric?.specs || {}
  const key = Object.keys(specs).find((candidate) => candidate.trim().toLowerCase() === name)
  return key ? specs[key] : ''
}

// Murals and wall panels hang full height from the top of the wall and repeat
// sideways, instead of being tiled like a roll. Their specs give a height of
// about one wall: 2.5 to 4 m (a roll's length is 7 m or more, and a pattern's
// height is under 1.5 m). Returns that height in cm, or 0 for anything else.
export function panelHeightCm(fabric) {
  const height = specLengthCm(specValue(fabric, 'height'))
  if (height >= 250 && height <= 400) return height
  return /\bmurals?\b|panoram/i.test(`${fabric?.name || ''} ${fabric?.collection || ''}`) ? 300 : 0
}

// How tall a wallpaper's product photo hangs on the wall, in cm, when there is
// no 3D swatch. A photo isn't a clean repeat: tiled as a small square it shows
// as stacked bands or a grid. So it always hangs full height, like a mural: a
// mural or panel at its stated height, anything else at the wall's height.
export const WALL_PHOTO_HEIGHT_CM = 270
export const photoPanelCm = (fabric) => panelHeightCm(fabric) || WALL_PHOTO_HEIGHT_CM

// The design repeat the specs state ("Straight match 90 cm", "70,00 cm -
// 27.56 in"), in cm; 0 if there is none or it's outside 5 to 150 cm.
export function specRepeatCm(fabric) {
  const repeat = specLengthCm(specValue(fabric, 'repeat'))
  return repeat >= 5 && repeat <= 150 ? repeat : 0
}

// A curtain photo shows a wide stretch of a drapery fabric, seen from across
// the room, so it is drawn larger than the 20 cm default for a clear pattern.
const PHOTO_TILE_CM = { curtains: 32 }

// How big a product photo standing in for a swatch is drawn, in cm. A photo's
// real scale isn't known, so it gets the default size (larger on curtains); a
// wallpaper photo shows at least one repeat, so it is never drawn smaller than
// the stated one.
export function photoTileCm(fabric, category) {
  const scene = sceneForCategory(category)
  const fallback = PHOTO_TILE_CM[scene] ?? defaultRepeatCm(category)
  return scene === 'wall' ? Math.max(fallback, specRepeatCm(fabric)) : fallback
}

// How wide a border is, in cm: the size set in the admin area, else the width
// its specs state ("9 cm"), else the default.
export function borderWidthCm(fabric) {
  const stated = specLengthCm(specValue(fabric, 'width'))
  const usable = fabric?.pattern_repeat_cm == null && stated >= 1 && stated <= 30
  return usable ? stated : getRepeatCm(fabric, 'borders')
}

// Some imported colour names are file names
// ("Brand_Design_MO4040_Flatshot_Web_LR"); small labels show just their code.
// Any other name is returned as it is.
export function shortColourName(name) {
  const value = String(name || '').trim()
  if (!value.includes('_') || /\s/.test(value)) return value
  // The code is the short part with at least three digits in a row:
  // MO4010 in "…_QueenCobra_MO4010_Flatshot_Web_LR", B4-97001 in "Babylon_…_B4-97001_…".
  return value.split('_').find((part) => /^(?=[a-z0-9-]*\d{3})[a-z0-9-]{2,14}$/i.test(part)) || value
}

// Texture repeat for a mesh whose UVs span uvMetresPerUnit metres per unit,
// when one swatch covers repeatCm cm: repeat = (M × 100) / S, clamped.
export function uvRepeat(uvMetresPerUnit, repeatCm) {
  const metres = Number(uvMetresPerUnit)
  const cm = Number(repeatCm)
  if (!Number.isFinite(metres) || !Number.isFinite(cm) || metres <= 0 || cm <= 0) return 1
  return Math.min(MAX_REPEAT, Math.max(MIN_REPEAT, (metres * 100) / cm))
}

const configuredSupabaseHost = () => {
  try {
    return new URL(import.meta.env?.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL).host
  } catch {
    return ''
  }
}

// Only same-origin paths and the project's own Supabase storage are allowed:
// the site's Content-Security-Policy blocks images from anywhere else.
export function isUsableSwatchUrl(url) {
  const value = String(url || '').trim()
  if (!value) return false
  if (value.startsWith('/')) return !value.startsWith('//')
  try {
    const parsed = new URL(value)
    const host = configuredSupabaseHost()
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? Boolean(host) && parsed.host === host : false
  } catch {
    return false
  }
}

export const colorHasOwnSwatch = (color) => isUsableSwatchUrl(color?.swatch_image)

// A colour shows its own swatch, or else its own photo.
export const colorHasOwnTexture = (color) => colorHasOwnSwatch(color) || isUsableSwatchUrl(color?.image)

const firstUsable = (...urls) => urls.find(isUsableSwatchUrl)?.trim() || ''

// What the model is covered with: { url, photo }, or null if nothing usable.
// A 3D swatch from the admin area wins. Without one, the product photo is used
// (photo: true), which the viewer trims and crops to a square as it loads, so
// its scale is a guess until someone crops a proper swatch.
export function mainTexture(fabric) {
  if (isUsableSwatchUrl(fabric?.swatch_image)) return { url: fabric.swatch_image.trim(), photo: false }
  const photo = firstUsable(fabric?.image, ...(Array.isArray(fabric?.images) ? fabric.images : []))
  return photo ? { url: photo, photo: true } : null
}

// The texture for a colour (null = the main colour): its swatch, else its
// photo, else the fabric's main texture.
export function textureForColor(fabric, color) {
  if (colorHasOwnSwatch(color)) return { url: color.swatch_image.trim(), photo: false }
  if (isUsableSwatchUrl(color?.image)) return { url: color.image.trim(), photo: true }
  return mainTexture(fabric)
}

// "View in 3D" needs a swatch or photo and at least one category with an object.
export const canShowFabric3D = (fabric) => Boolean(mainTexture(fabric)) && getScenesForFabric(fabric).length > 0
