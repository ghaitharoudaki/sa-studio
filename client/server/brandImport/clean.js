// Last tidy-up of an imported product, the same for every brand, before it
// goes back to the admin page. It fixes what brand sites put in the wrong
// field: several collections in one name, page titles as collection names,
// file names as colour names, reference numbers glued to colour names, and
// spec fields filled with zeros.

import { cleanSpecValue } from '../../src/lib/specValues.js'
import { shortColourName } from '../../src/lib/swatch.js'

const FILE_NAME = /^(?:file|img|dsc|dscn|image|photo|pic)[_\- ]?\d+$|\.(?:jpe?g|png|webp|avif|gif|tiff?)$/i
// A reference glued to the end of a colour name: "Blanc / Lin 48640280".
const TRAILING_REF = /\s+(A?\d{6,}[A-Z]?)$/

export function cleanCollection(value = '') {
  let text = String(value ?? '').replace(/\s+/g, ' ').trim()
  // "ARTY, VOLTIGE": the design sits in several collections; keep the first.
  if (text.includes(',')) text = text.split(',')[0].trim()
  // Page titles used as names: "Roberto Cavalli Luxury Wallpaper - Collection N° 8 - H 1,06".
  text = text
    .replace(/^roberto cavalli luxury wallpaper\s*-\s*/i, '')
    .replace(/\s*-\s*H\s*\d+(?:[.,]\d+)?\s*(?:m|cm)?$/i, '')
  const numbered = text.match(/^collection\s*n[°º.]?\s*(\d+)$/i)
  if (numbered) text = `Collection N° ${numbered[1]}`
  return text
}

const refOf = (reference) => String(reference || '').trim().toUpperCase()

// Each colour with a clean name, and the reference that was glued to it.
function labelColours(colours, name) {
  const list = Array.isArray(colours) ? colours : []
  const design = String(name || '').trim()
  return list.map((colour, index) => {
    let label = String(colour?.name || '').replace(/\s+/g, ' ').trim()
    let code = ''
    if (FILE_NAME.test(label)) {
      label = list.length === 1 ? design : `${design} ${index + 1}`.trim()
    } else {
      // A photo's file name used as the colour name: keep its code.
      label = shortColourName(label)
      const match = label.match(TRAILING_REF)
      if (match && label.slice(0, match.index).trim()) {
        code = match[1].toUpperCase()
        label = label.slice(0, match.index).trim()
      }
    }
    return { ...colour, name: label, code }
  })
}

export function cleanColours(colours = [], { name = '', reference = '' } = {}) {
  const ref = refOf(reference)
  const cleaned = labelColours(colours, name)
  // The design's own colourway listed again as a colour: drop the copy.
  const withoutMain = ref && cleaned.length > 1 ? cleaned.filter((colour) => colour.code !== ref) : cleaned
  return withoutMain.map((colour) => {
    const { code: _code, ...rest } = colour
    return rest
  })
}

const fileStem = (url = '') => (String(url).split(/[?#]/)[0].split('/').pop() || '').replace(/\.[a-z0-9]+$/i, '').toLowerCase()

// Casamance gives the design's main picture at 258 px, and the same picture
// at 1500 px on the design's own colourway. That colourway is dropped as a
// copy, so its picture takes the small one's place (the small one is still
// used if the large one can't be fetched). A different picture is added.
function withOwnPicture(product) {
  const ref = refOf(product.reference)
  const picture = ref && labelColours(product.colors, product.name).find((colour) => colour.code === ref && colour.image)?.image
  const images = Array.isArray(product.images) ? product.images : []
  if (!picture || images.includes(picture)) return product
  const small = images.find((url) => fileStem(url) === fileStem(picture))
  if (!small) return { ...product, images: [...images, picture] }
  return {
    ...product,
    images: images.map((url) => (url === small ? picture : url)),
    imageFallbacks: { ...product.imageFallbacks, [picture]: small },
    ...(product.swatch === small ? { swatch: picture } : {}),
  }
}

export function cleanSpecs(specs = {}) {
  return Object.fromEntries(Object.entries(specs || {})
    .map(([key, value]) => [key, typeof value === 'string' && cleanSpecValue('', value) === '' ? '' : value])
    .filter(([, value]) => value !== '' && value !== null && value !== undefined))
}

export function cleanProduct(product) {
  if (!product || typeof product !== 'object') return product
  const out = { ...withOwnPicture(product) }
  if ('collection' in out) out.collection = cleanCollection(out.collection)
  if (Array.isArray(out.colors)) out.colors = cleanColours(out.colors, out)
  if (out.specs) out.specs = cleanSpecs(out.specs)
  return out
}
