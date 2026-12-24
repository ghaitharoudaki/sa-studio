import test from 'node:test'
import assert from 'node:assert/strict'
import { photosWithoutThumb, storagePathOf, thumbPathFor, thumbUrlFor } from './thumbs.js'

const BASE = 'https://abc.supabase.co/storage/v1/object/public/fabric-images/'

test('a catalogue photo maps to a WebP copy in thumbs/', () => {
  assert.equal(thumbPathFor(`${BASE}1797-abc.jpg`), 'thumbs/1797-abc.webp')
  assert.equal(thumbPathFor(`${BASE}1797-abc.webp?cors=1`), 'thumbs/1797-abc.webp')
  assert.equal(thumbUrlFor(`${BASE}1797-abc.png`), `${BASE}thumbs/1797-abc.webp`)
})

test('swatches, thumbs and other sites get no copy', () => {
  assert.equal(thumbPathFor(`${BASE}swatches/x.webp`), '')
  assert.equal(thumbPathFor(`${BASE}thumbs/x.webp`), '')
  assert.equal(thumbPathFor('/images/hero/hero-sofa.jpg'), '')
  assert.equal(thumbUrlFor('blob:https://x/1'), '')
  assert.equal(thumbUrlFor(''), '')
})

test('photos that already have a copy are left out', () => {
  const urls = new Set([`${BASE}a.jpg`, `${BASE}b.webp`, `${BASE}swatches/c.webp`, 'https://example.com/d.jpg'])
  assert.deepEqual(photosWithoutThumb(urls, new Set(['thumbs/a.webp'])), { missing: [`${BASE}b.webp`], present: 1 })
  assert.deepEqual(photosWithoutThumb(urls, new Set(['thumbs/a.webp', 'thumbs/b.webp'])), { missing: [], present: 2 })
})

test('storage paths are read from public URLs only', () => {
  assert.equal(storagePathOf(`${BASE}a/b%20c.jpg`), 'a/b c.jpg')
  assert.equal(storagePathOf('https://example.com/a.jpg'), '')
})
