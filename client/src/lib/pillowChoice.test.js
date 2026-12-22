import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULT_PILLOW, PLAIN_PILLOWS, parsePillow, plainPillow } from './pillowChoice.js'
import { borderWidthCm } from './swatch.js'

test('a saved pillow comes back as it was', () => {
  const pillow = { plain: 'green', fabricId: 'abc', colour: 'Sand' }
  assert.deepEqual(parsePillow(JSON.stringify(pillow)), pillow)
})

test('an unusable saved pillow gives the plain natural one', () => {
  for (const text of [null, '', 'nope', 'null', '[]', '{"plain":"gone","fabricId":7,"colour":"Sand"}']) {
    assert.deepEqual(parsePillow(text), DEFAULT_PILLOW)
  }
})

test('every plain pillow can be found, and an unknown one is natural', () => {
  for (const plain of PLAIN_PILLOWS) assert.equal(plainPillow(plain.id), plain)
  assert.equal(plainPillow('gone').id, 'natural')
})

test('a border is as wide as its admin size, then its specs, then 6 cm', () => {
  assert.equal(borderWidthCm({ specs: { Width: '4.50 cm' } }), 4.5)
  assert.equal(borderWidthCm({ pattern_repeat_cm: 8, specs: { Width: '9 cm' } }), 8)
  assert.equal(borderWidthCm({ specs: {} }), 6)
  assert.equal(borderWidthCm({ specs: { Width: '140 cm' } }), 6)
})
