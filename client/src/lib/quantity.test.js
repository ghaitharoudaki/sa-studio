import test from 'node:test'
import assert from 'node:assert/strict'
import { estimateQuantity, parseMetres, quantityBasis } from './quantity.js'

const wallpaper = (specs) => quantityBasis({ categories: ['Wallpaper'], specs })
const curtain = (specs) => quantityBasis({ categories: ['Upholstery', 'Curtains'], specs })

test('rolls: a free match, a straight repeat and a drop match', () => {
  const roll = { Width: '0,70 m - 2.296 ft', Height: '10,05 m - 32.964 ft' }
  // 4.2 m = 6 strips. 2.8 m each: 3 per roll. With a 64 cm repeat each strip takes 3.2 m: still 3.
  assert.deepEqual(estimateQuantity(wallpaper({ ...roll, Repeat: '0,00 cm - 0.00 in', Match: 'Free match' }), 420, 270), { amount: 2, strips: 6 })
  assert.deepEqual(estimateQuantity(wallpaper({ ...roll, Repeat: '64,00 cm - 25.20 in' }), 420, 270), { amount: 2, strips: 6 })
  // 90 cm repeat: 3.6 m a strip, 2 per roll. As a drop match strips can start 45 cm lower: 3.15 m, 3 per roll.
  assert.equal(estimateQuantity(wallpaper({ ...roll, Repeat: 'Straight match 90 cm (35.43")' }), 420, 270).amount, 3)
  assert.equal(estimateQuantity(wallpaper({ ...roll, Repeat: 'Drop match 90/45 cm (35.43"/17.72")' }), 420, 270).amount, 2)
  assert.deepEqual(estimateQuantity(wallpaper(roll), 420, 1100), { tooTall: true })
  assert.equal(estimateQuantity(wallpaper(roll), 280, 270).strips, 4)
})

test('murals count panels, and say so when the wall is taller', () => {
  const mural = wallpaper({ Width: '4,08 m - 13.382 ft', Height: '3,00 m - 9.84 ft', Repeat: '300,00 cm' })
  assert.equal(mural.sold, 'panel')
  assert.equal(estimateQuantity(mural, 408, 300).amount, 1)
  assert.equal(estimateQuantity(mural, 500, 280).amount, 2)
  assert.deepEqual(estimateQuantity(mural, 400, 320), { tooTall: true })
})

test('metre goods, including widths the importer left in Height', () => {
  const linear = wallpaper({ Height: 'Width 120 cm (47.24"), sold by the linear metre/yard', Repeat: 'Free match 0 cm (0")' })
  assert.deepEqual([linear.sold, linear.width, linear.repeatKnown], ['metre', 120, true])
  assert.deepEqual(estimateQuantity(linear, 400, 270), { amount: 11.5, strips: 4 })
  assert.equal(wallpaper({ Width: '90 cm', Height: '64 cm' }).repeatKnown, false)
  const both = wallpaper({ Height: '10.05 x 0.53 m' })
  assert.deepEqual([both.sold, both.width, Math.round(both.length)], ['roll', 53, 1005])
})

test('no calculator when the specs are missing or make no sense', () => {
  assert.equal(wallpaper({}), null)
  assert.equal(wallpaper(null), null)
  assert.equal(wallpaper({ Width: '0,01 m - 0.033 ft', Height: '20,00 m' }), null)
  assert.equal(wallpaper({ Width: '45 cm', Height: '45 cm' }), null)
  assert.equal(wallpaper({ Width: '400 cm' }), null)
  assert.equal(wallpaper({ Width: 'Straight match' }), null)
  assert.equal(quantityBasis({ categories: ['Upholstery'], specs: { Width: '140 cm' } }), null)
})

test('curtains: joined widths, or extra-wide fabric turned sideways', () => {
  // 3 m window × 2 = 6 m of fabric: 5 widths of 1.38 m, each 2.6 + 0.3 m.
  assert.deepEqual(estimateQuantity(curtain({ Width: '138 cm' }), 300, 260), { amount: 14.5, strips: 5 })
  assert.deepEqual(estimateQuantity(curtain({ Width: '290 cm' }), 300, 260), { amount: 6, strips: 0 })
  assert.equal(estimateQuantity(curtain({ Width: '290 cm' }), 300, 280).strips, 3)
})

test('sizes as people type them', () => {
  assert.equal(parseMetres('2.7'), 270)
  assert.equal(parseMetres(' 2,75 '), 275)
  assert.equal(parseMetres('٢٫٧'), 270)
  assert.equal(parseMetres('3.'), 300)
  for (const wrong of ['', '270', '0', '-3', 'abc', '2.7.1', '1e1']) assert.equal(parseMetres(wrong), null)
})
