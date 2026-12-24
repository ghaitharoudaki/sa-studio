import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanCollection, cleanColours, cleanProduct, cleanSpecs } from './clean.js'

test('several collections keep the first', () => {
  assert.equal(cleanCollection('ARTY, VOLTIGE'), 'ARTY')
  assert.equal(cleanCollection('ESPRIT 3, COSTA NOVA'), 'ESPRIT 3')
  assert.equal(cleanCollection('MACHAYA'), 'MACHAYA')
})

test('page titles become collection names', () => {
  assert.equal(cleanCollection('Roberto Cavalli Luxury Wallpaper - Collection N° 8 - H 1,06'), 'Collection N° 8')
  assert.equal(cleanCollection('Roberto Cavalli Luxury Wallpaper - COLLECTION N° 9 - H 1,06'), 'Collection N° 9')
})

test('file names become the design name', () => {
  assert.deepEqual(cleanColours([{ name: 'FILE_9470', image: 'a' }], { name: 'PROFILE' }), [{ name: 'PROFILE', image: 'a' }])
  assert.deepEqual(cleanColours([{ name: 'IMG_1.jpg', image: 'a' }, { name: 'FILE_2', image: 'b' }], { name: 'SALOMÈ' }).map((c) => c.name), ['SALOMÈ 1', 'SALOMÈ 2'])
})

test('references come off colour names, and the main colourway is not listed twice', () => {
  const colours = cleanColours([
    { name: 'Blanc / Lin 48640280', image: '1' },
    { name: 'Flax / Blanc 48640368', image: '2' },
    { name: 'Céladon / Lin A48640632', image: '3' },
  ], { name: 'ALEGRIA', reference: '48640368' })
  assert.deepEqual(colours.map((c) => c.name), ['Blanc / Lin', 'Céladon / Lin'])
})

test("the main colourway's large picture replaces the small main picture", () => {
  const small = 'https://x.com/cache/9b9d/2/0/205820.webp'
  const large = 'https://x.com/cache/dae6/2/0/205820.webp'
  const other = 'https://x.com/cache/dae6/2/0/205819.webp'
  const product = cleanProduct({
    name: 'ILHA', reference: '91930144', images: [small], swatch: small,
    colors: [{ name: 'Ocre 91930144', image: large }, { name: 'Turquoise 91930327', image: other }],
  })
  assert.deepEqual(product.images, [large])
  assert.equal(product.swatch, large)
  assert.deepEqual(product.imageFallbacks, { [large]: small })
  assert.deepEqual(product.colors, [{ name: 'Turquoise', image: other }])
})

test('a different picture of the main colourway is kept as an extra picture', () => {
  const product = cleanProduct({
    name: 'ILHA', reference: '91930144', images: ['https://x.com/a/room.webp'],
    colors: [{ name: 'Ocre 91930144', image: 'https://x.com/a/flat.webp' }, { name: 'Vert 91930999', image: 'https://x.com/a/vert.webp' }],
  })
  assert.deepEqual(product.images, ['https://x.com/a/room.webp', 'https://x.com/a/flat.webp'])
  assert.equal(product.imageFallbacks, undefined)
})

test('plain colour names and codes stay', () => {
  assert.deepEqual(cleanColours([{ name: 'Bruno 011', image: '1' }, { name: '1234567', image: '2' }]).map((c) => c.name), ['Bruno 011', '1234567'])
})

test('zero specs are dropped', () => {
  assert.deepEqual(cleanSpecs({ Repeat: '0,00 cm - 0.00 in', Width: '70,00 cm', Weight: '113' }), { Width: '70,00 cm', Weight: '113' })
  assert.equal(cleanProduct({ collection: 'A, B', colors: [], specs: {} }).collection, 'A')
})

test('file-name colour labels keep their code', () => {
  assert.deepEqual(cleanColours([
    { name: 'Babylon_BetweenRivers_B4-97001_Packshot_Web_LR', image: '1' },
    { name: 'MoooiWallcoveringMementoMoooi_QueenCobra_MO4010_Flatshot_Web_LR', image: '2' },
  ]).map((c) => c.name), ['B4-97001', 'MO4010'])
})
