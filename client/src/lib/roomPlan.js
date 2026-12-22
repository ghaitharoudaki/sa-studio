// The rules of the room designer: what a room is, what may go in it and how a
// change is made. Pure functions with no React or three.js, so they are quick
// to test; each change returns a new room (or the same one if nothing changed).
//
// Sizes are in metres. The room is centred on the floor's origin: width runs
// along x, length along z. The back wall is at -z and faces +z.

export const ROOM_VERSION = 1
export const WALLS = ['back', 'right', 'front', 'left']
export const MAX_ITEMS = 24
export const DEFAULT_PAINT = '#ECE6DC'

export const SIZE_LIMITS = {
  width: { min: 2, max: 10, start: 4 },
  length: { min: 2, max: 10, start: 5 },
  height: { min: 2.2, max: 4, start: 2.7 },
}

// What can be placed. width × depth is the space a piece takes at 0°, facing
// +z. Rugs lie under everything and lamps hang over it, so each layer only
// looks for a free spot among its own kind. turn: degrees per rotate press.
export const PIECES = {
  couch1: { width: 1.1, depth: 0.92, height: 0.86, layer: 'floor', turn: 45, takesFabric: true, place: 'wall' },
  couch2: { width: 1.76, depth: 0.92, height: 0.86, layer: 'floor', turn: 45, takesFabric: true, place: 'wall' },
  plant: { width: 0.8, depth: 0.8, height: 0.97, layer: 'floor', turn: 45, place: 'corner' },
  planter: { width: 0.92, depth: 0.58, height: 0.86, layer: 'floor', turn: 45, place: 'corner' },
  coffeeTable: { width: 1.04, depth: 1.04, height: 0.4, layer: 'floor', turn: 45, place: 'centre' },
  sideTable: { width: 0.56, depth: 0.47, height: 0.55, layer: 'floor', turn: 45, place: 'wall' },
  rug: { width: 2, depth: 1.4, height: 0.02, layer: 'rug', turn: 90, place: 'centre' },
  lamp: { width: 0.44, depth: 0.44, height: 1.17, layer: 'ceiling', turn: 45, place: 'centre' },
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const tidy = (value) => Math.round(value * 1000) / 1000
const plainWall = () => ({ kind: 'paint', colour: DEFAULT_PAINT })
const plainWalls = () => Object.fromEntries(WALLS.map((wall) => [wall, plainWall()]))
const isColour = (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
const isId = (value) => typeof value === 'string' && value.length > 0 && value.length <= 200
const isPiece = (type) => typeof type === 'string' && Object.hasOwn(PIECES, type)

const cleanSize = (name, value, fallback) => {
  const { min, max } = SIZE_LIMITS[name]
  const number = typeof value === 'number' && Number.isFinite(value) ? value : fallback
  return tidy(clamp(Math.round(number * 20) / 20, min, max))
}

// Half the space a piece takes along x and z once it is turned.
export function footprint({ type, rotation = 0 }) {
  const { width, depth } = PIECES[type]
  const angle = (rotation * Math.PI) / 180
  const cos = Math.abs(Math.cos(angle))
  const sin = Math.abs(Math.sin(angle))
  return { x: (width * cos + depth * sin) / 2, z: (width * sin + depth * cos) / 2 }
}

// The nearest place to x, z where the whole piece is inside the walls.
export function clampPosition(size, item, x, z) {
  const half = footprint(item)
  const roomX = Math.max(0, size.width / 2 - half.x)
  const roomZ = Math.max(0, size.length / 2 - half.z)
  return { x: clamp(Number.isFinite(x) ? x : 0, -roomX, roomX), z: clamp(Number.isFinite(z) ? z : 0, -roomZ, roomZ) }
}

const placed = (size, item, x = item.x, z = item.z) => ({ ...item, ...clampPosition(size, item, x, z) })

const overlaps = (a, b) => {
  if (PIECES[a.type].layer !== PIECES[b.type].layer) return false
  const halfA = footprint(a)
  const halfB = footprint(b)
  return Math.abs(a.x - b.x) < halfA.x + halfB.x - 1e-6 && Math.abs(a.z - b.z) < halfA.z + halfB.z - 1e-6
}

// The free spot that suits a piece best: couches and side tables along the
// back wall, plants in a corner, the rest near the middle. A full room gives
// the middle, and the visitor moves it from there.
function freeSpot(room, item) {
  const { size, items } = room
  const steps = (limit) => Array.from({ length: 21 }, (_, i) => -limit + (limit * i) / 10)
  const half = footprint(item)
  const limitX = Math.max(0, size.width / 2 - half.x)
  const limitZ = Math.max(0, size.length / 2 - half.z)
  const cost = {
    wall: (x, z) => (z + limitZ) * 10 + Math.abs(x),
    corner: (x, z) => limitX - Math.abs(x) + limitZ - Math.abs(z) + (z > 0 ? 0.5 : 0) + (x < 0 ? 0.1 : 0),
    centre: (x, z) => Math.hypot(x, z),
  }[PIECES[item.type].place]
  const spots = steps(limitZ).flatMap((z) => steps(limitX).map((x) => ({ x, z })))
  spots.sort((a, b) => cost(a.x, a.z) - cost(b.x, b.z))
  const free = spots.find((spot) => !items.some((other) => overlaps({ ...item, ...spot }, other)))
  return free ? { x: tidy(free.x), z: tidy(free.z) } : { x: 0, z: 0 }
}

const nextId = (items) => `p${items.reduce((top, { id }) => Math.max(top, Number(/^p(\d+)$/.exec(id)?.[1]) || 0), 0) + 1}`

function insert(room, item) {
  if (room.items.length >= MAX_ITEMS) return room
  return { ...room, items: [...room.items, { ...item, id: nextId(room.items), ...freeSpot(room, item) }] }
}

const updateItem = (room, id, change) => {
  let changed = false
  const items = room.items.map((item) => {
    if (item.id !== id) return item
    const next = change(item)
    if (next !== item) changed = true
    return next
  })
  return changed ? { ...room, items } : room
}

export const addItem = (room, type) => (isPiece(type) ? insert(room, { type, rotation: 0, fabricId: null }) : room)

export function duplicateItem(room, id) {
  const item = room.items.find((entry) => entry.id === id)
  return item ? insert(room, item) : room
}

export const removeItem = (room, id) => (
  room.items.some((item) => item.id === id) ? { ...room, items: room.items.filter((item) => item.id !== id) } : room
)

export const moveItem = (room, id, x, z) => updateItem(room, id, (item) => {
  const next = clampPosition(room.size, item, x, z)
  return next.x === item.x && next.z === item.z ? item : { ...item, ...next }
})

export const rotateItem = (room, id, degrees) => updateItem(room, id, (item) => (
  placed(room.size, { ...item, rotation: (((item.rotation + degrees) % 360) + 360) % 360 })
))

export const setItemFabric = (room, id, fabricId) => updateItem(room, id, (item) => (
  PIECES[item.type].takesFabric && item.fabricId !== fabricId ? { ...item, fabricId } : item
))

export function setRoomSize(room, patch) {
  const size = Object.fromEntries(Object.keys(SIZE_LIMITS).map((name) => [name, cleanSize(name, patch[name], room.size[name])]))
  return { ...room, size, items: room.items.map((item) => placed(size, item)) }
}

// finish: { kind: 'paint', colour } or { kind: 'wallpaper', fabricId }.
export function setWall(room, wall, finish) {
  const targets = wall === 'all' ? WALLS : [wall]
  const same = (a) => a.kind === finish.kind && a.colour === finish.colour && a.fabricId === finish.fabricId
  if (targets.every((name) => same(room.walls[name]))) return room
  return { ...room, walls: { ...room.walls, ...Object.fromEntries(targets.map((name) => [name, { ...finish }])) } }
}

export const clearRoom = (room) => ({ ...room, walls: plainWalls(), items: [] })

// The room a first visit opens with: a couch, a rug and a plant.
export function createRoom() {
  const size = Object.fromEntries(Object.entries(SIZE_LIMITS).map(([name, { start }]) => [name, start]))
  const bare = { version: ROOM_VERSION, size, walls: plainWalls(), items: [] }
  let room = ['couch2', 'rug', 'plant'].reduce(addItem, bare)
  const rug = room.items.find((item) => item.type === 'rug')
  room = moveItem(room, rug.id, 0, -0.95)
  return room
}

// A room read back from the device. Anything missing or out of range is put
// right; something that isn't a room at all gives null.
export function sanitizeRoom(value) {
  if (!value || typeof value !== 'object' || value.version !== ROOM_VERSION) return null
  const size = Object.fromEntries(Object.entries(SIZE_LIMITS).map(([name, { start }]) => [name, cleanSize(name, value.size?.[name], start)]))
  const walls = Object.fromEntries(WALLS.map((name) => {
    const wall = value.walls?.[name]
    if (wall?.kind === 'wallpaper' && isId(wall.fabricId)) return [name, { kind: 'wallpaper', fabricId: wall.fabricId }]
    if (wall?.kind === 'paint' && isColour(wall.colour)) return [name, { kind: 'paint', colour: wall.colour }]
    return [name, plainWall()]
  }))
  const items = []
  for (const saved of Array.isArray(value.items) ? value.items : []) {
    if (items.length >= MAX_ITEMS || !isPiece(saved?.type)) continue
    const { turn, takesFabric } = PIECES[saved.type]
    const degrees = Number.isFinite(saved.rotation) ? Math.round(saved.rotation / turn) * turn : 0
    const unique = /^p\d+$/.test(saved.id) && !items.some((item) => item.id === saved.id)
    const item = {
      type: saved.type,
      rotation: ((degrees % 360) + 360) % 360,
      fabricId: takesFabric && isId(saved.fabricId) ? saved.fabricId : null,
      id: unique ? saved.id : nextId(items),
    }
    items.push(placed(size, item, saved.x, saved.z))
  }
  return { version: ROOM_VERSION, size, walls, items }
}
