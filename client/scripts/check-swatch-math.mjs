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
  mainTexture,
  textureForColor,
  colorHasOwnTexture,
  canShowFabric3D,
  specLengthCm,
  panelHeightCm,
  photoPanelCm,
  shortColourName,
  specRepeatCm,
  photoTileCm,
} from '../src/lib/swatch.js'
import { photoContentBox, centreSquare } from '../src/lib/photoSwatch.js'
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

// Textures: a 3D swatch wins, then the photo; colours fall back to the fabric
const supabasePhoto = `${DEFAULT_SUPABASE_URL}/storage/v1/object/public/fabric-images/photo.jpg`
const colourPhoto = `${DEFAULT_SUPABASE_URL}/storage/v1/object/public/fabric-images/colour.jpg`
const fabric = { swatch_image: supabaseSwatch, image: supabasePhoto, categories: ['Wallpaper'] }
const photoOnly = { ...fabric, swatch_image: '' }
assert.deepEqual(mainTexture(fabric), { url: supabaseSwatch, photo: false })
assert.deepEqual(mainTexture(photoOnly), { url: supabasePhoto, photo: true })
assert.deepEqual(mainTexture({ ...photoOnly, image: '', images: ['https://brand.example/x.jpg', '/p.jpg'] }), { url: '/p.jpg', photo: true })
assert.equal(mainTexture({ ...photoOnly, image: 'https://brand.example/x.jpg' }), null)
assert.deepEqual(textureForColor(fabric, null), { url: supabaseSwatch, photo: false })
assert.deepEqual(textureForColor(fabric, { swatch_image: '/c.webp', image: colourPhoto }), { url: '/c.webp', photo: false })
assert.deepEqual(textureForColor(fabric, { swatch_image: '', image: colourPhoto }), { url: colourPhoto, photo: true })
assert.deepEqual(textureForColor(photoOnly, { swatch_image: 'https://brand.example/c.jpg', image: '' }), { url: supabasePhoto, photo: true })
assert.equal(colorHasOwnTexture({ image: colourPhoto }), true)
assert.equal(colorHasOwnTexture({ image: '', swatch_image: '' }), false)
assert.equal(canShowFabric3D(fabric), true)
assert.equal(canShowFabric3D(photoOnly), true)
assert.equal(canShowFabric3D({ ...photoOnly, image: '', images: [] }), false)
assert.equal(canShowFabric3D({ ...fabric, categories: ['Fabric'] }), false)

// Photo crops: plain margins are trimmed, then the centre square is kept
const makeImage = (width, height, pixel) => {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) data.set(pixel(x, y), (y * width + x) * 4)
  }
  return data
}
const white = [255, 255, 255, 255]
const weave = (x, y) => [60 + ((x * 7 + y * 13) % 40), 70, 90, 255]
// A trim across a white photo: rows 6–13 of 20 are the trim.
const trim = makeImage(40, 20, (x, y) => (y >= 6 && y <= 13 ? weave(x, y) : white))
assert.deepEqual(photoContentBox(trim, 40, 20), { x: 0, y: 7, width: 40, height: 6 })
assert.deepEqual(centreSquare({ x: 0, y: 7, width: 40, height: 6 }), { x: 17, y: 7, side: 6 })
// A cut-out on a transparent background.
const cutout = makeImage(20, 20, (x, y) => (x >= 5 && x <= 14 && y >= 5 && y <= 14 ? weave(x, y) : [0, 0, 0, 0]))
assert.deepEqual(photoContentBox(cutout, 20, 20), { x: 6, y: 6, width: 8, height: 8 })
// Fabric to the edges: the corners differ, so nothing is trimmed.
const fullBleed = makeImage(30, 20, weave)
assert.deepEqual(photoContentBox(fullBleed, 30, 20), { x: 0, y: 0, width: 30, height: 20 })
// A plain fabric looks like all margin: keep the whole photo.
const plain = makeImage(30, 20, () => [200, 180, 150, 255])
assert.deepEqual(photoContentBox(plain, 30, 20), { x: 0, y: 0, width: 30, height: 20 })
assert.deepEqual(centreSquare({ x: 0, y: 0, width: 30, height: 20 }), { x: 5, y: 0, side: 20 })

