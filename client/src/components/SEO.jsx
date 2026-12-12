import { useEffect } from 'react'
import { BRAND, DEFAULT_IMAGE, absoluteUrl, buildPageSchema } from '../seo/siteMeta'

// Open Graph tags use the `property` attribute; description, robots and the
// Twitter card tags use `name`, matching index.html so tags are updated in
// place instead of duplicated.
const attributeFor = (key) => (key.startsWith('og:') ? 'property' : 'name')

export default function SEO({ title, description, image = DEFAULT_IMAGE, product, noindex = false }) {
  useEffect(() => {
    const pageUrl = absoluteUrl(window.location.pathname)
    const pageImage = absoluteUrl(image || DEFAULT_IMAGE)
    const tags = {
      description,
      'og:title': title,
      'og:description': description,
      'og:image': pageImage,
      'og:image:alt': `${title} — ${BRAND}`,
      'og:site_name': BRAND,
      'og:url': pageUrl,
      'og:type': product ? 'product' : 'website',
      'og:locale': 'en_US',
      'twitter:card': 'summary_large_image',
      'twitter:title': title,
      'twitter:description': description,
      'twitter:image': pageImage,
      'twitter:image:alt': `${title} — ${BRAND}`,
      robots: noindex ? 'noindex, nofollow' : 'index, follow',
    }

    document.title = title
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

    let structuredData = document.head.querySelector('script[data-sa-schema]')
    if (!structuredData) {
      structuredData = document.createElement('script')
      structuredData.type = 'application/ld+json'
      structuredData.dataset.saSchema = 'true'
      document.head.appendChild(structuredData)
    }
    structuredData.textContent = JSON.stringify(
      buildPageSchema({ url: pageUrl, title, description, image, product }),
    )

    return () => {
      Object.keys(tags).forEach((key) => {
        document.head.querySelector(`meta[${attributeFor(key)}="${key}"]`)?.remove()
      })
      document.head.querySelector('link[rel="canonical"]')?.remove()
      document.head.querySelector('script[data-sa-schema]')?.remove()
    }
  }, [description, image, noindex, product, title])

  return null
}
