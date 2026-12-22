import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MAX_ITEMS, PIECES, WALLS, addItem, clampPosition, clearRoom, createRoom, duplicateItem, footprint,
  hangsOnWall, moveItem, removeItem, roomOnWall, rotateItem, sanitizeRoom, setCover, setCurtains, setPillowCount, setRoomSize,
  setWall, setWallPiece, wallFacesView, wallFrame,
} from './roomPlan.js'

const inside = (room) => room.items.every((item) => {
  if (hangsOnWall(item.type)) {
    const half = wallFrame(room.size, item.wall).length / 2
    return Math.abs(item.along) + item.width / 2 <= half && item.up >= 0 && item.up + item.height <= room.size.height
  }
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
  assert.deepEqual(setRoomSize(empty(), { width: 1, length: 50, height: 9 }).size, { width: 2.4, length: 10, height: 4 })
  assert.equal(setRoomSize(empty(), { width: 3.521 }).size.width, 3.5)
  assert.equal(setRoomSize(empty(), { width: NaN }).size.width, 4)
})

test('making the room smaller moves furniture back inside', () => {
  let room = setRoomSize(empty(), { width: 8, length: 8 })
  room = addItem(room, 'couch2')
  room = moveItem(room, room.items[0].id, 3, -3)
  room = setRoomSize(room, { width: 2.4, length: 2.4 })
  assert.ok(inside(room))
})