// Spec lengths, as the catalogue writes them
assert.equal(specLengthCm('3,00 m - 9.84 ft'), 300)
assert.equal(specLengthCm('400 cm'), 400)
assert.equal(specLengthCm('Width 120 cm (47.24"), sold by the linear metre/yard'), 120)
assert.equal(specLengthCm('10.05 x 0.53 m'), 53)
assert.equal(specLengthCm('7,20 m - 23.616 ft'), 720)
assert.equal(specLengthCm('Drop match 90/45 cm (35.43"/17.72")'), 90)
assert.equal(specLengthCm(undefined), 0)

// Murals and wall panels: a height of about one wall, or "mural" in the name
assert.equal(panelHeightCm({ specs: { Width: '4,08 m - 13.382 ft', Height: '3,00 m - 9.84 ft' } }), 300)
assert.equal(panelHeightCm({ specs: { height: '330 cm' } }), 330)
assert.equal(panelHeightCm({ specs: { Width: '90 cm', Height: '45 cm' } }), 0) // a pattern's height
assert.equal(panelHeightCm({ specs: { Width: '0,68 m', Height: '7,20 m' } }), 0) // a roll
assert.equal(panelHeightCm({ specs: { Height: 'Width 90 cm (35.43"), sold by the linear metre/yard' } }), 0)
assert.equal(panelHeightCm({ name: 'Kaisui', collection: 'JV 201 MURALS DECOR', specs: {} }), 300)
assert.equal(panelHeightCm({ name: 'Queen Cobra', collection: 'Memento', specs: null }), 0)
assert.equal(photoPanelCm({ name: 'Queen Cobra', collection: 'Memento', specs: null }), 270) // any photo hangs full height
assert.equal(photoPanelCm({ specs: { height: '330 cm' } }), 330)

// Photo tiles: the default size, but never smaller than a wallpaper's stated repeat
assert.equal(specRepeatCm({ specs: { Repeat: 'Straight match 90 cm (35.43")' } }), 90)
assert.equal(specRepeatCm({ specs: { Repeat: '70,00 cm - 27.56 in' } }), 70)
assert.equal(specRepeatCm({ specs: { Repeat: 'Free match 0 cm' } }), 0)
assert.equal(specRepeatCm({ specs: { Repeat: '300,00 cm - 118.11 in' } }), 0)
assert.equal(photoTileCm({ specs: { Repeat: 'Straight match 90 cm (35.43")' } }, 'Wallpaper'), 90)
assert.equal(photoTileCm({ specs: { Repeat: 'Straight match 30 cm (11.81")' } }, 'Wallpaper'), defaultRepeatCm('Wallpaper'))
assert.equal(photoTileCm({ specs: { Repeat: '64 cm' } }, 'Upholstery'), defaultRepeatCm('Upholstery'))
assert.equal(photoTileCm({}, 'Curtains'), 32)

// Colour names that are file names show their code; others are kept
assert.equal(shortColourName('MoooiWallcoveringMementoMoooi_GoldenTiger_MO4040_Flatshot_Web_LR'), 'MO4040')
assert.equal(shortColourName('Sepia 40430'), 'Sepia 40430')
assert.equal(shortColourName('Bleu_Nuit'), 'Bleu_Nuit')
assert.equal(shortColourName(null), '')

// Every "3D preview" key exists in both English and Arabic
const source = readFileSync(new URL('../src/context/SiteContext.jsx', import.meta.url), 'utf8')
const blocks = [...source.matchAll(/\/\/ 3D preview\r?\n([\s\S]*?)\r?\n {2}\},/g)].map((match) => (
  [...match[1].matchAll(/^\s+(\w+):/gm)].map((key) => key[1]).sort()
))
assert.equal(blocks.length, 2, 'expected a 3D preview block in en and ar')
assert.deepEqual(blocks[0], blocks[1], 'English and Arabic 3D preview keys differ')

console.log(`Swatch maths OK · ${blocks[0].length} translation keys in both languages`)
