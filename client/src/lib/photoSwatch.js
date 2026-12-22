// Turns a product photo into a stand-in 3D swatch, for fabrics and colours
// that don't have a real one yet. A photo isn't a clean repeat, so this gets as
// close as the browser can: plain margins (a studio background, the white
// around a trim) are trimmed, the centre square is kept, and it's scaled down
// to a power-of-two size. A mural's photo is used whole: it is a flat shot of
// the design, and its plain sky or ground is part of it. Used by the 3D viewer
// and scripts/check-swatch-math.mjs.
import { loadCroppableImage, swatchOutputSize } from './swatchImage.js'

const ANALYSIS_PX = 160
const CHANNEL_TOLERANCE = 18
const MARGIN_SHARE = 0.97
const MIN_CONTENT_SHARE = 0.2
export const MAX_PHOTO_SWATCH_PX = 1024
// Share of the square cut from each side of a photo tile: a light or shaded
// edge in the photo would otherwise show as a seam wherever the tile repeats.
const TILE_INSET = 0.02
export const MAX_PHOTO_PANEL_PX = 2048

// The part of an RGBA image that isn't plain margin: { x, y, width, height }.
// The margin is transparent pixels, or the corners' colour when all four
// corners agree. A row or column is margin when nearly all of it matches. If
// almost nothing is left (a plain fabric looks like one big margin), the whole
// image is kept.
export function photoContentBox(data, width, height, minShare = MIN_CONTENT_SHARE) {
  const whole = { x: 0, y: 0, width, height }
  if (width < 3 || height < 3) return whole
  const at = (x, y) => (y * width + x) * 4
  const transparent = (i) => data[i + 3] < 16
  const corners = [at(0, 0), at(width - 1, 0), at(0, height - 1), at(width - 1, height - 1)]
  const sameColour = (i, j) => Math.abs(data[i] - data[j]) <= CHANNEL_TOLERANCE
    && Math.abs(data[i + 1] - data[j + 1]) <= CHANNEL_TOLERANCE
    && Math.abs(data[i + 2] - data[j + 2]) <= CHANNEL_TOLERANCE

  let isMargin
  if (corners.every(transparent)) {
    isMargin = transparent
  } else if (corners.every((i) => !transparent(i) && sameColour(i, corners[0]))) {
    isMargin = (i) => transparent(i) || sameColour(i, corners[0])
  } else {
    return whole
  }

  const rowIsMargin = (y, x0, x1) => {
    let count = 0
    for (let x = x0; x <= x1; x += 1) if (isMargin(at(x, y))) count += 1
    return count >= MARGIN_SHARE * (x1 - x0 + 1)
  }
  const columnIsMargin = (x, y0, y1) => {
    let count = 0
    for (let y = y0; y <= y1; y += 1) if (isMargin(at(x, y))) count += 1
    return count >= MARGIN_SHARE * (y1 - y0 + 1)
  }

  let top = 0
  while (top < height && rowIsMargin(top, 0, width - 1)) top += 1
  if (top === height) return whole
  let bottom = height - 1
  while (bottom > top && rowIsMargin(bottom, 0, width - 1)) bottom -= 1
  let left = 0
  while (left < width && columnIsMargin(left, top, bottom)) left += 1
  let right = width - 1
  while (right > left && columnIsMargin(right, top, bottom)) right -= 1

  // Step one pixel in from each trimmed side, so a soft edge stays out.
  if (top > 0 && bottom - top > 2) top += 1
  if (bottom < height - 1 && bottom - top > 2) bottom -= 1
  if (left > 0 && right - left > 2) left += 1
  if (right < width - 1 && right - left > 2) right -= 1

  const box = { x: left, y: top, width: right - left + 1, height: bottom - top + 1 }
  if (box.width < minShare * width || box.height < minShare * height) return whole
  return box
}

// The largest square in the middle of a box.
export function centreSquare({ x, y, width, height }) {
  const side = Math.min(width, height)
  return { x: x + (width - side) / 2, y: y + (height - side) / 2, side }
}

// Loads a photo and finds the part that isn't margin, in source pixels.
// Rejects if the photo can't be loaded or read (no CORS headers).
async function loadTrimmedPhoto(src) {
  const image = await loadCroppableImage(src)
  const width = image.naturalWidth || image.width
  const height = image.naturalHeight || image.height

  // Find the margins on a small copy: it's quick, and enough to see them.
  const scale = Math.min(1, ANALYSIS_PX / Math.max(width, height))
  const probeWidth = Math.max(1, Math.round(width * scale))
  const probeHeight = Math.max(1, Math.round(height * scale))
  const probe = document.createElement('canvas')
  probe.width = probeWidth
  probe.height = probeHeight
  const probeContext = probe.getContext('2d', { willReadFrequently: true })
  probeContext.drawImage(image, 0, 0, probeWidth, probeHeight)
  const box = photoContentBox(probeContext.getImageData(0, 0, probeWidth, probeHeight).data, probeWidth, probeHeight)

  const toSourceX = width / probeWidth
  const toSourceY = height / probeHeight
  return {
    image,
    box: {
      x: box.x * toSourceX,
      y: box.y * toSourceY,
      width: box.width * toSourceX,
      height: box.height * toSourceY,
    },
  }
}

// A square canvas to use as a swatch texture: the middle of the trimmed photo.
export async function photoSwatchCanvas(src, maxPx = MAX_PHOTO_SWATCH_PX) {
  const { image, box } = await loadTrimmedPhoto(src)
  const whole = centreSquare(box)
  const inset = whole.side * TILE_INSET
  const square = { x: whole.x + inset, y: whole.y + inset, side: whole.side - inset * 2 }
  const size = Math.min(maxPx, swatchOutputSize(square.side) || Math.max(1, Math.round(square.side)))

  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, size, size)
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, square.x, square.y, square.side, square.side, 0, 0, size, size)
  return canvas
}

// A border: the whole strip from a photo of one laid flat across a plain
// background, edge to edge, at most maxPx long.
export async function photoStripCanvas(src, maxPx = MAX_PHOTO_PANEL_PX) {
  const { image, box } = await loadTrimmedPhoto(src)
  const inset = box.width * TILE_INSET
  const width = box.width - inset * 2
  const scale = Math.min(1, maxPx / width)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(box.height * scale))
  const context = canvas.getContext('2d')
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, box.x + inset, box.y, width, box.height, 0, 0, canvas.width, canvas.height)
  return canvas
}

// A mural or wall panel: the whole photo, uncut, in its own proportions, at
// most maxPx on its longer side.
export async function photoPanelCanvas(src, maxPx = MAX_PHOTO_PANEL_PX) {
  const image = await loadCroppableImage(src)
  const width = image.naturalWidth || image.width
  const height = image.naturalHeight || image.height
  const scale = Math.min(1, maxPx / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  const context = canvas.getContext('2d')
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return canvas
}
