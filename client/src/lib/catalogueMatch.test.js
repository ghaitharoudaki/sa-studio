import test from 'node:test'
import assert from 'node:assert/strict'
import { buildCatalogueIndex, findInCatalogue, findRepeats } from './catalogueMatch.js'

const catalogue = [
  { id: '1', name: 'Arezzo', reference: '', collection: 'Design Studio' },
  { id: '2', name: 'RC19001', reference: 'RC19001-08', collection: 'Collection N° 8' },
  { id: '3', name: 'Verona', reference: '', collection: 'Palazzo' },
  { id: '4', name: 'arezzo', reference: '', collection: 'design studio' },
  { id: '5', name: 'Velvet', reference: '', collection: 'Lino' },
  { id: '6', name: 'Velvet', reference: '', collection: 'Kata' },
]

test('an import that is already in the catalogue is found, hand-typed ones too', () => {
  const index = buildCatalogueIndex(catalogue)
  assert.equal(findInCatalogue(index, { name: 'AREZZO', collection: 'Design Studio' }).sure, true)
  assert.equal(findInCatalogue(index, { name: 'RC19001', reference: 'RC19001-08', collection: 'Roberto Cavalli Luxury Wallpaper - Collection N° 8 - H 1,06' }).fabric.id, '2')
  const other = findInCatalogue(index, { name: 'Verona', collection: 'Design Studio' })
  assert.equal(other.sure, false)
  assert.equal(findInCatalogue(index, { name: 'Shiru', collection: 'Kata' }), null)
})

test('repeats: same name in the same collection, not the same name elsewhere', () => {
  const groups = findRepeats(catalogue)
  assert.equal(groups.length, 1)
  assert.deepEqual(groups[0].map((f) => f.id).sort(), ['1', '4'])
})
