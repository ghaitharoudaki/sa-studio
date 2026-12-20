// Vercel serverless function behind the admin page's "Import from brand site"
// panel. The browser can't read brand sites itself (they don't allow it, and
// the site's security policy blocks it), so this function fetches the pages
// and returns clean product data and image bytes.

import { createHash } from 'node:crypto'
import { handleImport, requireAdmin } from '../server/brandImport/handler.js'

// An import makes dozens of calls in a row. Checking the admin session with
// Supabase on every one adds a round trip each time, so a confirmed session is
// remembered for a minute by this warm function (keyed by a hash of the token).
const ADMIN_TTL_MS = 60_000
const confirmedAdmins = new Map()

async function checkAdmin(authorization = '') {
  const key = createHash('sha256').update(String(authorization)).digest('hex')
  const now = Date.now()
  const hit = confirmedAdmins.get(key)
  if (hit && hit > now) return
  await requireAdmin(authorization)
  if (confirmedAdmins.size > 100) confirmedAdmins.clear()
  confirmedAdmins.set(key, now + ADMIN_TTL_MS)
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')

  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST')
    return res.status(405).json({ error: 'Method not allowed.' })
  }

  try {
    await checkAdmin(req.headers.authorization)
    const input = req.method === 'POST'
      ? (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}))
      : (req.query || {})
    const result = await handleImport(input)
    if (result.bytes) {
      res.setHeader('Content-Type', result.type)
      // Lets this browser reuse a picture it already fetched (list preview,
      // then import) without asking the brand site again.
      res.setHeader('Cache-Control', 'private, max-age=600')
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox")
      return res.status(200).send(Buffer.from(result.bytes))
    }
    return res.status(200).json(result.json)
  } catch (error) {
    const status = Number(error?.status) || 500
    if (status >= 500) console.error('[brand-import]', error)
    return res.status(status).json({ error: status === 500 ? 'Something went wrong while reading the brand site.' : error.message })
  }
}
