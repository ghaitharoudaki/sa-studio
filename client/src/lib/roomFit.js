// Do two things in a room run into each other, and which way out is shortest?
// Plain geometry in metres, with no idea what the things are.

// Closer than this counts as touching, which is allowed.
const TOUCH = 0.001

// A box standing on the floor plan: middle x, z, turned by `angle` radians
// about y, taking the heights from low to high.
export function makeBox({ x, z, width, depth, angle = 0, low, high }) {
  return { x, z, width: width / 2, depth: depth / 2, radius: Math.hypot(width, depth) / 2, cos: Math.cos(angle), sin: Math.sin(angle), low, high }
}

const axesOf = ({ cos, sin }) => [{ x: cos, z: -sin }, { x: sin, z: cos }]

// Half of what a box covers along a direction.
const reach = (box, axis) => {
  const [side, front] = axesOf(box)
  return box.width * Math.abs(side.x * axis.x + side.z * axis.z) + box.depth * Math.abs(front.x * axis.x + front.z * axis.z)
}

// The shortest move { x, z, depth } that takes box a clear of box b, or null if
// they don't overlap. Turned boxes are separate if any of their four side
// directions has a gap between them.
export function wayOut(a, b) {
  if (Math.min(a.high, b.high) - Math.max(a.low, b.low) <= TOUCH) return null
  // Too far apart to touch whichever way they are turned.
  if (Math.hypot(a.x - b.x, a.z - b.z) >= a.radius + b.radius) return null
  let best = null
  for (const axis of [...axesOf(b), ...axesOf(a)]) {
    const apart = (a.x - b.x) * axis.x + (a.z - b.z) * axis.z
    const depth = reach(a, axis) + reach(b, axis) - Math.abs(apart)
    if (depth <= TOUCH) return null
    if (!best || depth < best.depth - 1e-9) {
      const side = apart < 0 ? -1 : 1
      best = { x: axis.x * side * depth, z: axis.z * side * depth, depth }
    }
  }
  return best
}

// The same for two flat shapes on one wall, each { along, half, low, high }.
// upright: a may only move sideways.
export function wayOutOnWall(a, b, upright = false) {
  const sideways = a.half + b.half - Math.abs(a.along - b.along)
  const vertical = Math.min(a.high - b.low, b.high - a.low)
  if (sideways <= TOUCH || vertical <= TOUCH) return null
  if (upright || sideways <= vertical) return { along: a.along < b.along ? -sideways : sideways, up: 0, depth: sideways }
  return { along: 0, up: a.high - b.low < b.high - a.low ? -vertical : vertical, depth: vertical }
}