test('every piece fits in the smallest room at every angle', () => {
  for (const type of Object.keys(PIECES).filter((name) => !hangsOnWall(name))) {
    for (let rotation = 0; rotation < 360; rotation += PIECES[type].turn) {
      const half = footprint({ type, rotation })
      assert.ok(half.x <= 1.2 + 1e-9 && half.z <= 1.2 + 1e-9, `${type} at ${rotation}`)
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
  room = setCover(rotateItem(room, room.items[0].id, 90), room.items[0].id, 'main', { fabricId: 'velvet', colour: 'Blue' })
  room = duplicateItem(room, room.items[0].id)
  assert.deepEqual(room.items[1].cover, { fabricId: 'velvet', colour: 'Blue' })
  assert.equal(room.items[1].rotation, 90)
})

test('the room stops at the piece limit', () => {
  let room = empty()
  for (let i = 0; i < MAX_ITEMS + 5; i += 1) room = addItem(room, 'plant')
  assert.equal(room.items.length, MAX_ITEMS)
  assert.equal(duplicateItem(room, room.items[0].id), room)
})

test('a plant takes no fabric, pillows or curtains', () => {
  const room = addItem(empty(), 'plant')
  const { id } = room.items[0]
  for (const part of ['main', 'pillows', 0, 'curtains']) assert.equal(setCover(room, id, part, { fabricId: 'velvet', colour: '' }), room)
  assert.equal(setPillowCount(room, id, 3), room)
  assert.equal(setCurtains(room, id, 'open'), room)
})

test('pillows can be covered one by one or together, and counted', () => {
  let room = addItem(empty(), 'couch2')
  const { id } = room.items[0]
  const blue = { fabricId: 'velvet', colour: 'Blue' }
  const red = { fabricId: 'velvet', colour: 'Red' }
  assert.deepEqual(room.items[0].pillows, [null])
  room = setCover(setPillowCount(room, id, 3), id, 1, blue)
  assert.deepEqual(room.items[0].pillows, [null, blue, null])
  assert.equal(room.items[0].cover, null)
  room = setPillowCount(setCover(room, id, 2, red), id, 99)
  assert.deepEqual(room.items[0].pillows, [null, blue, red, red])
  assert.deepEqual(setCover(room, id, 'pillows', blue).items[0].pillows, [blue, blue, blue, blue])
  assert.deepEqual(setPillowCount(room, id, 0).items[0].pillows, [])
  assert.deepEqual(setPillowCount(setPillowCount(room, id, 0), id, 2).items[0].pillows, [null, null])
})

test('a window hangs inside its wall and can be moved, resized and changed to another wall', () => {
  let room = addItem(empty(), 'window', 'left')
  const { id } = room.items[0]
  assert.equal(room.items[0].wall, 'left')
  assert.equal(room.items[0].along, 0)
  room = setWallPiece(room, id, { along: 99, up: 99 })
  assert.ok(inside(room))
  room = setWallPiece(room, id, { width: 99, height: 99 })
  assert.deepEqual([room.items[0].width, room.items[0].height], [4, 2.65])
  assert.ok(inside(room))
  room = setWallPiece(room, id, { wall: 'back' })
  assert.equal(room.items[0].width, roomOnWall(room.size, 'back').width)
  assert.ok(inside(room))
  assert.equal(moveItem(room, id, 1, 1), room)
  assert.equal(rotateItem(room, id, 90), room)
  assert.ok(inside(setRoomSize(room, { width: 2.4, height: 2.2 })))
})

test('a door stays on the floor and keeps its size', () => {
  const room = addItem(empty(), 'door', 'right')
  const [door] = setWallPiece(room, room.items[0].id, { up: 1, width: 3, along: 1 }).items
  assert.deepEqual([door.up, door.width, door.along], [0, 0.9, 1])
})

test('wall pieces go side by side while there is space', () => {
  let room = setRoomSize(empty(), { width: 5 })
  room = addItem(addItem(addItem(room, 'window', 'back'), 'window', 'back'), 'window', 'back')
  const [a, b, c] = room.items
  for (const [one, other] of [[a, b], [b, c], [a, c]]) assert.ok(Math.abs(one.along - other.along) >= (one.width + other.width) / 2)
  // No space left: still added, on the wall, and not hidden behind another.
  room = addItem(addItem(empty(), 'window', 'back'), 'window', 'back')
  assert.ok(Math.abs(room.items[0].along - room.items[1].along) > 1)
  assert.ok(inside(room))
})

test('curtains can be taken down, drawn and covered', () => {
  let room = addItem(empty(), 'window')
  const { id } = room.items[0]
  const linen = { fabricId: 'linen', colour: '' }
  assert.deepEqual(room.items[0].curtains, { cover: null, closed: false })
  room = setCurtains(setCover(room, id, 'curtains', linen), id, 'closed')
  assert.deepEqual(room.items[0].curtains, { cover: linen, closed: true })
  room = setCurtains(room, id, 'none')
  assert.equal(room.items[0].curtains, null)
  assert.equal(setCover(room, id, 'curtains', linen), room)
})

test('each wall stands on its own side and faces the room', () => {
  const size = { width: 4, length: 6, height: 2.7 }
  assert.deepEqual(WALLS.map((wall) => [wallFrame(size, wall).x, wallFrame(size, wall).z, wallFrame(size, wall).length]), [[0, -3, 4], [2, 0, 6], [0, 3, 4], [-2, 0, 6]])
  assert.deepEqual(WALLS.filter((wall) => wallFacesView(wall, 30)), ['back', 'left'])
  assert.deepEqual(WALLS.filter((wall) => wallFacesView(wall, 180)), ['front'])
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
  let room = addItem(addItem(createRoom(), 'couch3'), 'door', 'front')
  for (const { id } of room.items) {
    room = setCover(room, id, 'main', { fabricId: 'velvet', colour: 'Blue' })
    room = setCover(room, id, 0, { fabricId: 'velvet', colour: '' })
    room = setCurtains(setCover(room, id, 'curtains', { fabricId: 'linen', colour: 'Sand' }), id, 'closed')
  }
  room = setWall(room, 'back', { kind: 'wallpaper', fabricId: 'arte-1', colour: 'Green' })
  assert.deepEqual(sanitizeRoom(JSON.parse(JSON.stringify(room))), room)
})

test('a room saved before colours and pillows existed keeps its fabrics', () => {
  const room = sanitizeRoom({
    version: 1,
    walls: { back: { kind: 'wallpaper', fabricId: 'arte-1' } },
    items: [{ type: 'couch2', id: 'p1', x: 0, z: 0, rotation: 0, fabricId: 'velvet' }],
  })
  assert.deepEqual(room.walls.back, { kind: 'wallpaper', fabricId: 'arte-1', colour: '' })
  assert.deepEqual(room.items[0].cover, { fabricId: 'velvet', colour: '' })
  assert.deepEqual(room.items[0].pillows, [null])
})

test('a damaged window or pillow is repaired', () => {
  const { items: [window, couch] } = sanitizeRoom({
    version: 1,
    items: [
      { type: 'window', wall: 'roof', along: 'x', width: -5, up: 90, curtains: { cover: { fabricId: 7 }, closed: 'yes' } },
      { type: 'couch1', pillows: [{ fabricId: 'a', colour: 4 }, 'x', null, null], cover: 9 },
    ],
  })
  assert.deepEqual([window.wall, window.along, window.width], ['back', 0, 0.5])
  assert.deepEqual(window.curtains, { cover: null, closed: false })
  assert.deepEqual(couch.pillows, [{ fabricId: 'a', colour: '' }, null])
  assert.equal(couch.cover, null)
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
