// Fetches pages from brand sites, and only from brand sites. Every address is
// checked against the brand's host list (redirects too), robots.txt is obeyed,
// and responses are size-capped so one odd page can't stall the function.

export const USER_AGENT = 'SAStudioCatalogImporter/1.0 (+https://www.sastudio-sy.com; catalogue import for an official distributor)'

const PAGE_LIMIT = 6 * 1024 * 1024
const IMAGE_LIMIT = 15 * 1024 * 1024
const TIMEOUT_MS = 15000

export class ImportError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

export const hostMatches = (host, allowed = []) => {
  const h = String(host || '').toLowerCase()
  return allowed.some((rule) => {
    const r = String(rule).toLowerCase()
    return r.startsWith('*.') ? h.endsWith(r.slice(1)) && h.length > r.length - 1 : h === r
  })
}

export const toUrl = (value, base) => {
  try {
    const url = new URL(String(value || '').trim(), base)
    if (url.protocol === 'http:') url.protocol = 'https:'
    url.hash = ''
    return url
  } catch {
    return null
  }
}

// --- robots.txt -----------------------------------------------------------

const robotsCache = new Map()

export const parseRobots = (text = '') => {
  const groups = []
  let current = null
  let lastWasAgent = false
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim()
    if (!line) continue
    const idx = line.indexOf(':')
    if (idx < 0) continue
    const key = line.slice(0, idx).trim().toLowerCase()
    const value = line.slice(idx + 1).trim()
    if (key === 'user-agent') {
      if (!lastWasAgent || !current) {
        current = { agents: [], rules: [] }
        groups.push(current)
      }
      current.agents.push(value.toLowerCase())
      lastWasAgent = true
      continue
    }
    lastWasAgent = false
    if (!current) continue
    if (key === 'disallow' || key === 'allow') current.rules.push({ allow: key === 'allow', path: value })
  }
  const ours = groups.find((g) => g.agents.some((a) => a !== '*' && 'sastudiocatalogimporter'.includes(a)))
  const star = groups.filter((g) => g.agents.includes('*'))
  return ours ? ours.rules : star.flatMap((g) => g.rules)
}

const ruleToRegex = (path) => new RegExp(
  `^${path.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*').replace(/\\\$$/, '$')}`,
)

export const robotsAllows = (rules = [], pathAndQuery = '/') => {
  let best = null
  for (const rule of rules) {
    if (!rule.path) continue
    if (ruleToRegex(rule.path).test(pathAndQuery)) {
      if (!best || rule.path.length > best.path.length || (rule.path.length === best.path.length && rule.allow)) best = rule
    }
  }
  return !best || best.allow
}

const getRobots = async (origin) => {
  if (robotsCache.has(origin)) return robotsCache.get(origin)
  let rules = []
  try {
    const res = await fetch(`${origin}/robots.txt`, {
      headers: { 'User-Agent': USER_AGENT },
      // Never follow a robots.txt redirect: it could point anywhere.
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
    })
    if (res.ok && /text\/plain/i.test(res.headers.get('content-type') || 'text/plain')) {
      rules = parseRobots((await res.text()).slice(0, 200000))
    }
  } catch {
    rules = []
  }
  robotsCache.set(origin, rules)
  return rules
}

// --- fetching -------------------------------------------------------------

const readCapped = async (res, limit) => {
  const reader = res.body?.getReader()
  if (!reader) return new Uint8Array()
  const chunks = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > limit) {
      await reader.cancel()
      throw new ImportError('The page is too large to read.', 502)
    }
    chunks.push(value)
  }
  const out = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) { out.set(chunk, offset); offset += chunk.length }
  return out
}

export async function safeFetch(rawUrl, { allowedHosts, kind = 'page', checkRobots = true, language = 'en', method = 'GET', body, headers = {} } = {}) {
  let url = toUrl(rawUrl)
  if (!url || url.protocol !== 'https:') throw new ImportError('Only https links can be read.')

  for (let hop = 0; hop < 4; hop += 1) {
    if (!hostMatches(url.hostname, allowedHosts)) {
      throw new ImportError(`${url.hostname} isn't one of this brand's sites.`)
    }
    if (checkRobots && kind === 'page') {
      const rules = await getRobots(url.origin)
      if (!robotsAllows(rules, url.pathname + url.search)) {
        throw new ImportError(`The brand's robots.txt asks bots not to read ${url.pathname}.`, 403)
      }
    }

    let res
    try {
      res = await fetch(url, {
        redirect: 'manual',
        method,
        body: method === 'GET' ? undefined : body,
        headers: {
          ...headers,
          'User-Agent': USER_AGENT,
          Accept: kind === 'image' ? 'image/avif,image/webp,image/*,*/*;q=0.5' : 'text/html,application/json,application/xml;q=0.9,*/*;q=0.5',
          'Accept-Language': `${language},en;q=0.8`,
        },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
    } catch (error) {
      throw new ImportError(error?.name === 'TimeoutError' ? 'The brand site took too long to answer.' : 'The brand site could not be reached.', 504)
    }

    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      url = toUrl(res.headers.get('location'), url)
      method = 'GET'
      if (!url || url.protocol !== 'https:') throw new ImportError('The brand site redirected to an address that can\'t be read.', 502)
      continue
    }
    if (res.status === 403 || res.status === 429 || res.status === 503) {
      throw new ImportError(`The brand site refused the request (HTTP ${res.status}). It may be blocking automated reading for now.`, 502)
    }
    if (res.status === 404 || res.status === 410) {
      throw new ImportError('This page no longer exists on the brand site, so the design is probably discontinued.', 404)
    }
    if (!res.ok) throw new ImportError(`The brand site answered HTTP ${res.status} for ${url.pathname}.`, 502)

    const type = res.headers.get('content-type') || ''
    const bytes = await readCapped(res, kind === 'image' ? IMAGE_LIMIT : PAGE_LIMIT)
    if (kind === 'image') {
      // Raster images only: an SVG served from our own origin could carry script.
      if (!/^image\/(jpeg|png|webp|avif|gif)\b/i.test(type)) throw new ImportError('That link is not an image.', 415)
      return { url: url.href, type, bytes }
    }
    const text = new TextDecoder('utf-8').decode(bytes)
    if (/challenge-platform|cf-chl|request is being verified|verify you are human/i.test(text.slice(0, 20000))) {
      throw new ImportError('The brand site showed a bot check instead of the page. Try again later, or enter this one by hand.', 502)
    }
    return { url: url.href, type, text }
  }
  throw new ImportError('Too many redirects.', 502)
}

export const fetchJson = async (url, options) => {
  const { text } = await safeFetch(url, options)
  try {
    return JSON.parse(text)
  } catch {
    throw new ImportError('The brand site did not return the data in the expected format.', 502)
  }
}
