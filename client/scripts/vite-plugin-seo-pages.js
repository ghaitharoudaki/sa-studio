// Build step that gives every public URL its own HTML file with the right
// <title>, description, canonical, Open Graph tags and page JSON-LD, and writes
// sitemap.xml with every route and fabric page.
//
// Why: this is a client-rendered app, so without this every URL is served the
// same index.html and its home-page tags until JavaScript runs. Google renders
// JavaScript, but link previews (WhatsApp, Instagram, Facebook) and many other
// crawlers do not, and Google indexes faster when the HTML is already correct.
//
// Vercel serves a matching file before applying the SPA rewrite in vercel.json,
// so /about gets dist/about/index.html and unknown URLs still fall back to
// index.html. Fabric pages are read from Supabase with the public key; if that
// fails, the build still succeeds and only the fixed routes are written.

import { fetchAllRows } from '../src/lib/pagedRows.js'
import fs from 'node:fs/promises'
import path from 'node:path'
import {
  SITE_URL,
  DEFAULT_IMAGE,
  ROUTE_META,
  ROUTE_META_AR,
  absoluteUrl,
  alternateUrls,
  buildPageSchema,
  fabricTitle,
  fabricDescription,
  localizedPath,
} from '../src/seo/siteMeta.js'

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

const escapeXml = escapeHtml

// JSON inside <script> must not be able to close the tag.
const safeJson = (value) => JSON.stringify(value).replace(/</g, '\\u003c')

function setMetaContent(html, attribute, key, value) {
  const pattern = new RegExp(`(<meta\\s+${attribute}="${key.replace(/[:]/g, '\\:')}"\\s+content=")[^"]*(")`)
  if (pattern.test(html)) return html.replace(pattern, `$1${escapeHtml(value)}$2`)
  return html.replace('</head>', `    <meta ${attribute}="${key}" content="${escapeHtml(value)}" />\n  </head>`)
}

// pathname is the English path ('/about'); language picks which version to write.
export function renderPageHtml(template, { pathname, title, description, image, product, language = 'en' }) {
  const url = absoluteUrl(localizedPath(pathname, language))
  const imageUrl = absoluteUrl(image || DEFAULT_IMAGE)
  let html = template.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`)
  html = html.replace(/<html[^>]*>/, language === 'ar' ? '<html lang="ar" dir="rtl">' : '<html lang="en" dir="ltr">')
  html = setMetaContent(html, 'property', 'og:locale', language === 'ar' ? 'ar_SY' : 'en_US')

  html = setMetaContent(html, 'name', 'description', description)
  html = setMetaContent(html, 'property', 'og:type', product ? 'product' : 'website')
  html = setMetaContent(html, 'property', 'og:title', title)
  html = setMetaContent(html, 'property', 'og:description', description)
  html = setMetaContent(html, 'property', 'og:url', url)
  html = setMetaContent(html, 'property', 'og:image', imageUrl)
  html = setMetaContent(html, 'property', 'og:image:alt', `${title} — SA Studio`)
  html = setMetaContent(html, 'name', 'twitter:title', title)
  html = setMetaContent(html, 'name', 'twitter:description', description)
  html = setMetaContent(html, 'name', 'twitter:image', imageUrl)
  html = setMetaContent(html, 'name', 'twitter:image:alt', `${title} — SA Studio`)
  html = html.replace(/(<link\s+rel="canonical"\s+href=")[^"]*(")/, `$1${escapeHtml(url)}$2`)

  const alternates = alternateUrls(pathname)
    .map(({ hreflang, href }) => `    <link rel="alternate" hreflang="${hreflang}" href="${escapeHtml(href)}" />`)
    .join('\n')
  if (alternates) html = html.replace('</head>', `${alternates}\n  </head>`)

  // Same element the <SEO> component looks for, so it is updated, not duplicated.
  const schema = buildPageSchema({ url, title, description, image, product, language })
  html = html.replace(
    '</head>',
    `  <script type="application/ld+json" data-sa-schema="true">${safeJson(schema)}</script>\n  </head>`,
  )
  return html
}

async function fetchFabrics({ supabaseUrl, supabaseKey, timeoutMs = 15000 }) {
  if (!supabaseUrl || !supabaseKey || typeof fetch !== 'function') return []
  const endpoint = new URL('/rest/v1/fabrics', supabaseUrl)
  endpoint.searchParams.set('select', 'id,name,reference,collection,categories,category,description,image,images,created_at')
  endpoint.searchParams.set('order', 'created_at.desc,id.asc')

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const { data: rows, error } = await fetchAllRows(async (from, to) => {
      const response = await fetch(endpoint, {
        // The apikey header alone is enough for anonymous reads, with both legacy
        // anon keys and the newer publishable keys.
        headers: { apikey: supabaseKey, Prefer: 'count=exact', Range: `${from}-${to}`, 'Range-Unit': 'items' },
        signal: controller.signal,
      })
      if (!response.ok) return { error: new Error(`HTTP ${response.status}`) }
      const count = Number(response.headers.get('content-range')?.split('/')[1]) || 0
      return { data: await response.json(), count, error: null }
    })
    if (error) throw error
    return rows.filter((row) => row && typeof row.id === 'string' && row.name)
  } finally {
    clearTimeout(timer)
  }
}

// Only ids that are safe as a single path segment become files.
const isSafeId = (id) => /^[A-Za-z0-9][A-Za-z0-9_-]{0,120}$/.test(id)

// entries: { pathname (English path), language, lastmod }. Pages with both
// languages list each other as alternates, as Google asks for hreflang sitemaps.
export function buildSitemap(entries) {
  const urls = entries
    .map(({ pathname, language = 'en', lastmod }) => {
      const loc = absoluteUrl(localizedPath(pathname, language))
      const lastmodTag = lastmod ? `<lastmod>${escapeXml(lastmod)}</lastmod>` : ''
      const links = alternateUrls(pathname)
        .map(({ hreflang, href }) => `<xhtml:link rel="alternate" hreflang="${hreflang}" href="${escapeXml(href)}"/>`)
        .join('')
      return `  <url><loc>${escapeXml(loc)}</loc>${lastmodTag}${links}</url>`
    })
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`
}

