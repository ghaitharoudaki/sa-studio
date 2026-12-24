// Run with: npm test
// These tests use small sample pages shaped like the brand sites, so they
// check the reading logic without touching the real sites.

import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { parseRobots, robotsAllows, hostMatches, safeFetch } from './fetcher.js'
import { extractProduct, specsFromLines, slugify, collectLinks, productPattern, pickSwatchImages, colourNameForCode, splitRollSize } from './extract.js'
import { parse } from 'node-html-parser'
import { BRANDS } from './brands.js'
import { ADAPTERS, clearSearchCache, readCollectionFilter } from './adapters.js'
import { handleImport, requireAdmin } from './handler.js'

// --- a tiny fake web --------------------------------------------------------
let pages = {}
const realFetch = globalThis.fetch
beforeEach(() => { pages = {}; clearSearchCache() })
globalThis.fetch = async (input) => {
  const url = String(input instanceof URL ? input.href : input)
  const page = pages[url]
  if (!page) return new Response('not found', { status: 404, headers: { 'content-type': 'text/html' } })
  if (page.redirect) return new Response(null, { status: 302, headers: { location: page.redirect } })
  return new Response(page.body, { status: page.status || 200, headers: { 'content-type': page.type || 'text/html; charset=utf-8' } })
}
process.on('exit', () => { globalThis.fetch = realFetch })

test('slugify handles accents and symbols', () => {
  assert.equal(slugify('Emblème'), 'embleme')
  assert.equal(slugify('  Precious Fibers 2 '), 'precious-fibers-2')
  assert.equal(slugify('CO.DE 05'), 'co-de-05')
})

test('host rules', () => {
  assert.ok(hostMatches('pub-abc.r2.dev', ['*.r2.dev']))
  assert.ok(!hostMatches('r2.dev.evil.com', ['*.r2.dev']))
  assert.ok(!hostMatches('evil.com', ['marburg.com']))
})

test('robots.txt rules, longest match wins', () => {
  const rules = parseRobots('User-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nDisallow: /wp-json/\nDisallow: /*?*rub_\nAllow: /wp-json/public\n')
  assert.equal(robotsAllows(rules, '/en/products'), true)
  assert.equal(robotsAllows(rules, '/wp-json/wc/store/v1/products'), false)
  assert.equal(robotsAllows(rules, '/wp-json/public/x'), true)
  assert.equal(robotsAllows(rules, '/en/textiles?rub_collezione=230'), false)
})

test('spec labels in several languages', () => {
  const specs = specsFromLines([
    'Larghezza: 0,70 m',
    'Composizione',
    'Non-woven backing, vinyl surface',
    'Rapport 64 cm',
    'Peso: 360 gr/mt',
    'Martindale: 50.000',
    'Use our cookies wisely',
    'Ancho 140 cm',
  ])
  assert.equal(specs.Width, '0,70 m')
  assert.equal(specs.Material, 'Non-woven backing, vinyl surface')
  assert.equal(specs.Repeat, '64 cm')
  assert.equal(specs.Weight, '360 gr/mt')
  assert.equal(specs.Martindale, '50.000')
  assert.equal(specs.Use, undefined)
})

const EDGE = 'https://edge.arte-international.com/media'
const artePage = `<!doctype html><html><head><title>Joie | Arte</title>
<meta property="og:image" content="${EDGE}/a1/conversions/Embleme_Joie_30810_Roomshot_Web_LR-fullscreen.jpg"></head>
<body><header><a href="/en">Arte</a></header><main>
<h1>Joie</h1>
<img src="${EDGE}/a1/conversions/Embleme_Joie_30810_Roomshot_Web_LR-medium-two-thirds.jpg" alt="Embleme_Joie_30810_Roomshot_Web_LR">
<img src="${EDGE}/a2/conversions/Embleme_Joie_30811_Roomshot_Web_LR-medium-two-thirds.jpg" alt="Embleme_Joie_30811_Roomshot_Web_LR">
<img src="${EDGE}/a3/conversions/Embleme_Joie_30810_3_Mood_Web_LR-hero.jpg">
<table><tr><th>Collection</th><td>Embleme</td></tr><tr><th>Width</th><td>90 cm</td></tr>
<tr><th>Composition</th><td>Non-woven with textile</td></tr><tr><th>Repeat</th><td>64 cm</td></tr></table>
<section><h2>All available colours</h2>
<div><img src="${EDGE}/p1/conversions/Embleme_Joie_30810_Packshot_Web_LR-thumb-two-thirds.jpg" alt="Vertical"><p>White Gold</p><p>30810</p></div>
<ul>
<li><img src="${EDGE}/p2/conversions/Embleme_Joie_30810_Packshot_Web_LR-thumb-square.jpg" alt="fallback image"><p>White Gold</p><p>30810</p></li>
<li><img src="${EDGE}/p3/conversions/Embleme_Joie_30811_Packshot_Web_LR-thumb-square.jpg" alt="fallback image"><p>Black Gold</p><p>30811</p></li>
</ul></section>
<p>Joie – White Gold – 30810 – Black Gold – 30811</p>
<img src="https://evil.example.com/tracker.jpg">
<img src="/img/logo.svg">
</main></body></html>`

test('Arte: one full-size main picture, each colour with its name and number', () => {
  const product = extractProduct(artePage, 'https://www.arte-international.com/en/collections/embleme/joie', BRANDS.arte)
  assert.equal(product.name, 'Joie')
  assert.equal(product.collection, 'Embleme')
  assert.equal(product.reference, '30810')
  assert.deepEqual(product.specs, { Width: '90 cm', Material: 'Non-woven with textile', Repeat: '64 cm' })
  // Main picture: the full-size packshot, not a room shot or a thumbnail.
  assert.deepEqual(product.images, [`${EDGE}/p1/Embleme_Joie_30810_Packshot_Web_LR.jpg`])
  assert.equal(product.imageFallbacks[product.images[0]], `${EDGE}/p1/conversions/Embleme_Joie_30810_Packshot_Web_LR-thumb-two-thirds.jpg`)
  // One colour per code, named as on the page.
  assert.deepEqual(product.colors.map((c) => c.name), ['White Gold 30810', 'Black Gold 30811'])
  assert.equal(product.colors[1].image, `${EDGE}/p3/Embleme_Joie_30811_Packshot_Web_LR.jpg`)
  assert.equal(product.swatchGuessed, false)
  assert.deepEqual(product.categories, ['Wallpaper'])
})

const shardsSwatches = [
  ['c8ea7538', '42500', 'Petrol'], ['6a0114f2', '42501', 'Camel'], ['46844cae', '42502', 'Clay'],
  ['c37d0e8d', '42503', 'Hot Chocolate'], ['94f87eea', '42504', 'Fern'], ['54b18712', '42505', 'Sand Drift'],
]
const shardsPage = `<!doctype html><html><head><title>Shards — Arte</title>
<meta name="description" content="Shards features a composition of fragments. It draws its inspirationfrom plasterwork, which gives the pattern a traditional character. Theun..."></head>
<body><main><nav><a href="/en/collections/sculptura">Sculptura</a></nav>
<img src="${EDGE}/r1/conversions/Sculptura_Shards_42500_Roomshot_Web_LR-medium-two-thirds.jpg" alt="Sculptura_Shards_42500_Roomshot_Web_LR">
<img src="${EDGE}/r2/conversions/Sculptura_Shards_42505_Roomshot_Web_LR-medium-two-thirds.jpg" alt="Sculptura_Shards_42505_Roomshot_Web_LR">
<h1>Shards</h1>
<p>Shards features a composition of fragments. It draws its inspiration from plasterwork, which gives the pattern a traditional character. The uneven nature of the wallcovering and incidence of light create extra relief.</p>
<img src="${EDGE}/m1/conversions/Sculptura_Shards_42500_Mood_Web_LR-hero.jpg" alt="Sculptura_Shards_42500_Mood_Web_LR">
<div><img src="${EDGE}/c8ea7538/conversions/Sculptura_Shards_42500_Flatshot_Print_HR-thumb-two-thirds.jpg" alt="Vertical"><p>Petrol</p><p>42500</p></div>
<h2>All available colours</h2><ul>
${shardsSwatches.map(([id, code, colour]) => `<li><button><img src="${EDGE}/${id}/conversions/Sculptura_Shards_${code}_Flatshot_Print_HR-thumb-square.jpg" alt="fallback image"><span>${colour}</span><span>${code}</span></button></li>`).join('\n')}
</ul>
<h2>Other patterns in this collection</h2>
<a href="/en/collections/sculptura/piante"><img src="${EDGE}/o1/conversions/Sculptura_Piante_42520_Roomshot_Web_LR-thumb.jpg"><img src="${EDGE}/o2/conversions/Sculptura_Piante_42520_Flatshot_Web_LR-thumb.jpg">Piante</a>
<a href="/en/collections/sculptura/oblong"><img src="${EDGE}/o3/conversions/Sculptura_Oblong_42543_Flatshot_Print_HR-thumb.jpg">Oblong</a>
<a href="/en/collections/sculptura/rovine"><img src="${EDGE}/o4/conversions/Sculptura_Rovine_42562_Flatshot_Web_LR-thumb.jpg">Rovine</a>
<table><tr><td>Composition</td><td>Vinyl wallpaper on paper backing</td></tr>
<tr><td>Dimensions</td><td>Rolls of 10.05 m x 0.70 m = 7 m² (11 yds x 27.56" = 75 sq. ft.)</td></tr>
<tr><td>Pattern repeat</td><td>Drop match 90/45 cm (35.43"/17.72")</td></tr></table>
</main></body></html>`

