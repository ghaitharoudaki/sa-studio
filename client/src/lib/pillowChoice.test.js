import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULT_PILLOW, PLAIN_PILLOWS, parsePillow, plainPillow } from './pillowChoice.js'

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
