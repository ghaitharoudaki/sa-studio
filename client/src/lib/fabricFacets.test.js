import test from 'node:test'
import assert from 'node:assert/strict'
import { buildFacets, matchesFacets } from './fabricFacets.js'

const fabrics = [
  { id: '1', categories: ['Curtains'], color_groups: { beige: '', blue: 'b.webp' } },
  { id: '2', categories: ['Curtains'], color_groups: { blue: '' } },
  { id: '3', categories: ['Wallpaper'], color_groups: { red: '' } },
  { id: '4', categories: ['Wallpaper'], color_groups: null },
]
const ids = (filters) => fabrics.filter((fabric) => matchesFacets(fabric, filters)).map((fabric) => fabric.id)

test('counts each colour, in a fixed order, leaving out unused ones', () => {
  assert.deepEqual(buildFacets(fabrics).colours, [['beige', 1], ['red', 1], ['blue', 2]])
})

test('a design matches any colour it comes in', () => {
  assert.deepEqual(ids({ colours: ['blue'] }), ['1', '2'])
  assert.deepEqual(ids({ colours: ['red', 'beige'] }), ['1', '3'])
})

test('colour narrows the other filters', () => {
  assert.deepEqual(ids({ usage: ['Wallpaper'], colours: ['red', 'blue'] }), ['3'])
})

test('no colour picked shows everything; an unknown colour matches nothing', () => {
  assert.deepEqual(ids({ colours: [] }), ['1', '2', '3', '4'])
  assert.deepEqual(ids({ colours: ['gold'] }), [])
  assert.deepEqual(ids({ colours: ['toString'] }), [])
})
