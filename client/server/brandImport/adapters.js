import { parse } from 'node-html-parser'
import { ImportError, fetchJson, safeFetch, toUrl, hostMatches } from './fetcher.js'
import { collectLinks, extractProduct, pickSwatchImages, productPattern, slugify, specsFromLines, variantKey } from './extract.js'

const MAX_PAGES = 15
const MAX_PRODUCTS = 300

const pageOptions = (brand) => ({ allowedHosts: brand.hosts, language: brand.language || 'en' })

const isUrl = (value = '') => /^https?:\/\//i.test(String(value).trim())

const dedupeByVariant = (brand, products) => {
  const seen = new Map()
  for (const product of products) {
    const key = (brand.designCode && product.url.match(brand.designCode)?.[1]?.toLowerCase()) || variantKey(brand, product.url)
    if (!seen.has(key)) seen.set(key, product)
  }
  return [...seen.values()].slice(0, MAX_PRODUCTS)
}

const withPage = (url, param, page) => {
  const next = new URL(url)
  next.searchParams.set(param, String(page))
  return next.href
}

async function linksFromListing(brand, startUrl, pattern) {
  const products = []
  let url = startUrl
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    let fetched
    try {
      fetched = await safeFetch(url, pageOptions(brand))
    } catch (error) {
      if (page > 1) break
      throw error
    }
    const before = products.length
    const found = collectLinks(parse(fetched.text), fetched.url, brand, pattern)
    for (const link of found) if (!products.some((p) => p.url === link.url)) products.push(link)
    if (!brand.listing?.pageParam || products.length === before || products.length >= MAX_PRODUCTS) break
    url = withPage(startUrl, brand.listing.pageParam, page + 1)
  }
  return products
}

const plainName = (value = '') => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

async function findInCollectionIndex(brand, query) {
  const { path, pageParam = 'p', maxPages = 10, linkPattern } = brand.listing.collectionIndex
  const wanted = plainName(query)
  const start = new URL(path, brand.site).href
  let seenFirst = ''
  for (let page = 1; page <= maxPages; page += 1) {
    let fetched
    try {
      fetched = await safeFetch(page === 1 ? start : withPage(start, pageParam, page), pageOptions(brand))
    } catch (error) {
      if (page > 1) break
      throw error
    }
    const links = parse(fetched.text).querySelectorAll('a[href]')
      .map((a) => ({ url: toUrl(a.getAttribute('href'), fetched.url), name: plainName(a.text) }))
      .filter((link) => link.url && hostMatches(link.url.hostname, brand.hosts) && linkPattern.test(link.url.pathname))
    if (!links.length || links[0].url.href === seenFirst) break
    seenFirst = links[0].url.href
    const hit = links.find((link) => link.name === wanted)
      || links.find((link) => plainName(decodeURIComponent(link.url.pathname.split('/').filter(Boolean).pop() || '')) === wanted)
    if (hit) return hit.url.href
  }
  return ''
}

// Jannelli&Volpi builds its design lists with a search request that returns
// every design with its collection name. The list is kept for a few minutes,
// because reading one mural's colours needs it again.
const searchCache = new Map()
const SEARCH_TTL_MS = 10 * 60 * 1000
export const clearSearchCache = () => searchCache.clear()

async function searchPostDesigns(brand) {
  const key = brand.site
  const cached = searchCache.get(key)
  if (cached && Date.now() - cached.at < SEARCH_TTL_MS) return cached.designs
  const designs = []
  for (const { endpoint, referer } of brand.listing.searchPost) {
    let fetched
    try {
      fetched = await safeFetch(new URL(endpoint, brand.site).href, {
        ...pageOptions(brand),
        method: 'POST',
        body: '',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'X-Requested-With': 'XMLHttpRequest',
          Referer: new URL(referer, brand.site).href,
        },
      })
    } catch (error) {
      if (designs.length) continue
      throw error
    }
    let html = ''
    try { html = String(JSON.parse(fetched.text)?.html || '') } catch { continue }
    for (const a of parse(html).querySelectorAll('a.link-collezione')) {
      const url = toUrl(a.getAttribute('href'), brand.site)
      if (!url || !hostMatches(url.hostname, brand.hosts)) continue
      const box = a.querySelector('div') || a
      const collection = (box.querySelector('span')?.text || '').replace(/\s+/g, ' ').trim()
      const name = box.childNodes.filter((n) => n.nodeType === 3).map((n) => n.text).join(' ').replace(/\s+/g, ' ').replace(/\s*-\s*$/, '').trim()
      designs.push({ url: url.href, name, collection })
    }
    // CO.DE draws the same list as cards: the design's name, no collection.
    for (const a of parse(html).querySelectorAll('a.hover-link')) {
      const url = toUrl(a.getAttribute('href'), brand.site)
      const name = (a.querySelector('.nome-disegno')?.text || '').replace(/\s+/g, ' ').trim()
      if (!url || !name || !hostMatches(url.hostname, brand.hosts)) continue
      designs.push({ url: url.href, name, collection: '' })
    }
  }
  if (designs.length) searchCache.set(key, { at: Date.now(), designs })
  return designs
}

