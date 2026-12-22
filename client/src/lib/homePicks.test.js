import test from 'node:test'
import assert from 'node:assert/strict'
import { pickFor3D } from './homePicks.js'

const fabric = (id, category, extra = {}) => ({ id, categories: [category], image: '/images/a.jpg', ...extra })
const swatch = '/images/swatch.jpg'
const ids = (fabrics) => fabrics.map(({ id }) => id)

test('the 3D picks show different objects first', () => {
  const fabrics = [fabric('a', 'Upholstery'), fabric('b', 'Upholstery'), fabric('c', 'Curtains'), fabric('d', 'Wallpaper')]
  assert.deepEqual(ids(pickFor3D(fabrics, 3)), ['a', 'c', 'd'])
  assert.deepEqual(ids(pickFor3D(fabrics, 4)), ['a', 'c', 'd', 'b'])
})

test('fabrics with a proper 3D swatch come before ones with only a photo', () => {
  const fabrics = [fabric('photo', 'Upholstery', { featured: true }), fabric('swatch', 'Upholstery', { swatch_image: swatch })]
  assert.deepEqual(ids(pickFor3D(fabrics, 1)), ['swatch'])
})

test('fabrics that have no 3D view are left out', () => {
  assert.deepEqual(pickFor3D([fabric('a', 'Leather'), fabric('b', 'Curtains', { image: '' })], 4), [])
  assert.deepEqual(pickFor3D(), [])
})
