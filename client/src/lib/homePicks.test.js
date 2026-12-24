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

import { pickFeatured, rotationWindow, ROTATION_DAYS } from './homePicks.js'

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.UTC(2026, 11, 24, 12)
const catalogue = Array.from({ length: 30 }, (_, i) => ({
  id: `f${i}`,
  collection: `C${i % 10}`,
  image: `/images/${i}.jpg`,
  created_at: new Date(NOW - i * 10 * DAY).toISOString(),
}))

test('the featured row stays the same within a window and changes in the next', () => {
  const start = rotationWindow(NOW) * ROTATION_DAYS * DAY - 3 * 60 * 60 * 1000
  const a = ids(pickFeatured(catalogue, start + DAY))
  assert.deepEqual(ids(pickFeatured(catalogue, start + 4 * DAY)), a)
  const next = ids(pickFeatured(catalogue, start + ROTATION_DAYS * DAY + DAY))
  assert.equal(a.length, 3)
  assert.equal(next.filter((id) => a.includes(id)).length, 0)
})

test('new arrivals are picked far more often than old designs', () => {
  let recent = 0
  for (let w = 0; w < 60; w += 1) {
    const at = NOW + w * ROTATION_DAYS * DAY
    const fresh = catalogue.map((f, i) => ({ ...f, created_at: new Date(at - i * 10 * DAY).toISOString() }))
    recent += pickFeatured(fresh, at).filter((f) => Number(f.id.slice(1)) < 5).length
  }
  // the newest 5 of 30 designs would get about 30 of 180 places by chance
  assert.ok(recent > 55, `recent picks: ${recent}`)
})

test('a pinned design keeps one place and pins take turns', () => {
  const pinned = catalogue.map((f) => (['f20', 'f25'].includes(f.id) ? { ...f, featured: true } : f))
  const seen = new Set()
  for (let w = 0; w < 4; w += 1) {
    const picks = pickFeatured(pinned, NOW + w * ROTATION_DAYS * DAY)
    assert.equal(picks.filter((f) => f.featured).length, 1)
    seen.add(picks.find((f) => f.featured).id)
  }
  assert.deepEqual([...seen].sort(), ['f20', 'f25'])
})

test('the three picks come from different collections and need a picture', () => {
  const picks = pickFeatured([...catalogue, { id: 'noimg', collection: 'X', created_at: new Date(NOW).toISOString() }], NOW)
  assert.equal(new Set(picks.map((f) => f.collection)).size, 3)
  assert.ok(!ids(picks).includes('noimg'))
  assert.deepEqual(pickFeatured([], NOW), [])
  assert.equal(pickFeatured(catalogue.slice(0, 2), NOW).length, 2)
})
