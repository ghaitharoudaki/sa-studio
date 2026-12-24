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

export function cleanColours(colours = [], { name = '', reference = '' } = {}) {
  const list = Array.isArray(colours) ? colours : []
  const design = String(name || '').trim()
  const ref = String(reference || '').trim().toUpperCase()
  const cleaned = list.map((colour, index) => {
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
  // The design's own colourway listed again as a colour: drop the copy.
  const withoutMain = ref && cleaned.length > 1 ? cleaned.filter((colour) => colour.code !== ref) : cleaned
  return withoutMain.map((colour) => {
    const { code: _code, ...rest } = colour
    return rest
  })
}

export function cleanSpecs(specs = {}) {
  return Object.fromEntries(Object.entries(specs || {})
    .map(([key, value]) => [key, typeof value === 'string' && cleanSpecValue('', value) === '' ? '' : value])
    .filter(([, value]) => value !== '' && value !== null && value !== undefined))
}

export function cleanProduct(product) {
  if (!product || typeof product !== 'object') return product
  const out = { ...product }
  if ('collection' in out) out.collection = cleanCollection(out.collection)
  if (Array.isArray(out.colors)) out.colors = cleanColours(out.colors, out)
  if (out.specs) out.specs = cleanSpecs(out.specs)
  return out
}
