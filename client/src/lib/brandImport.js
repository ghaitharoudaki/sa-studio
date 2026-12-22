// Browser side of the brand importer. The server function (/api/brand-import)
// reads brand pages; this file turns each product into a hidden draft:
// pictures are converted to WebP and stored in Supabase like hand-added ones.

import { supabase } from './supabase'
import { createFabric, saveFabricColors, uploadFabricImage, optimizeImageFile, validateFabricImage } from '../data/fabrics'
import { buildColourMap } from './colourGroups'
import { readPhotoColours } from './readColours'

const ENDPOINT = '/api/brand-import'
const MAX_MAIN_IMAGES = 8
const MAX_COLOURS = 24
// Pictures copied at the same time for one product. Brand pictures come from
// their image servers (CDNs), so a few at once is fine.
const IMAGE_WORKERS = 4

// Runs fn over items with at most `limit` running at once, keeping order.
export async function mapLimit(items, limit, fn) {
  const results = new Array(items.length)
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const index = next
      next += 1
      results[index] = await fn(items[index], index)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return results
}

async function authHeader() {
  const { data } = await supabase.auth.getSession()
  const token = data?.session?.access_token
  if (!token) throw new Error('Your admin session expired. Sign in again and retry.')
  return { Authorization: `Bearer ${token}` }
}

async function readError(res) {
  try {
    const body = await res.json()
    return body?.error || `HTTP ${res.status}`
  } catch {
    return res.status === 404 ? 'The importer is not deployed yet.' : `HTTP ${res.status}`
  }
}

export async function callImporter(body) {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(await authHeader()) },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const error = new Error(await readError(res))
    error.status = res.status
    throw error
  }
  return res.json()
}

export const listBrands = () => callImporter({ action: 'brands' }).then((r) => r.brands || [])

export const findProducts = (brand, query) => callImporter({ action: 'collection', brand, query })

export const readProduct = (brand, url, collection) => callImporter({ action: 'product', brand, url, collection })
  .then((r) => r.product)

async function fetchImageBlob(brand, url) {
  const params = new URLSearchParams({ action: 'image', brand, url })
  const res = await fetch(`${ENDPOINT}?${params}`, { headers: await authHeader() })
  if (!res.ok) throw new Error(await readError(res))
  return res.blob()
}

// Reads a product and its main picture for the "pick what to import" list.
// The picture comes back as a blob: URL, because the site's security policy
// doesn't allow pictures from brand sites. Revoke it when done.
export async function previewProduct(brand, url, collection) {
  const product = await readProduct(brand, url, collection)
  let imageUrl = ''
  const first = product.swatch || product.images?.[0]
  // The list only needs a small picture: try the brand's resized copy first.
  for (const url of [product.imageFallbacks?.[first], first].filter(Boolean)) {
    try {
      imageUrl = URL.createObjectURL(await fetchImageBlob(brand, url))
      break
    } catch {
      imageUrl = ''
    }
  }
  return { product, imageUrl }
}

async function fetchImageFile(brand, url, maxDimension) {
  const blob = await fetchImageBlob(brand, url)
  const type = (blob.type || '').split(';')[0]
  const name = (url.split('/').pop() || 'image').split('?')[0] || 'image'
  const original = new File([blob], name, { type: type || 'image/jpeg' })
  const webp = await optimizeImageFile(original, { maxDimension, quality: 0.86, type: 'image/webp' })
  const problem = validateFabricImage(webp)
  if (problem) throw new Error(problem)
  return webp
}

// Tries the full-size picture first, then the brand's resized copy. Returns
// the saved picture's address and its main colours, for the colour filter.
async function copyImage(brand, url, maxDimension, fallbacks = {}) {
  let file
  try {
    file = await fetchImageFile(brand, url, maxDimension)
  } catch (error) {
    if (!fallbacks[url]) throw error
    file = await fetchImageFile(brand, fallbacks[url], maxDimension)
  }
  // A picture whose colours can't be read is still imported.
  const [{ data, error }, colours] = await Promise.all([uploadFabricImage(file), readPhotoColours(file).catch(() => [])])
  if (error) throw error
  return { url: data, colours }
}

// Saves one brand product as a hidden draft. Returns the new fabric and any
// warnings (pictures that failed, missing fields).
export async function importProduct(brand, link, { collection = '', category = '', product: preread = null, onStep = () => {} } = {}) {
  onStep('reading')
  const product = preread || await readProduct(brand, link, collection)
  const warnings = []
  if (product.swatchGuessed) warnings.push('No flat swatch was recognised, so check the main picture.')

  onStep('images')
  // Copy every picture once, several at a time. A colour that uses the same
  // picture as the main image reuses the upload.
  const copies = new Map()
  const copyOnce = (url, maxDimension) => {
    if (!copies.has(url)) copies.set(url, copyImage(brand, url, maxDimension, product.imageFallbacks))
    return copies.get(url)
  }
  const mainUrls = (product.images || []).slice(0, MAX_MAIN_IMAGES)
  const colourList = (product.colors || []).slice(0, MAX_COLOURS)
  const jobs = [
    ...mainUrls.map((url) => ({ url, maxDimension: 2400 })),
    ...colourList.map((color) => ({ url: color.image, maxDimension: 1600 })),
  ]
  const settled = await mapLimit(jobs, IMAGE_WORKERS, (job) => copyOnce(job.url, job.maxDimension)
    .then((value) => ({ value }), (error) => ({ error })))

  const images = []
  settled.slice(0, mainUrls.length).forEach((result) => {
    if (result.error) warnings.push(`Picture skipped: ${result.error.message}`)
    else images.push(result.value.url)
  })
  const colors = []
  const coloursByUrl = new Map(settled.filter((result) => result.value).map(({ value }) => [value.url, value.colours]))
  settled.slice(mainUrls.length).forEach((result, index) => {
    const color = colourList[index]
    if (result.error) warnings.push(`Colour ${color.name || ''} skipped: ${result.error.message}`)
    else colors.push({ color_name: color.name || `Colour ${colors.length + 1}`, image: result.value.url })
  })

  if (!images.length && colors.length) images.push(colors[0].image)
  if (!images.length) warnings.push('No pictures were found.')
  if (!product.specs || !Object.keys(product.specs).length) warnings.push('No specs were found.')

  const colourMap = buildColourMap(coloursByUrl.get(images[0]) || [], colors.map(({ image }) => ({ image, found: coloursByUrl.get(image) })))

  onStep('saving')
  const { data: fabric, error } = await createFabric({
    name: product.name,
    reference: product.reference || '',
    collection: product.collection || collection,
    categories: category ? [category] : product.categories,
    description: product.description || '',
    image: images[0] || '',
    images,
    specs: product.specs || {},
    featured: false,
    published: false,
    source_brand: brand,
    source_url: product.sourceUrl || link,
    external_ref: product.externalRef || null,
    // Nothing read: left as "not sorted yet", so the admin's sort can retry.
    color_groups: Object.keys(colourMap).length ? colourMap : null,
  })
  if (error) {
    if (error.code === '23505') throw new Error('Already imported.')
    if (error.code === '42703' || /column .* does not exist/i.test(error.message || '')) {
      throw new Error('Run the fabric import migration in Supabase first.')
    }
    throw error
  }

  if (colors.length) {
    const { error: colorError } = await saveFabricColors(fabric.id, colors)
    if (colorError) warnings.push(`Colours not saved: ${colorError.message}`)
  }

  return { fabric, warnings }
}
