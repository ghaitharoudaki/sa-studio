// Reads a product out of a brand page without knowing the page's exact layout.
// Order of trust: structured data (JSON-LD), then labelled text ("Width: 140 cm"
// in any of the brands' languages), then page meta tags. Whatever is found is
// saved as a hidden draft, so the admin checks it before anyone sees it.

import { parse } from 'node-html-parser'
import { hostMatches, toUrl } from './fetcher.js'

export const slugify = (value = '') => String(value)
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/&/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

const compact = (value = '') => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')
const clean = (value = '') => String(value).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim()

const decode = (value = '') => clean(parse(`<p>${value}</p>`).text)

// Spec labels in English, Italian, Spanish, French, German and Turkish. The
// key is the spec name the SA Studio admin uses.
const LABELS = {
  Reference: ['reference', 'ref', 'ref.', 'code', 'design code', 'article', 'article no', 'article number', 'art. nr', 'artikelnummer', 'artikel', 'sku', 'codice', 'código', 'codigo', 'référence', 'kod', 'ürün kodu'],
  Collection: ['collection', 'collezione', 'colección', 'coleccion', 'kollektion', 'koleksiyon'],
  Colour: ['colour', 'color', 'colore', 'farbe', 'couleur', 'renk', 'colourway', 'colorway'],
  Width: ['width', 'usable width', 'useful width', 'useable width', 'fabric width', 'roll width', 'width of one roll', 'width of roll', 'larghezza', 'altezza tessuto', 'ancho', 'anchura', 'breite', 'largeur', 'laize', 'genişlik', 'en', 'h'],
  Height: ['roll length', 'length', 'lunghezza', 'lunghezza rotolo', 'longitud', 'länge', 'rollenlänge', 'longueur', 'uzunluk', 'roll size', 'size', 'misura', 'formato', 'dimensions', 'standard size'],
  Weight: ['weight', 'weight in g/m²', 'weight in g/m2', 'weight (g/m²)', 'peso', 'gewicht', 'poids', 'ağırlık', 'gramaj', 'grammatura'],
  Material: ['composition', 'material', 'materials', 'composizione', 'composición', 'composicion', 'zusammensetzung', 'materiale', 'matériau', 'içerik', 'kompozisyon', 'material composition'],
  Repeat: ['repeat', 'pattern repeat', 'vertical repeat', 'v. repeat', 'rapport', 'raport', 'rapporto', 'rapporto verticale', 'repetición', 'repeticion', 'rapport vertical', 'raportv'],
  Match: ['match', 'pattern match', 'raccordo', 'ansatz', 'raccord', 'casado'],
  Use: ['use', 'usage', 'uso', 'utilizzo', 'verwendung', 'utilisation', 'kullanım', 'usage recommendation', 'application', 'item type'],
  Martindale: ['martindale', 'abrasion', 'abrasion resistance', 'rub test', 'rubs'],
}

const LABEL_INDEX = Object.entries(LABELS)
  .flatMap(([key, labels]) => labels.map((label) => [label, key]))
  .sort((a, b) => b[0].length - a[0].length)

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const matchLabel = (line) => {
  const lower = line.toLowerCase()
  for (const [label, key] of LABEL_INDEX) {
    if (lower === label || lower === `${label}:`) return { key, value: '' }
    const re = new RegExp(`^${escapeRe(label)}\\s*(?:[:：\\-–]\\s*|\\s{1,3}(?=[\\d%]))(.+)$`, 'i')
    const m = line.match(re)
    if (m) return { key, value: clean(m[1]) }
  }
  return null
}

// Short labels like "en" or "h" only count when followed by a number.
const WEAK_LABELS = new Set(['en', 'h', 'size', 'use', 'code', 'ref', 'article'])

export function specsFromLines(lines = []) {
  const found = {}
  for (let i = 0; i < lines.length; i += 1) {
    const line = clean(lines[i])
    if (!line || line.length > 160) continue
    const hit = matchLabel(line)
    if (!hit) continue
    let value = hit.value
    if (!value) {
      const next = clean(lines[i + 1] || '')
      if (!next || next.length > 120 || matchLabel(next)) continue
      value = next
    }
    const label = line.toLowerCase().replace(/[:\s].*$/, '')
    if (WEAK_LABELS.has(label) && !/\d/.test(value)) continue
    if (!found[hit.key] && value && value.length <= 120) found[hit.key] = value
  }
  return found
}