async function writeHtml(outDir, pathname, html) {
  const target = path.join(outDir, ...pathname.split('/').filter(Boolean), 'index.html')
  await fs.mkdir(path.dirname(target), { recursive: true })
  await fs.writeFile(target, html)
}

export default function seoPages({ supabaseUrl, supabaseKey } = {}) {
  let outDir = 'dist'
  return {
    name: 'sa-studio-seo-pages',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    async closeBundle() {
      const template = await fs.readFile(path.join(outDir, 'index.html'), 'utf8')
      const today = new Date().toISOString().slice(0, 10)
      const sitemapEntries = []

      let pageCount = 0
      for (const [pathname, meta] of Object.entries(ROUTE_META)) {
        await writeHtml(outDir, pathname, renderPageHtml(template, { pathname, ...meta }))
        sitemapEntries.push({ pathname, lastmod: today })
        pageCount += 1
      }
      for (const [pathname, meta] of Object.entries(ROUTE_META_AR)) {
        await writeHtml(outDir, localizedPath(pathname, 'ar'), renderPageHtml(template, { pathname, ...meta, language: 'ar' }))
        sitemapEntries.push({ pathname, language: 'ar', lastmod: today })
        pageCount += 1
      }

      let fabrics = []
      try {
        fabrics = await fetchFabrics({ supabaseUrl, supabaseKey })
      } catch (error) {
        console.warn(`[seo-pages] Could not load fabrics, sitemap has fixed pages only: ${error.message}`)
      }

      let written = 0
      for (const fabric of fabrics) {
        if (!isSafeId(fabric.id)) continue
        const pathname = `/collections/${fabric.id}`
        const images = Array.isArray(fabric.images) ? fabric.images : []
        const image = images[0] || fabric.image || undefined
        const product = { ...fabric, images: images.length ? images : fabric.image ? [fabric.image] : [] }
        const lastmod = fabric.created_at ? String(fabric.created_at).slice(0, 10) : undefined
        for (const language of ['en', 'ar']) {
          await writeHtml(
            outDir,
            localizedPath(pathname, language),
            renderPageHtml(template, {
              pathname,
              title: fabricTitle(fabric, language),
              description: fabricDescription(fabric, language),
              image,
              product,
              language,
            }),
          )
          sitemapEntries.push({ pathname, language, lastmod })
        }
        written += 1
      }

      await fs.writeFile(path.join(outDir, 'sitemap.xml'), buildSitemap(sitemapEntries))
      console.log(`[seo-pages] Wrote ${pageCount} page files, ${written} fabrics in English and Arabic, and sitemap.xml for ${SITE_URL}`)
    },
  }
}
