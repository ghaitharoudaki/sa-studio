// Temporary preview-only probe. Fetches one brand page and returns the parts
// that look like colour data. Not for production.
import { safeFetch } from '../server/brandImport/fetcher.js'
import { BRANDS } from '../server/brandImport/brands.js'
import { ADAPTERS } from '../server/brandImport/adapters.js'

export default async function handler(req, res) {
  if (process.env.VERCEL_ENV === 'production') return res.status(404).end()
  const brand = req.query.brand === 'any' ? { hosts: [new URL(String(req.query.url)).hostname], adapter: 'html' } : BRANDS[String(req.query.brand || 'casamance')]
  if (!brand) return res.status(400).json({ error: 'brand' })
  const target = req.query.url ? String(req.query.url) : `https://www.casamance.com/en/catalog/product/view/id/${String(req.query.id || '').replace(/\D/g, '')}/`
  try {
    if (req.query.find) {
      const found = await ADAPTERS[brand.adapter].collection(brand, String(req.query.find))
      return res.status(200).json({ count: found.products.length, named: found.products.filter((p) => p.collection).length, sample: found.products.filter((p) => p.collection).slice(0, 40).map((p) => [p.url.split("/product/")[1], p.collection]) })
    }
    if (req.query.extract) {
      const product = await ADAPTERS[brand.adapter].product(brand, target)
      return res.status(200).json({ name: product.name, reference: product.reference, images: product.images, colors: product.colors, specs: product.specs })
    }
    const page = await safeFetch(target, { allowedHosts: brand.hosts })
    const html = page.text || ''
    if (req.query.raw) {
      const from = Number(req.query.from || 0)
      res.setHeader('Content-Type', 'text/plain; charset=utf-8')
      return res.status(200).send(html.slice(from, from + 60000))
    }
    const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[0])
    const re = new RegExp(String(req.query.re || 'colou?r|variant|swatch|ld\\+json|__NEXT_DATA__|colorway|coloris|colore'), 'i')
    const keep = scripts.filter((s) => re.test(s)).map((s) => s.slice(0, Number(req.query.max || 6000)))
    const hits = []
    const word = new RegExp(String(req.query.word || 'colou?rway|colou?rs?\\b|colori|variant'), 'gi')
    let m
    while ((m = word.exec(html)) && hits.length < Number(req.query.hits || 15)) hits.push(html.slice(Math.max(0, m.index - Number(req.query.before || 300)), m.index + Number(req.query.after || 500)))
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.status(200).send(JSON.stringify({ url: page.url, length: html.length, scripts: keep, hits }, null, 1))
  } catch (error) {
    res.status(200).json({ error: error.message, status: error.status })
  }
}
