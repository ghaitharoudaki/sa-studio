// Temporary preview-only probe. Fetches one brand page and returns the parts
// that look like colour data. Not for production.
import { safeFetch } from '../server/brandImport/fetcher.js'
import { BRANDS } from '../server/brandImport/brands.js'
import { ADAPTERS } from '../server/brandImport/adapters.js'

export default async function handler(req, res) {
  if (process.env.VERCEL_ENV === 'production') return res.status(404).end()
  const brand = BRANDS[String(req.query.brand || 'casamance')]
  if (!brand) return res.status(400).json({ error: 'brand' })
  const target = req.query.url ? String(req.query.url) : `https://www.casamance.com/en/catalog/product/view/id/${String(req.query.id || '').replace(/\D/g, '')}/`
  try {
    if (req.query.post) {
      const listUrl = String(req.query.url)
      const g = await fetch(listUrl, { headers: { 'User-Agent': 'SAStudioCatalogImporter/1.0' } })
      const html = await g.text()
      const setCookie = g.headers.getSetCookie ? g.headers.getSetCookie() : [g.headers.get('set-cookie') || '']
      const csrfCookie = (setCookie.join(';').match(/csrftoken=([^;]+)/) || [])[1] || ''
      const mwToken = (html.match(/name="csrfmiddlewaretoken" value="([^"]+)"/) || [])[1] || ''
      const tokens = [...html.matchAll(/collezioni=([A-Za-z0-9_-]+)/g)].map((m) => m[1]).slice(0, 5)
      const token = String(req.query.token || tokens[0] || '')
      const body = new URLSearchParams()
      body.append(String(req.query.key || 'collezioni[]'), token)
      const headers = { 'User-Agent': 'SAStudioCatalogImporter/1.0', 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest', Referer: listUrl }
      if (req.query.csrf) { headers['X-CSRFToken'] = csrfCookie || mwToken; headers.Cookie = `csrftoken=${csrfCookie}` }
      const p = await fetch(new URL(String(req.query.endpoint || '/en/ajax/ricerca_collezioni/'), listUrl), { method: 'POST', headers, body })
      const t = await p.text()
      res.setHeader('Content-Type', 'text/plain; charset=utf-8')
      return res.status(200).send(JSON.stringify({ status: p.status, csrfCookie: !!csrfCookie, mwToken: !!mwToken, tokens, token, setCookie }) + '\n' + (req.query.summary ? JSON.stringify({ len: t.length, links: (t.match(/link-collezione/g) || []).length, hrefs: [...new Set([...t.matchAll(/href=\\"(\/en\/[a-z_-]+\/)/g)].map((m) => m[1]))], colls: [...new Set([...t.matchAll(/fw-normal\\">\s*([^<]+)</g)].map((m) => m[1].trim()))] }) : t.slice(Number(req.query.from || 0), Number(req.query.from || 0) + 40000)))
    }
    if (req.query.json) {
      const page = await safeFetch(target, { allowedHosts: brand.hosts })
      const data = JSON.parse(page.text)
      const list = Array.isArray(data) ? data : [data]
      const pick = String(req.query.pick || 'id,name,sku,permalink').split(',')
      const out = list.slice(0, Number(req.query.n || 20)).map((item) => Object.fromEntries(pick.map((k) => [k, k === 'attributes' ? (item.attributes || []).map((a) => `${a.name}: ${(a.terms || []).map((t) => t.name).join('|')}`) : k === 'images' ? (item.images || []).map((i) => i.src) : item[k]])))
      return res.status(200).json({ count: list.length, out })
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
