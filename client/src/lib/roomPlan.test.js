import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MAX_ITEMS, PIECES, WALLS, addItem, clampPosition, clearRoom, createRoom, duplicateItem, footprint,
  fitOnFloor, fitOnWall, hangsOnWall, moveItem, removeItem, roomOnWall, rotateItem, sanitizeRoom, setCover, setCurtains, setPillowCount, setRoomSize,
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
  room = setRoomSize(room, { width: 10, length: 10 })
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
  let room = setRoomSize(empty(), { width: 6.5 })
  room = addItem(addItem(addItem(room, 'window', 'back'), 'window', 'back'), 'window', 'back')
  const [a, b, c] = room.items
  for (const [one, other] of [[a, b], [b, c], [a, c]]) assert.ok(Math.abs(one.along - other.along) >= (one.width + other.width) / 2)
  // The first moves over so that a 4 m wall takes two with their curtains. A third is not added.
  room = addItem(addItem(empty(), 'window', 'back'), 'window', 'back')
  assert.equal(room.items.length, 2)
  assert.ok(inside(room))
  assert.equal(addItem(room, 'window', 'back'), room)
})

test('a piece that would only fit by touching the others is not added', () => {
  const room = addItem(addItem(empty(), 'window', 'back'), 'wallTv', 'back')
  assert.equal(room.items.length, 2)
  assert.equal(addItem(room, 'picture', 'back'), room)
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

// Checked a different way from roomPlan.js: by looking for points that are
// inside two pieces at once.
const fills = (size, item) => {
  const { width, depth, height, layer, parts = [{ width, depth, high: height }] } = PIECES[item.type]
  const base = layer === 'ceiling' ? size.height - height : 0
  const angle = (item.rotation * Math.PI) / 180
  return (x, y, z) => parts.some((part) => {
    const dx = x - item.x
    const dz = z - item.z
    const aside = dx * Math.cos(angle) - dz * Math.sin(angle) - (part.x || 0)
    const ahead = dx * Math.sin(angle) + dz * Math.cos(angle) - (part.z || 0)
    return Math.abs(aside) < part.width / 2 - 0.005 && Math.abs(ahead) < part.depth / 2 - 0.005
      && y > base + (part.low || 0) && y < base + part.high
  })
}
const apart = (room) => {
  const { width, length } = room.size
  const pieces = room.items.filter(({ type }) => PIECES[type].layer === 'floor' || PIECES[type].layer === 'ceiling')
  const tests = pieces.map((item) => fills(room.size, item))
  for (let x = -width / 2; x <= width / 2; x += 0.04) {
    for (let z = -length / 2; z <= length / 2; z += 0.04) {
      for (const y of [0.1, 0.45, 0.72, 0.8, 1, 1.5, 1.8]) if (tests.filter((test) => test(x, y, z)).length > 1) return false
    }
  }
  return true
}
const at = (room, index) => ({ x: room.items[index].x, z: room.items[index].z })

test('a piece dragged onto another stops against it', () => {
  let room = addItem(addItem(empty(), 'couch2'), 'bedSingle')
  const [couch, bed] = room.items
  room = moveItem(room, bed.id, couch.x + 0.3, couch.z + 0.2)
  assert.ok(apart(room))
  assert.ok(inside(room))
  assert.notDeepEqual(at(room, 1), { x: bed.x, z: bed.z })
  // An arrow press against it changes nothing.
  room = moveItem(empty(), 'none', 0, 0)
  room = addItem(addItem(room, 'closet'), 'bookcase')
  const [closet, shelf] = room.items
  room = moveItem(room, shelf.id, closet.x + 1.05, closet.z)
  const before = at(room, 1)
  room = moveItem(room, shelf.id, before.x - 0.1, before.z)
  assert.ok(Math.abs(room.items[1].x - before.x) < 1e-6)
})

test('turned pieces are compared by their real outline', () => {
  let room = setRoomSize(empty(), { width: 8, length: 8 })
  room = addItem(addItem(room, 'couch3'), 'couch3')
  const [a, b] = room.items
  room = moveItem(rotateItem(moveItem(room, a.id, 0, 0), a.id, 45), b.id, 3, 3)
  room = rotateItem(room, b.id, 45)
  // Side by side on the diagonal, closer than their upright outlines allow.
  room = moveItem(room, b.id, 0.72, 0.72)
  assert.ok(apart(room))
  assert.ok(Math.hypot(room.items[1].x, room.items[1].z) < 1.1)
})

test('nothing runs into anything after hundreds of random changes', () => {
  let seed = 7
  const random = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const pick = (list) => list[Math.floor(random() * list.length)]
  const types = Object.keys(PIECES)
  for (let round = 0; round < 6; round += 1) {
    let room = createRoom()
    for (let step = 0; step < 70; step += 1) {
      const item = pick(room.items)
      const metres = () => random() * 6 - 3
      room = pick([
        () => addItem(room, pick(types), pick(WALLS)),
        () => (hangsOnWall(item.type) ? setWallPiece(room, item.id, { wall: pick(WALLS), along: metres(), up: random() * 2 }) : moveItem(room, item.id, metres(), metres())),
        () => (hangsOnWall(item.type) ? setWallPiece(room, item.id, { width: random() * 3 }) : rotateItem(room, item.id, pick([1, -1, 2]) * PIECES[item.type].turn)),
        () => setRoomSize(room, { [pick(['width', 'length', 'height'])]: 2.2 + random() * 3 }),
        () => duplicateItem(room, item.id),
        () => setCurtains(room, item.id, pick(['none', 'open', 'closed'])),
      ])()
    }
    assert.ok(inside(room), `round ${round} inside`)
    assert.ok(apart(room), `round ${round} apart`)
    const onWalls = room.items.filter(({ type }) => hangsOnWall(type))
    for (const a of onWalls) {
      for (const b of onWalls) {
        if (a.id >= b.id || a.wall !== b.wall) continue
        const beside = Math.abs(a.along - b.along) >= (a.width + b.width) / 2 - 0.002
        const above = a.up >= b.up + b.height - 0.002 || b.up >= a.up + a.height - 0.002
        assert.ok(beside || above, `round ${round}: ${a.type} on ${b.type}`)
      }
    }
    const rounded = (value) => JSON.stringify(value, (_, entry) => (typeof entry === 'number' ? Math.round(entry * 100) / 100 + 0 : entry))
    assert.deepEqual(JSON.parse(rounded(sanitizeRoom(JSON.parse(JSON.stringify(room))))), JSON.parse(rounded(room)))
  }
})

test('chairs go under tables and rugs under everything', () => {
  let room = addItem(addItem(addItem(empty(), 'diningTable'), 'diningChair'), 'rug')
  const [table, chair, rug] = room.items
  room = moveItem(moveItem(room, table.id, 0, 0), rug.id, 0, 0)
  assert.deepEqual(at(room, 2), { x: 0, z: 0 })
  // Its seat goes under, until its back meets the edge.
  room = moveItem(room, chair.id, 0, -0.1)
  assert.ok(Math.abs(room.items[1].z + 0.29) < 0.002, `${room.items[1].z}`)
  assert.ok(apart(room))
})

test('a piece turns only as far as there is space', () => {
  let room = setRoomSize(empty(), { width: 2.4, length: 2.4 })
  room = addItem(addItem(room, 'couch3'), 'couch3')
  assert.equal(room.items.length, 2)
  const turned = rotateItem(room, room.items[1].id, 45)
  assert.ok(apart(turned))
  assert.equal(turned.items[1].rotation, 180)
  // Full: a third couch isn't added, and the walls can't close in on them.
  assert.equal(addItem(room, 'couch3'), room)
  const wide = setRoomSize(addItem(setRoomSize(room, { length: 4 }), 'couch3'), { length: 2.4 })
  assert.equal(wide.size.length, 4)
})

test('a drag with no space left stays at its last place', () => {
  let room = setRoomSize(empty(), { width: 2.4, length: 2.4 })
  room = addItem(addItem(addItem(room, 'couch3'), 'couch3'), 'ottoman')
  const [, , stool] = room.items
  if (stool) {
    const last = { x: stool.x, z: stool.z }
    const spot = fitOnFloor(room, stool, room.items[0].x, room.items[0].z, last)
    assert.ok(apart({ ...room, items: room.items.map((item) => (item.id === stool.id ? { ...item, ...spot } : item)) }))
  }
})

test('wall pieces stop against each other', () => {
  let room = addItem(addItem(empty(), 'picture', 'back'), 'wallTv', 'back')
  const [picture, tv] = room.items
  const moved = fitOnWall(room, tv, { along: picture.along, up: picture.up })
  assert.ok(Math.abs(moved.along - picture.along) >= (moved.width + picture.width) / 2 - 0.002 || moved.up + moved.height <= picture.up + 0.002 || moved.up >= picture.up + picture.height - 0.002)
  // A wall with no space left is refused.
  room = addItem(addItem(room, 'window', 'left'), 'window', 'left')
  assert.equal(setWallPiece(addItem(room, 'window', 'right'), 'p5', { wall: 'left' }).items[4].wall, 'right')
})

test('a saved room with pieces in each other is put right', () => {
  const saved = {
    ...empty(),
    items: [
      { id: 'p1', type: 'bedSingle', x: 0.5, z: 0, rotation: 270, cover: null, pillows: [null] },
      { id: 'p2', type: 'couch2', x: 1, z: 0.3, rotation: 270, cover: null, pillows: [null] },
    ],
  }
  const room = sanitizeRoom(saved)
  assert.equal(room.items.length, 2)
  assert.ok(apart(room))
  assert.ok(inside(room))
})
