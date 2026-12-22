// The rules of the room designer: what a room is, what may go in it and how a
// change is made. Pure functions with no React or three.js, so they are quick
// to test; each change returns a new room (or the same one if nothing changed).
//
// Sizes are in metres. The room is centred on the floor's origin: width runs
// along x, length along z. The back wall is at -z and faces +z.

import { makeBox, wayOut, wayOutOnWall } from './roomFit.js'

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
// +z. Nothing may run into anything else, but rugs lie under everything. parts:
// the boxes a piece really fills, where that is less than width × depth ×
// height, so chairs go under tables. turn: degrees per rotate press.
// takesFabric: can be covered in a catalogue fabric. pillows: how many it can
// hold and how many it starts with; pillowsMatch: a pillow without a fabric of
// its own takes the piece's fabric (on beds it stays white).
//
// The 'wall' layer hangs on a wall instead: up is the height of its lower edge,
// and resize gives the limits of what the visitor can change. curtains: how far
// they reach past the window on each side and above it.
export const PIECES = {
  couch1: { width: 1.1, depth: 0.92, height: 0.86, layer: 'floor', turn: 45, takesFabric: true, pillows: { max: 2, start: 1 }, pillowsMatch: true, place: 'wall' },
  couch2: { width: 1.76, depth: 0.92, height: 0.86, layer: 'floor', turn: 45, takesFabric: true, pillows: { max: 4, start: 1 }, pillowsMatch: true, place: 'wall' },
  couch3: { width: 2.3, depth: 0.92, height: 0.86, layer: 'floor', turn: 45, takesFabric: true, pillows: { max: 5, start: 2 }, pillowsMatch: true, place: 'wall' },
  ottoman: { width: 0.7, depth: 0.55, height: 0.42, layer: 'floor', turn: 45, takesFabric: true, place: 'centre' },
  diningChair: {
    width: 0.48, depth: 0.56, height: 0.88, layer: 'floor', turn: 45, takesFabric: true, place: 'centre',
    parts: [{ width: 0.48, depth: 0.56, high: 0.5 }, { z: -0.22, width: 0.48, depth: 0.12, low: 0.5, high: 0.88 }],
  },
  bedSingle: {
    width: 0.98, depth: 2.12, height: 1.1, layer: 'floor', turn: 90, takesFabric: true, pillows: { max: 2, start: 1 }, place: 'wall',
    parts: [{ width: 0.98, depth: 2.12, high: 0.85 }, { z: -0.98, width: 0.98, depth: 0.16, high: 1.1 }],
  },
  bed: {
    width: 1.64, depth: 2.12, height: 1.1, layer: 'floor', turn: 90, takesFabric: true, pillows: { max: 4, start: 2 }, place: 'wall',
    parts: [{ width: 1.64, depth: 2.12, high: 0.85 }, { z: -0.98, width: 1.64, depth: 0.16, high: 1.1 }],
  },
  coffeeTable: { width: 1.04, depth: 1.04, height: 0.4, layer: 'floor', turn: 45, place: 'centre' },
  sideTable: { width: 0.56, depth: 0.47, height: 0.55, layer: 'floor', turn: 45, place: 'wall' },
  diningTable: {
    width: 1.6, depth: 0.9, height: 0.75, layer: 'floor', turn: 45, place: 'centre',
    parts: [
      { width: 1.6, depth: 0.9, low: 0.65, high: 0.75 },
      ...[-0.7, 0.7].flatMap((x) => [-0.36, 0.36].map((z) => ({ x, z, width: 0.06, depth: 0.06, high: 0.7 }))),
    ],
  },
  tvUnit: { width: 1.6, depth: 0.4, height: 1.26, layer: 'floor', turn: 45, place: 'wall' },
  bookcase: { width: 0.9, depth: 0.32, height: 1.9, layer: 'floor', turn: 45, place: 'wall' },
  closet: { width: 1.2, depth: 0.6, height: 2.1, layer: 'floor', turn: 45, place: 'wall' },
  desk: {
    width: 1.2, depth: 0.6, height: 0.75, layer: 'floor', turn: 45, place: 'wall',
    parts: [
      { width: 1.2, depth: 0.6, low: 0.7, high: 0.75 },
      { x: 0.39, width: 0.42, depth: 0.6, high: 0.75 },
      { x: -0.55, width: 0.06, depth: 0.54, high: 0.7 },
      { x: -0.1, z: -0.24, width: 0.9, depth: 0.03, low: 0.4, high: 0.7 },
    ],
  },
  plant: { width: 0.8, depth: 0.8, height: 0.97, layer: 'floor', turn: 45, place: 'corner' },
  planter: { width: 0.92, depth: 0.58, height: 0.86, layer: 'floor', turn: 45, place: 'corner' },
  floorLamp: { width: 0.42, depth: 0.42, height: 1.6, layer: 'floor', turn: 45, place: 'corner' },
  rug: { width: 2, depth: 1.4, height: 0.02, layer: 'rug', turn: 90, place: 'centre' },
  lamp: { width: 0.44, depth: 0.44, height: 1.17, layer: 'ceiling', turn: 45, place: 'centre' },
  window: {
    width: 1.4, height: 1.3, up: 0.9, layer: 'wall', curtains: { beyond: 0.28, above: 0.12 },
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

// The boxes a floor or ceiling piece fills at x, z. A rug's is below the floor,
// where only another rug can meet it.
function boxesOf(size, { type, rotation }, { x, z }) {
  const { width, depth, height, layer, parts = [{ width, depth, high: height }] } = PIECES[type]
  const angle = (rotation * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const base = { floor: 0, rug: -height, ceiling: size.height - height }[layer]
  return parts.map((part) => {
    const { x: aside = 0, z: ahead = 0, low = 0, high } = part
    return makeBox({
      x: x + aside * cos + ahead * sin,
      z: z - aside * sin + ahead * cos,
      width: part.width,
      depth: part.depth,
      angle,
      low: base + low,
      high: base + high,
    })
  })
}

// What a wall piece covers of its wall. Curtains reach to the floor.
function patchOf({ type, along, up, width, height, curtains }) {
  const { beyond, above } = curtains ? PIECES[type].curtains : { beyond: 0, above: 0 }
  return { along, half: width / 2 + beyond, low: curtains ? 0 : up, high: up + height + above }
}

// How `item` gets clear of the others where it is, a step at a time: null once
// it touches none of them. Floor pieces and wall pieces don't meet.
function obstacles(size, item, others) {
  const near = others.filter((other) => other.id !== item.id && hangsOnWall(other.type) === hangsOnWall(item.type))
  if (hangsOnWall(item.type)) {
    const patches = near.map((other) => ({ wall: other.wall, patch: patchOf(other) }))
    return (spot) => {
      const own = patchOf({ ...item, ...spot })
      return patches
        .map(({ wall, patch }) => (wall === spot.wall ? wayOutOnWall(own, patch, PIECES[item.type].onFloor) : null))
        .reduce((worst, out) => (out && (!worst || out.depth > worst.depth) ? out : worst), null)
    }
  }
  const boxes = near.flatMap((other) => boxesOf(size, other, other))
  return (spot) => {
    let worst = null
    for (const own of boxesOf(size, item, spot)) {
      for (const box of boxes) {
        const out = wayOut(own, box)
        if (out && (!worst || out.depth > worst.depth)) worst = out
      }
    }
    return worst
  }
}

// Moves a spot step by step out of what it runs into. keep(spot) holds it
// within the walls. null if that doesn't work out, as between two couches.
function pushClear(way, spot, keep) {
  let now = keep(spot)
  for (let tries = 0; tries < 12; tries += 1) {
    const out = way(now)
    if (!out) return now
    now = keep('along' in out
      ? { ...now, along: now.along + out.along, up: now.up + out.up }
      : { x: now.x + out.x, z: now.z + out.z })
  }
  return way(now) ? null : now
}

// Where a piece ends up when it is dragged to x, z: there, or against what is
// in the way. from: where it was last, for when there is no space at all.
export function fitOnFloor(room, item, x, z, from = item) {
  const { size } = room
  const way = obstacles(size, item, room.items)
  const keep = (spot) => clampPosition(size, item, spot.x, spot.z)
  const target = keep({ x, z })
  const clear = pushClear(way, target, keep)
  if (clear) return clear
  const slide = [{ x: target.x, z: from.z }, { x: from.x, z: target.z }].find((spot) => !way(spot))
  if (slide) return slide
  // A piece that is already stuck in another can always be pulled out.
  return way(from) ? target : { x: from.x, z: from.z }
}

// The same for a wall piece, with any of { wall, along, up, width, height }.
// Returns the whole piece.
export function fitOnWall(room, item, patch, from = item) {
  const way = obstacles(room.size, item, room.items)
  const keep = (spot) => hung(room.size, spot)
  const target = hung(room.size, item, patch)
  if (!way(target)) return target
  const start = hung(room.size, from)
  const dragged = 'along' in patch
  const clear = pushClear(way, target, dragged ? keep : (spot) => keep({ ...spot, up: target.up }))
  // Making a window wider may shift it along; other sizes just stop.
  if (clear && (dragged || 'width' in patch)) return clear
  if (dragged && start.wall === target.wall) {
    const slide = [{ ...target, up: start.up }, { ...target, along: start.along }].map(keep).find((spot) => !way(spot))
    if (slide) return slide
  }
  return way(start) ? target : start
}

// Every place to try for a floor piece, no more than 10 cm apart.
function floorSpots(size, item) {
  const half = footprint(item)
  const steps = (room, taken) => {
    const limit = Math.max(0, room / 2 - taken)
    const count = Math.max(10, Math.ceil(limit * 10))
    return Array.from({ length: 2 * count + 1 }, (_, index) => tidy(((index - count) * limit) / count))
  }
  const across = steps(size.width, half.x)
  return steps(size.length, half.z).flatMap((z) => across.map((x) => ({ x, z })))
}

// The cheapest spot that nothing is in the way of, or null.
function cheapest(spots, cost, way, limit = Infinity) {
  let best = null
  for (const spot of spots) {
    const price = cost(spot)
    if (price <= limit && (!best || price < best.price) && !way(spot)) best = { spot, price }
  }
  return best && best.spot
}

// The free spot that suits a new piece best: couches and side tables along the
// back wall, plants in a corner, the rest near the middle. null if it is full.
function freeSpot({ size, items }, item) {
  const half = footprint(item)
  const limitX = Math.max(0, size.width / 2 - half.x)
  const limitZ = Math.max(0, size.length / 2 - half.z)
  const cost = {
    wall: ({ x, z }) => (z + limitZ) * 10 + Math.abs(x),
    corner: ({ x, z }) => limitX - Math.abs(x) + limitZ - Math.abs(z) + (z > 0 ? 0.5 : 0) + (x < 0 ? 0.1 : 0),
    centre: ({ x, z }) => Math.hypot(x, z),
  }[PIECES[item.type].place]
  const way = obstacles(size, item, items)
  return cheapest(floorSpots(size, item), cost, way)
}

// The free place nearest `along` on the piece's own wall, with a little space
// round it if possible. null if the wall is full.
function freeWallSpot(room, item, along = 0) {
  const way = obstacles(room.size, item, room.items)
  const reach = Math.ceil(wallFrame(room.size, item.wall).length * 10)
  const spots = Array.from({ length: 2 * reach + 1 }, (_, index) => hung(room.size, item, { along: (index - reach) / 20 }))
  const far = (spot) => Math.abs(spot.along - along)
  const wayRound = (spot) => way(spot) || way({ ...spot, along: spot.along - 0.1 }) || way({ ...spot, along: spot.along + 0.1 })
  return cheapest(spots, far, wayRound) || cheapest(spots, far, way)
}

// The pieces on a wall spread out evenly with `item` after them, for when the
// space that is left is in the wrong places. null if they are too wide for it.
function spreadOut(room, item) {
  const { length } = wallFrame(room.size, item.wall)
  const row = [...room.items.filter((other) => other.wall === item.wall).sort((a, b) => a.along - b.along), item]
  const widths = row.map((piece) => 2 * patchOf(piece).half)
  const gap = (length - widths.reduce((sum, width) => sum + width, 0)) / (row.length + 1)
  if (gap < 0) return null
  let end = -length / 2
  const moved = new Map(row.map((piece, index) => {
    const along = end + gap + widths[index] / 2
    end = along + widths[index] / 2
    return [piece.id, hung(room.size, piece, { along })]
  }))
  const items = [...room.items, item].map((piece) => moved.get(piece.id) || piece)
  // Pieces keep a little off the wall's ends, which can push them together.
  return [...moved.values()].some((piece) => obstacles(room.size, piece, items)(piece)) ? null : items
}

// `item` where it is or, if that is taken, as near as it fits. null if it
// doesn't fit anywhere (or not within `limit` metres).
function settle(size, item, others, limit = Infinity) {
  if (hangsOnWall(item.type)) {
    const own = hung(size, item)
    return obstacles(size, own, others)(own) ? freeWallSpot({ size, items: others }, own, own.along) : own
  }
  const way = obstacles(size, item, others)
  const keep = (spot) => clampPosition(size, item, spot.x, spot.z)
  const start = keep(item)
  if (!way(start)) return { ...item, ...start }
  const far = (spot) => Math.hypot(spot.x - start.x, spot.z - start.z)
  const pushed = pushClear(way, start, keep)
  const spot = pushed && far(pushed) <= limit
    ? pushed
    : cheapest(floorSpots(size, item), far, way, limit)
  return spot ? { ...item, ...spot } : null
}

// Everything back inside the walls and out of each other. clear: false if
// something had to be left where it runs into another piece.
function arrange(size, list) {
  const items = list.map((item) => placed(size, item))
  let clear = true
  items.forEach((item, index) => {
    const before = items.slice(0, index)
    if (!obstacles(size, item, before)(item)) return
    // Better not to push the ones after it out of their places too.
    const settled = settle(size, item, items) || settle(size, item, before)
    if (settled) items[index] = settled
    else clear = false
  })
  return { items, clear }
}

const nextId = (items) => `p${items.reduce((top, { id }) => Math.max(top, Number(/^p(\d+)$/.exec(id)?.[1]) || 0), 0) + 1}`

// The same room if there is no space left.
function insert(room, item) {
  if (room.items.length >= MAX_ITEMS) return room
  const fresh = { ...item, id: nextId(room.items) }
  const add = (piece, spot) => ({ ...room, items: [...room.items, { ...piece, ...spot }] })
  if (hangsOnWall(item.type)) {
    const spot = freeWallSpot(room, fresh)
    if (spot) return add(fresh, spot)
    const items = spreadOut(room, hung(room.size, fresh))
    return items ? { ...room, items } : room
  }
  // A long piece may only fit the other way round.
  for (const rotation of [item.rotation, (item.rotation + 90) % 360]) {
    const spot = freeSpot(room, { ...fresh, rotation })
    if (spot) return add({ ...fresh, rotation }, spot)
  }
  return room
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
  const next = fitOnFloor(room, item, x, z)
  return next.x === item.x && next.z === item.z ? item : { ...item, ...next }
})

// Moves or resizes a wall piece: any of { wall, along, up, width, height }.
export const setWallPiece = (room, id, patch) => updateItem(room, id, (item) => {
  if (!hangsOnWall(item.type)) return item
  const next = 'wall' in patch && !('along' in patch) && patch.wall !== item.wall
    ? freeWallSpot(room, hung(room.size, item, patch), item.along) || item
    : fitOnWall(room, item, patch)
  return ['wall', 'along', 'up', 'width', 'height'].every((name) => next[name] === item[name]) ? item : next
})

// Turns a piece, moving it a little if it needs the space and passing over
// angles that don't fit. The same room if none does.
export const rotateItem = (room, id, degrees) => updateItem(room, id, (item) => {
  if (hangsOnWall(item.type)) return item
  for (let turn = degrees; Math.abs(turn) < 360; turn += degrees) {
    const turned = settle(room.size, { ...item, rotation: (((item.rotation + turn) % 360) + 360) % 360 }, room.items, 1)
    if (turned) return turned
  }
  return item
})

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

// hang: 'none', 'open' or 'closed'. The same room if there is no space for them.
export const setCurtains = (room, id, hang) => updateItem(room, id, (item) => {
  if (!PIECES[item.type].curtains) return item
  if (hang === 'none') return item.curtains ? { ...item, curtains: null } : item
  const closed = hang === 'closed'
  if (item.curtains?.closed === closed) return item
  return settle(room.size, { ...item, curtains: { cover: item.curtains?.cover || null, closed } }, room.items) || item
})

// The same room if the furniture wouldn't fit in the new size.
export function setRoomSize(room, patch) {
  const size = Object.fromEntries(Object.keys(SIZE_LIMITS).map((name) => [name, cleanSize(name, patch[name], room.size[name])]))
  const { items, clear } = arrange(size, room.items)
  // A room that already had pieces in each other can still change.
  if (!clear && arrange(room.size, room.items).clear) return room
  return { ...room, size, items }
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
  return { version: ROOM_VERSION, size, walls, items: arrange(size, items).items }
}
