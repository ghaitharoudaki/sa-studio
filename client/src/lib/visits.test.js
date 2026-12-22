import test from 'node:test'
import assert from 'node:assert/strict'
import { isPublicPage, withoutPrivateQuery } from './visits.js'

test('only the public pages are counted, so the admin address is never sent', () => {
  for (const page of ['/', '/ar', '/ar/', '/collections', '/collections/valarta', '/ar/collections/valarta', '/favorites', '/design-your-room', '/ar/about', '/contact/', '/privacy']) {
    assert.equal(isPublicPage(page), true, page)
  }
  for (const page of ['/admin', '/some-secret-path', '/ar/some-secret-path', '/collections/a/b', '/about-secret', '/arabout']) {
    assert.equal(isPublicPage(page), false, page)
  }
})

test('search words are dropped, campaign tags are kept', () => {
  assert.equal(
    withoutPrivateQuery('https://www.sastudio-sy.com/collections?search=ali&utm_source=instagram#x'),
    'https://www.sastudio-sy.com/collections?utm_source=instagram',
  )
})
