// The pillow of the Borders scene: a filled 50 × 50 cm cushion with pointed
// corners and a piped edge, and the border sewn flat onto both of its faces a
// few centimetres in from the edge, with mitred corners. The border follows
// the cushion's own surface, so it can't float or sink. Sizes in metres; UVs
// are in metres of fabric, except across the border, where v runs 0 → 1 from
// its outer edge to its inner one. v runs down the image, as in glTF.
import { BufferGeometry, Float32BufferAttribute } from 'three'

export const BORDER_PILLOW = { size: 0.5, bulge: 0.125, inset: 0.035, piping: 0.0045 }

const HALF = BORDER_PILLOW.size / 2
// How far the middle of each side is drawn in between the corners.
const PULL = 0.07
// How far the dent lowers the middle of the top edge.
const DENT = 0.034
const TAPE_LIFT = 0.0018

const bell = (value, middle, width) => Math.exp(-(((value - middle) / width) ** 2))

// A point on the front face; sx and sy run from -1 to 1. The top is plumped
// with a soft dent in the middle, and creases fan out from each corner, as the
// filling pulls the cloth.
export function pillowSurface(sx, sy) {
  const dent = bell(sx, 0, 0.3)
  const x = sx * HALF * (1 - PULL * (1 - sy * sy))
  const y = sy * HALF * (1 - PULL * (1 - sx * sx)) - DENT * dent * Math.max(0, (sy + 1) / 2) ** 3
  const puff = Math.max(0, (1 - sx * sx) * (1 - sy * sy)) ** 0.52
  const fold = 1 - 0.34 * bell(sx, 0, 0.2) * bell(sy, 1, 0.62)
  const across = 1 - Math.abs(sx)
  const down = 1 - Math.abs(sy)
  const crease = Math.cos(Math.atan2(down, across) * 10) * bell(Math.hypot(across, down), 0.42, 0.24) * 0.006
  return [x, y, BORDER_PILLOW.bulge * puff * fold + crease * Math.min(1, puff * 2)]
}

// Outward unit normal of the front face.
function surfaceNormal(sx, sy) {
  const step = 0.004
  const at = (x, y) => pillowSurface(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)))
  const [ax, bx] = [at(sx - step, sy), at(sx + step, sy)]
  const [ay, by] = [at(sx, sy - step), at(sx, sy + step)]
  const u = bx.map((value, k) => value - ax[k])
  const v = by.map((value, k) => value - ay[k])
  const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
  const length = Math.hypot(...cross) || 1
  return cross.map((value) => value / length)
}

// How far in from the edge (as sx) a point lies `metres` along the cloth,
// measured across the middle of a side.
function edgeParam(metres) {
  const steps = 400
  let walked = 0
  let before = pillowSurface(1, 0)
  for (let k = 1; k <= steps; k += 1) {
    const s = 1 - k / steps
    const point = pillowSurface(s, 0)
    walked += Math.hypot(point[0] - before[0], point[2] - before[2])
    if (walked >= metres) return s
    before = point
  }
  return 0
}

// Collects a grid of points, then its copy for the back: the front turned half
// way round, so patterns read the right way there too.
function makeGrids(grids) {
  const positions = []
  const uvs = []
  const colours = []
  const indices = []
  for (const side of [1, -1]) {
    for (const { columns, rows, point } of grids) {
      const base = positions.length / 3
      for (let j = 0; j <= rows; j += 1) {
        for (let i = 0; i <= columns; i += 1) {
          const { position: [x, y, z], uv, shade = 1 } = point(i / columns, j)
          positions.push(x * side, y, z * side)
          uvs.push(...uv)
          colours.push(shade, shade, shade)
        }
      }
      for (let j = 0; j < rows; j += 1) {
        for (let i = 0; i < columns; i += 1) {
          const a = base + j * (columns + 1) + i
          const c = a + columns + 1
          indices.push(a, c, a + 1, a + 1, c, c + 1)
        }
      }
    }
  }
  return build(positions, uvs, colours, indices)
}

function build(positions, uvs, colours, indices) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

// The studio light has no shadows of its own, so the cloth is darkened a
// little wherever it turns away from the light above: towards the seams, in the
// folds and near the floor. This is what makes it read as a full shape.
function shadeAt(sx, sy) {
  const [, , z] = pillowSurface(sx, sy)
  const [nx, ny] = surfaceNormal(sx, sy)
  const edge = Math.min(1, z / (BORDER_PILLOW.bulge * 0.7))
  const slope = Math.max(-1, Math.min(1, ny * 0.75 - nx * 0.45))
  return Math.min(1, (0.6 + 0.4 * edge ** 0.8) * (0.88 + 0.22 * slope))
}

