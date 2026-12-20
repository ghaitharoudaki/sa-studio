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
