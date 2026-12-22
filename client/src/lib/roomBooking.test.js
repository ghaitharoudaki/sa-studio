import test from 'node:test'
import assert from 'node:assert/strict'
import { addItem, clearRoom, createRoom, setCover, setPillowCount, setWall } from './roomPlan.js'
import { roomBookingMessage } from './roomBooking.js'

const fabrics = [
  { id: 'velvet-1', name: 'Velvet', collection: 'Linefolia' },
  { id: 'paper-1', name: 'Palm Paper', collection: '' },
]

function furnished() {
  let room = clearRoom(createRoom())
  room = addItem(addItem(addItem(addItem(room, 'couch2'), 'couch1'), 'couch1'), 'plant')
  for (const item of room.items) room = setCover(room, item.id, 'main', { fabricId: 'velvet-1', colour: '' })
  room = setWall(room, 'back', { kind: 'wallpaper', fabricId: 'paper-1', colour: '' })
  return setWall(room, 'left', { kind: 'wallpaper', fabricId: 'paper-1', colour: '' })
}

test('lists each fabric once with everything it covers', () => {
  assert.equal(roomBookingMessage(furnished(), fabrics, 'en'), [
    "Hello, I designed a room on your website and I'd like to book a session at your showroom to go through it.",
    'Room: 4 m wide, 5 m long, 2.7 m high.',
    '',
    '1. Velvet (Linefolia collection)',
    'Two-seat couch × 1, one-seat couch × 2',
    'https://www.sastudio-sy.com/collections/velvet-1',
    '',
    '2. Palm Paper',
    'Back wall (4 × 2.7 m), left wall (5 × 2.7 m)',
    'https://www.sastudio-sy.com/collections/paper-1',
  ].join('\n'))
})

test('leaves out fabrics that are no longer in the catalogue', () => {
  const message = roomBookingMessage(furnished(), [fabrics[1]], 'en')
  assert.ok(!message.includes('ouch'))
  assert.ok(message.includes('1. Palm Paper'))
})

test('says so when nothing is chosen yet', () => {
  assert.match(roomBookingMessage(createRoom(), fabrics, 'en'), /haven't chosen the fabrics yet/)
})

test('writes Arabic with Arabic page links', () => {
  const message = roomBookingMessage(furnished(), fabrics, 'ar')
  assert.match(message, /كنبة لشخصين × 1/)
  assert.match(message, /sastudio-sy\.com\/ar\/collections\/velvet-1/)
  assert.ok(!/couch|wall|Room/.test(message))
})

test('separates colours and lists pillows and curtains', () => {
  let room = addItem(addItem(clearRoom(createRoom()), 'couch2'), 'window', 'left')
  const [couch, window] = room.items
  const blue = { fabricId: 'velvet-1', colour: 'Blue' }
  room = setCover(room, couch.id, 'main', { fabricId: 'velvet-1', colour: '' })
  room = setCover(setPillowCount(room, couch.id, 3), couch.id, 'pillows', blue)
  room = setCover(setCover(room, couch.id, 0, null), window.id, 'curtains', blue)
  const message = roomBookingMessage(room, fabrics, 'en', new Map([['velvet-1', [{ color_name: 'Blue' }]]]))
  assert.ok(message.includes('1. Velvet (Linefolia collection)\nTwo-seat couch × 1\n'), message)
  assert.ok(message.includes('2. Velvet in Blue (Linefolia collection)\nPillow × 2, curtains for the window on the left wall (1.4 × 1.3 m)\n'), message)
  const arabic = roomBookingMessage(room, fabrics, 'ar')
  assert.match(arabic, /Velvet بلون Blue/)
  assert.match(arabic, /ستائر للنافذة على الجدار الأيسر/)
})

test('a removed colour is listed as the main colour', () => {
  let room = addItem(clearRoom(createRoom()), 'couch1')
  room = setCover(room, room.items[0].id, 'main', { fabricId: 'velvet-1', colour: 'Pink' })
  assert.ok(roomBookingMessage(room, fabrics, 'en').includes('Velvet in Pink'))
  assert.ok(!roomBookingMessage(room, fabrics, 'en', new Map([['velvet-1', []]])).includes('Pink'))
})
