import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MAX_ITEMS, PIECES, WALLS, addItem, clampPosition, clearRoom, createRoom, duplicateItem, footprint,
  moveItem, removeItem, rotateItem, sanitizeRoom, setItemFabric, setRoomSize, setWall,
} from './roomPlan.js'

const inside = (room) => room.items.every((item) => {
  const half = footprint(item)
  return Math.abs(item.x) + half.x <= room.size.width / 2 + 1e-6
    && Math.abs(item.z) + half.z <= room.size.length / 2 + 1e-6
})
const empty = () => clearRoom(createRoom())

test('a new room is 4 x 5 x 2.7 with four walls and its furniture inside', () => {
  const room = createRoom()
  assert.deepEqual(room.size, { width: 4, length: 5, height: 2.7 })
  assert.deepEqual(Object.keys(room.walls), WALLS)
  assert.ok(room.items.length > 0)
  assert.ok(inside(room))
})

test('room size is limited and rounded to 5 cm', () => {
  assert.deepEqual(setRoomSize(empty(), { width: 1, length: 50, height: 9 }).size, { width: 2, length: 10, height: 4 })
  assert.equal(setRoomSize(empty(), { width: 3.521 }).size.width, 3.5)
  assert.equal(setRoomSize(empty(), { width: NaN }).size.width, 4)
})

test('making the room smaller moves furniture back inside', () => {
  let room = setRoomSize(empty(), { width: 8, length: 8 })
  room = addItem(room, 'couch2')
  room = moveItem(room, room.items[0].id, 3, -3)
  room = setRoomSize(room, { width: 2, length: 2 })
  assert.ok(inside(room))
})

test('every piece fits in the smallest room at every angle', () => {
  for (const type of Object.keys(PIECES)) {
    for (let rotation = 0; rotation < 360; rotation += PIECES[type].turn) {
      const half = footprint({ type, rotation })
      assert.ok(half.x <= 1 + 1e-9 && half.z <= 1 + 1e-9, `${type} at ${rotation}`)
    }
  }
})

test('a piece cannot be moved or turned through a wall', () => {
  let room = addItem(empty(), 'couch2')
  const { id } = room.items[0]
  room = moveItem(room, id, 99, -99)
  assert.ok(inside(room))
  assert.ok(Math.abs(room.items[0].x - (2 - PIECES.couch2.width / 2)) < 1e-6)
  room = rotateItem(room, id, 45)
  assert.equal(room.items[0].rotation, 45)
  assert.ok(inside(room))
  assert.equal(rotateItem(room, id, -90).items[0].rotation, 315)
})

test('a new piece goes to a free spot when there is one', () => {
  let room = addItem(empty(), 'couch2')
  room = addItem(room, 'couch1')
  const [a, b] = room.items
  const ha = footprint(a)
  const hb = footprint(b)
  assert.ok(Math.abs(a.x - b.x) >= ha.x + hb.x - 1e-6 || Math.abs(a.z - b.z) >= ha.z + hb.z - 1e-6)
})

test('ids stay unique after deleting and duplicating', () => {
  let room = addItem(addItem(empty(), 'plant'), 'plant')
  room = removeItem(room, room.items[0].id)
  room = duplicateItem(addItem(room, 'rug'), room.items[0].id)
  assert.equal(new Set(room.items.map((item) => item.id)).size, 3)
})

test('a copy keeps the fabric and angle', () => {
  let room = addItem(empty(), 'couch1')
  room = setItemFabric(rotateItem(room, room.items[0].id, 90), room.items[0].id, 'velvet')
  room = duplicateItem(room, room.items[0].id)
  assert.equal(room.items[1].fabricId, 'velvet')
  assert.equal(room.items[1].rotation, 90)
})

test('the room stops at the piece limit', () => {
  let room = empty()
  for (let i = 0; i < MAX_ITEMS + 5; i += 1) room = addItem(room, 'plant')
  assert.equal(room.items.length, MAX_ITEMS)
  assert.equal(duplicateItem(room, room.items[0].id), room)
})

test('only couches take a fabric', () => {
  const room = addItem(empty(), 'plant')
  assert.equal(setItemFabric(room, room.items[0].id, 'velvet'), room)
})

test('walls are set one at a time or all together', () => {
  const paint = { kind: 'paint', colour: '#aabbcc' }
  const one = setWall(empty(), 'left', paint)
  assert.deepEqual(one.walls.left, paint)
  assert.notDeepEqual(one.walls.back, paint)
  assert.ok(WALLS.every((wall) => setWall(one, 'all', paint).walls[wall].colour === '#aabbcc'))
})

test('starting over keeps the size', () => {
  const room = clearRoom(setRoomSize(setWall(createRoom(), 'back', { kind: 'wallpaper', fabricId: 'x' }), { width: 6 }))
  assert.equal(room.size.width, 6)
  assert.equal(room.items.length, 0)
  assert.equal(room.walls.back.kind, 'paint')
})

test('a saved room survives a round trip', () => {
  let room = addItem(createRoom(), 'couch1')
  room = setWall(room, 'back', { kind: 'wallpaper', fabricId: 'arte-1' })
  assert.deepEqual(sanitizeRoom(JSON.parse(JSON.stringify(room))), room)
})

test('a damaged saved room is repaired or refused', () => {
  for (const bad of [null, 'x', 5, [], {}, { version: 99 }]) assert.equal(sanitizeRoom(bad), null)
  const repaired = sanitizeRoom({
    version: 1,
    size: { width: 'wide', length: 400 },
    walls: { back: { kind: 'paint', colour: 'url(evil)' }, left: { kind: 'wallpaper' } },
    items: [null, { type: 'spaceship' }, { type: 'plant', id: 'a', x: 500, z: null }, { type: 'plant', id: 'a', rotation: 17 }],
  })
  assert.deepEqual(repaired.size, { width: 4, length: 10, height: 2.7 })
  assert.equal(repaired.walls.back.kind, 'paint')
  assert.match(repaired.walls.back.colour, /^#[0-9a-f]{6}$/i)
  assert.equal(repaired.walls.left.kind, 'paint')
  assert.equal(repaired.items.length, 2)
  assert.notEqual(repaired.items[0].id, repaired.items[1].id)
  assert.ok(inside(repaired))
})

test('clampPosition does not change a position that is already inside', () => {
  assert.deepEqual(clampPosition({ width: 4, length: 5 }, { type: 'plant', rotation: 0 }, 0.5, -0.5), { x: 0.5, z: -0.5 })
})
