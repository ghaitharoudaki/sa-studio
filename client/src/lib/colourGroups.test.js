import test from 'node:test'
import assert from 'node:assert/strict'
import { buildColourMap, cardPhoto, colourGroupOf, getFabricColours, groupsFromPixels, normalizeColourMap } from './colourGroups.js'

// Draws a small RGBA picture; colourAt(x, y) returns [r, g, b].
const picture = (width, height, colourAt) => {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) data.set([...colourAt(x, y), 255], (y * width + x) * 4)
  }
  return [data, width, height]
}
const names = (found) => found.map((entry) => entry.group)

test('names plain fabric colours', () => {
  const expected = {
    white: [245, 244, 240], beige: [205, 190, 165], brown: [105, 70, 45], grey: [135, 135, 137], black: [25, 25, 27],
    red: [165, 30, 40], pink: [230, 165, 180], orange: [215, 115, 40], yellow: [235, 200, 80], green: [70, 115, 75],
    blue: [45, 85, 145], purple: [110, 65, 140],
  }
  for (const [group, rgb] of Object.entries(expected)) assert.equal(colourGroupOf(...rgb), group, group)
})

test('names the shades between two colours', () => {
  assert.equal(colourGroupOf(24, 32, 62), 'blue', 'navy')
  assert.equal(colourGroupOf(178, 78, 32), 'orange', 'burnt orange')
  assert.equal(colourGroupOf(92, 32, 36), 'red', 'burgundy')
  assert.equal(colourGroupOf(160, 122, 124), 'pink', 'dusty pink')
  assert.equal(colourGroupOf(170, 188, 200), 'blue', 'pale blue')
  assert.equal(colourGroupOf(165, 155, 145), 'grey', 'greige')
  assert.equal(colourGroupOf(165, 150, 128), 'brown', 'taupe')
  assert.equal(colourGroupOf(118, 131, 136), 'blue', 'slate')
  assert.equal(colourGroupOf(160, 176, 173), 'green', 'soft teal')
  assert.equal(colourGroupOf(200, 200, 172), 'green', 'sage')
  assert.equal(colourGroupOf(70, 45, 30), 'brown', 'dark wood')
})

test('a narrow trim on a white background is sorted by the trim', () => {
  const trim = picture(80, 80, (x, y) => (y >= 34 && y < 46 ? [165, 30, 40] : [255, 255, 255]))
  assert.deepEqual(names(groupsFromPixels(...trim)), ['red'])
})

test('gaps between the threads of a trim do not count as white', () => {
  const fringe = picture(80, 80, (x, y) => (y >= 25 && y < 55 && (y < 40 || x % 2) ? [45, 85, 145] : [255, 255, 255]))
  assert.deepEqual(names(groupsFromPixels(...fringe)), ['blue'])
})

test('a plain white fabric is white', () => {
  assert.deepEqual(names(groupsFromPixels(...picture(40, 40, () => [246, 245, 242]))), ['white'])
})

test('a pattern can have two colours, largest first', () => {
  const stripes = picture(60, 60, (x) => (x % 10 < 6 ? [45, 85, 145] : [245, 244, 240]))
  assert.deepEqual(names(groupsFromPixels(...stripes)), ['blue', 'white'])
})

test('beige and grey count only when they cover at least half the photo', () => {
  const on = (ground, share) => names(groupsFromPixels(...picture(60, 60, (x) => (x % 10 < share ? ground : [45, 85, 145]))))
  assert.deepEqual(on([205, 190, 165], 4), ['blue'])
  assert.deepEqual(on([205, 190, 165], 6), ['beige', 'blue'])
  // Nothing else is big enough to name, so the photo keeps it.
  const mixed = picture(60, 60, (x) => [[135, 135, 137], [165, 30, 40], [135, 135, 137], [45, 85, 145], [70, 115, 75]][x % 5])
  assert.deepEqual(names(groupsFromPixels(...mixed)), ['grey'])
})

test('a small accent is left out', () => {
  const accent = picture(60, 60, (x) => (x % 10 === 0 ? [165, 30, 40] : [205, 190, 165]))
  assert.deepEqual(names(groupsFromPixels(...accent)), ['beige'])
})

test('each colour points at the photo that shows it best; the main photo wins', () => {
  const main = [{ group: 'beige', share: 0.6 }, { group: 'white', share: 0.4 }]
  const map = buildColourMap(main, [
    { image: 'a.webp', found: [{ group: 'beige', share: 0.9 }] },
    { image: 'b.webp', found: [{ group: 'blue', share: 0.5 }, { group: 'green', share: 0.3 }] },
    { image: 'c.webp', found: [{ group: 'blue', share: 0.95 }] },
  ])
  assert.deepEqual(map, { beige: '', green: 'b.webp', blue: 'c.webp' })
})

test('without colourways the main photo gives all its colours', () => {
  assert.deepEqual(buildColourMap([{ group: 'blue', share: 0.6 }, { group: 'white', share: 0.4 }], []), { white: '', blue: '' })
})

test('database values are cleaned; null means not sorted yet', () => {
  assert.equal(normalizeColourMap(null), null)
  assert.equal(normalizeColourMap(['blue']), null)
  assert.deepEqual(normalizeColourMap({}), {})
  assert.deepEqual(normalizeColourMap({ blue: ' b.webp ', gold: 'x', red: null }), { red: '', blue: 'b.webp' })
  assert.deepEqual(getFabricColours({}), [])
})

test('the card shows the picked colour', () => {
  const fabric = { image: 'main.webp', color_groups: { beige: '', blue: 'b.webp' } }
  assert.equal(cardPhoto(fabric, []), 'main.webp')
  assert.equal(cardPhoto(fabric, ['blue']), 'b.webp')
  assert.equal(cardPhoto(fabric, ['blue', 'beige']), 'main.webp')
  assert.equal(cardPhoto(fabric, ['red']), 'main.webp')
  assert.equal(cardPhoto({ image: 'main.webp' }, ['blue']), 'main.webp')
})

test('odd words in the address bar never become a photo', () => {
  const fabric = { image: 'main.webp', color_groups: { blue: 'blue.webp' } }
  assert.equal(cardPhoto(fabric, ['toString']), 'main.webp')
  assert.equal(cardPhoto(fabric, ['constructor', 'blue']), 'blue.webp')
})