export const pageLines = (root) => {
  const body = root.querySelector('main') || root.querySelector('body') || root
  const copy = parse(body.toString())
  copy.querySelectorAll('script,style,noscript,svg,nav,header,footer,form,iframe').forEach((el) => el.remove())
  // Table cells and definition lists: keep label and value on one line.
  copy.querySelectorAll('tr').forEach((tr) => {
    const cells = tr.querySelectorAll('th,td').map((c) => clean(c.text)).filter(Boolean)
    if (cells.length === 2) tr.set_content(`<p>${cells[0]}: ${cells[1]}</p>`)
  })
  // "<p><span>Reference</span> <span>78180100</span></p>": a known spec label
  // and its value in two sibling elements (Casamance). Keep them as one line.
  copy.querySelectorAll('p,li').forEach((el) => {
    const parts = el.childNodes.filter((n) => n.nodeType === 1)
    if (parts.length !== 2) return
    const label = clean(parts[0].text)
    const value = clean(parts[1].text)
    if (!label || !value || label.length > 40) return
    if (LABEL_INDEX.some(([known]) => known === label.toLowerCase())) el.set_content(`${label}: ${value}`)
  })
  copy.querySelectorAll('dt').forEach((dt) => {
    const dd = dt.nextElementSibling
    if (dd && dd.tagName === 'DD') {
      dt.set_content(`${clean(dt.text)}: ${clean(dd.text)}`)
      dd.remove()
    }
  })
  return copy.structuredText.split('\n').map(clean).filter(Boolean)
}

export function jsonLdProduct(root) {
  for (const script of root.querySelectorAll('script[type="application/ld+json"]')) {
    let data
    try { data = JSON.parse(script.text) } catch { continue }
    const queue = Array.isArray(data) ? [...data] : [data]
    while (queue.length) {
      const node = queue.shift()
      if (!node || typeof node !== 'object') continue
      if (Array.isArray(node['@graph'])) queue.push(...node['@graph'])
      const type = [].concat(node['@type'] || [])
      if (type.some((t) => /^(Product|ProductGroup|IndividualProduct)$/i.test(t))) return node
    }
  }
  return null
}

const meta = (root, name) => clean(
  root.querySelector(`meta[property="${name}"]`)?.getAttribute('content')
  || root.querySelector(`meta[name="${name}"]`)?.getAttribute('content')
  || '',
)

const pickFromSrcset = (srcset = '') => {
  const parts = srcset.split(',').map((p) => p.trim().split(/\s+/)).filter((p) => p[0])
  if (!parts.length) return ''
  parts.sort((a, b) => (parseFloat(b[1]) || 0) - (parseFloat(a[1]) || 0))
  return parts[0][0]
}

