import { useEffect } from 'react'
import { useSite } from '../context/SiteContext'
import {
  BRAND,
  DEFAULT_IMAGE,
  absoluteUrl,
  alternateUrls,
  buildPageSchema,
  getRouteMeta,
  hasArabicVersion,
  stripLocale,
} from '../seo/siteMeta'

// Open Graph tags use the `property` attribute; description, robots and the
// Twitter card tags use `name`, matching index.html so tags are updated in
// place instead of duplicated.
const attributeFor = (key) => (key.startsWith('og:') ? 'property' : 'name')

// Pass `route` ('/about') to use the shared title and description for the
// current language, or pass title and description directly.
export default function SEO({ route, title, description, image, product, noindex = false }) {
  const { language } = useSite()
  const routeMeta = route ? getRouteMeta(route, language) : null
  const pageTitle = title ?? routeMeta?.title
  const pageDescription = description ?? routeMeta?.description
  const pageImageValue = image ?? routeMeta?.image ?? DEFAULT_IMAGE

  useEffect(() => {
    const pathname = window.location.pathname
    const basePath = stripLocale(pathname)
    // A page with no Arabic version points its canonical at the English page.
    const canonicalPath = language === 'ar' && !hasArabicVersion(basePath) ? basePath : pathname
    const pageUrl = absoluteUrl(canonicalPath)
    const pageImage = absoluteUrl(pageImageValue)
    const tags = {
      description: pageDescription,
      'og:title': pageTitle,
      'og:description': pageDescription,
      'og:image': pageImage,
      'og:image:alt': `${pageTitle} — ${BRAND}`,
      'og:site_name': BRAND,
      'og:url': pageUrl,
      'og:type': product ? 'product' : 'website',
      'og:locale': language === 'ar' ? 'ar_SY' : 'en_US',
      'twitter:card': 'summary_large_image',
      'twitter:title': pageTitle,
      'twitter:description': pageDescription,
      'twitter:image': pageImage,
      'twitter:image:alt': `${pageTitle} — ${BRAND}`,
      robots: noindex ? 'noindex, nofollow' : 'index, follow',
    }

    document.title = pageTitle
    Object.entries(tags).forEach(([key, content]) => {
      const attribute = attributeFor(key)
      let element = document.head.querySelector(`meta[${attribute}="${key}"]`)
      if (!element) {
        element = document.createElement('meta')
        element.setAttribute(attribute, key)
        document.head.appendChild(element)
      }
      element.setAttribute('content', content)
    })

    let canonical = document.head.querySelector('link[rel="canonical"]')
    if (!canonical) {
      canonical = document.createElement('link')
      canonical.rel = 'canonical'
      document.head.appendChild(canonical)
    }
    canonical.href = pageUrl

    // hreflang links tell Google the English and Arabic pages are versions of each other.
    document.head.querySelectorAll('link[rel="alternate"][hreflang]').forEach((link) => link.remove())
    if (!noindex) {
      alternateUrls(basePath).forEach(({ hreflang, href }) => {
        const link = document.createElement('link')
        link.rel = 'alternate'
        link.hreflang = hreflang
        link.href = href
        document.head.appendChild(link)
      })
    }

    let structuredData = document.head.querySelector('script[data-sa-schema]')
    if (!structuredData) {
      structuredData = document.createElement('script')
      structuredData.type = 'application/ld+json'
      structuredData.dataset.saSchema = 'true'
      document.head.appendChild(structuredData)
    }
    structuredData.textContent = JSON.stringify(
      buildPageSchema({ url: pageUrl, title: pageTitle, description: pageDescription, image: pageImageValue, product, language }),
    )

    return () => {
      Object.keys(tags).forEach((key) => {
        document.head.querySelector(`meta[${attributeFor(key)}="${key}"]`)?.remove()
      })
      document.head.querySelector('link[rel="canonical"]')?.remove()
      document.head.querySelectorAll('link[rel="alternate"][hreflang]').forEach((link) => link.remove())
      document.head.querySelector('script[data-sa-schema]')?.remove()
    }
  }, [language, noindex, pageDescription, pageImageValue, pageTitle, product])

  return null
}
