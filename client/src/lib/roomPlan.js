// The rules of the room designer: what a room is, what may go in it and how a
// change is made. Pure functions with no React or three.js, so they are quick
// to test; each change returns a new room (or the same one if nothing changed).
//
// Sizes are in metres. The room is centred on the floor's origin: width runs
// along x, length along z. The back wall is at -z and faces +z.

export const ROOM_VERSION = 1
export const WALLS = ['back', 'right', 'front', 'left']
export const MAX_ITEMS = 40
export const DEFAULT_PAINT = '#ECE6DC'

export const SIZE_LIMITS = {
  width: { min: 2.4, max: 10, start: 4 },
  length: { min: 2.4, max: 10, start: 5 },
  height: { min: 2.2, max: 4, start: 2.7 },
}

// What can be placed. width × depth is the space a piece takes at 0°, facing
// +z. Rugs lie under everything and lamps hang over it, so each layer only
// looks for a free spot among its own kind. turn: degrees per rotate press.
// takesFabric: can be covered in a catalogue fabric. pillows: how many it can
// hold and how many it starts with; pillowsMatch: a pillow without a fabric of
// its own takes the piece's fabric (on beds it stays white).
//
// The 'wall' layer hangs on a wall instead: up is the height of its lower edge,
// and resize gives the limits of what the visitor can change.
export const PIECES = {
  couch1: { width: 1.1, depth: 0.92, height: 0.86, layer: 'floor', turn: 45, takesFabric: true, pillows: { max: 2, start: 1 }, pillowsMatch: true, place: 'wall' },
  couch2: { width: 1.76, depth: 0.92, height: 0.86, layer: 'floor', turn: 45, takesFabric: true, pillows: { max: 4, start: 1 }, pillowsMatch: true, place: 'wall' },
  couch3: { width: 2.3, depth: 0.92, height: 0.86, layer: 'floor', turn: 45, takesFabric: true, pillows: { max: 5, start: 2 }, pillowsMatch: true, place: 'wall' },
  ottoman: { width: 0.7, depth: 0.55, height: 0.42, layer: 'floor', turn: 45, takesFabric: true, place: 'centre' },
  diningChair: { width: 0.48, depth: 0.56, height: 0.88, layer: 'floor', turn: 45, takesFabric: true, place: 'centre' },
  bedSingle: { width: 0.98, depth: 2.12, height: 1.1, layer: 'floor', turn: 90, takesFabric: true, pillows: { max: 2, start: 1 }, place: 'wall' },
  bed: { width: 1.64, depth: 2.12, height: 1.1, layer: 'floor', turn: 90, takesFabric: true, pillows: { max: 4, start: 2 }, place: 'wall' },
  coffeeTable: { width: 1.04, depth: 1.04, height: 0.4, layer: 'floor', turn: 45, place: 'centre' },
  sideTable: { width: 0.56, depth: 0.47, height: 0.55, layer: 'floor', turn: 45, place: 'wall' },
  diningTable: { width: 1.6, depth: 0.9, height: 0.75, layer: 'floor', turn: 45, place: 'centre' },
  tvUnit: { width: 1.6, depth: 0.4, height: 1.26, layer: 'floor', turn: 45, place: 'wall' },
  bookcase: { width: 0.9, depth: 0.32, height: 1.9, layer: 'floor', turn: 45, place: 'wall' },
  closet: { width: 1.2, depth: 0.6, height: 2.1, layer: 'floor', turn: 45, place: 'wall' },
  desk: { width: 1.2, depth: 0.6, height: 0.75, layer: 'floor', turn: 45, place: 'wall' },
  plant: { width: 0.8, depth: 0.8, height: 0.97, layer: 'floor', turn: 45, place: 'corner' },
  planter: { width: 0.92, depth: 0.58, height: 0.86, layer: 'floor', turn: 45, place: 'corner' },
  floorLamp: { width: 0.42, depth: 0.42, height: 1.6, layer: 'floor', turn: 45, place: 'corner' },
  rug: { width: 2, depth: 1.4, height: 0.02, layer: 'rug', turn: 90, place: 'centre' },
  lamp: { width: 0.44, depth: 0.44, height: 1.17, layer: 'ceiling', turn: 45, place: 'centre' },
  window: {
    width: 1.4, height: 1.3, up: 0.9, layer: 'wall', curtains: true,
    resize: { width: { min: 0.5, max: 4 }, height: { min: 0.4, max: 3 }, up: { min: 0, max: 3 } },
  },
  door: { width: 0.9, height: 2.05, up: 0, layer: 'wall', onFloor: true },
  wallTv: { width: 1.24, height: 0.72, up: 1, layer: 'wall' },
  picture: { width: 0.75, height: 0.5, up: 1.4, layer: 'wall' },
}

