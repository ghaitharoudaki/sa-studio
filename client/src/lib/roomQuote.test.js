import test from 'node:test'
import assert from 'node:assert/strict'
import { addItem, clearRoom, createRoom, setItemFabric, setWall } from './roomPlan.js'
import { roomQuoteMessage } from './roomQuote.js'

const fabrics = [
  { id: 'velvet-1', name: 'Velvet', collection: 'Linefolia' },
  { id: 'paper-1', name: 'Palm Paper', collection: '' },
]

function furnished() {
  let room = clearRoom(createRoom())
  room = addItem(addItem(addItem(addItem(room, 'couch2'), 'couch1'), 'couch1'), 'plant')
  for (const item of room.items) room = setItemFabric(room, item.id, 'velvet-1')
  room = setWall(room, 'back', { kind: 'wallpaper', fabricId: 'paper-1' })
  return setWall(room, 'left', { kind: 'wallpaper', fabricId: 'paper-1' })
}

test('lists each fabric once with everything it covers', () => {
  assert.equal(roomQuoteMessage(furnished(), fabrics, 'en'), [
    "Hello, I designed a room on your website and I'd like a quote.",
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
  const message = roomQuoteMessage(furnished(), [fabrics[1]], 'en')
  assert.ok(!message.includes('ouch'))
  assert.ok(message.includes('1. Palm Paper'))
})

test('says so when nothing is chosen yet', () => {
  assert.match(roomQuoteMessage(createRoom(), fabrics, 'en'), /haven't chosen the fabrics yet/)
})

test('writes Arabic with Arabic page links', () => {
  const message = roomQuoteMessage(furnished(), fabrics, 'ar')
  assert.match(message, /كنبة لشخصين × 1/)
  assert.match(message, /sastudio-sy\.com\/ar\/collections\/velvet-1/)
  assert.ok(!/couch|wall|Room/.test(message))
})
