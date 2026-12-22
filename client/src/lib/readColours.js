// Reads the main colours of photos in the browser, for the colour filter.
import { buildColourMap, groupsFromPixels } from './colourGroups.js'
import { loadCroppableImage } from './swatchImage.js'

const READ_PX = 96

// source: a photo's address, or a File/Blob that is being uploaded.
export async function readPhotoColours(source) {
  const src = typeof source === 'string' ? source : URL.createObjectURL(source)
  try {
    const image = await loadCroppableImage(src)
    const scale = Math.min(1, READ_PX / Math.max(image.naturalWidth, image.naturalHeight))
    const width = Math.max(1, Math.round(image.naturalWidth * scale))
    const height = Math.max(1, Math.round(image.naturalHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d', { willReadFrequently: true })
    context.imageSmoothingQuality = 'high'
    context.drawImage(image, 0, 0, width, height)
    return groupsFromPixels(context.getImageData(0, 0, width, height).data, width, height)
  } finally {
    if (typeof source !== 'string') URL.revokeObjectURL(src)
  }
}

// The colour map of a fabric's main photo and its colourways ([{ image }]), or
// null if any photo couldn't be read: a map with colours missing would be saved
// as sorted and never tried again.
export async function detectColourMap({ image, colours = [] }) {
  // A few at a time: these are full-size photos.
  const urls = [...new Set([image, ...colours.map((colour) => colour.image)].filter(Boolean))]
  const found = new Map()
  let next = 0
  try {
    await Promise.all(Array.from({ length: Math.min(4, urls.length) }, async () => {
      while (next < urls.length) {
        const url = urls[next]
        next += 1
        found.set(url, await readPhotoColours(url))
      }
    }))
  } catch {
    return null
  }
  if (!found.size) return null
  return buildColourMap(found.get(image) || [], colours.map((colour) => ({ image: colour.image, found: found.get(colour.image) || [] })))
}