// "MATIRA_WHITE" and "MATIRA_GREEN" are two colours of the mural MATIRA.
const designBase = (name = '') => (name.includes('_') ? name.split('_')[0].trim() : name)
// The two path parts that name a design; its page link adds an id after them.
const designPath = (url = '') => (String(url).match(/\/dettaglio-(?:disegno|parato)\/([^/]+)\/([^/]+)\//) || []).slice(1).join('/')

async function findWithSearchPost(brand, query) {
  const wanted = plainName(query)
  // "Cromie" also finds "JV 102 CROMIE", and "Grande Corniche" finds
  // "JV FABRICS GRANDE CORNICHE". A typed number must match exactly.
  const short = (value) => value.replace(/^jv( \d+| fabrics)* /, '')
  const exactOnly = /^jv \d+ /.test(wanted)
  const designs = await searchPostDesigns(brand)
  const sameCollection = (design) => {
    const full = plainName(design.collection)
    return full === wanted || (!exactOnly && short(full) === short(wanted))
  }
  let products = designs.filter(sameCollection)
  if (!products.length) products = designs.filter((design) => plainName(design.name) === wanted || plainName(designBase(design.name)) === wanted)
  // One row per design: a mural's colourways come in as its colours.
  const seen = new Set()
  return products
    .map((design) => ({ ...design, name: designBase(design.name) }))
    .filter((design) => {
      const key = `${design.collection}|${design.name}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
}

// The other colourways of a mural are separate pages: read their swatch.
async function siblingColours(brand, pageUrl, product) {
  const designs = await searchPostDesigns(brand).catch(() => [])
  const own = designs.find((design) => designPath(design.url) === designPath(pageUrl))
  if (!own || !own.name.includes('_')) return null
  const base = designBase(own.name)
  const family = designs.filter((design) => design.collection === own.collection && designBase(design.name) === base)
  const read = await Promise.all(family.map(async (design) => {
    if (design.url === own.url) return product.colors[0]
    try {
      const fetched = await safeFetch(design.url, pageOptions(brand))
      return extractProduct(fetched.text, fetched.url, brand).colors[0]
    } catch {
      return null // a colourway that can't be read is left out
    }
  }))
  const colours = read.filter(Boolean)
  return { name: base, collection: own.collection, colours }
}

// --- generic HTML sites ---------------------------------------------------

async function htmlCollection(brand, query) {
  const pattern = productPattern(brand, '')

  if (isUrl(query)) {
    const url = toUrl(query)
    if (!url || !hostMatches(url.hostname, brand.hosts)) throw new ImportError(`That link isn't on ${brand.name}'s site.`)
    if (pattern.test(url.pathname)) {
      // A product link. For sites whose design pages list sibling designs
      // (CO.DE), the siblings come along.
      const fetched = await safeFetch(url.href, pageOptions(brand))
      const siblings = collectLinks(parse(fetched.text), fetched.url, brand, pattern)
      const all = [{ url: fetched.url, name: '' }, ...siblings.map((link) => ({ ...link, sibling: true }))]
      return { collectionUrl: '', products: dedupeByVariant(brand, all) }
    }
    const slug = url.pathname.split('/').filter(Boolean).pop()?.replace(/\.html?$/, '') || ''
    const listed = await linksFromListing(brand, url.href, productPattern(brand, slug))
    const products = dedupeByVariant(brand, listed.length ? listed : await linksFromListing(brand, url.href, pattern))
    // Say so, rather than show an empty list with no word.
    if (!products.length) throw new ImportError(`No ${brand.name} products were found on that page. Paste a collection or product link from ${brand.site}.`, 404)
    return { collectionUrl: url.href, products }
  }

  const slug = slugify(query)
  if (!slug) throw new ImportError('Type a collection name or paste a link.')

  if (brand.listing?.sitemaps?.length) {
    const products = []
    for (const path of brand.listing.sitemaps) {
      let fetched
      try {
        fetched = await safeFetch(new URL(path, brand.site).href, pageOptions(brand))
      } catch (error) {
        if (error.status === 404) break
        throw error
      }
      for (const m of fetched.text.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)) {
        const url = toUrl(m[1].replace(/&amp;/g, '&'))
        if (!url || !hostMatches(url.hostname, brand.hosts)) continue
        const lastPart = url.pathname.split('/').filter(Boolean).pop() || ''
        if (pattern.test(url.pathname) && (lastPart === slug || lastPart.startsWith(`${slug}-`))) {
          products.push({ url: url.href, name: '' })
        }
      }
    }
    if (!products.length) throw new ImportError(`No ${brand.name} products found for "${query}". Try the exact collection or design name, or paste links.`, 404)
    return { collectionUrl: '', products: dedupeByVariant(brand, products) }
  }

  if (brand.listing?.searchPost) {
    const products = await findWithSearchPost(brand, query)
    if (!products.length) throw new ImportError(`No ${brand.name} collection or design called "${query}" was found. Check the spelling on the brand site (for example ${brand.searchExample || '"Cromie" or "JV 102 Cromie"'}), or paste a design link.`, 404)
    return { collectionUrl: '', products: dedupeByVariant(brand, products) }
  }

  // Brands whose collection pages carry an id (Casamance) list all their
  // collections on a few index pages: find the one with this name there.
  if (brand.listing?.collectionIndex) {
    const found = await findInCollectionIndex(brand, query)
    if (!found) throw new ImportError(`No ${brand.name} collection called "${query}" is on its current collection list. Older collections may be gone; paste the collection link if you have it.`, 404)
    const products = dedupeByVariant(brand, await linksFromListing(brand, found, pattern))
    if (!products.length) throw new ImportError(`The ${brand.name} collection "${query}" was found, but no products could be read from it. Paste a product link instead.`, 404)
    return { collectionUrl: found, products }
  }

  const templates = brand.listing?.urlTemplates || []
  if (!templates.length) throw new ImportError(brand.note || `Paste ${brand.name} product links for this brand.`)

  let lastError = null
  for (const template of templates) {
    const path = template.replace('{slug}', slug).replace('{query}', encodeURIComponent(String(query).trim()))
    const url = new URL(path, brand.site).href
    try {
      const products = await linksFromListing(brand, url, productPattern(brand, slug))
      if (products.length) return { collectionUrl: url, products: dedupeByVariant(brand, products) }
    } catch (error) {
      lastError = error
    }
  }
  if (lastError && lastError.status !== 404) throw lastError
  throw new ImportError(`No ${brand.name} collection called "${query}" was found. Check the spelling on the brand site, or paste the collection link.`, 404)
}

async function htmlProduct(brand, url, collectionHint) {
  const target = toUrl(url)
  if (!target || !hostMatches(target.hostname, brand.hosts)) throw new ImportError(`That link isn't on ${brand.name}'s site.`)
  const fetched = await safeFetch(target.href, pageOptions(brand))
  const product = extractProduct(fetched.text, fetched.url, brand, { collectionHint })
  if (brand.listing?.searchPost && product.isPanel) {
    const family = await siblingColours(brand, fetched.url, product)
    if (family?.colours.length) {
      Object.assign(product, { name: family.name, colors: family.colours })
      if (!product.collection) product.collection = family.collection
    }
  }
  delete product.isPanel
  if (brand.designCode && brand.listingNames) {
    const named = await namesFromListing(brand, fetched).catch(() => null)
    if (named) Object.assign(product, named(product))
  }
  if (brand.mainImageFromMedia) {
    const main = await mainImageFromMedia(brand, fetched.url).catch(() => '')
    if (main) Object.assign(product, { images: [main], swatch: main, swatchGuessed: false })
  }
  return product
}

// Zoffany and Harlequin give each colour its own page ("Orissa Velvet Blue"),
// and the page's colour swatches carry no names. Their collection page shows
// each colour as a card with the design ("Orissa Velvet Fabric") and the
// colour ("Blue"), so read the names there and match them by picture.
const clean = (value = '') => String(value).replace(/\s+/g, ' ').trim()
const imageKey = (value = '') => (String(value).match(/\/catalog\/product\/[A-Za-z0-9]\/[A-Za-z0-9]\/([A-Za-z0-9]+)_/) || [])[1] || ''

async function namesFromListing(brand, fetched) {
  const design = fetched.url.match(brand.designCode)?.[1]?.toLowerCase()
  const crumb = [...fetched.text.matchAll(/"@id"\s*:\s*"([^"]+\/collection\/[^"]+)"/g)].map((m) => m[1]).pop()
  if (!design || !crumb) return null
  const start = toUrl(crumb)
  if (!start || !hostMatches(start.hostname, brand.hosts)) return null
  const cards = new Map()
  let title = ''
  for (let page = 1; page <= 3 && !title; page += 1) {
    const url = page === 1 ? start.href : withPage(start.href, brand.listing?.pageParam || 'p', page)
    const html = (await safeFetch(url, pageOptions(brand))).text
    const named = /href="([^"]+)"[^>]*>\s*<span[^>]*_title[^>]*>([^<]+)<\/span>[\s\S]{0,600}?<p[^>]*class="col-1 p2"[^>]*>([^<]+)<\/p>/g
    const pictured = /href="([^"]+)"[^>]*>\s*<div[^>]*_fill[\s\S]{0,800}?(\/catalog\/product\/[A-Za-z0-9]\/[A-Za-z0-9]\/[A-Za-z0-9]+_)/g
    const pictures = new Map([...html.matchAll(pictured)].map((m) => [m[1], imageKey(m[2])]))
    for (const m of html.matchAll(named)) {
      if (m[1].match(brand.designCode)?.[1]?.toLowerCase() !== design) continue
      title = title || clean(m[2]).replace(/\s+(fabric|wallpaper|wallcovering)s?$/i, '')
      const key = pictures.get(m[1])
      if (key) cards.set(key, clean(m[3]))
    }
  }
  if (!title) return null
  return (product) => {
    // Colours that this collection doesn't show by name keep their code. The
    // swatches run in code order (ZOF0029-01, -02...), which the page's own
    // colour confirms by its place in the row.
    const ref = String(product.reference || '').match(/^(.*?)-(\d+)$/)
    const order = product.colors.map((colour) => imageKey(colour.image)).sort()
    const own = order.indexOf(imageKey(product.images[0]))
    const inOrder = ref && own >= 0 && Number(ref[2]) === own + 1
    return {
      name: title,
      colors: product.colors.map((colour) => ({
        ...colour,
        name: cards.get(imageKey(colour.image)) || (inOrder ? `${ref[1]}-${String(order.indexOf(imageKey(colour.image)) + 1).padStart(ref[2].length, '0')}` : colour.name),
      })),
    }
  }
}

// Magento shops (Casamance) draw the product picture with JavaScript, so the
// page itself holds placeholders and other products' tiles. The shop's own
// media endpoint names this product's main picture.
async function mainImageFromMedia(brand, pageUrl) {
  const id = new URL(pageUrl).pathname.match(/\/id\/(\d+)/)?.[1]
  if (!id) return ''
  const data = await fetchJson(brand.mainImageFromMedia(id), pageOptions(brand))
  const entries = Object.values(data?.gallery || {})
  const main = entries.find((entry) => entry?.isMain) || data
  const url = toUrl(main?.large || main?.medium || '')
  return url && url.protocol === 'https:' && hostMatches(url.hostname, brand.imageHosts || brand.hosts) ? url.href : ''
}

// --- WooCommerce Store API (Marburg) --------------------------------------

const storeUrl = (brand, path, params = {}) => {
  const url = new URL(`/wp-json/wc/store/v1/${path}`, brand.site)
  if (brand.language) url.searchParams.set('lang', brand.language)
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value))
  return url.href
}

const stripHtml = (html = '') => parse(`<div>${html}</div>`).structuredText.replace(/\s+\n/g, '\n').trim()

const decodeName = (value = '') => parse(`<p>${value}</p>`).text.replace(/\s+/g, ' ').trim()
// Marburg sells one article per colour, named "36599 – Cashmere": the
// design is the part after the dash, the article number is the colour.
const wcDesign = (name = '') => {
  const text = decodeName(name)
  const m = text.match(/^\s*([A-Z]{0,3}-?\d{3,})\s*[–-]\s*(.+)$/i)
  return m ? { code: m[1].replace(/^[A-Z]{1,3}-/i, ''), design: m[2].trim() } : { code: '', design: text }
}
// Sample cards are sold as separate products; they are not designs.
const firstPerDesign = (rows) => {
  const seen = new Map()
  for (const row of rows) if (!seen.has(row.name.toLowerCase())) seen.set(row.name.toLowerCase(), row)
  return [...seen.values()]
}
const isSample = (item) => /\b(sample|muster|muestra|échantillon|b2b)\b/i.test(decodeName(item.name || ''))

const wcToProduct = (brand, item, collectionHint) => {
  const attrs = {}
  for (const attr of item.attributes || []) {
    const values = (attr.terms || []).map((t) => t.name).filter(Boolean)
    if (values.length) attrs[String(attr.name || attr.taxonomy || '').trim()] = values.join(', ')
  }
  const attrLines = Object.entries(attrs).map(([k, v]) => `${k}: ${v}`)
  const description = stripHtml(item.description || item.short_description || '')
  const specs = specsFromLines([...attrLines, ...description.split('\n')])
  const allImages = (item.images || []).map((img) => img.src).filter(Boolean)
  const { swatches, guessed } = pickSwatchImages(allImages, brand)
  const outSpecs = {}
  for (const key of ['Width', 'Height', 'Weight', 'Material', 'Repeat', 'Match', 'Use']) if (specs[key]) outSpecs[key] = specs[key]
  const category = typeof brand.category === 'function' ? brand.category(item.permalink) : brand.category
  return {
    name: parse(`<p>${item.name || ''}</p>`).text.trim() || 'Untitled',
    reference: (wcDesign(item.name).code || String(item.sku || specs.Reference || '').replace(/^[A-Z]{1,3}-/i, '')).trim(),
    collection: specs.Collection || collectionHint || '',
    categories: [category],
    description: description.slice(0, 1200),
    specs: outSpecs,
    images: swatches.slice(0, 10),
    swatch: swatches[0] || '',
    swatchGuessed: guessed,
    colors: [],
    sourceUrl: item.permalink || '',
    externalRef: String(item.sku || item.id || ''),
    found: Object.keys(outSpecs),
  }
}

async function wcCollection(brand, query) {
  const opts = pageOptions(brand)
  if (isUrl(query)) {
    const url = toUrl(query)
    if (!url || !hostMatches(url.hostname, brand.hosts)) throw new ImportError(`That link isn't on ${brand.name}'s site.`)
    return { collectionUrl: '', products: [{ url: url.href, name: '' }] }
  }
  const slug = slugify(query)
  const attributes = await fetchJson(storeUrl(brand, 'products/attributes'), opts)
  const collectionAttrs = (Array.isArray(attributes) ? attributes : [])
    .filter((a) => /kollektion|collection|coleccion|collezione/i.test(`${a.taxonomy} ${a.name}`))

  for (const attr of collectionAttrs) {
    for (let page = 1; page <= 5; page += 1) {
      const terms = await fetchJson(storeUrl(brand, `products/attributes/${attr.id}/terms`, { per_page: 100, page }), opts)
      if (!Array.isArray(terms) || !terms.length) break
      const term = terms.find((t) => slugify(decodeName(t.name)) === slug || t.slug === slug || slugify(t.slug) === slug)
      if (term) {
        const products = []
        for (let p = 1; p <= MAX_PAGES; p += 1) {
          const batch = await fetchJson(storeUrl(brand, 'products', {
            per_page: 100, page: p, 'attributes[0][attribute]': attr.taxonomy, 'attributes[0][term_id]': term.id,
          }), opts)
          if (!Array.isArray(batch) || !batch.length) break
          products.push(...batch.filter((item) => !isSample(item)).map((item) => ({ url: item.permalink, name: wcDesign(item.name).design, collection: decodeName(term.name) })))
          if (batch.length < 100) break
        }
        // One row per design; its other articles come in as its colours.
        const designs = firstPerDesign(products)
        if (designs.length) return { collectionUrl: '', products: designs.slice(0, MAX_PRODUCTS) }
      }
      if (terms.length < 100) break
    }
  }

  const found = await fetchJson(storeUrl(brand, 'products', { search: query, per_page: 100 }), opts)
  const items = (Array.isArray(found) ? found : []).filter((item) => !isSample(item))
  const products = firstPerDesign(items.map((item) => ({ url: item.permalink, name: wcDesign(item.name).design })))
  if (!products.length) throw new ImportError(`No ${brand.name} products found for "${query}".`, 404)
  return { collectionUrl: '', products }
}

async function wcProduct(brand, url, collectionHint) {
  const target = toUrl(url)
  if (!target || !hostMatches(target.hostname, brand.hosts)) throw new ImportError(`That link isn't on ${brand.name}'s site.`)
  const slug = target.pathname.split('/').filter(Boolean).pop() || ''
  const list = await fetchJson(storeUrl(brand, 'products', { slug }), pageOptions(brand))
  const item = Array.isArray(list) ? list[0] : null
  if (!item) return htmlProduct(brand, target.href, collectionHint)
  const product = wcToProduct(brand, item, collectionHint)
  const { design } = wcDesign(item.name)
  if (brand.coloursFromArticles && design) {
    const found = await fetchJson(storeUrl(brand, 'products', { search: design, per_page: 100 }), pageOptions(brand)).catch(() => [])
    const articles = [item, ...(Array.isArray(found) ? found : []).filter((other) => other.id !== item.id && !isSample(other) && wcDesign(other.name).design.toLowerCase() === design.toLowerCase())]
    articles.sort((a, b) => wcDesign(a.name).code.localeCompare(wcDesign(b.name).code))
    const colours = []
    for (const article of articles) {
      const { swatches } = pickSwatchImages((article.images || []).map((img) => img.src).filter(Boolean), brand)
      const image = swatches[0]
      if (image && !colours.some((c) => c.image === image)) colours.push({ name: wcDesign(article.name).code || String(article.sku || ''), image })
    }
    product.name = design
    product.colors = colours.slice(0, 40)
    if (colours.length) product.images = product.images.slice(0, 1)
  }
  return product
}

// --- picture lists (Roberto Cavalli / Emiliana Parati) --------------------

async function imageListCollection(brand, query) {
  if (!isUrl(query)) throw new ImportError(brand.note || 'Paste a collection page link.')
  const url = toUrl(query)
  if (!url || !hostMatches(url.hostname, brand.hosts)) throw new ImportError(`That link isn't on ${brand.name}'s site.`)
  const fetched = await safeFetch(url.href, pageOptions(brand))
  const root = parse(fetched.text)
  const heading = (root.querySelector('h1') || root.querySelector('h2') || root.querySelector('title'))?.text?.trim() || ''
  const seen = new Set()
  const products = []
  for (const a of root.querySelectorAll('a[href]')) {
    const link = toUrl(a.getAttribute('href'), fetched.url)
    if (!link || !brand.imageLinkPattern.test(link.pathname) || seen.has(link.href)) continue
    seen.add(link.href)
    const code = link.pathname.split('/').pop().replace(/\.[a-z]+$/i, '').replace(/^1(?=[a-z])/i, '').toUpperCase()
    products.push({ url: link.href, name: code, collection: heading })
  }
  if (!products.length) throw new ImportError('No pictures found on that page.', 404)
  // Known collections: one product per design, its codes as colours. The
  // design's link carries its codes, so the product step needs no fetch.
  const groups = brand.designGroups?.[url.searchParams.get('ID')]
  if (groups) {
    const byCode = new Map(products.map((p) => [p.name, p]))
    const grouped = groups
      .map((codes) => codes.filter((code) => byCode.has(code)))
      .filter((codes) => codes.length)
      .map((codes) => ({ url: `${byCode.get(codes[0]).url}?colours=${codes.join(',')}`, name: codes[0], collection: heading, colours: codes.length }))
    const inGroups = new Set(groups.flat())
    const rest = products.filter((p) => !inGroups.has(p.name) && !p.url.includes('/0rc'))
    return { collectionUrl: url.href, products: [...grouped, ...rest] }
  }
  return { collectionUrl: url.href, products }
}

async function imageListProduct(brand, url, collectionHint) {
  const link = toUrl(url)
  if (!link || !hostMatches(link.hostname, brand.hosts)) throw new ImportError(`That link isn't on ${brand.name}'s site.`)
  const code = link.pathname.split('/').pop().replace(/\.[a-z]+$/i, '').replace(/^1(?=[a-z])/i, '').toUpperCase()
  const category = typeof brand.category === 'function' ? brand.category(link.href) : brand.category
  // A design link ends in ?colours=RC19001,RC19002,...: each code is a colour.
  const codes = (link.searchParams.get('colours') || '').split(',').map((c) => c.trim().toUpperCase()).filter((c) => /^[A-Z0-9]+$/.test(c))
  const imageFor = (c) => new URL(`/parati/${c.toLowerCase()}.jpg`, link.origin).href
  const colors = codes.length > 1 ? codes.map((c) => ({ name: c, code: c, image: imageFor(c) })) : []
  const main = colors[0]?.image || `${link.origin}${link.pathname}`
  return {
    name: code, reference: codes.length > 1 ? `${codes[0]}-${codes[codes.length - 1].slice(-2)}` : code,
    collection: collectionHint || '', categories: [category], description: '',
    specs: {}, images: [main], swatch: main, swatchGuessed: false, colors, sourceUrl: link.href, externalRef: code, found: [],
  }
}

// Palazzo: read the site's "Collections" filter (name, design count) and open
// the collections that hold more than one design, so each design gets its
// collection's name. One-design collections share the design's name, which the
// product reader fills in. Kept for a while: every Find would ask again.
const filterCache = new Map()
const FILTER_TTL = 10 * 60 * 1000

export function readCollectionFilter(html, pageUrl) {
  const out = []
  for (const a of parse(html).querySelectorAll('a[href*="collection="]')) {
    const href = new URL(a.getAttribute('href').replace(/&amp;/g, '&'), pageUrl)
    const slug = href.searchParams.get('collection')
    if (!slug || out.some((c) => c.slug === slug)) continue
    const count = Number(a.querySelector('.count')?.text.replace(/\D/g, '') || 1)
    const name = a.childNodes.filter((n) => n.nodeType === 3).map((n) => n.text).join(' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
    if (name) out.push({ slug, name, count, url: new URL(`?collection=${encodeURIComponent(slug)}&filtering=1`, href).href })
  }
  return out
}

async function collectionNamesByDesign(brand) {
  const key = brand.site
  const cached = filterCache.get(key)
  if (cached && Date.now() - cached.at < FILTER_TTL) return cached.map
  const start = new URL(brand.listing.collectionFilter, brand.site).href
  const fetched = await safeFetch(start, pageOptions(brand))
  const all = readCollectionFilter(fetched.text, fetched.url)
  const groups = all.filter((c) => c.count > 1)
  const pattern = productPattern(brand, '')
  const map = new Map()
  // One-design collections, by their link name ("aqua" -> "Aqua").
  for (const c of all) if (c.count === 1) map.set(`single:${c.slug}`, c.name)
  const queue = [...groups]
  let missed = 0
  // Two at a time, with one retry: the site turns away bursts of requests.
  await Promise.all(Array.from({ length: 2 }, async () => {
    while (queue.length) {
      const group = queue.shift()
      let links = null
      for (let attempt = 0; attempt < 2 && !links; attempt += 1) {
        if (attempt) await new Promise((resolve) => setTimeout(resolve, 1500))
        links = await safeFetch(group.url, pageOptions(brand))
          .then((fetched) => collectLinks(parse(fetched.text), fetched.url, brand, pattern), () => null)
      }
      if (!links) missed += 1
      for (const link of links || []) map.set(new URL(link.url).pathname.replace(/\/$/, ''), group.name)
    }
  }))
  // Only keep a complete list, so a bad moment isn't remembered.
  if (missed) return null
  filterCache.set(key, { at: Date.now(), map })
  return map
}

async function htmlCollectionNamed(brand, query) {
  const result = await htmlCollection(brand, query)
  if (!brand.listing?.collectionFilter) return result
  // If the list can't be read in full, name nothing rather than guess wrong.
  const map = await collectionNamesByDesign(brand).catch(() => null)
  if (!map) return result
  for (const product of result.products) {
    const path = new URL(product.url).pathname.replace(/\/$/, '')
    const slug = path.split('/').pop()
    const plain = slug.replace(/-collection$|-\d+$/, '')
    const named = map.get(path) || map.get(`single:${slug}`) || map.get(`single:${plain}`)
      || plain.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
    if (!product.collection) product.collection = named
  }
  return result
}

export const ADAPTERS = {
  html: { collection: htmlCollectionNamed, product: htmlProduct },
  wcStore: { collection: wcCollection, product: wcProduct },
  imageList: { collection: imageListCollection, product: imageListProduct },
}
