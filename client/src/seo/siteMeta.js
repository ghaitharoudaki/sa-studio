// Shared SEO data. Plain JS with no imports so both the React app and the
// build-time page generator (scripts/vite-plugin-seo-pages.js) can use it.

// The live site redirects sastudio-sy.com to www.sastudio-sy.com, so every
// canonical, og:url and sitemap entry must use the www host.
export const SITE_URL = 'https://www.sastudio-sy.com'
export const BRAND = 'SA Studio'
export const DEFAULT_IMAGE = '/hero-texture.jpg'

export const absoluteUrl = (value = '/') => new URL(value, SITE_URL).toString()

// Head tags for every public route. The React pages read these through <SEO>
// and the build step writes them into a static HTML file per route, so the
// right title and description are in the HTML before any JavaScript runs.
export const ROUTE_META = {
  '/': {
    title: 'SA Studio | Luxury Fabrics & Wallpaper in Damascus',
    description:
      'SA Studio, Damascus: luxury upholstery and curtain fabrics, wallpaper and wallcoverings from leading European houses. Visit our showrooms in Abou Rummaneh and Al Somariah.',
    image: '/hero-texture.jpg',
  },
  '/collections': {
    title: 'Fabric & Wallpaper Collections | SA Studio Damascus',
    description:
      "Explore SA Studio's edit of upholstery fabrics, curtains and wallpaper for interiors with character, available at our Damascus showrooms.",
    image: '/collections-bg.jpg',
  },
  '/about': {
    title: 'Our Story | SA Studio Damascus',
    description:
      'Meet SA Studio and discover two decades of personal curation, European textiles and design-led service in Damascus.',
  },
  '/contact': {
    title: 'Contact SA Studio | Showrooms & Quotations in Damascus',
    description:
      'Contact SA Studio in Damascus for luxury fabrics, wallpaper, interior collaborations and tailored quotations. Showrooms in Abou Rummaneh and Al Somariah.',
    image: '/Contact%20Page%20Pic.jpg',
  },
  '/privacy': {
    title: 'Privacy Policy | SA Studio',
    description: 'Learn how SA Studio collects and uses contact and quotation inquiry details.',
  },
}

export const fabricTitle = (fabric) =>
  `${fabric.name} | ${fabric.collection || 'Collection'} | SA Studio`

export const fabricDescription = (fabric) =>
  fabric.description || `Explore ${fabric.name}, a curated SA Studio textile available in Damascus.`

// JSON-LD for one page. The Organization, WebSite and showroom entries live
// statically in index.html; this adds the page itself (and its fabric, if any)
// and points back to them by @id.
export function buildPageSchema({ url, title, description, image, product }) {
  const graph = [
    {
      '@type': 'WebPage',
      '@id': `${url}#webpage`,
      url,
      name: title,
      description,
      inLanguage: 'en',
      isPartOf: { '@id': `${SITE_URL}/#website` },
      about: { '@id': `${SITE_URL}/#organization` },
      primaryImageOfPage: image ? absoluteUrl(image) : undefined,
    },
  ]

  if (product) {
    const images = (product.images?.length ? product.images : [product.image || image]).filter(Boolean)
    graph.push({
      '@type': 'Product',
      '@id': `${url}#product`,
      name: product.name,
      description: product.description || description,
      image: images.map((value) => absoluteUrl(value)),
      sku: product.reference || undefined,
      category: product.categories?.join(', ') || product.category || undefined,
      brand: { '@type': 'Brand', name: BRAND, url: `${SITE_URL}/` },
      url,
    })
  }

  return { '@context': 'https://schema.org', '@graph': graph }
}