test('Arte Flatshot colours (Sculptura): every colour saved, roll size split', () => {
  const product = extractProduct(shardsPage, 'https://www.arte-international.com/en/collections/sculptura/shards/42500', BRANDS.arte)
  assert.equal(product.name, 'Shards')
  assert.equal(product.reference, '42500')
  assert.deepEqual(product.images, [`${EDGE}/c8ea7538/Sculptura_Shards_42500_Flatshot_Print_HR.jpg`])
  assert.deepEqual(product.colors.map((c) => c.name), shardsSwatches.map(([, code, colour]) => `${colour} ${code}`))
  assert.equal(product.colors[1].image, `${EDGE}/6a0114f2/Sculptura_Shards_42501_Flatshot_Print_HR.jpg`)
  assert.equal(product.swatchGuessed, false)
  assert.equal(product.specs.Width, '70 cm')
  assert.equal(product.specs.Height, '10.05 m')
  assert.match(product.description, /inspiration from plasterwork.*extra relief\.$/)
})

test('roll sizes split into width and length', () => {
  assert.deepEqual(splitRollSize({ Height: 'Rolls of 10.05 m x 0.70 m = 7 m²' }), { Height: '10.05 m', Width: '70 cm' })
  assert.deepEqual(splitRollSize({ Height: '53 cm x 10,05 m' }), { Height: '10.05 m', Width: '53 cm' })
  assert.deepEqual(splitRollSize({ Width: '140 cm', Height: '300 x 140 cm' }), { Width: '140 cm', Height: '3 m' })
  assert.deepEqual(splitRollSize({ Width: '140 cm' }), { Width: '140 cm' })
})

test('Casamance product page: specs in label and value spans, wallpaper from the page', () => {
  const html = `<html><body><header><img src="https://www.casamance.com/media/Image_menu_tissu_1.png"></header><main>
  <h1>DATTARA</h1><p>Wallpaper CASAMANCE</p>
  <img src="https://www.casamance.com/media/catalog/product/cache/9b9d/2/1/218726.jpg">
  <ul><li><p><span>Collection</span> <a href="#">RACINES</a></p></li><li><p><span>Reference</span> <span>78180100</span></p></li>
  <li><p><span>Width of one roll</span> <span>70 cm / 28 inches</span></p></li><li><p><span>Length</span> <span>Sold by roll of 10.05 m / 11 yards</span></p></li>
  <li><p><span>Match</span> <span>Straight match</span></p></li><li><p><span>Weight in g/m²</span> <span>400</span></p></li></ul>
  <img src="https://www.casamance.com/media/archi_1_largeur/218895.jpg"></main></body></html>`
  const product = extractProduct(html, 'https://www.casamance.com/en/catalog/product/view/id/54455/s/dattara-78180100/', BRANDS.casamance)
  assert.equal(product.reference, '78180100')
  assert.equal(product.collection, 'RACINES')
  assert.equal(product.specs.Width, '70 cm / 28 inches')
  assert.equal(product.specs.Match, 'Straight match')
  assert.equal(product.specs.Weight, '400')
  assert.deepEqual(product.images, ['https://www.casamance.com/media/catalog/product/cache/9b9d/2/1/218726.jpg'])
  assert.equal(product.swatchGuessed, false)
  assert.deepEqual(product.categories, ['Wallpaper'])
})

test('Casamance: a collection name is found on its collection list', async () => {
  const C = 'https://www.casamance.com'
  pages[`${C}/en/collections`] = { body: `<a href="${C}/en/collections/single/view/id/5613/benang">BENANG</a><a href="${C}/en/collections/single/view/id/5604/racines">RACINES</a>` }
  pages[`${C}/en/collections?p=2`] = { body: `<a href="${C}/en/collections/single/view/id/5613/benang">BENANG</a>` }
  pages[`${C}/en/collections/single/view/id/5604/racines`] = { body: `<a href="${C}/en/catalog/product/view/id/54551/s/casamance-papier-peint-dattara/">Dattara</a><a href="${C}/en/catalog/category/view/s/beige/id/364/">Beige</a>` }
  const result = await ADAPTERS.html.collection(BRANDS.casamance, 'Racines')
  assert.deepEqual(result.products.map((p) => p.url), [`${C}/en/catalog/product/view/id/54551/s/casamance-papier-peint-dattara/`])
  await assert.rejects(ADAPTERS.html.collection(BRANDS.casamance, 'Cap Ferrat'), /current collection list/)
})

test('a product page that is gone says so plainly', async () => {
  await assert.rejects(ADAPTERS.html.product(BRANDS.casamance, 'https://www.casamance.com/en/catalog/product/view/id/5204/s/vogue-38320675/'), (error) => error.status === 404 && /no longer exists/.test(error.message))
})

test("Casamance: only the product's own main picture, never room shots or other designs", async () => {
  const C = 'https://www.casamance.com'
  const M = `${C}/media/mf_webp/jpg/media/catalog/product/cache/9b9d0ea42df03bf13ce948e5de1d3634/2/0`
  pages[`${C}/en/catalog/product/view/id/52895/s/machino-92840210/`] = { body: `<html><head>
  <meta property="og:image" content="${C}/media/catalog/product/cache/9b9d/2/0/205824.jpg"></head><body><main>
  <h1>MACHINO</h1><p>Fabrics CASAMANCE</p>
  <ul><li><p><span>Collection</span> <a href="#">MADÈRE</a></p></li><li><p><span>Reference</span> <span>92840210</span></p></li>
  <li><p><span>Composition</span> <span>61 % pp ; 39 % pc - solution dyed</span></p></li><li><p><span>Useful width</span> <span>138 cm / 54 Inches</span></p></li></ul>
  <p>Downloads</p><a href="${C}/media/archi_1_largeur/208556.jpg">One width thumbnail</a><a href="${C}/media/documents/rapport-92840178-jpg_T1.jpg">Report</a>
  <div><h2>Discover in the same collection</h2>
  <a href="${C}/en/catalog/product/view/id/1/s/other/"><img src="${C}/media/catalog/product/cache/9b9d/2/0/111111.jpg"></a>
  <a href="${C}/en/catalog/product/view/id/2/s/stripe/"><img src="${C}/media/catalog/product/cache/9b9d/2/0/222222.jpg"></a></div>
  </main></body></html>` }
  pages[`${C}/en/swatches/ajax/media/?product_id=52895`] = { type: 'application/json', body: JSON.stringify({
    large: `${M}/205825.webp`, isMain: true,
    gallery: { a: { large: `${M}/205825.webp`, isMain: true }, b: { large: `${M}/205495.webp`, isMain: false } },
  }) }
  const product = await ADAPTERS.html.product(BRANDS.casamance, `${C}/en/catalog/product/view/id/52895/s/machino-92840210/`)
  assert.deepEqual(product.images, [`${M}/205825.webp`])
  assert.equal(product.swatchGuessed, false)
  assert.equal(product.reference, '92840210')
  assert.equal(product.specs.Width, '138 cm / 54 Inches')
  assert.equal(product.specs.Material, '61 % pp ; 39 % pc - solution dyed')
})

