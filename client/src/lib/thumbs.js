// Small copies of catalogue photos for cards, swatches and lists.
//
// Supabase's free plan has no on-the-fly image resizing, so every photo in the
// fabric-images bucket gets a small WebP copy at a fixed place:
//   fabric-images/<name>.<ext>  ->  fabric-images/thumbs/<name>.webp
// Cards show the copy and fall back to the original if the copy isn't there
// yet (older photos until the admin's "Make thumbnails" has run). The large
// view, the lightbox and the 3D preview keep using the original.

export const THUMB_FOLDER = 'thumbs'
export const THUMB_MAX_PX = 640
export const THUMB_QUALITY = 0.8

const PUBLIC_MARKER = '/storage/v1/object/public/fabric-images/'

// Storage path of a public fabric-images URL, or '' for anything else.
export const storagePathOf = (url = '') => {
  const value = String(url || '')
  const at = value.indexOf(PUBLIC_MARKER)
  if (at < 0) return ''
  const path = value.slice(at + PUBLIC_MARKER.length).split(/[?#]/)[0]
  return path ? decodeURIComponent(path) : ''
}

// Where the small copy of this photo lives, as a storage path ('' if none).
// 3D swatches are already small, and a thumb never gets a thumb of its own.
export const thumbPathFor = (url = '') => {
  const path = storagePathOf(url)
  if (!path || /^(thumbs|swatches)\//.test(path)) return ''
  return `${THUMB_FOLDER}/${path.replace(/\.[a-z0-9]+$/i, '')}.webp`
}

// The public URL of the small copy, or '' when this photo can't have one.
export const thumbUrlFor = (url = '') => {
  const thumbPath = thumbPathFor(url)
  if (!thumbPath) return ''
  const value = String(url)
  const base = value.slice(0, value.indexOf(PUBLIC_MARKER) + PUBLIC_MARKER.length)
  return `${base}${thumbPath.split('/').map(encodeURIComponent).join('/')}`
}

// Splits photos into those that still need a small copy and the number that
// have one. existing: the storage paths already in thumbs/.
export function photosWithoutThumb(urls, existing) {
  const withPath = [...urls].filter((url) => thumbPathFor(url))
  const missing = withPath.filter((url) => !existing.has(thumbPathFor(url)))
  return { missing, present: withPath.length - missing.length }
}

// Draws an image (HTMLImageElement or ImageBitmap) at most maxPx on its long
// side and encodes it as WebP (JPEG where the browser can't encode WebP).
export async function encodeThumb(image, { maxPx = THUMB_MAX_PX, quality = THUMB_QUALITY } = {}) {
  const width = image.naturalWidth || image.width
  const height = image.naturalHeight || image.height
  if (!width || !height) throw new Error('empty-image')
  const scale = Math.min(1, maxPx / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  const context = canvas.getContext('2d')
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  const toBlob = (type) => new Promise((resolve) => canvas.toBlob(resolve, type, quality))
  const webp = await toBlob('image/webp')
  if (webp?.type === 'image/webp') return webp
  const jpeg = await toBlob('image/jpeg')
  if (!jpeg) throw new Error('encode-failed')
  return jpeg
}
