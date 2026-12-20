// Surfaces for the optional room view, drawn once on a canvas in code: an oak
// plank floor, a wool rug and stone paving. No image files to download.
// Each texture tiles seamlessly; the *_TILE_METRES constants give the real
// size of one tile.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

// Small seeded random generator, so every visit draws the same floor.
function seededRandom(seed) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return { canvas, context: canvas.getContext('2d') }
}

function toTexture(canvas, { repeat = true, anisotropy = 1 } = {}) {
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = anisotropy
  if (repeat) {
    texture.wrapS = RepeatWrapping
    texture.wrapT = RepeatWrapping
  }
  return texture
}

const rgb = ([r, g, b], alpha = 1) => `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${alpha})`
const shift = (colour, amount) => colour.map((c) => Math.min(255, Math.max(0, c + amount)))

// Fine speckle over the whole canvas, for wool and stone.
function speckle(context, width, height, random, count, colours) {
  for (let i = 0; i < count; i += 1) {
    context.fillStyle = colours[Math.floor(random() * colours.length)]
    context.fillRect(random() * width, random() * height, 1 + random() * 1.5, 1 + random() * 1.5)
  }
}

// Light natural oak planks, 18 cm wide, running away from the camera.
export const OAK_TILE_METRES = 2
export function makeOakTexture(anisotropy) {
  const size = 1024
  const columns = 11
  const plankWidth = size / columns
  const random = seededRandom(7)
  const { canvas, context } = makeCanvas(size, size)
  const base = [201, 164, 118]

  for (let column = 0; column < columns; column += 1) {
    const x = column * plankWidth
    let y = random() * size
    let covered = 0
    while (covered < size) {
      const length = Math.min(size - covered, 420 + random() * 400)
      const colour = shift(base, (random() - 0.5) * 30)
      // A plank can run off the bottom edge and on again at the top.
      for (const offset of [0, -size]) {
        const top = y + offset
        if (top + length < 0 || top > size) continue
        context.fillStyle = rgb(colour)
        context.fillRect(x, top, plankWidth, length)
        // Grain: long, slightly wavy darker and lighter strokes.
        for (let line = 0; line < 14; line += 1) {
          const gx = x + 3 + random() * (plankWidth - 6)
          context.strokeStyle = rgb(shift(colour, random() < 0.6 ? -26 : 16), 0.35 + random() * 0.3)
          context.lineWidth = 0.6 + random() * 1.4
          context.beginPath()
          context.moveTo(gx, top)
          const wave = 1.5 + random() * 3
          const turns = 1 + random()
          for (let step = 0; step <= length; step += 24) {
            context.lineTo(gx + Math.sin((step / length) * Math.PI * turns) * wave, top + step)
          }
          context.stroke()
        }
        // The joint at the plank's end.
        context.fillStyle = 'rgba(92, 64, 40, 0.55)'
        context.fillRect(x, top + length - 1.5, plankWidth, 1.5)
      }
      y = (y + length) % size
      covered += length
    }
    // The joint along the plank's side.
    context.fillStyle = 'rgba(92, 64, 40, 0.6)'
    context.fillRect(x + plankWidth - 1.5, 0, 1.5, size)
  }
  return toTexture(canvas, { anisotropy })
}

// A cream wool rug with a taupe border; drawn for one rug, not tiled.
export function makeRugTexture() {
  const width = 1024
  const height = 720
  const random = seededRandom(11)
  const { canvas, context } = makeCanvas(width, height)
  context.fillStyle = '#E7DFD1'
  context.fillRect(0, 0, width, height)
  speckle(context, width, height, random, 26000, ['rgba(255,255,255,0.35)', 'rgba(160,145,120,0.22)', 'rgba(120,105,85,0.15)'])

  const band = (inset, thickness, colour) => {
    context.strokeStyle = colour
    context.lineWidth = thickness
    context.strokeRect(inset, inset, width - inset * 2, height - inset * 2)
  }
  band(34, 22, 'rgba(150, 134, 110, 0.85)')
  band(62, 4, 'rgba(150, 134, 110, 0.7)')
  speckle(context, width, height, random, 9000, ['rgba(255,255,255,0.18)', 'rgba(110,95,75,0.12)'])
  return toTexture(canvas, { repeat: false })
}

// Pale travertine paving, 60 × 60 cm slabs with sand joints.
export const PAVING_TILE_METRES = 2.4
export function makePavingTexture(anisotropy) {
  const size = 1024
  const slabs = 4
  const slab = size / slabs
  const random = seededRandom(23)
  const { canvas, context } = makeCanvas(size, size)
  const base = [217, 207, 190]
  for (let row = 0; row < slabs; row += 1) {
    for (let column = 0; column < slabs; column += 1) {
      const colour = shift(base, (random() - 0.5) * 18)
      const left = column * slab
      context.fillStyle = rgb(colour)
      context.fillRect(left, row * slab, slab, slab)
      // Travertine veins run across each slab.
      for (let vein = 0; vein < 7; vein += 1) {
        const vy = row * slab + random() * slab
        context.strokeStyle = rgb(shift(colour, random() < 0.5 ? -18 : 12), 0.35)
        context.lineWidth = 1 + random() * 3
        context.beginPath()
        context.moveTo(left, vy)
        context.bezierCurveTo(
          left + slab * 0.3, vy + (random() - 0.5) * 20,
          left + slab * 0.7, vy + (random() - 0.5) * 20,
          left + slab, vy + (random() - 0.5) * 10,
        )
        context.stroke()
      }
    }
  }
  speckle(context, size, size, random, 30000, ['rgba(120,105,85,0.25)', 'rgba(255,255,255,0.3)'])
  context.fillStyle = 'rgba(150, 138, 118, 0.9)'
  for (let i = 0; i < slabs; i += 1) {
    context.fillRect(i * slab, 0, 3, size)
    context.fillRect(0, i * slab, size, 3)
  }
  return toTexture(canvas, { anisotropy })
}
