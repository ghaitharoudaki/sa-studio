// Quick checks for the 3D preview helpers. Run from client/:
//   node scripts/check-swatch-math.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  uvRepeat,
  defaultRepeatCm,
  getRepeatCm,
  getScenesForFabric,
  isUsableSwatchUrl,
  swatchForColor,
  canShowFabric3D,
} from '../src/lib/swatch.js'
import { DEFAULT_SUPABASE_URL } from '../src/lib/supabaseDefaults.js'

const near = (actual, expected, tolerance = 0.001) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `expected ${actual} ≈ ${expected}`)
}

// Repeat maths: repeat = (M × 100) / S
near(uvRepeat(3.28, 20), 16.4)
near(uvRepeat(1, 53), 1.887)
near(uvRepeat(1, 6), 16.667)
near(3.0 * uvRepeat(1, 53), 5.66, 0.01) // a 3 m wall shows about 5.7 repeats
near(uvRepeat(1, 64) / uvRepeat(1, 20), 20 / 64) // 64 cm stripes look 3.2× wider than 20 cm
assert.equal(uvRepeat(1, 0.0001), 200) // clamped
assert.equal(uvRepeat(0.0001, 500), 0.05)
assert.equal(uvRepeat(Number.NaN, 20), 1)

// Category defaults
assert.equal(defaultRepeatCm('Upholstery'), 20)
assert.equal(defaultRepeatCm('Curtains'), 20)
assert.equal(defaultRepeatCm('Outdoor Upholstery'), 20)
assert.equal(defaultRepeatCm('Wallpaper'), 53)
assert.equal(defaultRepeatCm('Borders'), 6)
assert.equal(getRepeatCm({ pattern_repeat_cm: 64 }, 'Upholstery'), 64)
assert.equal(getRepeatCm({ pattern_repeat_cm: null }, 'Wallpaper'), 53)
assert.equal(getRepeatCm({ pattern_repeat_cm: 900 }, 'Borders'), 6)

// Scenes follow the order of the fabric's categories, one per object
assert.deepEqual(
  getScenesForFabric({ categories: ['Outdoor Upholstery', 'Upholstery', 'Unknown', 'upholstery'] }).map((s) => s.scene),
  ['loungeChair', 'sofa'],
)
assert.deepEqual(getScenesForFabric({ categories: [] }), [])

// Usable swatch URLs: same origin or the project's Supabase host only
const supabaseSwatch = `${DEFAULT_SUPABASE_URL}/storage/v1/object/public/fabric-images/swatches/a.webp`
assert.equal(isUsableSwatchUrl(supabaseSwatch), true)
assert.equal(isUsableSwatchUrl('/test/swatch.webp'), true)
assert.equal(isUsableSwatchUrl('//evil.example/swatch.webp'), false)
assert.equal(isUsableSwatchUrl('https://brand.example/packshot.jpg'), false)
assert.equal(isUsableSwatchUrl('blob:http://localhost/123'), false)
assert.equal(isUsableSwatchUrl(''), false)

// Colour swatches fall back to the fabric swatch
const fabric = { swatch_image: supabaseSwatch, categories: ['Wallpaper'] }
assert.equal(swatchForColor(fabric, null), supabaseSwatch)
assert.equal(swatchForColor(fabric, { swatch_image: '' }), supabaseSwatch)
assert.equal(swatchForColor(fabric, { swatch_image: '/c.webp' }), '/c.webp')
assert.equal(swatchForColor(fabric, { swatch_image: 'https://brand.example/c.jpg' }), supabaseSwatch)
assert.equal(canShowFabric3D(fabric), true)
assert.equal(canShowFabric3D({ ...fabric, swatch_image: '' }), false)
assert.equal(canShowFabric3D({ ...fabric, categories: ['Fabric'] }), false)

// Every "3D preview" key exists in both English and Arabic
const source = readFileSync(new URL('../src/context/SiteContext.jsx', import.meta.url), 'utf8')
const blocks = [...source.matchAll(/\/\/ 3D preview\r?\n([\s\S]*?)\r?\n {2}\},/g)].map((match) => (
  [...match[1].matchAll(/^\s+(\w+):/gm)].map((key) => key[1]).sort()
))
assert.equal(blocks.length, 2, 'expected a 3D preview block in en and ar')
assert.deepEqual(blocks[0], blocks[1], 'English and Arabic 3D preview keys differ')

console.log(`Swatch maths OK · ${blocks[0].length} translation keys in both languages`)
