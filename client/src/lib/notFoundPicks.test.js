import test from 'node:test'
import assert from 'node:assert/strict'
import { pickCatalogueUsages, pickDigitFabrics } from './notFoundPicks.js'
import { pickFeatured, pickTileImages } from './homePicks.js'

const make = (n) => Array.from({ length: n }, (_, i) => ({
  id: `f${i}`,
  name: `F${i}`,
  collection: `C${Math.floor(i / 2)}`,
  image: `https://example.test/${i}.jpg`,
  created_at: `2026-01-${String((i % 28) + 1).padStart(2, '0')}`,
  categories: i % 2 ? ['Wallpaper'] : ['Upholstery'],
}))

test('picks three designs the home page does not show', () => {
  const fabrics = make(20)
  const home = new Set([...pickFeatured(fabrics).map((f) => f.image), ...pickTileImages(fabrics)])
  for (const seed of [0, 0.3, 0.6, 0.99]) {
    const picks = pickDigitFabrics(fabrics, seed)
    assert.equal(picks.length, 3)
    assert.equal(new Set(picks.map((f) => f.id)).size, 3)
    for (const f of picks) assert.ok(!home.has(f.image))
  }
})

test('prefers one design per collection', () => {
  const picks = pickDigitFabrics(make(20), 0.5)
  assert.equal(new Set(picks.map((f) => f.collection)).size, 3)
})

test('returns nothing when there are not enough images', () => {
  assert.deepEqual(pickDigitFabrics(make(5).map((f) => ({ ...f, image: '' })), 0.2), [])
  assert.deepEqual(pickDigitFabrics([], 0.2), [])
})

test('catalogue links use the data spelling and a fixed order', () => {
  assert.deepEqual(pickCatalogueUsages(make(4)), ['Upholstery', 'Wallpaper'])
  assert.deepEqual(pickCatalogueUsages([]), ['Curtains', 'Upholstery', 'Outdoor Upholstery', 'Wallpaper', 'Borders'])
})

test('never uses borders, which are narrow trims', () => {
  const fabrics = make(20).map((f, i) => (i < 15 ? { ...f, categories: ['Borders'] } : f))
  for (const seed of [0, 0.5, 0.9]) {
    for (const f of pickDigitFabrics(fabrics, seed)) assert.ok(!f.categories.includes('Borders'))
  }
})

test('uses every usage except borders', () => {
  const seen = new Set()
  for (let seed = 0; seed < 1; seed += 0.05) {
    for (const f of pickDigitFabrics(make(30), seed)) f.categories.forEach((c) => seen.add(c))
  }
  assert.ok(seen.has('Wallpaper') && seen.has('Upholstery'))
})
