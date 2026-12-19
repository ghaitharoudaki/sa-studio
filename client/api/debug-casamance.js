// Temporary preview-only probe. Fetches one Casamance product page and returns
// the script blocks that look like product option data. Not for production.
import { safeFetch } from '../server/brandImport/fetcher.js'

export default async function handler(req, res) {
  if (process.env.VERCEL_ENV === 'production') return res.status(404).end()
  const id = String(req.query.id || '').replace(/\D/g, '')
  if (!id) return res.status(400).json({ error: 'id' })
  const page = await safeFetch(`https://www.casamance.com/en/catalog/product/view/id/${id}/`, { allowedHosts: ['www.casamance.com', 'casamance.com'] })
  const html = page.text || page.body || ''
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[0])
  const keep = scripts.filter((s) => /jsonConfig|swatch|spConfig|"index"|variation|color|colour|simple|children|52807|52809/i.test(s))
  const around = []
  for (const key of ['3 color variations', 'color variations', 'listbox', 'swatch-opt', 'data-role="swatch']) {
    const i = html.indexOf(key)
    if (i >= 0) around.push({ key, text: html.slice(Math.max(0, i - 1500), i + 1500) })
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.status(200).send(JSON.stringify({ url: page.url, status: page.status, length: html.length, keys: Object.keys(page), scripts: keep.map((s) => s.slice(0, 20000)), around }, null, 1))
}
