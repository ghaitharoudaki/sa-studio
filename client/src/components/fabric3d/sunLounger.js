// A teak sun lounger (chaise longue) for outdoor upholstery, built in code:
// rails, legs, slatted deck, a backrest raised 40°, wheels at the head and a
// thick two-part cushion. All sizes in metres; it lies along z with its head
// at -z and its foot towards the camera. Cushion UVs are in metres of fabric
// (glTF convention, v running down the image towards the foot), so the swatch
// repeat is exact and the pattern's top points to the head.
import { BoxGeometry, CanvasTexture, MathUtils, RepeatWrapping, SRGBColorSpace, Vector3 } from 'three'

export const LOUNGER = {
  railX: 0.325,
  railY: 0.27,
  railSection: [0.045, 0.1],
  length: 1.96,
  deckY: 0.338,
  hingeZ: -0.24,
  backAngle: MathUtils.degToRad(40),
  backLength: 0.74,
  cushion: { width: 0.62, thickness: 0.09, seatLength: 1.2, backLength: 0.72 },
  wheelRadius: 0.075,
}

// Teak grain runs along u; one tile is 0.6 m along the grain by 0.15 m across.
const TEAK_TILE = [0.6, 0.15]

// A soft cushion: a box with rounded edges and a slightly swollen top, centred
// on the origin, `length` along z. UVs: top and bottom (x, z), ends (x, -y),
// sides (z, -y), all in metres from the cushion's corner.
export function makeCushionGeometry({ width, thickness, length, radius = 0.03, swell = 0.012 }) {
  const geometry = new BoxGeometry(width, thickness, length, 28, 6, 56)
  const position = geometry.getAttribute('position')
  const normal = geometry.getAttribute('normal')
  const uv = geometry.getAttribute('uv')
  const half = [width / 2, thickness / 2, length / 2]
  const inner = half.map((h) => Math.max(0, h - radius))
  const point = new Vector3()
  const core = new Vector3()
  const direction = new Vector3()
  const face = new Vector3()
  for (let i = 0; i < position.count; i += 1) {
    point.fromBufferAttribute(position, i)
    face.fromBufferAttribute(normal, i)
    core.set(
      MathUtils.clamp(point.x, -inner[0], inner[0]),
      MathUtils.clamp(point.y, -inner[1], inner[1]),
      MathUtils.clamp(point.z, -inner[2], inner[2]),
    )
    direction.subVectors(point, core)
    if (direction.lengthSq() < 1e-12) direction.copy(face)
    else direction.normalize()
    point.copy(core).addScaledVector(direction, radius)
    if (direction.y > 0) {
      point.y += swell * direction.y * (1 - (point.x / half[0]) ** 2) * (1 - (point.z / half[2]) ** 2)
    }
    position.setXYZ(i, point.x, point.y, point.z)
    normal.setXYZ(i, direction.x, direction.y, direction.z)
    if (Math.abs(face.y) > 0.5) uv.setXY(i, point.x + half[0], point.z + half[2])
    else if (Math.abs(face.z) > 0.5) uv.setXY(i, point.x + half[0], half[1] - point.y)
    else uv.setXY(i, point.z + half[2], half[1] - point.y)
  }
  geometry.computeBoundingSphere()
  return geometry
}

// A wooden bar `length` long along z, its cross-section `width` (x) by
// `height` (y), with UVs in metres so the grain runs along it.
export function makeBarGeometry(width, height, length) {
  const geometry = new BoxGeometry(width, height, length)
  const position = geometry.getAttribute('position')
  const uv = geometry.getAttribute('uv')
  for (let i = 0; i < position.count; i += 1) {
    uv.setXY(i, position.getZ(i) + length / 2, position.getX(i) + position.getY(i))
  }
  return geometry
}

// Every wooden bar of the frame as { from, to, size: [width, height] }. Bars
// in `back` are in the backrest's own frame (origin at the hinge, -z running
// up the backrest, +y out of its face); the rest are in the lounger's frame.
export function loungerBars() {
  const { railX, railY, railSection, length, deckY, hingeZ, backLength, backAngle } = LOUNGER
  const ends = length / 2
  const frame = []
  for (const side of [-1, 1]) {
    const x = side * railX
    frame.push({ from: [x, railY, -ends], to: [x, railY, ends], size: railSection })
    for (const z of [ends - 0.08, -ends + 0.1]) frame.push({ from: [x, 0, z], to: [x, railY - railSection[1] / 2, z], size: [0.05, 0.05] })
  }
  for (const z of [ends - 0.08, 0.1, -ends + 0.1]) frame.push({ from: [-railX, railY - 0.02, z], to: [railX, railY - 0.02, z], size: [0.04, 0.06] })
  // Seat slats, resting on the rails.
  const slatY = deckY - 0.009
  for (let i = 0; i < 10; i += 1) {
    const z = MathUtils.lerp(hingeZ + 0.04, ends - 0.04, i / 9)
    frame.push({ from: [-railX + 0.02, slatY, z], to: [railX - 0.02, slatY, z], size: [0.07, 0.018] })
  }
  // Struts holding the backrest up, from under it down to the rails.
  const strutTop = [
    deckY + 0.5 * Math.sin(backAngle) - 0.05 * Math.cos(backAngle),
    hingeZ - 0.5 * Math.cos(backAngle) - 0.05 * Math.sin(backAngle),
  ]
  for (const side of [-1, 1]) {
    frame.push({ from: [side * 0.28, strutTop[0], strutTop[1]], to: [side * 0.28, railY + railSection[1] / 2, -0.84], size: [0.03, 0.03] })
  }

  const back = []
  for (const side of [-1, 1]) back.push({ from: [side * 0.3, -0.03, 0], to: [side * 0.3, -0.03, -backLength], size: [0.04, 0.04] })
  for (let i = 0; i < 7; i += 1) {
    const z = -MathUtils.lerp(0.05, backLength - 0.05, i / 6)
    back.push({ from: [-0.3, -0.009, z], to: [0.3, -0.009, z], size: [0.07, 0.018] })
  }
  return { frame, back }
}

// Warm, oiled teak with fine grain along the bar, drawn once in code.
export function makeTeakTexture(anisotropy = 1) {
  const width = 512
  const height = 128
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  context.fillStyle = 'rgb(166, 112, 66)'
  context.fillRect(0, 0, width, height)
  let seed = 3
  const random = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  for (let line = 0; line < 70; line += 1) {
    const y = random() * height
    const dark = random() < 0.65
    context.strokeStyle = dark ? `rgba(98, 60, 32, ${0.2 + random() * 0.35})` : `rgba(205, 152, 98, ${0.2 + random() * 0.3})`
    context.lineWidth = 0.6 + random() * 2.2
    const turns = 1 + Math.floor(random() * 2)
    const amplitude = 1 + random() * 1.5
    context.beginPath()
    for (let x = 0; x <= width; x += 16) {
      // Whole waves across the tile, so the grain has no seam.
      const wave = Math.sin((x / width) * Math.PI * 2 * turns) * amplitude
      if (x === 0) context.moveTo(x, y + wave)
      else context.lineTo(x, y + wave)
    }
    context.stroke()
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.repeat.set(1 / TEAK_TILE[0], 1 / TEAK_TILE[1])
  texture.anisotropy = anisotropy
  return texture
}