test("every brand: other products' sections, download links and duplicate copies are left out", () => {
  const html = `<html><body><main><h1>Velvet One</h1>
  <a href="https://www.texamhome.com/big/vo-01.jpg"><img src="https://www.texamhome.com/media/vo-01.jpg"></a>
  <img src="https://www.texamhome.com/media/cache/0123456789abcdef0123/vo-01.jpg">
  <a href="https://www.texamhome.com/downloads/vo-room.jpg">Room photo</a>
  <section><h3>You may also like</h3><img src="https://www.texamhome.com/media/other-02.jpg"></section></main></body></html>`
  const product = extractProduct(html, 'https://www.texamhome.com/en/velvet-one', { ...BRANDS.texam, swatchPattern: /\/media\/|\/big\//i })
  assert.ok(!product.images.some((u) => /other-02|vo-room/.test(u)), product.images.join(' '))
  assert.equal(product.images.filter((u) => /vo-01/.test(u) && /\/media\//.test(u)).length, 1)
})

test('colour names next to their codes', () => {
  assert.equal(colourNameForCode(['Onyx', '42560', 'Denim Blue 42561'], '42560'), 'Onyx')
  assert.equal(colourNameForCode(['Onyx', '42560', 'Denim Blue 42561'], '42561'), 'Denim Blue')
  assert.equal(colourNameForCode(['Joie – Toffee – 42562'], '42562'), 'Toffee')
  assert.equal(colourNameForCode(['nothing here'], '42563'), '')
})

test('JSON-LD product data is used first', () => {
  const html = `<html><head><script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebPage"},{"@type":"Product","name":"Columbus","sku":"TD029","description":"A &amp; B velvet","image":["https://cdn.rubelli.com/ATD029_129/TD029_129.840x840c.jpg"]}]}</script></head><body><h1>Other</h1><dl><dt>Width</dt><dd>135 cm</dd><dt>Martindale</dt><dd>2000</dd></dl></body></html>`
  const product = extractProduct(html, 'https://www.rubelli.com/en/columbus-td029', BRANDS.rubelli)
  assert.equal(product.name, 'Columbus')
  assert.equal(product.reference, 'TD029')
  assert.equal(product.description, 'A & B velvet')
  assert.equal(product.specs.Width, '135 cm')
  assert.equal(product.specs.Martindale, undefined) // the site hides Martindale
  assert.equal(product.images[0], 'https://cdn.rubelli.com/ATD029_129/TD029_129.840x840c.jpg')
})

test('Degrape-style colour pages become one fabric with colours', () => {
  const html = `<html><body><h1>NAPOLI 1500-01</h1><p>En: 292CM</p><p>Ağırlık: 360GR/MT</p>
  <a href="/napoli-1500-01"><img src="https://cdn.kommerz.io/a/1.webp" alt="01"></a>
  <a href="/napoli-1500-02"><img src="https://cdn.kommerz.io/a/2.webp" alt="02"></a>
  <a href="/roma-200-01"><img src="https://cdn.kommerz.io/b/1.webp" alt="other"></a></body></html>`
  const product = extractProduct(html, 'https://www.degrape.com/napoli-1500-01', BRANDS.degrape)
  assert.equal(product.specs.Width, '292CM')
  assert.equal(product.specs.Weight, '360GR/MT')
  assert.deepEqual(product.colors.map((c) => c.name), ['01', '02'])
})

test('collection links follow the brand pattern and stay on the brand site', () => {
  const html = `<a href="/en/collections/embleme/joie">Joie</a><a href="/en/collections/embleme/joie">dup</a>
  <a href="/en/collections/other/x">X</a><a href="https://evil.com/en/collections/embleme/bad">bad</a>`
  const links = collectLinks(parse(html), 'https://www.arte-international.com/en/collections/embleme', BRANDS.arte, productPattern(BRANDS.arte, 'embleme'))
  assert.deepEqual(links.map((l) => l.url), ['https://www.arte-international.com/en/collections/embleme/joie'])
})

test('a robots.txt redirect is not followed', async () => {
  pages['https://www.texamhome.com/robots.txt'] = { redirect: 'https://elsewhere.example.com/robots.txt' }
  pages['https://elsewhere.example.com/robots.txt'] = { body: 'User-agent: *\nDisallow: /', type: 'text/plain' }
  pages['https://www.texamhome.com/en/lo100'] = { body: '<h1>LO100</h1>' }
  const page = await safeFetch('https://www.texamhome.com/en/lo100', { allowedHosts: BRANDS.texam.hosts })
  assert.match(page.text, /LO100/)
})

test('safeFetch refuses redirects to another site and pages robots.txt blocks', async () => {
  pages['https://www.lizzo.net/robots.txt'] = { body: 'User-agent: *\nDisallow: /wp-json/\n', type: 'text/plain' }
  pages['https://www.lizzo.net/go'] = { redirect: 'https://evil.example.com/' }
  await assert.rejects(safeFetch('https://www.lizzo.net/go', { allowedHosts: BRANDS.lizzo.hosts }), /isn't one of this brand's sites/)
  await assert.rejects(safeFetch('https://www.lizzo.net/wp-json/x', { allowedHosts: BRANDS.lizzo.hosts }), /robots\.txt/)
  await assert.rejects(safeFetch('http://169.254.169.254/latest', { allowedHosts: BRANDS.lizzo.hosts }), /isn't one of this brand's sites/)
})

test('collection by name tries the brand URL templates', async () => {
  pages['https://www.lizzo.net/en/collections/echo/'] = { body: '<a href="/articulo/elaris/01/SKU-205079">Elaris 01</a><a href="/articulo/elaris/02/SKU-205080">Elaris 02</a><a href="/articulo/nova/01/SKU-1">Nova</a>' }
  const result = await ADAPTERS.html.collection(BRANDS.lizzo, 'Echo')
  assert.deepEqual(result.products.map((p) => p.url), [
    'https://www.lizzo.net/articulo/elaris/01/SKU-205079',
    'https://www.lizzo.net/articulo/nova/01/SKU-1',
  ])
})

test('Marburg: collection through the WooCommerce Store API', async () => {
  const base = 'https://marburg.com/wp-json/wc/store/v1'
  pages[`${base}/products/attributes?lang=en`] = { type: 'application/json', body: JSON.stringify([{ id: 7, name: 'Collection', taxonomy: 'pa_kollektion_en' }]) }
  pages[`${base}/products/attributes/7/terms?lang=en&per_page=100&page=1`] = { type: 'application/json', body: JSON.stringify([{ id: 42, name: 'Boho', slug: 'boho' }]) }
  pages[`${base}/products?lang=en&per_page=100&page=1&attributes%5B0%5D%5Battribute%5D=pa_kollektion_en&attributes%5B0%5D%5Bterm_id%5D=42`] = {
    type: 'application/json',
    body: JSON.stringify([{ id: 1, name: 'Marburger Wand', permalink: 'https://marburg.com/en/search/3002-marburger-wand/' }]),
  }
  const list = await ADAPTERS.wcStore.collection(BRANDS.marburg, 'Boho')
  assert.equal(list.products[0].url, 'https://marburg.com/en/search/3002-marburger-wand/')

  pages[`${base}/products?lang=en&slug=3002-marburger-wand`] = {
    type: 'application/json',
    body: JSON.stringify([{
      id: 1, name: 'Marburger Wand', sku: '3002', permalink: 'https://marburg.com/en/search/3002-marburger-wand/',
      description: '<p>Width: 0.53 m</p><p>Length: 10.05 m</p>',
      images: [{ src: 'https://pub-x.r2.dev/3002_002_imageroom.jpg' }, { src: 'https://pub-x.r2.dev/3002_001_scan.jpg' }],
      attributes: [{ name: 'Collection', terms: [{ name: 'Boho' }] }, { name: 'Material', terms: [{ name: 'Non-woven' }] }],
    }]),
  }
  const product = await ADAPTERS.wcStore.product(BRANDS.marburg, list.products[0].url, 'Boho')
  assert.equal(product.reference, '3002')
  assert.equal(product.collection, 'Boho')
  assert.equal(product.specs.Width, '0.53 m')
  assert.equal(product.specs.Height, '10.05 m')
  assert.equal(product.specs.Material, 'Non-woven')
  assert.match(product.images[0], /_scan/)
})

test('Roberto Cavalli picture list: one product per code', async () => {
  pages['https://robertocavalli.emilianaparati.com/collezione.asp?ID=186'] = { body: '<h1>Collection N°9</h1><a href="/parati/rc21001.jpg"><img src="/parati/rc21001_p.jpg"></a><a href="/parati/1rc21002.jpg">x</a>' }
  const result = await ADAPTERS.imageList.collection(BRANDS.robertocavalli, 'https://robertocavalli.emilianaparati.com/collezione.asp?ID=186')
  assert.deepEqual(result.products.map((p) => p.name), ['RC21001', 'RC21002'])
  const product = await ADAPTERS.imageList.product(BRANDS.robertocavalli, result.products[0].url, 'Collection N°9')
  assert.equal(product.reference, 'RC21001')
  assert.equal(product.swatch, 'https://robertocavalli.emilianaparati.com/parati/rc21001.jpg')
})

test('only admins get in', async () => {
  const fake = (body, ok = true) => async () => ({ ok, json: async () => body })
  await assert.rejects(requireAdmin('', fake({})), /Sign in/)
  await assert.rejects(requireAdmin('Bearer x', fake({}, false)), /expired/)
  await assert.rejects(requireAdmin('Bearer x', fake({ app_metadata: { role: 'viewer' } })), /not allowed/)
  const user = await requireAdmin('Bearer x', fake({ id: 'u1', app_metadata: { role: 'admin' } }))
  assert.equal(user.id, 'u1')
})

test('image proxy only serves images from the brand\'s hosts', async () => {
  pages['https://pub-x.r2.dev/a.jpg'] = { body: 'jpegbytes', type: 'image/jpeg' }
  pages['https://pub-x.r2.dev/page'] = { body: '<html>', type: 'text/html' }
  pages['https://pub-x.r2.dev/x.svg'] = { body: '<svg onload="alert(1)"/>', type: 'image/svg+xml' }
  const ok = await handleImport({ action: 'image', brand: 'marburg', url: 'https://pub-x.r2.dev/a.jpg' })
  assert.equal(ok.type, 'image/jpeg')
  await assert.rejects(handleImport({ action: 'image', brand: 'marburg', url: 'https://pub-x.r2.dev/page' }), /not an image/)
  await assert.rejects(handleImport({ action: 'image', brand: 'marburg', url: 'https://pub-x.r2.dev/x.svg' }), /not an image/)
  await assert.rejects(handleImport({ action: 'image', brand: 'marburg', url: 'https://cdn.kommerz.io/a.jpg' }), /isn't one of this brand's sites/)
  await assert.rejects(handleImport({ action: 'product', brand: 'nope', url: 'x' }), /Unknown brand/)
})

test('only clear swatch pictures are kept, room shots are left out', () => {
  const marburg = pickSwatchImages([
    'https://pub-x.r2.dev/3002_002_imageroom.jpg',
    'https://pub-x.r2.dev/3002_001_scan.jpg',
  ], BRANDS.marburg)
  assert.deepEqual(marburg, { swatches: ['https://pub-x.r2.dev/3002_001_scan.jpg'], guessed: false })

  const zoffany = pickSwatchImages([
    'https://www.zoffany.design/static/media/catalog/product/z/o/zof001.jpg',
    'https://www.zoffany.design/static/media/catalog/product/z/o/zof001_drape.jpg',
  ], BRANDS.zoffany)
  assert.equal(zoffany.swatches.length, 1)

  // No brand pattern: the first picture that isn't a room shot, flagged as a guess.
  const degrape = pickSwatchImages([
    'https://cdn.kommerz.io/a/napoli-ambiance.webp',
    'https://cdn.kommerz.io/a/napoli-1500-01.webp',
  ], BRANDS.degrape)
  assert.deepEqual(degrape, { swatches: ['https://cdn.kommerz.io/a/napoli-1500-01.webp'], guessed: true })
})

test('product pages drop room shots from the gallery', () => {
  const html = `<html><body><h1>Benang</h1>
  <img src="https://www.casamance.com/media/collections/resized/x600/benang-ambiance.jpg">
  <img src="https://www.casamance.com/media/collections/resized/x600/benang-zoom.jpg"></body></html>`
  const product = extractProduct(html, 'https://www.casamance.com/en/catalog/product/view/id/54660/s/benang-81230243/', BRANDS.casamance)
  assert.deepEqual(product.images, ['https://www.casamance.com/media/collections/resized/x600/benang-zoom.jpg'])
  assert.equal(product.swatchGuessed, false)
})

test('Casamance: every colourway becomes its own colour, with its own picture and reference', async () => {
  const C = 'https://www.casamance.com'
  const W = `${C}/media/mf_webp/jpg/media/catalog/product/cache`
  const pic = (n) => [{ thumb: `${W}/9b9d/2/0/${n}.webp`, img: `${W}/ac7c/2/0/${n}.webp`, full: `${W}/dae6/2/0/${n}.webp`, isMain: true, type: 'image' }]
  const init = { '[data-role=swatch-options]': { SwatchRendererProduct: {
    jsonConfig: {
      attributes: { 93: { id: '93', code: 'color', label: 'Color', options: [
        { id: '41649', label: 'TURQUOISE', products: ['52809'] },
        { id: '41648', label: 'TERRACOTTA FONCÉ', products: ['52808'] },
        { id: '41647', label: 'OCRE', products: ['52807'] },
      ] } },
      productId: '53515',
      images: { 52809: pic(205819), 52808: pic(205821), 52807: pic(205820) },
      color_to_color_main: { 41649: '05', 41648: '07', 41647: '03' },
      products_datas: {
        52809: { sku: '91930327', url: `${C}/en/catalog/product/view/id/52809/s/ilha-91930327/` },
        52808: { sku: '91930258', url: `${C}/en/catalog/product/view/id/52808/s/ilha-91930258/` },
        52807: { sku: '91930144', url: `${C}/en/catalog/product/view/id/52807/s/ilha-91930144/` },
      },
    },
    jsonSwatchConfig: { 93: { 41647: { type: 2, value: `${C}/media/catalog/product/cache/c8ff/2/0/205820.jpg`, label: 'OCRE' } } },
  } } }
  pages[`${C}/en/catalog/product/view/id/53515/`] = { body: `<html><body><main><h1>ILHA</h1>
  <ul><li><p><span>Collection</span> <a href="#">MADÈRE</a></p></li><li><p><span>Reference</span> <span>91930144</span></p></li></ul>
  <div class="swatch-opt" data-role="swatch-options"><ul role="listbox"><li><img alt="placeholder" src="${C}/static/placeholder.jpg"></li></ul></div>
  <script type="text/x-magento-init">${JSON.stringify(init)}</script>
  <script type="text/x-magento-init">{"*":{"Magento_Ui/js/core/app":{"jsonConfig":"not this one"}}}</script>
  </main></body></html>` }
  pages[`${C}/en/swatches/ajax/media/?product_id=53515`] = { type: 'application/json', body: JSON.stringify({ large: `${W}/dae6/2/0/205820.webp`, isMain: true }) }
  const product = await ADAPTERS.html.product(BRANDS.casamance, `${C}/en/catalog/product/view/id/53515/`)
  assert.deepEqual(product.colors, [
    { name: 'Ocre 91930144', image: `${W}/dae6/2/0/205820.webp` },
    { name: 'Turquoise 91930327', image: `${W}/dae6/2/0/205819.webp` },
    { name: 'Terracotta Foncé 91930258', image: `${W}/dae6/2/0/205821.webp` },
  ])
  assert.equal(product.reference, '91930144')
  assert.deepEqual(product.images, [`${W}/dae6/2/0/205820.webp`])
})

test('a colour picker that points at another site is ignored', () => {
  const init = { x: { jsonConfig: { attributes: { 93: { id: '93', code: 'color', options: [{ id: '1', label: 'RED', products: ['9'] }] } }, images: { 9: [{ full: 'https://evil.example/red.jpg', isMain: true }] } } } }
  const html = `<html><body><h1>Odd</h1><script type="text/x-magento-init">${JSON.stringify(init)}</script></body></html>`
  const product = extractProduct(html, 'https://www.casamance.com/en/catalog/product/view/id/9/', BRANDS.casamance)
  assert.deepEqual(product.colors, [])
})

test('Zoffany and Harlequin: each colourway swatch becomes a colour named by its reference', () => {
  const Z = 'https://www.zoffany.design/static/media/catalog/product/Z/G'
  const sw = (code, selected) => `<swatch role="button" aria-selected="${selected}" aria-label="1"><div class="b-a _outer${selected ? ' is-selected' : ''}"><div><img dfsrcset="24w, 48w" srcset="/tco-images/unsafe/24x24/filters:format(webp)/${Z}/${code}.jpg 24w, /tco-images/unsafe/48x48/filters:format(webp)/${Z}/${code}.jpg 48w" style="background-image: url(/tco-images/unsafe/30x30/filters:upscale()/${Z}/${code}.jpg);"></div></div></swatch>`
  const html = `<html><head><meta property="og:image" content="${Z}/ZGRD85001_554c.jpg"></head><body><main>
  <h1>Brocatello Fabric</h1><p>SKU: ZGRD85001</p>
  <h6><span class="sr-only">Colour Variant:&nbsp;</span><span class="col-1 p1"> Red </span></h6>
  <div class="flex flex-wrap _colourway-swatches m-t-3">${sw('ZGRD85001_554c', true)}${sw('ZGRD85004_9eca', false)}${sw('ZGRD85003_11aa', false)}</div>
  </main></body></html>`
  const product = extractProduct(html, 'https://www.zoffany.design/fabric/brocatello-red-zof0001-01', BRANDS.zoffany)
  assert.deepEqual(product.colors, [
    { name: 'Red ZGRD85001', image: `${Z}/ZGRD85001_554c.jpg` },
    { name: 'ZGRD85004', image: `${Z}/ZGRD85004_9eca.jpg` },
    { name: 'ZGRD85003', image: `${Z}/ZGRD85003_11aa.jpg` },
  ])
  assert.equal(product.images.length, 1)
})

test('Rubelli: each variant becomes a colour with its name, code and full flat picture', () => {
  const R = 'https://cdn.rubelli.com'
  const v = (id, name, code) => [id, { base_image: `${R}/ATD029_${code}/TD029_${code}.840x840c.jpg`, base_image_zoom: `${R}/ATD029_${code}/TD029_${code}.jpg`, variant_name: name, variant_code: code, fws_image: `${R}/ATD029_${code}/TD029_${code}_fws.840.jpg` }]
  const init = { '[data-role=ec-rubelli-swatch-option-14528]': { rubelliSwatchRenderer: { jsonConfig: {
    productId: '14528', patron_code: 'TD029', variants: Object.fromEntries([v('14521', 'Perla', '129'), v('14522', 'Tortora', '130')]),
  } } } }
  const html = `<html><head><meta property="og:image" content="${R}/ATD029_129/TD029_129.840x840c.jpg"></head><body><h1>Columbus</h1>
  <script type="text/x-magento-init">${JSON.stringify(init)}</script></body></html>`
  const product = extractProduct(html, 'https://www.rubelli.com/en/columbus-td029', BRANDS.rubelli)
  assert.deepEqual(product.colors, [
    { name: 'Perla TD029-129', image: `${R}/ATD029_129/TD029_129.jpg` },
    { name: 'Tortora TD029-130', image: `${R}/ATD029_130/TD029_130.jpg` },
  ])
})

const JV_IMG = 'https://content.disignum.it/jvtradenet/images'
const jvPage = (title, codes, unity) => `<html><head><meta property="og:title" content="SIRPI - >"></head><body>
  <div class="gallery-cover" style="background-image: url('${JV_IMG}/PH_${codes[0]}.jpg')"><h1></h1></div>
  <a href="${JV_IMG}/PH_${codes[0]}.jpg"><img src="${JV_IMG}/PH_${codes[0]}.jpg"></a>
  <h1>${title}</h1>
  <h2>Colors available</h2>
  <a href="${JV_IMG}/SCAN_${codes[0]}.jpg"><img src="${JV_IMG}/SCAN_${codes[0]}.jpg" alt="${codes[0]}"></a>
  ${codes.slice(1).map((c, i) => `<a href="/en/dettaglio-parato/A/B/${100 + i}/?#color"><img src="${JV_IMG}/SCAN_${c}.jpg" alt="${c}"><h2>${c}</h2></a>`).join('')}
  <h2>Specifications</h2>
  <div><h5>Width</h5><h5>0,53 m</h5></div>
  <div><h5>Unity</h5><h5>${unity}</h5></div>
  </body></html>`

test('Jannelli&Volpi: real design name, colour swatches only, no room shots', () => {
  const product = extractProduct(jvPage('MADEIRA', ['7940', '7941', '7942'], 'Roll'), 'https://jannellievolpi.it/en/dettaglio-parato/A/B/1/', BRANDS.jannellivolpi)
  assert.equal(product.name, 'MADEIRA')
  assert.deepEqual(product.colors.map((c) => c.name), ['7940', '7941', '7942'])
  assert.deepEqual(product.images, [`${JV_IMG}/SCAN_7940.jpg`])
})

test('Jannelli&Volpi murals: the sheets of one panel are not colours', () => {
  const codes = ['40010', '40011', '40012', '40013', '40014', '40015', '40016']
  const product = extractProduct(jvPage('MATIRA_WHITE', codes, 'Panel - cm 408 L x 300 H'), 'https://jannellievolpi.it/en/dettaglio-parato/A/B/1/', BRANDS.jannellivolpi)
  assert.equal(product.name, 'MATIRA WHITE')
  assert.deepEqual(product.colors, [{ name: 'White 40010', image: `${JV_IMG}/SCAN_40010.jpg` }])
  assert.deepEqual(product.images, [`${JV_IMG}/SCAN_40010.jpg`])
})

test('Jannelli&Volpi: a design with one colour still gets that colour', () => {
  const product = extractProduct(jvPage('GEA', ['7670'], 'Roll'), 'https://jannellievolpi.it/en/dettaglio-parato/A/B/1/', BRANDS.jannellivolpi)
  assert.deepEqual(product.colors, [{ name: '7670', image: `${JV_IMG}/SCAN_7670.jpg` }])
})

test('Jannelli&Volpi: a collection name finds its designs', async () => {
  const tile = (path, name, coll) => `<div><a class="link-collezione text-start" href="/en/dettaglio-disegno/${path}/"><img src="${JV_IMG}/PHS_1.jpg"><div class="fw-bold py-3">${name} -
    <span class="fw-normal"> ${coll}</span></div></a></div>`
  pages['https://jannellievolpi.it/en/ajax/ricerca_collezioni/'] = {
    type: 'application/json',
    body: JSON.stringify({ html: tile('C1/D1', 'UNITO CROMIE', 'JV 102 CROMIE') + tile('C1/D2', 'ESTASI', 'JV 102 CROMIE') + tile('C2/D3', 'ALBA', 'JV 103 PRIMAVERA'), filtri_trovati: [] }),
  }
  pages['https://jannellievolpi.it/en/ajax/ricerca_collezioni_f/'] = { type: 'application/json', body: JSON.stringify({ html: tile('C9/D9', 'LIN', 'JV FABRICS GRANDE CORNICHE') }) }
  for (const query of ['Cromie', 'JV 102 Cromie', 'jv 102 cromie']) {
    const result = await ADAPTERS.html.collection(BRANDS.jannellivolpi, query)
    assert.deepEqual(result.products.map((p) => [p.name, p.collection]), [['UNITO CROMIE', 'JV 102 CROMIE'], ['ESTASI', 'JV 102 CROMIE']])
  }
  const fabrics = await ADAPTERS.html.collection(BRANDS.jannellivolpi, 'Grande Corniche')
  assert.equal(fabrics.products.length, 1)
  await assert.rejects(ADAPTERS.html.collection(BRANDS.jannellivolpi, 'Nothing Here'), /No Jannelli&Volpi collection/)
})

test('Jannelli&Volpi murals: one design per mural, its colourways as colours', async () => {
  const tile = (path, name) => `<div><a class="link-collezione" href="/en/dettaglio-disegno/${path}/"><div class="fw-bold">${name} -
    <span class="fw-normal"> JV 201 MURALS DECOR</span></div></a></div>`
  pages['https://jannellievolpi.it/en/ajax/ricerca_collezioni/'] = {
    type: 'application/json',
    body: JSON.stringify({ html: tile('M/W', 'MATIRA_WHITE') + tile('M/G', 'MATIRA_GREEN') + tile('M/P', 'PACHA_BEIGE') + tile('X/Y', 'OTHER_RED').replace('JV 201', 'JV 202') }),
  }
  pages['https://jannellievolpi.it/en/ajax/ricerca_collezioni_f/'] = { type: 'application/json', body: JSON.stringify({ html: '' }) }
  const list = await ADAPTERS.html.collection(BRANDS.jannellivolpi, 'JV 201 Murals Decor')
  assert.deepEqual(list.products.map((p) => p.name), ['MATIRA', 'PACHA'])

  const panel = 'Panel - cm 408 L x 300 H'
  pages['https://jannellievolpi.it/en/dettaglio-disegno/M/W/'] = { redirect: 'https://jannellievolpi.it/en/dettaglio-parato/M/W/1/' }
  pages['https://jannellievolpi.it/en/dettaglio-parato/M/W/1/'] = { body: jvPage('MATIRA_WHITE', ['40010', '40011', '40012'], panel) }
  pages['https://jannellievolpi.it/en/dettaglio-disegno/M/G/'] = { redirect: 'https://jannellievolpi.it/en/dettaglio-parato/M/G/2/' }
  pages['https://jannellievolpi.it/en/dettaglio-parato/M/G/2/'] = { body: jvPage('MATIRA_GREEN', ['40020', '40021', '40022'], panel) }
  const product = await ADAPTERS.html.product(BRANDS.jannellivolpi, 'https://jannellievolpi.it/en/dettaglio-disegno/M/W/')
  assert.equal(product.name, 'MATIRA')
  assert.deepEqual(product.colors, [
    { name: 'White 40010', image: `${JV_IMG}/SCAN_40010.jpg` },
    { name: 'Green 40020', image: `${JV_IMG}/SCAN_40020.jpg` },
  ])
  assert.equal(product.isPanel, undefined)
})

test('Marburg: one design per name, each article a colour, sample cards left out', async () => {
  const base = 'https://marburg.com/wp-json/wc/store/v1'
  const R = 'https://pub-x.r2.dev'
  const article = (id, code) => ({ id, name: `${code} &#8211; Cashmere`, sku: `EN-${code}`, permalink: `https://marburg.com/en/search/${code}-cashmere/`,
    images: [{ src: `${R}/${code}_001_scan.jpg` }, { src: `${R}/${code}_001_imageroom.jpg` }], attributes: [] })
  const sample = { id: 9, name: '36598 &#8211; Cashmere BB Sample', sku: 'S', permalink: 'https://marburg.com/en/search/36598-cashmere-bb-sample/', images: [] }
  pages[`${base}/products/attributes?lang=en`] = { type: 'application/json', body: JSON.stringify([{ id: 7, name: 'Collection', taxonomy: 'pa_kollektion_en' }]) }
  pages[`${base}/products/attributes/7/terms?lang=en&per_page=100&page=1`] = { type: 'application/json', body: JSON.stringify([{ id: 42, name: 'Bombay', slug: 'bombay' }]) }
  pages[`${base}/products?lang=en&per_page=100&page=1&attributes%5B0%5D%5Battribute%5D=pa_kollektion_en&attributes%5B0%5D%5Bterm_id%5D=42`] = {
    type: 'application/json', body: JSON.stringify([article(1, '36599'), article(2, '36598'), sample]),
  }
  const list = await ADAPTERS.wcStore.collection(BRANDS.marburg, 'Bombay')
  assert.deepEqual(list.products.map((p) => [p.name, p.collection]), [['Cashmere', 'Bombay']])

  pages[`${base}/products?lang=en&slug=36599-cashmere`] = { type: 'application/json', body: JSON.stringify([article(1, '36599')]) }
  pages[`${base}/products?lang=en&search=Cashmere&per_page=100`] = { type: 'application/json', body: JSON.stringify([article(1, '36599'), article(2, '36598'), sample]) }
  const product = await ADAPTERS.wcStore.product(BRANDS.marburg, list.products[0].url, 'Bombay')
  assert.equal(product.name, 'Cashmere')
  assert.equal(product.reference, '36599')
  assert.deepEqual(product.colors, [{ name: '36598', image: `${R}/36598_001_scan.jpg` }, { name: '36599', image: `${R}/36599_001_scan.jpg` }])
  assert.deepEqual(product.images, [`${R}/36599_001_scan.jpg`])
})

test('Lizzo: one design named without its colour number, colours named by number', () => {
  const html = `<html><body><h1>LOGGIA 01</h1>
  <img src="https://b2b.lizzo.net/img/Collections/LIZZO/TELAS%20JPG/LOGGIA/LOGGIA-01.jpg">
  <a href="/articulo/loggia/02/SKU-206720"><img src="https://b2b.lizzo.net/img/Collections/LIZZO/TELAS%20JPG/LOGGIA/LOGGIA-02.jpg"></a>
  <a href="/articulo/loggia/03/SKU-206721"><img src="https://b2b.lizzo.net/img/Collections/LIZZO/TELAS%20JPG/LOGGIA/LOGGIA-03.jpg"></a>
  </body></html>`
  const product = extractProduct(html, 'https://www.lizzo.net/articulo/loggia/01/SKU-206719', BRANDS.lizzo)
  assert.equal(product.name, 'LOGGIA')
  assert.deepEqual(product.colors.map((c) => c.name), ['01', '02', '03'])
  assert.equal(product.images.length, 1)
})

test('Texam: a pattern page gives one design with its colour codes as colours', () => {
  const html = `<html><body><h1>Aren</h1><p>Width</p><p>: 300 cm / 118.11” (±3%)</p>
  <img src="https://texamhome.com/media/collections/Stone/AMB_ST_33.png">
  <a href="/en/stone/aris-pattern"><img src="https://texamhome.com/media/collections/Stone/Caricamento%20Veloce/AMB_ST603.jpg" alt="Aris"></a>
  <ul><li><a href="/en/stone/st105"><div class="pattern-image"><div style="background-image: url(/media/collections/Stone/Product/ST105.jpeg);"></div></div><div><span>Aren</span><b>ST105</b></div></a></li>
  <li><a href="/en/stone/st104"><div class="pattern-image"><div style="background-image: url(/media/collections/Stone/Product/ST104.jpeg);"></div></div><div><span>Aren</span><b>ST104</b></div></a></li></ul>
  </body></html>`
  const product = extractProduct(html, 'https://texamhome.com/en/stone/aren-pattern', BRANDS.texam)
  assert.equal(product.name, 'Aren')
  assert.deepEqual(product.colors.map((c) => c.name), ['ST105', 'ST104'])
  assert.equal(product.specs.Width.startsWith(':'), false)
  assert.equal(product.swatchGuessed, false)
  assert.deepEqual(product.images, ['https://texamhome.com/media/collections/Stone/Product/ST105.jpeg'])
})

test('Texam: a collection page lists its patterns', async () => {
  pages['https://texamhome.com/robots.txt'] = { body: '' }
  pages['https://texamhome.com/en/stone'] = { body: '<a href="/en/stone/aren-pattern">Aren</a><a href="/en/stone/nox-pattern">Nox</a><a href="/en/loom">Loom</a>' }
  const rows = (await ADAPTERS.html.collection(BRANDS.texam, 'Stone')).products
  assert.deepEqual(rows.map((r) => r.url), ['https://texamhome.com/en/stone/aren-pattern', 'https://texamhome.com/en/stone/nox-pattern'])
})

test('Degrape: colours named by number, the page colour listed once', () => {
  const html = `<html><body><h1>NAPOLİ 1500</h1>
  <img src="https://cdn.kommerz.io/x/Catalogue/Products/2548/images/original/a/napoli-1500-01.webp">
  <a href="/napoli-1500-01"><img src="https://cdn.kommerz.io/x/Catalogue/Products/2548/images/thumbnail/b/napoli-1500-01.webp"></a>
  <a href="/napoli-1500-02" title="NAPOLİ 1500-02"><img src="https://cdn.kommerz.io/x/Catalogue/Products/2549/images/thumbnail/c/napoli-1500-02.webp"></a>
  </body></html>`
  const product = extractProduct(html, 'https://degrape.com/napoli-1500-01', BRANDS.degrape)
  assert.deepEqual(product.colors.map((c) => c.name), ['01', '02'])
  assert.equal(product.name, 'NAPOLİ 1500')
})

test('Agena: one design with its article swatches as colours', () => {
  const html = `<html><body><h1>ACHROME / Art. unito-120</h1>
  <img src="https://www.agenagroup.it/images/articoli/262-unito-120.jpg">
  <img src="https://www.agenagroup.it/images/articoli/262-unito-10.jpg">
  <img src="https://www.agenagroup.it/images/articoli/262-unito-15.jpg">
  </body></html>`
  const product = extractProduct(html, 'https://www.agenagroup.it/tessutiarredamento/tessuto-agena-achromeunito-120-piccoli-disegni-grigi', BRANDS.agena)
  assert.equal(product.name, 'ACHROME')
  assert.equal(product.reference, 'unito-120')
  assert.deepEqual(product.colors.map((c) => c.name), ['unito-120', 'unito-10', 'unito-15'])
  assert.equal(product.images.length, 1)
})

test('Zoffany: one design per code, colours named from the collection page', async () => {
  const img = (k) => `https://www.zoffany.design/static/media/catalog/product/Z/J/${k}_aaaa.jpg`
  const card = (slug, k, colour) => `<a href="/fabric/${slug}" tabindex="0"><div class="_fill"><img srcset="/tco-images/unsafe/414x414/x/${img(k)} 414w"></div></a>
    <a href="/fabric/${slug}" tabindex="0"><span cy-listingproductname="" class="s1 col-1 _title"> Orissa Velvet Fabric </span></a><p class="col-1 p2" style="margin-top: 2px;">${colour}</p>`
  pages['https://www.zoffany.design/robots.txt'] = { body: '' }
  pages['https://www.zoffany.design/fabric/collection/domino-velvets'] = { body: card('orissa-velvet-blue-zof0029-03', 'ZJAI331663', 'Blue') + card('orissa-velvet-mole-zof0029-04', 'ZJAI331664', 'Mole') }
  const listing = await ADAPTERS.html.collection(BRANDS.zoffany, 'Domino Velvets')
  assert.equal(listing.products.length, 1)
  pages['https://www.zoffany.design/fabric/orissa-velvet-blue-zof0029-03'] = { body: `<html><head><script type="application/ld+json">{"@type":"BreadcrumbList","itemListElement":[{"item":{"@id":"https://www.zoffany.design/fabric/collection/domino-velvets","name":"Domino Velvets"}}]}</script></head><body><h1>Orissa Velvet Blue</h1>
    <script type="application/ld+json">{"@type":"Product","name":"Orissa Velvet Blue","sku":"ZOF0029-03","image":["${img('ZJAI331663')}"]}</script><img src="${img('ZJAI331663')}"><div class="_colourway-swatches"><img src="${img('ZJAI331661')}"><img src="${img('ZJAI331662')}"><img src="${img('ZJAI331663')}"><img src="${img('ZJAI331664')}"></div></body></html>` }
  const product = await ADAPTERS.html.product(BRANDS.zoffany, 'https://www.zoffany.design/fabric/orissa-velvet-blue-zof0029-03')
  assert.equal(product.name, 'Orissa Velvet')
  assert.deepEqual(product.colors.map((c) => c.name).sort(), ['Blue', 'Mole', 'ZOF0029-01', 'ZOF0029-02'])
})

test('Fine: one design with its colour numbers as colours', () => {
  const html = `<html><body><h1>Bruno 010</h1>
  <img src="https://www.fine.at/media/produkte/zoom/bruno010.jpg">
  <img src="https://www.fine.at/media/produkte/zoom/bruno010-emotion-1.jpg">
  <a href="/en/collection/bruno/bruno-011.html"><img src="https://www.fine.at/media/produkte/thumbs/bruno011.jpg"></a>
  <a href="/en/collection/bruno/bruno-012.html"><img src="https://www.fine.at/media/produkte/thumbs/bruno012.jpg"></a>
  </body></html>`
  const product = extractProduct(html, 'https://www.fine.at/en/collection/bruno/bruno-010.html', BRANDS.fine)
  assert.equal(product.name, 'Bruno')
  assert.deepEqual(product.colors.map((c) => c.name), ['010', '011', '012'])
  assert.deepEqual(product.images, ['https://www.fine.at/media/produkte/zoom/bruno010.jpg'])
})

test('CO.DE: a design name finds its page in the card list', async () => {
  pages['https://www.codewall.it/robots.txt'] = { body: '' }
  const card = (id, name) => `<a href="/en/dettaglio-disegno/coll1/${id}/" class="hover-link"><img data-src="https://content.disignum.it/jvtradenet/images/PH_${id}.jpg"><div class="nome-disegno">${name}</div><div class="nome-collezione"></div></a>`
  pages['https://www.codewall.it/en/ajax/ricerca_collezioni/'] = { type: 'application/json', body: JSON.stringify({ html: card('A1', 'RIBOT') + card('A2', 'NOTTI D&#x27;ORIENTE') }) }
  const result = await ADAPTERS.html.collection(BRANDS.code, 'Ribot')
  assert.deepEqual(result.products.map((p) => p.name), ['RIBOT'])
})

test('CO.DE: design page gives its name, collection and full-size colours', () => {
  const thumb = (n) => `<a href="/en/dettaglio-parato/c1/d1/10278${n}/"><img src="https://content.disignum.it/jvtradenet/images/THUMB_RR_0000${n}.jpg" alt="0000${n}"><div class="nome-collezione">0000${n}</div></a>`
  const html = `<html><head><title>CODE</title></head><body>
  <div><a href="/en/collezioni/">Wallcoverings</a> <a href="/en/collezioni/?c=c1"><span>FLORA</span></a> <span>RIBOT</span></div>
  <div class="ambientazione"><img data-src="https://content.disignum.it/jvtradenet/images/PH_RR_00001.jpg"></div>
  <h2><span>RIBOT</span></h2><div class="lista-parati">${thumb(1)}${thumb(2)}${thumb(3)}</div></body></html>`
  const product = extractProduct(html, 'https://www.codewall.it/en/dettaglio-disegno/c1/d1/', BRANDS.code)
  assert.equal(product.name, 'RIBOT')
  assert.equal(product.collection, 'FLORA')
  assert.deepEqual(product.colors.map((c) => c.name), ['00001', '00002', '00003'])
  assert.equal(product.colors[0].image, 'https://content.disignum.it/jvtradenet/images/FILE_RR_00001.jpg')
  assert.deepEqual(product.images, ['https://content.disignum.it/jvtradenet/images/FILE_RR_00001.jpg'])
})

test('Armani Casa: the h2 names the design, not the maker banner', () => {
  const html = `<html><body><h1>JV ITALIAN DESIGN</h1><a href="/en/collezione/c1/">PRECIOUS FIBERS 4</a><h2>AIDA N. 9020</h2></body></html>`
  const product = extractProduct(html, 'https://www.armanicasa-wallcoverings.com/en/dettaglio-parato/c1/d1/112200/', BRANDS.armanicasawall)
  assert.equal(product.name, 'AIDA')
  assert.equal(product.collection, 'PRECIOUS FIBERS 4')
})

test('Adawall: design name, number, collection and full-size colours', () => {
  const R = 'https://www.adawall.com.tr/resimler'
  const html = `<html><body>
    <h1 class="site-logo"><a href="/en"><img src="/assets/img/adawall-logo.png"></a></h1>
    <img src="/assets/img/languages/en.svg">
    <div class="images"><a href="${R}/800/Products/1__10_.jpg" class="kl-store-main-image zoom"><img src="${R}/450/Products/1__10_.jpg"></a>
    <div class="thumbnails"><a href="${R}/800/Product-Variations/7800-1.jpg" class="zoom"><img data-src="${R}/75/Product-Variations/7800-1.jpg"></a>
    <a href="${R}/800/Product-Variations/7800-2.jpg" class="zoom"><img data-src="${R}/75/Product-Variations/7800-2.jpg"></a></div></div>
    <h2 class="product_title entry-title"> 7800 | Branches of Tree in Blossom - flower motif wallpaper </h2>
    <h2 class="fs-s mb-15"> SEVEN / 7800 | Branches of Tree in Blossom - flower motif wallpaper </h2>
    <ul><li class="lp-post"><a href="/en/p/x"><img data-src="${R}/50x80/6519/5.jpg"></a></li></ul>
  </body></html>`
  const product = extractProduct(html, 'https://www.adawall.com.tr/en/wallpaper-collections/adawall-seven-vol1-wallpaper-collection/product-106', BRANDS.adawall)
  assert.equal(product.name, 'Branches of Tree in Blossom')
  assert.equal(product.reference, '7800')
  assert.equal(product.collection, 'SEVEN')
  assert.deepEqual(product.colors.map((c) => [c.name, c.image]), [
    ['7800-1', `${R}/800/Product-Variations/7800-1.jpg`],
    ['7800-2', `${R}/800/Product-Variations/7800-2.jpg`],
  ])
  assert.deepEqual(product.images, [`${R}/800/Product-Variations/7800-1.jpg`])
  assert.ok(productPattern(BRANDS.adawall).test('/en/wallpaper-collections/adawall-seven-vol1-wallpaper-collection/product-106'))
})

test('Adawall: newer design pages with slug links and numbered picture folders', () => {
  const R = 'https://www.adawall.com.tr/resimler'
  const html = `<html><body>
    <div class="images"><a href="${R}/800/12642/25101-1-int2.jpg" class="kl-store-main-image zoom"><img src="${R}/450/12642/25101-1-int2.jpg"></a>
    <div class="thumbnails"><a href="${R}/800/12643/25101-1-.jpg" class="zoom"><img data-src="${R}/75/12643/25101-1-.jpg"></a>
    <a href="${R}/800/12644/25101-2-.jpg" class="zoom"><img data-src="${R}/75/12644/25101-2-.jpg"></a></div></div>
    <h2 class="product_title entry-title"> 25101 Series | Urban Still Design Wallpaper </h2>
    <h2 class="fs-s mb-15"> MUSE / 25101 Series | Urban Still Design Wallpaper </h2>
  </body></html>`
  const url = 'https://www.adawall.com.tr/en/wallpaper-collections/muse/25101-series-urban-still-design-wallpaper'
  const product = extractProduct(html, url, BRANDS.adawall)
  assert.equal(product.name, 'Urban Still')
  assert.equal(product.reference, '25101')
  assert.equal(product.collection, 'MUSE')
  assert.deepEqual(product.colors.map((c) => [c.name, c.image]), [
    ['25101-1', `${R}/800/12643/25101-1-.jpg`],
    ['25101-2', `${R}/800/12644/25101-2-.jpg`],
  ])
  assert.ok(productPattern(BRANDS.adawall).test(new URL(url).pathname))
  assert.ok(!productPattern(BRANDS.adawall).test('/en/wallpaper-collections/muse'))
})

test('Roberto Cavalli N° 8: codes grouped into designs with their colours', async () => {
  const links = ['rc19001', 'rc19023', 'rc19002', '0rc19023', 'rc19099'].map((c) => `<a href="/parati/${c}.jpg"><img src="/parati/${c}_p.jpg"></a>`).join('')
  pages['https://robertocavalli.emilianaparati.com/collezione.asp?ID=175'] = { body: `<h1>Collection N° 8</h1>${links}` }
  const result = await ADAPTERS.imageList.collection(BRANDS.robertocavalli, 'https://robertocavalli.emilianaparati.com/collezione.asp?ID=175')
  assert.deepEqual(result.products.map((p) => p.name), ['RC19001', 'RC19023', 'RC19099'])
  const product = await ADAPTERS.imageList.product(BRANDS.robertocavalli, result.products[0].url, 'Collection N° 8')
  assert.deepEqual(product.colors.map((c) => c.name), ['RC19001', 'RC19002'])
  assert.equal(product.images[0], 'https://robertocavalli.emilianaparati.com/parati/rc19001.jpg')
  assert.equal(product.reference, 'RC19001-02')
})

test('Texam: newer collections link patterns without "-pattern" (Kata)', () => {
  const re = productPattern(BRANDS.texam, 'kata')
  assert.ok(re.test('/en/kata/shiru'))
  assert.ok(re.test('/en/stone/stone-pattern'))
  assert.ok(!re.test('/en/kata/ka307'))
  assert.ok(!re.test('/en/kata'))
})

test('Palazzo: a design page gives its own colours, not other designs\' colours', () => {
  const html = `<html><body><h1>Arezzo</h1>
  <div class="palazzo-pdp__swatches">
    <a href="/product/arezzo/arezzo-05/" data-name="Arezzo-05" data-image="/uploads/products/21601/variation-21616-600x708.webp"></a>
    <a href="/product/arezzo/arezzo-04/" data-name="Arezzo-04" data-image="/uploads/products/21601/variation-21617-600x708.webp"></a>
  </div>
  <section><a href="/product/ancona/">Ancona</a>
    <a href="/product/ancona/6/"><img src="/uploads/products/30001/variation-30002-150x177.webp"></a></section>
  </body></html>`
  const product = extractProduct(html, 'https://www.palazzofabric.com/product/arezzo/', BRANDS.palazzo)
  assert.equal(product.name, 'Arezzo')
  // The page names no collection: a one-design collection shares its name.
  assert.equal(product.collection, 'Arezzo')
  assert.deepEqual(product.colors.map((c) => c.name), ['Arezzo-05', 'Arezzo-04'])
  assert.equal(product.colors[0].image, 'https://www.palazzofabric.com/uploads/products/21601/variation-21616.jpg')
  assert.ok(productPattern(BRANDS.palazzo).test('/product/arezzo/'))
  assert.ok(!productPattern(BRANDS.palazzo).test('/product/arezzo/arezzo-05/'))
})

test('Palazzo: the Collections filter gives each collection\'s name and size', () => {
  const html = `<ul><li class="wc-layered-nav-term"><a class="item-link" href="/collections/?collection=dolly-twist&amp;filtering=1">Dolly &amp; Twist <span class="count">(2)</span></a></li>
  <li><a class="item-link" href="/collections/?collection=aqua&amp;usage=in-outdoor&amp;filtering=1">Aqua <span class="count">(1)</span></a></li>
  <li><a href="/collections/?environment=outdoor">Outdoor</a></li></ul>`
  const found = readCollectionFilter(html, 'https://www.palazzofabric.com/collections/')
  assert.deepEqual(found.map(({ slug, name, count }) => ({ slug, name, count })), [
    { slug: 'dolly-twist', name: 'Dolly & Twist', count: 2 },
    { slug: 'aqua', name: 'Aqua', count: 1 },
  ])
  assert.equal(found[0].url, 'https://www.palazzofabric.com/collections/?collection=dolly-twist&filtering=1')
})