export const hangsOnWall = (type) => PIECES[type].layer === 'wall'

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const tidy = (value) => Math.round(value * 1000) / 1000 + 0 // never -0
const plainWall = () => ({ kind: 'paint', colour: DEFAULT_PAINT })
const plainWalls = () => Object.fromEntries(WALLS.map((wall) => [wall, plainWall()]))
const isColour = (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
const isId = (value) => typeof value === 'string' && value.length > 0 && value.length <= 200
const isText = (value) => typeof value === 'string' && value.length <= 200
const isPiece = (type) => typeof type === 'string' && Object.hasOwn(PIECES, type)

const cleanSize = (name, value, fallback) => {
  const { min, max } = SIZE_LIMITS[name]
  const number = typeof value === 'number' && Number.isFinite(value) ? value : fallback
  return tidy(clamp(Math.round(number * 20) / 20, min, max))
}

// What something is covered in: { fabricId, colour }, or null for plain. A
// colour is known by its name ('' is the fabric's main colour), because saving
// a fabric in the admin area gives all its colours new ids.
const cleanCover = (value) => (
  isId(value?.fabricId) ? { fabricId: value.fabricId, colour: isText(value.colour) ? value.colour : '' } : null
)
const sameCover = (a, b) => a?.fabricId === b?.fabricId && a?.colour === b?.colour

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

// Which way each wall faces: the turn that brings +z round to point into the room.
const WALL_TURN = { back: 0, right: -90, front: 180, left: 90 }

// Where a wall stands: its length, the middle of its foot, its turn about y in
// radians and the direction it faces.
export function wallFrame(size, wall) {
  const angle = (WALL_TURN[wall] * Math.PI) / 180
  const facing = { x: Math.round(Math.sin(angle)), z: Math.round(Math.cos(angle)) }
  return {
    length: facing.x ? size.length : size.width,
    x: (-facing.x * size.width) / 2 + 0,
    z: (-facing.z * size.length) / 2 + 0,
    angle,
    facing,
  }
}

// Can a wall be seen by a camera at this azimuth (degrees round from +z)?
export const wallFacesView = (wall, azimuth) => Math.cos(((azimuth - WALL_TURN[wall]) * Math.PI) / 180) > 0.2

const WALL_EDGE = 0.05

// The largest a wall piece may be made on its wall.
export const roomOnWall = (size, wall) => ({ width: wallFrame(size, wall).length - 2 * WALL_EDGE, height: size.height - WALL_EDGE })

// A wall piece with `patch` applied, kept to its limits and on the wall.
// along: its middle, in metres to the right of the wall's middle.
function hung(size, item, patch = {}) {
  const { resize, onFloor, ...piece } = PIECES[item.type]
  const next = { ...item, ...patch }
  const space = roomOnWall(size, next.wall)
  const measure = (name) => {
    const wanted = resize && Number.isFinite(next[name]) ? clamp(next[name], resize[name].min, resize[name].max) : piece[name]
    return tidy(Math.min(wanted, space[name]))
  }
  const width = measure('width')
  const height = measure('height')
  const reach = Math.max(0, (space.width - width) / 2)
  return {
    ...next,
    width,
    height,
    along: tidy(clamp(Number.isFinite(next.along) ? next.along : 0, -reach, reach)),
    up: onFloor ? 0 : tidy(clamp(Number.isFinite(next.up) ? next.up : piece.up, 0, space.height - height)),
  }
}

const placed = (size, item, x = item.x, z = item.z) => (
  hangsOnWall(item.type) ? hung(size, item) : { ...item, ...clampPosition(size, item, x, z) }
)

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

// The free place nearest the middle of the piece's own wall, or the emptiest one
// if the wall is full.
function freeWallSpot(room, item) {
  const others = room.items.filter((other) => hangsOnWall(other.type) && other.wall === item.wall)
  // How far a spot runs into its neighbours, in metres along the wall.
  const crowding = (spot) => Math.max(0, ...others.map((other) => (
    spot.up < other.up + other.height && other.up < spot.up + spot.height
      ? (spot.width + other.width) / 2 + 0.1 - Math.abs(spot.along - other.along)
      : 0
  )))
  const reach = Math.ceil(wallFrame(room.size, item.wall).length * 5)
  let best = null
  for (let step = 0; step <= reach; step += 1) {
    for (const along of [step / 10, -step / 10]) {
      const spot = hung(room.size, item, { along })
      const crowded = crowding(spot)
      if (crowded < 1e-6) return spot
      if (!best || crowded < best.crowded - 1e-6) best = { spot, crowded }
    }
  }
  return best.spot
}

const nextId = (items) => `p${items.reduce((top, { id }) => Math.max(top, Number(/^p(\d+)$/.exec(id)?.[1]) || 0), 0) + 1}`

function insert(room, item) {
  if (room.items.length >= MAX_ITEMS) return room
  const spot = hangsOnWall(item.type) ? freeWallSpot(room, item) : freeSpot(room, item)
  return { ...room, items: [...room.items, { ...item, ...spot, id: nextId(room.items) }] }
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

// The parts of a piece beyond its place: its fabric, pillows and curtains.
function trimmings(type, saved = null) {
  const { takesFabric, pillows, curtains } = PIECES[type]
  const parts = {}
  // Rooms saved before colours existed have a bare fabricId.
  if (takesFabric) parts.cover = cleanCover(saved?.cover) || cleanCover(saved)
  if (pillows) {
    parts.pillows = Array.isArray(saved?.pillows)
      ? saved.pillows.slice(0, pillows.max).map(cleanCover)
      : Array.from({ length: pillows.start }, () => null)
  }
  // null: a bare window.
  if (curtains) {
    const hanging = saved ? saved.curtains : {}
    parts.curtains = hanging && typeof hanging === 'object' ? { cover: cleanCover(hanging.cover), closed: hanging.closed === true } : null
  }
  return parts
}

// wall: where a wall piece goes.
export function addItem(room, type, wall = 'back') {
  if (!isPiece(type)) return room
  return insert(room, hangsOnWall(type) ? { type, wall, ...trimmings(type) } : { type, rotation: 0, ...trimmings(type) })
}

export function duplicateItem(room, id) {
  const item = room.items.find((entry) => entry.id === id)
  return item ? insert(room, item) : room
}

export const removeItem = (room, id) => (
  room.items.some((item) => item.id === id) ? { ...room, items: room.items.filter((item) => item.id !== id) } : room
)

export const moveItem = (room, id, x, z) => updateItem(room, id, (item) => {
  if (hangsOnWall(item.type)) return item
  const next = clampPosition(room.size, item, x, z)
  return next.x === item.x && next.z === item.z ? item : { ...item, ...next }
})

// Moves or resizes a wall piece: any of { wall, along, up, width, height }.
export const setWallPiece = (room, id, patch) => updateItem(room, id, (item) => {
  if (!hangsOnWall(item.type)) return item
  const next = hung(room.size, item, patch)
  return ['wall', 'along', 'up', 'width', 'height'].every((name) => next[name] === item[name]) ? item : next
})

export const rotateItem = (room, id, degrees) => updateItem(room, id, (item) => (
  hangsOnWall(item.type) ? item : placed(room.size, { ...item, rotation: (((item.rotation + degrees) % 360) + 360) % 360 })
))

// part: 'main', 'curtains', 'pillows' (every one) or a pillow's number from 0.
export const setCover = (room, id, part, cover) => updateItem(room, id, (item) => {
  const next = cleanCover(cover)
  if (part === 'main') return PIECES[item.type].takesFabric && !sameCover(item.cover, next) ? { ...item, cover: next } : item
  if (part === 'curtains') return item.curtains && !sameCover(item.curtains.cover, next) ? { ...item, curtains: { ...item.curtains, cover: next } } : item
  if (!item.pillows) return item
  const pillows = item.pillows.map((old, index) => (part === 'pillows' || part === index ? next : old))
  return pillows.every((pillow, index) => sameCover(pillow, item.pillows[index])) ? item : { ...item, pillows }
})

// New pillows match the last one.
export const setPillowCount = (room, id, count) => updateItem(room, id, (item) => {
  if (!item.pillows) return item
  const total = clamp(Math.round(count), 0, PIECES[item.type].pillows.max)
  if (total === item.pillows.length) return item
  return { ...item, pillows: Array.from({ length: total }, (_, index) => (index < item.pillows.length ? item.pillows[index] : item.pillows.at(-1) ?? null)) }
})

// hang: 'none', 'open' or 'closed'.
export const setCurtains = (room, id, hang) => updateItem(room, id, (item) => {
  if (!PIECES[item.type].curtains) return item
  if (hang === 'none') return item.curtains ? { ...item, curtains: null } : item
  const closed = hang === 'closed'
  return item.curtains?.closed === closed ? item : { ...item, curtains: { cover: item.curtains?.cover || null, closed } }
})

export function setRoomSize(room, patch) {
  const size = Object.fromEntries(Object.keys(SIZE_LIMITS).map((name) => [name, cleanSize(name, patch[name], room.size[name])]))
  return { ...room, size, items: room.items.map((item) => placed(size, item)) }
}

// finish: { kind: 'paint', colour } or { kind: 'wallpaper', fabricId, colour },
// where a wallpaper's colour is a name, as in a cover.
export function setWall(room, wall, finish) {
  const targets = wall === 'all' ? WALLS : [wall]
  const same = (a) => a.kind === finish.kind && a.colour === finish.colour && a.fabricId === finish.fabricId
  if (targets.every((name) => same(room.walls[name]))) return room
  return { ...room, walls: { ...room.walls, ...Object.fromEntries(targets.map((name) => [name, { ...finish }])) } }
}

export const clearRoom = (room) => ({ ...room, walls: plainWalls(), items: [] })

// The room a first visit opens with: a couch, a rug, a plant and a window with
// curtains on the left, which the opening view shows.
export function createRoom() {
  const size = Object.fromEntries(Object.entries(SIZE_LIMITS).map(([name, { start }]) => [name, start]))
  const bare = { version: ROOM_VERSION, size, walls: plainWalls(), items: [] }
  let room = ['couch2', 'rug', 'plant'].reduce(addItem, bare)
  const rug = room.items.find((item) => item.type === 'rug')
  room = moveItem(room, rug.id, 0, -0.95)
  return addItem(room, 'window', 'left')
}

// A room read back from the device. Anything missing or out of range is put
// right; something that isn't a room at all gives null.
export function sanitizeRoom(value) {
  if (!value || typeof value !== 'object' || value.version !== ROOM_VERSION) return null
  const size = Object.fromEntries(Object.entries(SIZE_LIMITS).map(([name, { start }]) => [name, cleanSize(name, value.size?.[name], start)]))
  const walls = Object.fromEntries(WALLS.map((name) => {
    const wall = value.walls?.[name]
    if (wall?.kind === 'wallpaper' && isId(wall.fabricId)) return [name, { kind: 'wallpaper', ...cleanCover(wall) }]
    if (wall?.kind === 'paint' && isColour(wall.colour)) return [name, { kind: 'paint', colour: wall.colour }]
    return [name, plainWall()]
  }))
  const items = []
  for (const saved of Array.isArray(value.items) ? value.items : []) {
    if (items.length >= MAX_ITEMS || !isPiece(saved?.type)) continue
    const { type } = saved
    const { turn } = PIECES[type]
    const unique = /^p\d+$/.test(saved.id) && !items.some((item) => item.id === saved.id)
    const id = unique ? saved.id : nextId(items)
    if (hangsOnWall(type)) {
      const wall = WALLS.includes(saved.wall) ? saved.wall : 'back'
      const { along, up, width, height } = saved
      items.push(hung(size, { type, wall, along, up, width, height, ...trimmings(type, saved), id }))
      continue
    }
    const degrees = Number.isFinite(saved.rotation) ? Math.round(saved.rotation / turn) * turn : 0
    items.push(placed(size, { type, rotation: ((degrees % 360) + 360) % 360, ...trimmings(type, saved), id }, saved.x, saved.z))
  }
  return { version: ROOM_VERSION, size, walls, items }
}
