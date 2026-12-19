// Browser side of the brand importer. The server function (/api/brand-import)
// reads brand pages; this file turns each product into a hidden draft:
// pictures are converted to WebP and stored in Supabase like hand-added ones.

import { supabase } from './supabase'
import { createFabric, saveFabricColors, uploadFabricImage, optimizeImageFile, validateFabricImage } from '../data/fabrics'

const ENDPOINT = '/api/brand-import'
const MAX_MAIN_IMAGES = 8
const MAX_COLOURS = 24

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
  if (!res.ok) throw new Error(await readError(res))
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
  for (const url of [first, product.imageFallbacks?.[first]].filter(Boolean)) {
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

// Tries the full-size picture first, then the brand's resized copy.
async function copyImage(brand, url, maxDimension, fallbacks = {}) {
  let file
  try {
    file = await fetchImageFile(brand, url, maxDimension)
  } catch (error) {
    if (!fallbacks[url]) throw error
    file = await fetchImageFile(brand, fallbacks[url], maxDimension)
  }
  const { data, error } = await uploadFabricImage(file)
  if (error) throw error
  return data
}

// Saves one brand product as a hidden draft. Returns the new fabric and any
// warnings (pictures that failed, missing fields).
export async function importProduct(brand, link, { collection = '', category = '', product: preread = null, onStep = () => {} } = {}) {
  onStep('reading')
  const product = preread || await readProduct(brand, link, collection)
  const warnings = []
  if (product.swatchGuessed) warnings.push('No flat swatch was recognised, so check the main picture.')

  onStep('images')
  const images = []
  for (const url of (product.images || []).slice(0, MAX_MAIN_IMAGES)) {
    try {
      images.push(await copyImage(brand, url, 2400, product.imageFallbacks))
    } catch (error) {
      warnings.push(`Picture skipped: ${error.message}`)
    }
  }

  const colors = []
  for (const color of (product.colors || []).slice(0, MAX_COLOURS)) {
    try {
      colors.push({ color_name: color.name || `Colour ${colors.length + 1}`, image: await copyImage(brand, color.image, 1600, product.imageFallbacks) })
    } catch (error) {
      warnings.push(`Colour ${color.name || ''} skipped: ${error.message}`)
    }
  }

  if (!images.length && colors.length) images.push(colors[0].image)
  if (!images.length) warnings.push('No pictures were found.')
  if (!product.specs || !Object.keys(product.specs).length) warnings.push('No specs were found.')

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
