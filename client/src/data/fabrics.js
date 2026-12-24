import { supabase } from '../lib/supabase'
import { THUMB_FOLDER, encodeThumb, thumbPathFor } from '../lib/thumbs'
import { prettyCollection } from '../lib/collectionName'
import { shortColourName } from '../lib/swatch'
import { normalizeColourMap } from '../lib/colourGroups'
import { fetchAllRows } from '../lib/pagedRows'

export const WHATSAPP_NUMBER = '963944231337'
export const WHATSAPP_BASE = `https://wa.me/${WHATSAPP_NUMBER}`
export const INSTAGRAM_LINK = 'https://www.instagram.com/sa.studio.sy?utm_source=ig_web_button_share_sheet&stkn=ZDNlZDc0MzIxNw=='

// One place for the public contact details, so they can be swapped later
// (for example for a business email address).
export const CONTACT_EMAIL = 'sameraroudaki@gmail.com'
export const CONTACT_PHONE_DISPLAY = '+963 944 231 337'
export const CONTACT_PHONE_TEL = 'tel:+963944231337'

// nameKey, areaKey and addressKey point to translations in SiteContext.
// The English name and address fields stay for older code that reads them.
export const SHOWROOMS = [
  {
    id: 'abou-rummaneh',
    nameKey: 'showroomAbouRummanehName',
    areaKey: 'showroomAbouRummanehArea',
    addressKey: 'showroomAbouRummanehAddress',
    name: 'Showroom 1 · Abou Rummaneh',
    address: 'Abou Rummaneh, Nizzar Kabbani St, Damascus, Syria',
    coordinates: { latitude: 33.51924786999333, longitude: 36.28299557671981 },
    mapsLink: 'https://www.google.com/maps?q=33.51924786999333,36.28299557671981',
    hours: 'Saturday - Thursday, 11:00 AM - 7:00 PM',
    whatsapp: '+963 944 231 337',
  },
  {
    id: 'al-somariah',
    nameKey: 'showroomSomariahName',
    areaKey: 'showroomSomariahArea',
    addressKey: 'showroomSomariahAddress',
    name: 'Showroom 2 · Al Somariah',
    // Under construction: shown as "Opening soon" with no hours until it opens.
    openingSoon: true,
    address: 'Al Somariah Highway, Damascus, Syria',
    coordinates: { latitude: 33.473495, longitude: 36.201130 },
    mapsLink: 'https://www.google.com/maps?q=33.473495,36.201130',
    hours: 'Saturday - Thursday, 11:00 AM - 7:00 PM',
    whatsapp: '+963 944 231 337',
  },
]

export const MAPS_LINK = SHOWROOMS[0].mapsLink

// A selection of the houses SA Studio carries, not the full list: never show
// how many there are.
export const PARTNER_BRANDS = [
  'Jannelli & Volpi',
  'Agena',
  'Zoffany',
  'Harlequin',
  'Armani Casa',
  'Fine',
  'Lizzo',
  'Arte',
  'Casamance',
  'Texam',
  'Roberto Cavalli',
  'Marburg',
]