export function collectImages(root, baseUrl, brand) {
  const urls = []
  const push = (value) => {
    const url = toUrl(value, baseUrl)
    if (!url || url.protocol !== 'https:') return
    if (!hostMatches(url.hostname, brand.imageHosts || brand.hosts)) return
    if (!/\.(jpe?g|png|webp|avif)(\?|$)/i.test(url.pathname + url.search) && !/\/image|\/media|\/img|catalog\/product/i.test(url.pathname)) return
    if (/logo|icon|sprite|placeholder|flag|favicon|social|payment|loader|blank\./i.test(url.pathname)) return
    if (!urls.includes(url.href)) urls.push(url.href)
  }
  for (const img of root.querySelectorAll('img, source')) {
    push(pickFromSrcset(img.getAttribute('srcset') || img.getAttribute('data-srcset') || ''))
    push(img.getAttribute('data-zoom-image') || img.getAttribute('data-large') || img.getAttribute('data-full') || '')
    push(img.getAttribute('data-src') || img.getAttribute('data-lazy-src') || img.getAttribute('src') || '')
  }
  // A link to a picture counts only when it wraps one (a gallery zoom link),
  // never a plain download link like a spec sheet or a room photo.
  for (const a of root.querySelectorAll('a[href]')) {
    const href = a.getAttribute('href') || ''
    if (/\.(jpe?g|png|webp)(\?|$)/i.test(href) && a.querySelector('img') && !/\/(documents?|downloads?)\//i.test(href)) push(href)
  }
  // og:image goes last: page order follows the brand's own gallery, and
  // og:image is often a room shot picked for social sharing.
  push(meta(root, 'og:image'))
  // Drop a thumbnail only when the same picture is also there in a bigger size
  // (Texam only has 450 px ones; Arte's packshots only appear as thumbnails).
  const isThumb = (u) => /\/thumbs?\/|_p\.jpe?g$|[-_](thumb|small|xs|84x84)/i.test(u)
  const baseName = (u) => u.split('?')[0].split('/').pop().toLowerCase()
    .replace(/\.[a-z]+$/, '')
    .replace(/[-_](thumb|small|xs|84x84|medium|fullscreen|hero)[a-z0-9-]*$/, '')
    .replace(/_p$/, '')
  const fullBases = new Set(urls.filter((u) => !isThumb(u)).map(baseName))
  const kept = urls.filter((u) => !isThumb(u) || !fullBases.has(baseName(u)))
  // The same picture served twice (Magento cache folders, a WebP copy).
  const seen = new Set()
  return kept.filter((u) => {
    const key = imageKey(u)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export const imageKey = (u = '') => u.split('?')[0].toLowerCase()
  .replace(/^https?:\/\/[^/]+/, '')
  .replace(/\/mf_webp\/[a-z]+/, '')
  .replace(/\/cache\/[0-9a-f]{16,}\//, '/')
  .replace(/\/(resized|thumbnail|thumbs?)\/[^/]*\//, '/')
  .replace(/\.(jpe?g|png|webp|avif)$/, '')

// Room sets, mood shots and drapes: not a clear view of the material.
export const ROOM_SHOT = /room|mood|ambian|ambient|lifestyle|interior|insitu|in-situ|scene|setting|editorial|banner|hero|drape|curtain-shot|sofa|bedroom|living|(^|[/_-])PH_/i

// Picks the pictures a fabric is shown with: flat swatches or packshots only,
// like the rest of the catalogue. Returns the swatches, and whether the main
// picture is only a best guess (no swatch could be recognised).
export function pickSwatchImages(images, brand) {
  const name = (u) => decodeURIComponent(u.split('?')[0])
  let swatches = brand.swatchPattern
    ? images.filter((u) => brand.swatchPattern.test(u) && (brand.swatchIgnoresRoomWords || !ROOM_SHOT.test(name(u).split('/').pop())))
    : []
  if (brand.swatchFirstOnly) swatches = swatches.slice(0, 1)
  if (swatches.length) return { swatches, guessed: false }
  const notRoom = images.filter((u) => !ROOM_SHOT.test(name(u).split('/').pop()))
  if (notRoom.length) return { swatches: [notRoom[0]], guessed: true }
  return { swatches: images.slice(0, 1), guessed: true }
}

// Texam: a pattern page links to one page per colour ("/en/stone/st105"),
// each card with a flat picture as a CSS background and the code in bold.
function colourLinks(root, baseUrl, brand) {
  const out = []
  const seen = new Set()
  for (const a of root.querySelectorAll('a[href]')) {
    const url = toUrl(a.getAttribute('href'), baseUrl)
    if (!url || !hostMatches(url.hostname, brand.hosts) || !brand.colourLinkPattern.test(url.pathname)) continue
    // Palazzo: other designs' cards on the page link their colours too; keep
    // only the colours under this design's own address.
    if (brand.colourLinksUnderPage && !url.pathname.startsWith(new URL(baseUrl).pathname)) continue
    if (seen.has(url.pathname)) continue
    const img = a.querySelector('img')
    const bg = (a.innerHTML.match(/background-image:\s*url\(['"]?([^'")]+)['"]?\)/i) || [])[1]
    const raw = toUrl(a.getAttribute('data-image') || img?.getAttribute('data-src') || img?.getAttribute('src') || bg || '', baseUrl)?.href || ''
    const image = raw && brand.fullSizeImage ? brand.fullSizeImage(raw) : raw
    if (!image) continue
    seen.add(url.pathname)
    const code = clean(a.getAttribute('data-name') || a.querySelector('b')?.text || '') || url.pathname.split('/').filter(Boolean).pop().toUpperCase()
    out.push({ name: code, code, image })
  }
  return out
}

export function collectLinks(root, baseUrl, brand, pattern) {
  const results = []
  const seen = new Set()
  for (const a of root.querySelectorAll('a[href]')) {
    const url = toUrl(a.getAttribute('href'), baseUrl)
    if (!url || !hostMatches(url.hostname, brand.hosts)) continue
    if (!pattern.test(url.pathname + url.search)) continue
    url.search = pattern.test(url.pathname) ? '' : url.search
    if (seen.has(url.href)) continue
    seen.add(url.href)
    const img = a.querySelector('img')
    results.push({
      url: url.href,
      name: clean(a.getAttribute('title') || a.text || img?.getAttribute('alt') || ''),
      image: img ? toUrl(img.getAttribute('data-src') || img.getAttribute('src'), baseUrl)?.href || '' : '',
    })
  }
  return results
}

export const productPattern = (brand, slug = '') => new RegExp(
  brand.productLinkPattern.source.replace('{slug}', escapeRe(slug)),
  brand.productLinkPattern.flags,
)

export const variantKey = (brand, url) => (brand.variantSuffix ? url.replace(brand.variantSuffix, '') : url)

// The colour part of a colour page's link: "/loggia/02/SKU-206720" gives "02",
// "/elba-03" gives "03".
export const variantCode = (brand, url) => {
  if (!brand.variantSuffix) return ''
  const suffix = url.slice(variantKey(brand, url).length)
  return suffix.split(/[/-]/).filter(Boolean)[0]?.replace(/\.html?$/i, '') || ''
}

// A sibling colour's label: the link's own words when they say more than a
// code (SKU-206720), otherwise the colour part of its link.
const variantLabel = (brand, url, linkName, designName) => {
  let words = clean(linkName || '')
  // "NAPOLİ 1500-02" on the page "NAPOLİ 1500": the colour is "02".
  const design = clean(designName || '')
  if (design && words.toLocaleLowerCase('tr').startsWith(design.toLocaleLowerCase('tr'))) words = words.slice(design.length).replace(/^[\s_/-]+/, '')
  if (words && !/^SKU-?\d+$/i.test(words)) return words
  return variantCode(brand, url) || clean(url.split('/').filter(Boolean).pop())
}

const titleCase = (s = '') => s.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

const nameFromUrl = (url) => {
  try {
    const last = new URL(url).pathname.split('/').filter(Boolean).pop() || ''
    return titleCase(decodeURIComponent(last.replace(/\.html?$/i, '')))
  } catch { return '' }
}

const stripSiteName = (title = '', brand) => {
  const parts = title.split(/\s[|–—-]\s/)
  const brandWord = brand.name.toLowerCase().split(/[\s(&]/)[0]
  const kept = parts.filter((p) => !p.toLowerCase().includes(brandWord))
  return clean(kept[0] || parts[0] || title)
}

const firstText = (value) => clean(Array.isArray(value) ? value[0] : (value?.name || value || ''))

// Finds the name printed next to a colour code, e.g. "White Gold 30810", or
// "White Gold" on one line and "30810" on the next.
const toCm = (value, unit) => Number(value.replace(',', '.')) * ({ mm: 0.1, cm: 1, m: 100 }[unit.toLowerCase()] || 1)
const formatLength = (cm) => (cm >= 100 ? `${Number((cm / 100).toFixed(2))} m` : `${Number(cm.toFixed(1))} cm`)

// "Rolls of 10.05 m x 0.70 m = 7 m²" is a roll size, not a height: the short
// side is the width (70 cm) and the long side the roll length (10.05 m).
export function splitRollSize(specs) {
  for (const key of ['Height', 'Width']) {
    const match = (specs[key] || '').match(/(\d+(?:[.,]\d+)?)\s*(mm|cm|m)?\b\s*[x×*]\s*(\d+(?:[.,]\d+)?)\s*(mm|cm|m)\b/i)
    if (!match) continue
    const [a, b] = [toCm(match[1], match[2] || match[4]), toCm(match[3], match[4])].sort((x, y) => x - y)
    if (!a || !b) return specs
    if (!specs.Width || specs.Width === specs[key]) specs.Width = formatLength(a)
    specs.Height = formatLength(b)
    return specs
  }
  return specs
}

// Some sites cut the meta description short ("... Theun..."). When the page
// shows the same text in full, use that instead.
export function fullerDescription(description, lines = []) {
  const short = clean(description)
  if (!short || !/(\.\.\.|…)$/.test(short)) return description
  const start = short.slice(0, 30).toLowerCase()
  const full = lines.map(clean).find((line) => line.length > short.length - 3 && line.toLowerCase().startsWith(start))
  return full || short.replace(/\s*(\.\.\.|…)$/, '…')
}

export function colourNameForCode(lines, code) {
  for (let i = 0; i < lines.length; i += 1) {
    const line = clean(lines[i])
    if (line === code) {
      const prev = clean(lines[i - 1] || '')
      if (prev && prev.length <= 40 && !/\d{3,}/.test(prev)) return prev
      continue
    }
    const m = line.match(new RegExp(`^(.{1,60}?)\\s*[-–]?\\s*${code}$`))
    if (m) {
      const name = clean(m[1].split(/\s[-–]\s/).pop())
      if (name && !/\d{3,}/.test(name)) return name
    }
  }
  return ''
}

// Headings of page sections about other products. Their pictures, names and
// specs belong to those products, so the importer never reads them.
export const OTHER_PRODUCTS = /^(other (patterns|designs|products|references|fabrics|wallpapers)\b|.*\bsame collection\b|you (may|might) also (like|love)|related (products?|items|designs)|similar (products|items|designs|fabrics)|recently viewed|complete the look|customers also|more (from|in) (this|the) collection|also in (this|the) collection|discover (also|more)\b)/i

export function stripOtherProducts(root) {
  for (const heading of root.querySelectorAll('h2,h3,h4,h5')) {
    if (!heading.parentNode) continue
    const text = clean(heading.text)
    if (!text || text.length > 80 || !OTHER_PRODUCTS.test(text)) continue
    const box = heading.parentNode
    const tag = (box.tagName || '').toLowerCase()
    if (!tag || tag === 'main' || tag === 'body' || tag === 'html') {
      // No wrapper of its own: drop the heading and what follows it.
      let next = heading.nextElementSibling
      heading.remove()
      const isProductTile = (el) => (el.tagName === 'A' || el.querySelector('a,img')) && !el.querySelector('table,dl') && el.tagName !== 'TABLE'
      while (next && !/^H[1-5]$/.test(next.tagName || '') && isProductTile(next)) {
        const after = next.nextElementSibling
        next.remove()
        next = after
      }
    } else {
      box.remove()
    }
  }
  return root
}

// Magento shops (Casamance and other Texdecor brands) put every colourway of a
// design in the page as JSON for their swatch picker: the colour's name, its
// own product (reference and page) and its own flat picture. Read that, so
// each colourway becomes one colour with its own picture and reference.
const findKey = (value, key, depth = 0) => {
  if (!value || typeof value !== 'object' || depth > 6) return null
  if (Object.prototype.hasOwnProperty.call(value, key)) return value[key]
  for (const child of Object.values(value)) {
    const found = findKey(child, key, depth + 1)
    if (found) return found
  }
  return null
}

const niceColourName = (label = '') => {
  const text = clean(label)
  return text === text.toUpperCase() ? text.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()) : text
}

export function magentoColours(root, pageUrl, brand) {
  let config = null
  let swatchConfig = null
  for (const script of root.querySelectorAll('script')) {
    const text = script.rawText || ''
    if (!text.includes('jsonConfig')) continue
    try {
      const data = JSON.parse(text)
      config = findKey(data, 'jsonConfig')
      swatchConfig = findKey(data, 'jsonSwatchConfig')
    } catch {
      continue
    }
    if (config?.attributes || config?.variants) break
  }
  if (!config) return []
  const allowedHosts = brand.imageHosts || brand.hosts
  const safeUrl = (value) => {
    if (!value || typeof value !== 'string') return ''
    const url = toUrl(value, pageUrl)
    return url && url.protocol === 'https:' && hostMatches(url.hostname, allowedHosts) ? url.href : ''
  }
  // Rubelli's variant of the picker lists each colourway with its own name,
  // code and full flat picture.
  if (config.variants && typeof config.variants === 'object' && !config.attributes) {
    const design = clean(config.patron_code || '')
    return Object.values(config.variants).map((variant) => {
      const code = clean([design, variant?.variant_code].filter(Boolean).join('-'))
      return {
        name: clean([niceColourName(variant?.variant_name || ''), code].filter(Boolean).join(' ')),
        code,
        image: safeUrl(variant?.base_image_zoom) || safeUrl(variant?.base_image) || safeUrl(variant?.swatch_image),
      }
    }).filter((c) => c.image)
  }
  if (!config.attributes) return []
  const attribute = Object.values(config.attributes).find((a) => /colou?r|couleur|coloris|farbe|colore/i.test(`${a?.code} ${a?.label}`))
  if (!attribute?.options?.length) return []
  const order = config.color_to_color_main || {}
  const colours = []
  for (const option of attribute.options) {
    const productId = String((option.products || [])[0] || '')
    const pictures = (config.images || {})[productId] || []
    const main = pictures.find((p) => p?.isMain) || pictures[0] || {}
    const swatch = (swatchConfig?.[attribute.id] || {})[option.id] || {}
    const image = safeUrl(main.full) || safeUrl(main.img) || safeUrl(swatch.value) || safeUrl(swatch.thumb)
    if (!image) continue
    const info = (config.products_datas || {})[productId] || {}
    const code = clean(info.sku || '')
    colours.push({
      name: clean([niceColourName(option.label || swatch.label || ''), code].filter(Boolean).join(' ')),
      code,
      image,
      sort: order[option.id] || '',
    })
  }
  return colours.sort((a, b) => String(a.sort).localeCompare(String(b.sort), 'en', { numeric: true }))
}

// Sanderson Design Group shops (Zoffany, Harlequin) draw the colourways as a
// row of small swatches. Each one wraps the colourway's own picture, whose
// file name is its reference (ZGRD85004_9eca.jpg). The page names only the
// colour on show, so the others go by their reference.
export function pickerSwatchColours(root, pageUrl, brand, lines = []) {
  if (!brand.colourwaySwatches) return []
  const box = root.querySelector(brand.colourwaySwatches)
  if (!box) return []
  const allowedHosts = brand.imageHosts || brand.hosts
  const shownLine = lines.find((line) => /^colou?r(way| variant)?\s*:/i.test(line))
  const shownName = shownLine ? clean(shownLine.replace(/^[^:]*:/, '')) : ''
  const colours = []
  for (const img of box.querySelectorAll('img')) {
    const text = ['src', 'srcset', 'data-src', 'data-srcset', 'style'].map((a) => img.getAttribute(a) || '').join(' ')
    const candidates = [...text.matchAll(/https:\/\/[^\s"'()]+?\.(?:jpe?g|png|webp)/gi)].map((m) => m[0])
    const src = img.getAttribute('src')
    if (src && !/^data:/i.test(src)) candidates.push(toUrl(src, pageUrl)?.href || '')
    const image = candidates.find((url) => {
      const parsed = toUrl(url)
      return parsed && parsed.protocol === 'https:' && hostMatches(parsed.hostname, allowedHosts) && !/\/tco-images\//.test(parsed.pathname)
    })
    if (!image) continue
    const file = image.split('/').pop()
    const code = (brand.colorCodePattern ? file.match(brand.colorCodePattern)?.[1] : '') || ''
    let node = img
    let selected = false
    for (let i = 0; node && i < 4; i += 1, node = node.parentNode) {
      const cls = node.getAttribute?.('class') || ''
      if (node.getAttribute?.('aria-selected') === 'true' || /\bis-selected\b|\bselected\b|\bactive\b/.test(cls)) selected = true
    }
    colours.push({ name: clean([selected ? shownName : '', code].filter(Boolean).join(' ')) || file.replace(/\.[a-z]+$/i, ''), code, image, selected })
  }
  // The colour on show first.
  return colours.sort((a, b) => Number(b.selected) - Number(a.selected))
}

export function extractProduct(html, pageUrl, brand, { collectionHint = '' } = {}) {
  const root = stripOtherProducts(parse(html))
  const ld = jsonLdProduct(root)
  const lines = pageLines(root)
  const specs = specsFromLines(lines)

  // Some sites (Jannelli&Volpi) put an empty hero h1 before the product's own.
  const h1 = root.querySelectorAll('h1').map((el) => clean(el.text)).find(Boolean) || ''
  // Some sites (CO.DE) have no h1: the design name is in a brand-set element.
  const named = brand.nameSelector ? root.querySelectorAll(brand.nameSelector).map((el) => clean(el.text)).find(Boolean) || '' : ''
  const name = clean(firstText(ld?.name) || named || h1 || stripSiteName(meta(root, 'og:title') || clean(root.querySelector('title')?.text || ''), brand) || nameFromUrl(pageUrl))

  let reference = clean(firstText(ld?.sku) || firstText(ld?.mpn) || specs.Reference || '')
  let collectionLink = brand.collectionSelector ? root.querySelectorAll(brand.collectionSelector).map((el) => clean(el.text)).find(Boolean) || '' : ''
  // Adawall: the tab heading reads "SEVEN / 7800 | ...": the collection is before the slash.
  if (collectionLink && brand.collectionPattern) collectionLink = clean(collectionLink.match(brand.collectionPattern)?.[1] || '')
  const collection = clean(specs.Collection || collectionLink || collectionHint || (brand.collectionFromName ? name : ''))

  let description = decode(firstText(ld?.description) || '')
  if (!description) {
    const metaDescription = meta(root, 'og:description') || meta(root, 'description')
    if (metaDescription.length > 40 && !metaDescription.toLowerCase().startsWith(brand.name.toLowerCase().split(' ')[0] + ' ')) description = metaDescription
  }
  description = fullerDescription(description, lines)

  const ldImages = [].concat(ld?.image || []).map((img) => (typeof img === 'string' ? img : img?.url)).filter(Boolean)
  const allImages = [...new Set([...ldImages.map((u) => toUrl(u, pageUrl)?.href).filter(Boolean), ...collectImages(root, pageUrl, brand)])]
    .filter((u) => hostMatches(new URL(u).hostname, brand.imageHosts || brand.hosts))

  // Only clear swatch or packshot pictures are kept; room shots are left out.
  const picked = pickSwatchImages(allImages, brand)
  let guessed = picked.guessed
  // Some sites (Arte) serve small resized copies; brand.fullSizeImage turns
  // them into the original. The resized copy stays as a fallback.
  const fallbacks = {}
  const upgrade = (url) => {
    const full = brand.fullSizeImage ? brand.fullSizeImage(url) : url
    if (full && full !== url) fallbacks[full] = url
    return full || url
  }
  let swatches = [...new Set(picked.swatches.map(upgrade))]
  // Arte pages also show swatches of the collection's other designs ("Other
  // patterns in this collection"). Their file names carry the design name
  // (Sculptura_Piante_42520_...), so keep only this design's pictures.
  if (brand.swatchesNameDesign && name) {
    const design = compact(name)
    const own = swatches.filter((url) => compact(url.split('/').pop()).includes(design))
    if (own.length) swatches = own
  }
  // Murals (Jannelli&Volpi): one panel is printed on several sheets, and the
  // page shows each sheet as if it were a colour. Keep the whole panel only.
  const isPanel = brand.panelSheets && lines.some((line, i) => /^unit[yà]\b/i.test(line) && /\bpanel/i.test(`${line} ${lines[i + 1] || ''}`))
  if (isPanel) swatches = swatches.slice(0, 1)
  let images = swatches.slice(0, 10)

  // Colours: links to sibling colour pages that carry a picture, or one colour
  // per distinct swatch image for brands that name swatches by colour code.
  let colors = []
  let magento = []
  if (brand.colourLinkPattern && (magento = colourLinks(root, pageUrl, brand)).length) {
    colors = magento
    // The colour cards show the flat product picture; use the first as main.
    images = [colors[0].image]
    guessed = false
  } else if (brand.colorsFromSwatches && swatches.length > (brand.singleColour ? 0 : 1)) {
    const seenCodes = new Set()
    for (const image of swatches) {
      const code = brand.colorCodePattern ? image.match(brand.colorCodePattern)?.[1] || '' : ''
      if (code && seenCodes.has(code)) continue
      if (code) seenCodes.add(code)
      let label = code && brand.colorNamesFromText ? colourNameForCode(lines, code) : ''
      // "MATIRA_WHITE": the part after the underscore is the colour.
      if (!label && brand.singleColour && swatches.length === 1 && name.includes('_')) label = niceColourName(name.split('_').pop())
      colors.push({
        name: clean([label, code].filter(Boolean).join(' ')) || image.split('/').pop().replace(/\.[a-z]+$/i, ''),
        code,
        image,
      })
    }
  } else if ((magento = magentoColours(root, pageUrl, brand)).length) {
    colors = magento
  } else if ((magento = pickerSwatchColours(root, pageUrl, brand, lines)).length) {
    colors = magento
  } else if (brand.productLinkPattern && brand.variantSuffix) {
    const base = variantKey(brand, pageUrl)
    const ownCode = variantCode(brand, pageUrl)
    const siblings = collectLinks(root, pageUrl, brand, productPattern(brand, ''))
      .filter((link) => variantKey(brand, link.url) === base && link.image)
      // The page's own colour comes from its main picture below.
      .filter((link) => !ownCode || variantCode(brand, link.url) !== ownCode)
    colors = siblings.map((link) => ({
      name: variantLabel(brand, link.url, link.name, name),
      image: link.image,
    }))
    // The page links to its sibling colours but not to itself: add its own
    // colour first, with the page's main swatch.
    if (colors.length && swatches[0] && !colors.some((c) => c.image === swatches[0])) {
      colors.unshift({ name: variantLabel(brand, pageUrl, '', name), image: swatches[0] })
    }
  }
  colors = colors.filter((c, i, all) => c.image && all.findIndex((x) => x.image === c.image) === i).slice(0, 40)

  // One main picture; the other colourways live in the colour list.
  if (brand.mainImageOnly && colors.length > 1) images = images.slice(0, 1)

  splitRollSize(specs)
  const outSpecs = {}
  for (const key of ['Width', 'Height', 'Weight', 'Material', 'Repeat', 'Match', 'Use']) {
    // "Width : 300 cm" can leave the colon on the value.
    const value = clean(String(specs[key] || '').replace(/^[\s:：-]+/, ''))
    // "Use: Properties:" is a heading caught as a value, not a spec.
    if (value && !/:$/.test(value)) outSpecs[key] = value
  }

  // With no reference on the page, the main colour's code is the reference.
  if (!reference && colors[0]?.code) reference = colors[0].code

  const category = typeof brand.category === 'function' ? brand.category(pageUrl, lines) : (brand.category || 'Upholstery')

  // "LOGGIA 01" is colour 01 of the design LOGGIA: with its colours listed,
  // the design keeps its own name.
  let designName = brand.singleColour ? name.replace(/_/g, ' ') : name
  // Agena: "ACHROME / Art. unito-120" is the design ACHROME, article unito-120.
  // Armani Casa: "AIDA N. 9020" is the design AIDA, article 9020.
  // Adawall: "7800 | Branches of Tree in Blossom - flower motif wallpaper" is
  // design 7800, named "Branches of Tree in Blossom".
  const referenced = brand.nameReference ? designName.match(brand.nameReference) : null
  if (referenced) {
    designName = clean(referenced[2])
    reference = clean(referenced[1])
  }
  const numbered = designName.match(/^(.+?)\s+N\.\s*(\d+)$/i)
  if (numbered) {
    designName = clean(numbered[1])
    if (!reference) reference = numbered[2]
  }
  const article = designName.match(/^(.+?)\s*\/\s*Art\.?\s*(.+)$/i)
  if (article) {
    designName = clean(article[1])
    if (!reference) reference = clean(article[2])
  }
  if (brand.variantSuffix && colors.length > 1) {
    const own = variantCode(brand, pageUrl)
    if (own) designName = designName.replace(new RegExp(`[\\s_-]+${own.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'), '') || designName
  }

  return {
    name: designName || 'Untitled fabric',
    reference,
    collection,
    categories: [category],
    description: description.slice(0, 1200),
    specs: outSpecs,
    images,
    swatch: (brand.colourLinkPattern && colors[0]?.image) || swatches[0] || '',
    swatchGuessed: guessed,
    colors: colors.map(({ name: colourName, image }) => ({ name: colourName, image })),
    imageFallbacks: fallbacks,
    sourceUrl: pageUrl,
    externalRef: reference || variantKey(brand, pageUrl),
    found: Object.keys(outSpecs),
    ...(isPanel ? { isPanel: true } : {}),
  }
}
