// Canvas helpers for making 3D swatches in the admin form. Swatches are always
// saved as power-of-two squares (1024, 512 or 256 px), scaled down from the
// crop and never up, so mipmaps and repeat wrapping behave in WebGL.

export const SWATCH_SIZES = [1024, 512, 256]
export const MIN_SWATCH_PX = 256
export const LOW_RES_SWATCH_PX = 512

export const swatchOutputSize = (sourcePx) => SWATCH_SIZES.find((size) => size <= sourcePx) || 0

const withCacheBuster = (src) => `${src}${src.includes('?') ? '&' : '?'}cors=1`

const loadOnce = (src) => new Promise((resolve, reject) => {
  const image = new Image()
  // Supabase public storage sends CORS headers, so saved photos can be drawn
  // to a canvas and exported. Local blob: files are same-origin anyway.
  if (!src.startsWith('blob:') && !src.startsWith('data:')) image.crossOrigin = 'anonymous'
  image.decoding = 'async'
  image.onload = () => resolve(image)
  image.onerror = () => reject(new Error('image-load-failed'))
  image.src = src
})

// Loads a photo so it can be cropped. A photo shown earlier without CORS may
// be cached without CORS headers, so a failed load is retried once with a
// cache-busting query. Rejects with { code: 'cors' } if it still can't be used.
export async function loadCroppableImage(src) {
  try {
    return await loadOnce(src)
  } catch {
    if (src.startsWith('blob:') || src.startsWith('data:')) throw Object.assign(new Error('load'), { code: 'load' })
    try {
      return await loadOnce(withCacheBuster(src))
    } catch {
      throw Object.assign(new Error('cors'), { code: 'cors' })
    }
  }
}

const canvasToBlob = (canvas, type, quality) => new Promise((resolve) => {
  canvas.toBlob((blob) => resolve(blob), type, quality)
})

// Draws the square { sx, sy, side } (source pixels) of the image to a
// power-of-two canvas and encodes it: WebP at 0.85, or JPEG at 0.88 where the
// browser can't encode WebP. Throws a SecurityError if the canvas is tainted.
export async function encodeSwatch(image, { sx, sy, side }) {
  const outputSize = swatchOutputSize(side)
  if (!outputSize) throw Object.assign(new Error('too-small'), { code: 'too-small' })

  const canvas = document.createElement('canvas')
  canvas.width = outputSize
  canvas.height = outputSize
  const context = canvas.getContext('2d')
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, sx, sy, side, side, 0, 0, outputSize, outputSize)

  // getImageData throws a SecurityError right away on a tainted canvas,
  // where toBlob would only fail later.
  context.getImageData(0, 0, 1, 1)

  const webp = await canvasToBlob(canvas, 'image/webp', 0.85)
  if (webp?.type === 'image/webp') return { blob: webp, fallback: false, outputSize }

  const jpeg = await canvasToBlob(canvas, 'image/jpeg', 0.88)
  if (!jpeg) throw Object.assign(new Error('encode-failed'), { code: 'encode-failed' })
  return { blob: jpeg, fallback: true, outputSize }
}

export const isSecurityError = (error) => error?.name === 'SecurityError'