const FALLBACK_KEY = 'sa-studio-fabrics'
const MAX_IMAGE_SIZE = 10 * 1024 * 1024
const IMAGE_TYPES = {
  'image/avif': 'avif',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export function validateFabricImage(file) {
  if (!file || !IMAGE_TYPES[file.type]) return 'Please choose a JPG, PNG, WebP, or AVIF image.'
  if (file.size > MAX_IMAGE_SIZE) return 'Images must be 10 MB or smaller.'
  return ''
}

export function optimizeImageFile(file, { maxDimension = 2400, quality = 0.86, type = 'image/jpeg' } = {}) {
  if (!file || typeof document === 'undefined' || !file.type.startsWith('image/')) return Promise.resolve(file)

  return new Promise((resolve) => {
    const image = new Image()
    const objectUrl = URL.createObjectURL(file)
    image.onload = () => {
      URL.revokeObjectURL(objectUrl)
      const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
      canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
      canvas.toBlob((blob) => {
        if (!blob) return resolve(file)
        // Some browsers can't encode WebP and quietly hand back PNG: use JPEG then.
        if (blob.type !== type && type !== 'image/jpeg') {
          canvas.toBlob((jpeg) => resolve(jpeg ? new File([jpeg], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' }) : file), 'image/jpeg', quality)
          return undefined
        }
        const extension = type === 'image/webp' ? '.webp' : '.jpg'
        return resolve(new File([blob], file.name.replace(/\.[^.]+$/, '') + extension, { type }))
      }, type, quality)
    }
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      resolve(file)
    }
    image.src = objectUrl
  })
}

export const getWebpSource = (url = '') => {
  if (!url || /^blob:|^data:|\.webp(?:$|\?)/i.test(url)) return ''
  if (/^https?:\/\//i.test(url)) return ''
  return url.replace(/\.(jpe?g|png|avif)(\?.*)?$/i, '.webp$2')
}

const makeId = (value = '') => {
  const slug = value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'fabric'
  const suffix = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  return `${slug}-${suffix}`
}

const SWATCH_SOURCES = ['', 'crop', 'upload', 'import']
const isFraction = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1

// 3D preview fields. Postgres numeric comes back from supabase-js as a string.
const normalizeRepeatCm = (value) => {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) && number >= 1 && number <= 500 ? number : null
}

const normalizeSwatchCrop = (value) => {
  if (!value || typeof value !== 'object') return null
  const { source, x, y, size, naturalWidth, naturalHeight } = value
  if (typeof source !== 'string' || !isFraction(x) || !isFraction(y) || !isFraction(size)) return null
  const crop = { source, x, y, size }
  if (Number.isFinite(naturalWidth) && naturalWidth > 0) crop.naturalWidth = naturalWidth
  if (Number.isFinite(naturalHeight) && naturalHeight > 0) crop.naturalHeight = naturalHeight
  return crop
}

const normalizeFabric = (item) => {
  const name = String(item?.name || 'Untitled fabric').trim()
  const reference = String(item?.reference || '').trim()
  const collection = prettyCollection(item?.collection)
  const categories = Array.isArray(item?.categories)
    ? item.categories.map((c) => String(c || '').trim()).filter(Boolean)
    : item?.category
      ? [String(item.category).trim()]
      : []
  const texture = String(item?.texture || '').trim()
  const description = String(item?.description || '').trim()
  const image = String(item?.image || '').trim()
  const createdAt = item?.created_at || item?.createdAt || null
  const featured = item?.featured === true
  const images = Array.isArray(item?.images)
    ? item.images.map((url) => String(url || '').trim()).filter(Boolean)
    : image ? [image] : []
  const specs = Object.fromEntries(
    Object.entries(item?.specs || {}).filter(([key]) => !['Martindale'].includes(key)),
  )
  const published = item?.published !== false
  const sourceBrand = String(item?.source_brand || '').trim() || null
  const sourceUrl = String(item?.source_url || '').trim() || null
  const externalRef = String(item?.external_ref || '').trim() || null

  return {
    id: String(item?.id || makeId(name)),
    name,
    reference: reference || null,
    collection,
    categories,
    texture,
    image,
    images,
    description,
    created_at: createdAt,
    featured,
    specs,
    swatch_image: String(item?.swatch_image || '').trim(),
    pattern_repeat_cm: normalizeRepeatCm(item?.pattern_repeat_cm),
    swatch_source: SWATCH_SOURCES.includes(item?.swatch_source) ? item.swatch_source : '',
    swatch_crop: normalizeSwatchCrop(item?.swatch_crop),
    color_groups: normalizeColourMap(item?.color_groups),
    color_groups_edited: item?.color_groups_edited === true,
    published,
    source_brand: sourceBrand,
    source_url: sourceUrl,
    external_ref: externalRef,
  }
}

export async function uploadFabricImage(file) {
  if (!supabase) return { data: null, error: new Error('Supabase is not configured') }
  const validationError = validateFabricImage(file)
  if (validationError) return { data: null, error: new Error(validationError) }

  const extension = IMAGE_TYPES[file.type]
  const path = `${Date.now()}-${crypto.randomUUID()}.${extension}`
  // Every upload gets a new name, so browsers can keep it for a year.
  const { error } = await supabase.storage.from('fabric-images').upload(path, file, {
    cacheControl: '31536000',
    upsert: false,
    contentType: file.type,
  })

  if (error) return { data: null, error }

  const { data } = supabase.storage.from('fabric-images').getPublicUrl(path)
  // The small copy for cards. A failure here never stops the upload: cards
  // fall back to the full photo, and the admin's "Make thumbnails" retries.
  await makeThumbFromFile(file, data.publicUrl).catch((thumbError) => console.warn('Thumbnail skipped:', thumbError))
  return { data: data.publicUrl, error: null }
}

// Saves the small card copy of a photo at thumbs/<name>.webp. Returns
// { created } (false when the copy was already there) or { error }.
export async function uploadThumb(photoUrl, blob) {
  if (!supabase) return { error: new Error('Supabase is not configured') }
  const path = thumbPathFor(photoUrl)
  if (!path) return { error: new Error('This photo is not in the fabric-images bucket.') }
  const { error } = await supabase.storage.from('fabric-images').upload(path, blob, {
    cacheControl: '31536000',
    upsert: false,
    contentType: 'image/webp',
  })
  if (!error) return { created: true }
  // The copy is already there: nothing to do.
  if (error.statusCode === '409' || error.status === 409 || /exists|duplicate/i.test(error.message || '')) return { created: false }
  return { error }
}

// The storage paths of every small copy already made, as a Set. Storage lists
// at most 1,000 files per request.
export async function fetchThumbPaths() {
  const paths = new Set()
  if (!supabase) return paths
  for (let offset = 0; ;) {
    const { data, error } = await supabase.storage.from('fabric-images')
      .list(THUMB_FOLDER, { limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } })
    if (error) throw error
    if (!data?.length) return paths
    data.forEach(({ name }) => paths.add(`${THUMB_FOLDER}/${name}`))
    offset += data.length
  }
}

async function makeThumbFromFile(file, photoUrl) {
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return
  const bitmap = await createImageBitmap(file)
  try {
    const blob = await encodeThumb(bitmap)
    if (blob.type !== 'image/webp') return // the copy must be WebP to sit at thumbs/<name>.webp
    const { error } = await uploadThumb(photoUrl, blob)
    if (error) throw error
  } finally {
    bitmap.close?.()
  }
}

const SWATCH_TYPES = { 'image/webp': 'webp', 'image/jpeg': 'jpg' }
const MAX_SWATCH_SIZE = 2 * 1024 * 1024

// Uploads a square 3D swatch (WebP, or JPEG where the browser can't encode WebP).
// Each file gets a unique name, so it can be cached for a year.
export async function uploadSwatchImage(blob, { fabricId = '', colorIndex = null } = {}) {
  if (!supabase) return { data: null, error: new Error('Supabase is not configured') }
  const extension = SWATCH_TYPES[blob?.type]
  if (!extension) return { data: null, error: new Error('Swatches must be WebP or JPEG images.') }
  if (blob.size > MAX_SWATCH_SIZE) return { data: null, error: new Error('Swatches must be 2 MB or smaller.') }

  const { error: sessionError } = await ensureAdminSession()
  if (sessionError) return { data: null, error: sessionError }

  const safeId = String(fabricId).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'fabric'
  const colourPart = Number.isInteger(colorIndex) ? `-c${colorIndex}` : ''
  const path = `swatches/${safeId}${colourPart}-${Date.now()}-${crypto.randomUUID()}.${extension}`
  const { error } = await supabase.storage.from('fabric-images').upload(path, blob, {
    cacheControl: '31536000',
    upsert: false,
    contentType: blob.type,
  })
  if (error) return { data: null, error }

  const { data } = supabase.storage.from('fabric-images').getPublicUrl(path)
  return { data: data.publicUrl, error: null }
}

const readFallback = () => {
  if (typeof window === 'undefined') return []

  try {
    const raw = window.localStorage.getItem(FALLBACK_KEY)
    return raw ? JSON.parse(raw).map(normalizeFabric) : []
  } catch {
    return []
  }
}

const writeFallback = (items) => {
  if (typeof window === 'undefined') return

  try {
    window.localStorage.setItem(FALLBACK_KEY, JSON.stringify(items))
  } catch {
    // ignore localStorage write failures
  }
}

export const fabrics = []

export const getCategoryList = (items = []) => ['All', ...new Set(items.flatMap((item) => item.categories || []))]
export const getCollectionList = (items = []) => [...new Set(items.map((item) => item.collection).filter(Boolean))]

const toWritableFabric = (formData) => {
  const normalized = normalizeFabric(formData)
  const row = {
    name: normalized.name,
    reference: normalized.reference,
    collection: normalized.collection,
    categories: normalized.categories,
    description: normalized.description,
    image: normalized.image,
    images: normalized.images,
    featured: normalized.featured,
    specs: normalized.specs,
    swatch_image: normalized.swatch_image,
    pattern_repeat_cm: normalized.pattern_repeat_cm,
    swatch_source: normalized.swatch_source,
    swatch_crop: normalized.swatch_crop,
  }
  if (formData?.texture != null) row.texture = normalized.texture
  addColourFields(row, formData, normalized)
  return stripMissingSwatchFields(row)
}

// Until the 3D preview migration is applied, the swatch columns don't exist.
// Reads then fall back to the old column list so the site keeps working, and
// writes leave out swatch fields that are still empty. A fabric that does have
// a swatch keeps its fields, so the save fails with the database's message.
let swatchColumnsMissing = false
let warnedMissingSwatchColumns = false
const SWATCH_FIELDS = ['swatch_image', 'pattern_repeat_cm', 'swatch_source', 'swatch_crop']

const isMissingSwatchColumn = (error) => (
  ['42703', 'PGRST204'].includes(error?.code) && /swatch_|pattern_repeat_cm/.test(error?.message || '')
)

const noteMissingSwatchColumns = () => {
  swatchColumnsMissing = true
  if (!warnedMissingSwatchColumns) {
    warnedMissingSwatchColumns = true
    console.warn('3D preview columns are missing; apply supabase/migrations/20261220_add_fabric_3d_swatch.sql.')
  }
}

function stripMissingSwatchFields(row) {
  if (!swatchColumnsMissing) return row
  const hasSwatch = row.swatch_image || row.pattern_repeat_cm !== null || row.swatch_source || row.swatch_crop
  if (hasSwatch) return row
  return Object.fromEntries(Object.entries(row).filter(([key]) => !SWATCH_FIELDS.includes(key)))
}

// The colour filter's columns arrive with 20261222_add_fabric_color_groups.
// Until it is applied, reads and writes leave them out.
const COLOUR_COLUMNS = ['color_groups', 'color_groups_edited']
let colourColumnsMissing = false

const isMissingColourColumn = (error) => (
  ['42703', 'PGRST204'].includes(error?.code) && /color_groups/.test(error?.message || '')
)

// Colour fields are written only when the caller sets them.
function addColourFields(row, formData, normalized) {
  for (const key of COLOUR_COLUMNS) {
    if (colourColumnsMissing || formData?.[key] === undefined) delete row[key]
    else row[key] = normalized[key]
  }
}

export const ensureAdminSession = async () => {
  const { data: current } = await supabase.auth.getSession()
  if (!current.session) {
    return { session: null, error: new Error('Your admin session expired. Sign in again and retry.') }
  }

  const { data: refreshed, error } = await supabase.auth.refreshSession()
  const session = refreshed?.session || current.session
  if (error && !session) {
    return { session: null, error: new Error('Your admin session expired. Sign in again and retry.') }
  }

  if (session.user.app_metadata?.role !== 'admin') {
    return { session: null, error: new Error('This account is not allowed to edit fabrics.') }
  }

  return { session, error: null }
}

const BASE_FABRIC_COLUMNS = 'id,name,reference,collection,categories,category,description,image,images,texture,specs,featured,created_at'
const IMPORT_COLUMNS = ['published', 'source_brand', 'source_url', 'external_ref']

// Three groups of columns arrive with migrations that may not be applied yet:
// the import columns (20261219_fabric_import_drafts), the 3D preview's swatch
// columns (20261220_add_fabric_3d_swatch) and the colour filter's columns
// (20261222_add_fabric_color_groups). A missing column makes
// Postgres answer 42703 (undefined column); the query then drops that group
// and runs again, so the catalogue keeps working.
const isMissingColumn = (error) => error?.code === '42703' || /column .* does not exist/i.test(error?.message || '')
let importColumnsMissing = false

const fabricColumns = () => [
  BASE_FABRIC_COLUMNS,
  ...(importColumnsMissing ? [] : IMPORT_COLUMNS),
  ...(swatchColumnsMissing ? [] : SWATCH_FIELDS),
  ...(colourColumnsMissing ? [] : COLOUR_COLUMNS),
].join(',')

// Each retry drops one group, so this runs at most four queries.
async function selectFabrics(build) {
  for (;;) {
    const hasImportColumns = !importColumnsMissing
    const result = await build(fabricColumns(), hasImportColumns)
    if (!isMissingColumn(result.error)) return result
    if (!swatchColumnsMissing && isMissingSwatchColumn(result.error)) noteMissingSwatchColumns()
    else if (!colourColumnsMissing && isMissingColourColumn(result.error)) colourColumnsMissing = true
    else if (!importColumnsMissing) importColumnsMissing = true
    else return result
  }
}

// throwOnError lets the public site show an error state with "Try again"
// instead of an empty catalogue; the admin keeps the old behaviour.
// includeDrafts is for the admin page; the public site only shows published
// fabrics (the database enforces this for visitors too).
export async function fetchFabrics({ throwOnError = false, includeDrafts = false } = {}) {
  if (!supabase) {
    return readFallback()
  }

  // id breaks ties between fabrics added at the same moment.
  const { data, error } = await fetchAllRows((from, to) => selectFabrics((columns, hasImportColumns) => {
    let query = supabase.from('fabrics').select(columns, { count: 'exact' })
    if (hasImportColumns && !includeDrafts) query = query.eq('published', true)
    return query.order('created_at', { ascending: false }).order('id').range(from, to)
  }))

  if (error) {
    console.error('Supabase fabrics fetch error:', error)
    if (throwOnError) throw error
    return []
  }

  const items = (data || []).map(normalizeFabric)
  return items
}

// One fabric by its id, so a shared fabric link can show the page before the
// whole catalogue has loaded.
export async function fetchFabricById(fabricId) {
  if (!supabase || !fabricId) return null
  const { data, error } = await selectFabrics((columns) => supabase
    .from('fabrics')
    .select(columns)
    .eq('id', fabricId)
    .maybeSingle())

  if (error || !data) {
    if (error) console.error('Supabase fabric fetch error:', error)
    return null
  }
  return normalizeFabric(data)
}

const COLOR_COLUMNS = 'id,fabric_id,color_name,image,swatch_image,sort_order'
const LEGACY_COLOR_COLUMNS = 'id,fabric_id,color_name,image,sort_order'

export async function fetchFabricColors(fabricId, { throwOnError = false, raw = false } = {}) {
  if (!supabase) return []
  const queryColors = (columns) => supabase
    .from('fabric_colors')
    .select(columns)
    .eq('fabric_id', fabricId)
    .order('sort_order', { ascending: true })

  let { data, error } = await queryColors(swatchColumnsMissing ? LEGACY_COLOR_COLUMNS : COLOR_COLUMNS)
  if (isMissingSwatchColumn(error)) {
    noteMissingSwatchColumns()
    ;({ data, error } = await queryColors(LEGACY_COLOR_COLUMNS))
  }

  if (error) {
    console.error('Supabase fabric colors fetch error:', error)
    if (throwOnError) throw error
    return []
  }
  // Some brands' colours were saved under their photo's file name
  // ("Babylon_BetweenRivers_B4-97001_Packshot_Web_LR"): show the code only.
  // raw: the admin form edits the saved name, so it gets it unchanged.
  return (data || []).map((row) => ({ ...row, color_name: raw ? row.color_name : shortColourName(row.color_name), swatch_image: String(row.swatch_image || '').trim() }))
}

// Colour photos of several fabrics, as fabric id -> [{ image }].
export async function fetchColourPhotos(fabricIds) {
  const photos = new Map(fabricIds.map((id) => [id, []]))
  if (!supabase || !fabricIds.length) return photos
  const { data, error } = await fetchAllRows((from, to) => supabase
    .from('fabric_colors')
    .select('fabric_id,image', { count: 'exact' })
    .in('fabric_id', fabricIds)
    .order('id')
    .range(from, to))
  if (error) throw error
  for (const row of data) photos.get(row.fabric_id)?.push({ image: row.image })
  return photos
}

// Saves colours found by automatic sorting. A fabric corrected by hand is left
// as it is; saved is false then.
export async function saveColourGroups(fabricId, map) {
  if (!supabase) return { saved: false, error: null }
  const { data, error } = await supabase
    .from('fabrics')
    .update({ color_groups: map })
    .eq('id', fabricId)
    .eq('color_groups_edited', false)
    .select('id')
  if (error) {
    return { saved: false, error: isMissingColourColumn(error) ? new Error('Run the colour filter migration in Supabase first.') : error }
  }
  return { saved: Boolean(data?.length), error: null }
}

export const colourFilterReady = () => Boolean(supabase) && !colourColumnsMissing

export async function saveFabricColors(fabricId, colors) {
  if (!supabase) return { error: null }
  const { error: sessionError } = await ensureAdminSession()
  if (sessionError) return { error: sessionError }

  const { error: deleteError } = await supabase
    .from('fabric_colors')
    .delete()
    .eq('fabric_id', fabricId)
  if (deleteError) return { error: deleteError }

  // Every row is deleted and re-inserted, so the insert must carry each
  // colour's 3D swatch or a save would wipe them.
  const keepSwatches = !swatchColumnsMissing || colors.some((c) => c.swatch_image?.trim())
  const rows = colors
    .filter((c) => c.color_name?.trim() && c.image?.trim())
    .map((c, index) => ({
      fabric_id: fabricId,
      color_name: c.color_name.trim(),
      image: c.image.trim(),
      ...(keepSwatches ? { swatch_image: (c.swatch_image || '').trim() } : {}),
      sort_order: index,
    }))

  if (!rows.length) return { error: null }

  const { error: insertError } = await supabase.from('fabric_colors').insert(rows)
  return { error: insertError }
}

export async function createFabric(formData) {
  const payload = normalizeFabric({ ...formData, id: makeId(formData?.name) })
  const { created_at: _createdAt, ...normalizedInsert } = payload
  const insertPayload = stripMissingSwatchFields(normalizedInsert)
  addColourFields(insertPayload, formData, payload)
  // Import fields go to the database only when the importer sets them, so the
  // normal Add form keeps working before the import migration is applied.
  for (const key of IMPORT_COLUMNS) {
    if (formData?.[key] === undefined) delete insertPayload[key]
  }

  if (!supabase) {
    const current = readFallback()
    const next = [payload, ...current]
    writeFallback(next)
    return { data: [payload], error: null }
  }

  const { error: sessionError } = await ensureAdminSession()
  if (sessionError) return { data: null, error: sessionError }

  let { data, error } = await supabase
    .from('fabrics')
    .insert([insertPayload])
    .select()
    .single()

  if (error?.code === '23505' && error.message?.includes('fabrics_pkey')) {
    const retryPayload = { ...insertPayload, id: makeId(payload.name) }
    const retryResult = await supabase
      .from('fabrics')
      .insert([retryPayload])
      .select()
      .single()
    data = retryResult.data
    error = retryResult.error
  }

  if (error) {
    console.error('Supabase insert error:', error)
    return { data: null, error }
  }

  const saved = normalizeFabric(data)
  const current = readFallback()
  const next = [saved, ...current.filter((item) => item.id !== saved.id)]
  writeFallback(next)

  return { data: saved, error: null }
}

export async function updateFabric(id, formData) {
  const fabricId = String(id || '').trim()
  const payload = toWritableFabric({ ...formData, id: fabricId })

  if (!supabase) {
    const current = readFallback()
    const next = current.map((item) => (item.id === fabricId ? { ...item, ...payload, id: fabricId } : item))
    writeFallback(next)
    return { data: { ...payload, id: fabricId }, error: null }
  }

  const { error: sessionError } = await ensureAdminSession()
  if (sessionError) return { data: null, error: sessionError }

  const { data, error } = await supabase
    .from('fabrics')
    .update(payload)
    .eq('id', fabricId)
    .select()

  if (error) {
    console.error('Supabase update error:', error)
    return { data: null, error }
  }

  const row = Array.isArray(data) ? data[0] : data
  if (!row) {
    const { data: existing } = await supabase.from('fabrics').select('id').eq('id', fabricId).maybeSingle()
    return {
      data: null,
      error: new Error(
        existing
          ? 'No fabric was updated. Sign out, sign back in so your admin role is on this session, then try again.'
          : 'No fabric was updated. Refresh the list and verify that this fabric still exists.',
      ),
    }
  }

  const updated = normalizeFabric(row)
  const current = readFallback()
  const next = current.map((item) => (item.id === fabricId ? updated : item))
  writeFallback(next)

  return { data: updated, error: null }
}

export async function bulkUpdateFeatured(ids, featured) {
  const fabricIds = [...new Set(ids.map((id) => String(id).trim()).filter(Boolean))]
  if (!fabricIds.length) return { data: [], error: null }

  if (!supabase) {
    const current = readFallback()
    const updated = current.map((item) => (fabricIds.includes(item.id) ? { ...item, featured } : item))
    writeFallback(updated)
    return { data: updated.filter((item) => fabricIds.includes(item.id)), error: null }
  }

  const { error: sessionError } = await ensureAdminSession()
  if (sessionError) return { data: null, error: sessionError }

  const { data, error } = await supabase
    .from('fabrics')
    .update({ featured })
    .in('id', fabricIds)
    .select()

  if (error) {
    console.error('Supabase bulk featured update error:', error)
    return { data: null, error }
  }

  const updated = (data || []).map(normalizeFabric)
  const current = readFallback()
  const updatedById = new Map(updated.map((item) => [item.id, item]))
  writeFallback(current.map((item) => updatedById.get(item.id) || item))
  return { data: updated, error: null }
}

export async function bulkDeleteFabrics(ids) {
  const fabricIds = [...new Set(ids.map((id) => String(id).trim()).filter(Boolean))]
  if (!fabricIds.length) return { error: null }

  if (!supabase) {
    writeFallback(readFallback().filter((item) => !fabricIds.includes(item.id)))
    return { error: null }
  }

  const { error: sessionError } = await ensureAdminSession()
  if (sessionError) return { error: sessionError }

  const { error } = await supabase
    .from('fabrics')
    .delete()
    .in('id', fabricIds)

  if (error) {
    console.error('Supabase bulk delete error:', error)
    return { error }
  }

  writeFallback(readFallback().filter((item) => !fabricIds.includes(item.id)))
  return { error: null }
}

export async function deleteFabric(id) {
  if (!supabase) {
    const current = readFallback()
    const next = current.filter((item) => item.id !== id)
    writeFallback(next)
    return { error: null }
  }

  const { error: sessionError } = await ensureAdminSession()
  if (sessionError) return { error: sessionError }

  const { error } = await supabase
    .from('fabrics')
    .delete()
    .eq('id', id)

  if (error) {
    console.error('Supabase delete error:', error)
    return { error }
  }

  const current = readFallback()
  const next = current.filter((item) => item.id !== id)
  writeFallback(next)

  return { error: null }
}

// Publish or hide fabrics (imported fabrics arrive hidden).
export async function setFabricsPublished(ids, published) {
  const fabricIds = [...new Set(ids.map((id) => String(id).trim()).filter(Boolean))]
  if (!fabricIds.length || !supabase) return { data: [], error: null }

  const { error: sessionError } = await ensureAdminSession()
  if (sessionError) return { data: null, error: sessionError }

  const { data, error } = await supabase
    .from('fabrics')
    .update({ published: published === true })
    .in('id', fabricIds)
    .select()

  if (error) {
    console.error('Supabase publish update error:', error)
    return { data: null, error: isMissingColumn(error) ? new Error('Run the fabric import migration in Supabase first.') : error }
  }
  return { data: (data || []).map(normalizeFabric), error: null }
}

// Which of these brand page links were already imported, as link -> { id, collection }.
export async function findImportedFabrics(sourceUrls = []) {
  const urls = [...new Set(sourceUrls.filter(Boolean))]
  if (!urls.length || !supabase) return new Map()
  const found = new Map()
  // Small batches: the links go in the request address, and long brand links
  // (Jannelli&Volpi) make a batch of 100 too long for the server to accept.
  for (let i = 0; i < urls.length; i += 20) {
    const { data, error } = await supabase
      .from('fabrics')
      .select('id,source_url,collection')
      .in('source_url', urls.slice(i, i + 20))
    if (error) {
      if (isMissingColumn(error)) throw new Error('Run the fabric import migration in Supabase first.')
      throw error
    }
    for (const row of data || []) found.set(row.source_url, { id: row.id, collection: row.collection || '' })
  }
  return found
}

// Fill in collection names on fabrics that have none: [{ id, collection }].
export async function setFabricCollections(updates = []) {
  const list = updates.filter((u) => u.id && String(u.collection || '').trim())
  if (!list.length || !supabase) return { saved: 0, error: null }
  const { error: sessionError } = await ensureAdminSession()
  if (sessionError) return { saved: 0, error: sessionError }
  let saved = 0
  for (const { id, collection } of list) {
    const { error } = await supabase.from('fabrics').update({ collection: String(collection).trim() }).eq('id', id)
    if (error) return { saved, error }
    saved += 1
  }
  return { saved, error: null }
}

export const categories = ['All']
export const collections = []