export function makeBorderPillowGeometry(segments = 72) {
  // Closer together near the edge, where the cloth curves most.
  const ease = (t) => Math.sin((t * 2 - 1) * (Math.PI / 2))
  return makeGrids([{
    columns: segments,
    rows: segments,
    point: (t, j) => {
      const sx = ease(t)
      const sy = -ease(j / segments)
      return { position: pillowSurface(sx, sy), uv: [(sx + 1) * HALF, (1 - sy) * HALF], shade: shadeAt(sx, sy) }
    },
  }])
}

// The border on both faces, `band` metres wide. Its edges turn down to the
// cloth, which gives it a visible thickness.
export function makeSewnBorderGeometry(band, segments = 56) {
  const outer = edgeParam(BORDER_PILLOW.inset)
  const inner = edgeParam(BORDER_PILLOW.inset + band)
  const inside = Array.from({ length: 13 }, (_, k) => k / 12)
  const rows = [{ v: 0, lift: 0 }, ...inside.map((v) => ({ v, lift: TAPE_LIFT })), { v: 1, lift: 0 }]
  // Each side is the top one, turned: [x, y] of the face from [along, out].
  const turns = [(a, o) => [a, o], (a, o) => [o, -a], (a, o) => [-a, -o], (a, o) => [-o, a]]
  return makeGrids(turns.map((turn) => ({
    columns: segments,
    rows: rows.length - 1,
    point: (t, j) => {
      const { v, lift } = rows[j]
      const out = outer + (inner - outer) * v
      const along = (t * 2 - 1) * out
      const [sx, sy] = turn(along, out)
      const [nx, ny, nz] = surfaceNormal(sx, sy)
      const [x, y, z] = pillowSurface(sx, sy)
      return {
        position: [x + nx * lift, y + ny * lift, z + nz * lift],
        uv: [along * HALF, v],
        shade: lift ? 0.12 + 0.88 * shadeAt(sx, sy) : 0.45,
      }
    },
  })))
}

// The corded edge that joins the two faces.
export function makePipingGeometry(samplesPerSide = 48, around = 10) {
  const { piping } = BORDER_PILLOW
  const sides = [(t) => [t, -1], (t) => [1, t], (t) => [-t, 1], (t) => [-1, -t]]
  const points = sides.flatMap((side) => Array.from({ length: samplesPerSide }, (_, k) => pillowSurface(...side(-1 + (2 * k) / samplesPerSide))))
  const count = points.length
  const positions = []
  const uvs = []
  const colours = []
  const indices = []
  let travelled = 0
  for (let k = 0; k <= count; k += 1) {
    const [x, y] = points[k % count]
    const [px, py] = points[(k - 1 + count) % count]
    const [nx, ny] = points[(k + 1) % count]
    const length = Math.hypot(nx - px, ny - py) || 1
    const out = [(ny - py) / length, -(nx - px) / length]
    if (k > 0) travelled += Math.hypot(x - px, y - py)
    for (let r = 0; r <= around; r += 1) {
      const angle = (r / around) * Math.PI * 2
      const [side, front] = [Math.cos(angle) * piping, Math.sin(angle) * piping]
      positions.push(x + out[0] * side, y + out[1] * side, front)
      uvs.push(travelled, (r / around) * Math.PI * 2 * piping)
      colours.push(0.86, 0.86, 0.86)
    }
  }
  const row = around + 1
  for (let k = 0; k < count; k += 1) {
    for (let r = 0; r < around; r += 1) {
      const a = k * row + r
      const b = a + row
      indices.push(a, b, a + 1, a + 1, b, b + 1)
    }
  }
  return build(positions, uvs, colours, indices)
}

// How high the pillow's centre sits when it leans back by `tilt` radians with
// its lowest point on the floor.
export function restingHeight(geometry, tilt) {
  const { array } = geometry.getAttribute('position')
  let lowest = 0
  for (let k = 0; k < array.length; k += 3) lowest = Math.min(lowest, array[k + 1] * Math.cos(tilt) + array[k + 2] * Math.sin(tilt))
  return -lowest
}
