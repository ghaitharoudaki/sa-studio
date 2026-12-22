import test from 'node:test'
import assert from 'node:assert/strict'
import { addItem, clearRoom, createRoom, setCover, setPillowCount, setWall } from './roomPlan.js'
import { colourFromPhoto, fabricIdsIn, findColour, lookOf, namedColours } from './roomColours.js'

const blue = { id: 1, color_name: 'Blue' }
const otherBlue = { id: 2, color_name: 'Blue ' }
const velvet = { id: 'velvet', name: 'Velvet' }
const fabrics = new Map([['velvet', velvet]])

test('two colours with the same name can both be chosen', () => {
  assert.deepEqual(namedColours([blue, otherBlue]).map(({ name }) => name), ['Blue', 'Blue (2)'])
  assert.equal(findColour([blue, otherBlue], 'Blue (2)'), otherBlue)
})

test('finds the colour a photo belongs to, or the main one', () => {
  const colours = [{ ...blue, image: 'a.webp' }, { ...otherBlue, image: 'b.webp' }]
  assert.equal(colourFromPhoto(colours, 'b.webp'), 'Blue (2)')
  assert.equal(colourFromPhoto(colours, 'gone.webp'), '')
})

test('a colour is shown only once it is known', () => {
  const cover = { fabricId: 'velvet', colour: 'Blue' }
  assert.equal(lookOf(cover, fabrics, new Map()), null)
  assert.deepEqual(lookOf(cover, fabrics, new Map([['velvet', [blue]]])), { fabric: velvet, colour: blue })
})

test('a removed colour falls back to the main one, a removed fabric to plain', () => {
  assert.deepEqual(lookOf({ fabricId: 'velvet', colour: 'Pink' }, fabrics, new Map([['velvet', [blue]]])), { fabric: velvet, colour: null })
  assert.deepEqual(lookOf({ fabricId: 'velvet', colour: '' }, fabrics, new Map()), { fabric: velvet, colour: null })
  assert.equal(lookOf({ fabricId: 'gone', colour: '' }, fabrics, new Map()), null)
  assert.equal(lookOf(null, fabrics, new Map()), null)
})

test('finds every fabric used in a room once', () => {
  let room = addItem(addItem(clearRoom(createRoom()), 'couch2'), 'window')
  const [couch, window] = room.items
  room = setCover(room, couch.id, 'main', { fabricId: 'c', colour: '' })
  room = setCover(setPillowCount(room, couch.id, 2), couch.id, 1, { fabricId: 'p', colour: '' })
  room = setCover(room, window.id, 'curtains', { fabricId: 'c', colour: 'Red' })
  room = setWall(room, 'left', { kind: 'wallpaper', fabricId: 'w', colour: '' })
  assert.deepEqual(fabricIdsIn(room), ['c', 'p', 'w'])
})
