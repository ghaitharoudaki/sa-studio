// Geometry built in code for the 3D viewer: pillow, pillow trim, curtain
// panels, cushions and flat surfaces. UVs are in metres of real fabric and follow glTF's
// convention (v runs down the image), so the repeat maths is exact and the
// swatch's top edge points up.
import { BoxGeometry, BufferGeometry, Float32BufferAttribute, MathUtils, PlaneGeometry, Vector3 } from 'three'

function buildGeometry({ positions, uvs, indices, normals }) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  if (normals) geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  else geometry.computeVertexNormals()
  return geometry
}

// Corners of a sewn cushion draw in a little. Shared by the pillow and its
// trim so the trim follows the seam exactly.
const CORNER_PULL = 0.05
const pillowOutline = (sx, sy, width, height) => [
  ((sx * width) / 2) * (1 - CORNER_PULL * sy * sy),
  ((sy * height) / 2) * (1 - CORNER_PULL * sx * sx),
]

// A pillow centred on the origin, facing +Z: front and back faces bulge out
// by `bulge` metres in the middle and meet at a thin seam (z = 0).
export function makePillowGeometry({ width = 0.45, height = 0.45, bulge = 0.08, segments = 32 } = {}) {
  const positions = []
  const uvs = []
  const indices = []
  const row = segments + 1
  for (const side of [1, -1]) {
    const base = positions.length / 3
    for (let j = 0; j <= segments; j += 1) {
      const sy = (j / segments) * 2 - 1
      for (let i = 0; i <= segments; i += 1) {
        const sx = (i / segments) * 2 - 1
        const [x, y] = pillowOutline(sx, sy, width, height)
        const puff = ((1 - sx * sx) * (1 - sy * sy)) ** 0.6
        positions.push(x, y, side * bulge * puff)
        const u = ((sx + 1) / 2) * width
        // The back is mirrored so the swatch reads the right way round there too.
        uvs.push(side > 0 ? u : width - u, ((1 - sy) / 2) * height)
      }
    }
    for (let j = 0; j < segments; j += 1) {
      for (let i = 0; i < segments; i += 1) {
        const a = base + j * row + i
        const b = a + 1
        const c = a + row
        const d = c + 1
        if (side > 0) indices.push(a, b, d, a, d, c)
        else indices.push(a, d, b, a, c, d)
      }
    }
  }
  return buildGeometry({ positions, uvs, indices })
}

// A flat ribbon `band` metres wide around a pillow's seam, in the pillow's
// own space. u runs in metres along the seam; v goes 0 → 1 across the band
// (top of the swatch at the seam), plus a strip tucked inside the pillow so
// no gap shows.
export function makeTrimGeometry({ width = 0.5, height = 0.5, band = 0.06, tuck = 0.012, samplesPerSide = 24 } = {}) {
  const sides = [
    (t) => [t, -1],
    (t) => [1, t],
    (t) => [-t, 1],
    (t) => [-1, -t],
  ]
  const points = []
  for (const side of sides) {
    for (let k = 0; k < samplesPerSide; k += 1) {
      const [sx, sy] = side(-1 + (2 * k) / samplesPerSide)
      points.push(pillowOutline(sx, sy, width, height))
    }
  }
  const count = points.length
  // Outward normal of each segment (the loop runs anticlockwise).
  const segmentNormals = points.map((point, k) => {
    const next = points[(k + 1) % count]
    const dx = next[0] - point[0]
    const dy = next[1] - point[1]
    const length = Math.hypot(dx, dy) || 1
    return [dy / length, -dx / length]
  })

  const positions = []
  const uvs = []
  const normals = []
  const indices = []
  const tuckV = -tuck / band
  let travelled = 0
  for (let k = 0; k <= count; k += 1) {
    const index = k % count
    const point = points[index]
    if (k > 0) {
      const previous = points[k - 1]
      travelled += Math.hypot(point[0] - previous[0], point[1] - previous[1])
    }
    const before = segmentNormals[(index - 1 + count) % count]
    const after = segmentNormals[index]
    let mx = before[0] + after[0]
    let my = before[1] + after[1]
    const length = Math.hypot(mx, my) || 1
    mx /= length
    my /= length
    // Mitred corners: push the corner out further so the band keeps its width.
    const mitre = 1 / Math.max(0.5, mx * after[0] + my * after[1])
    for (const [offset, v] of [[-tuck, tuckV], [0, 0], [band, 1]]) {
      positions.push(point[0] + mx * offset * mitre, point[1] + my * offset * mitre, 0)
      uvs.push(travelled, v)
      normals.push(0, 0, 1)
    }
  }
  for (let k = 0; k < count; k += 1) {
    for (let r = 0; r < 2; r += 1) {
      const a = k * 3 + r
      const b = a + 1
      const c = a + 3
      const d = c + 1
      indices.push(a, b, c, b, d, c)
    }
  }
  return buildGeometry({ positions, uvs, indices, normals })
}

// One curtain panel hanging from y = height down to its hem at y = 0, centred
// on x = 0 and gathered to `gatheredWidth`. Pleats are a sine wave in depth
// that flares a little towards the hem. u stays in metres of flat fabric
// width, so the pleats don't squeeze the pattern.
export function makeCurtainPanelGeometry({
  flatWidth = 1.4,
  gatheredWidth = 0.7,
  height = 2.45,
  folds = 11,
  depth = 0.035,
  flare = 0.3,
  widthSegments = 120,
  heightSegments = 24,
} = {}) {
  const positions = []
  const uvs = []
  const indices = []
  const row = widthSegments + 1
  for (let j = 0; j <= heightSegments; j += 1) {
    const y = (j / heightSegments) * height
    const towardsHem = 1 - y / height
    for (let i = 0; i <= widthSegments; i += 1) {
      const t = i / widthSegments
      const x = (t - 0.5) * gatheredWidth * (1 + 0.1 * towardsHem)
      const z = depth * (1 + flare * towardsHem) * Math.sin(t * folds * Math.PI * 2)
      positions.push(x, y, z)
      uvs.push(t * flatWidth, height - y)
    }
  }
  for (let j = 0; j < heightSegments; j += 1) {
    for (let i = 0; i < widthSegments; i += 1) {
      const a = j * row + i
      const b = a + 1
      const c = a + row
      const d = c + 1
      indices.push(a, b, d, a, d, c)
    }
  }
  return buildGeometry({ positions, uvs, indices })
}

// A flat rectangle facing +Z, centred on the origin, with UVs in metres
// measured from its top-left corner (so wallpaper starts at the top).
export function makeMetreUvPlane(width, height) {
  const geometry = new PlaneGeometry(width, height, 1, 1)
  const position = geometry.getAttribute('position')
  const uv = geometry.getAttribute('uv')
  for (let i = 0; i < position.count; i += 1) {
    uv.setXY(i, position.getX(i) + width / 2, height / 2 - position.getY(i))
  }
  return geometry
}

// A soft cushion or upholstered block: a box with rounded edges and a slightly
// swollen top, centred on the origin, `length` along z, with a vertex about
// every 2 cm so the edges round smoothly. UVs: top and bottom (x, z), ends
// (x, -y), sides (z, -y), all in metres from the cushion's corner. Shared by
// the sun lounger and the modern sofa.
export function makeCushionGeometry({ width, thickness, length, radius = 0.03, swell = 0.012 }) {
  const segments = (size) => Math.min(120, Math.max(2, Math.ceil(size / 0.02)))
  const geometry = new BoxGeometry(width, thickness, length, segments(width), segments(thickness), segments(length))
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
