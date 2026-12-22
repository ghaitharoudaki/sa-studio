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
  '/design-your-room': {
    title: 'Design Your Room in 3D | SA Studio Damascus',
    description:
      'Build a simple 3D version of your room, try SA Studio fabrics on the couches and wallpaper on the walls, and book a session at our showroom.',
  },
  '/about': {
    title: 'Our Story | SA Studio Damascus',
    description:
      'Meet SA Studio and discover two decades of personal curation, European textiles and design-led service in Damascus.',
  },
  '/contact': {
    title: 'Contact SA Studio | Book a Showroom Session in Damascus',
    description:
      'Contact SA Studio in Damascus for luxury fabrics, wallpaper and interior collaborations, or book a session at our showrooms in Abou Rummaneh and Al Somariah.',
    image: '/Contact%20Page%20Pic.jpg',
  },
  '/privacy': {
    title: 'Privacy Policy | SA Studio',
    description: 'Learn how SA Studio collects and uses contact and booking inquiry details.',
  },
}

// Arabic versions live under /ar with their own addresses. A route with no
// Arabic entry here (the privacy page, whose text is English only) points its
// canonical at the English page instead of getting an /ar duplicate.
export const AR_PREFIX = '/ar'
export const LANGUAGES = ['en', 'ar']

export const ROUTE_META_AR = {
  '/': {
    title: 'SA Studio | استوديو SA للأقمشة الفاخرة وورق الجدران في دمشق',
    description:
      'استوديو SA في دمشق: أقمشة تنجيد وستائر فاخرة وورق جدران من أرقى الدور الأوروبية. زوروا صالتي العرض في أبو رمانة والسومرية.',
    image: '/hero-texture.jpg',
  },
  '/collections': {
    title: 'مجموعات الأقمشة وورق الجدران | SA Studio دمشق',
    description:
      'اكتشف مجموعة استوديو SA من أقمشة التنجيد والستائر وورق الجدران للمساحات الداخلية المميزة، متوفرة في صالتي العرض في دمشق.',
    image: '/collections-bg.jpg',
  },
  '/design-your-room': {
    title: 'صمّم غرفتك ثلاثية الأبعاد | SA Studio دمشق',
    description:
      'ابنِ نموذجاً ثلاثي الأبعاد لغرفتك، وجرّب أقمشة استوديو SA على الكنب وورق الجدران على الجدران، ثم احجز جلسة في صالة العرض.',
  },
  '/about': {
    title: 'قصتنا | SA Studio دمشق',
    description:
      'تعرّف على استوديو SA: أكثر من عشرين عاماً من الاختيار الدقيق للأقمشة الأوروبية والخدمة المتخصصة في التصميم الداخلي في دمشق.',
  },
  '/contact': {
    title: 'تواصل مع SA Studio | احجز جلسة في صالة العرض في دمشق',
    description:
      'تواصل مع استوديو SA في دمشق للأقمشة الفاخرة وورق الجدران والتعاون في التصميم الداخلي، أو احجز جلسة في إحدى صالتي العرض في أبو رمانة والسومرية.',
    image: '/Contact%20Page%20Pic.jpg',
  },
}

export const getLocaleFromPath = (pathname) =>
  pathname === AR_PREFIX || pathname.startsWith(`${AR_PREFIX}/`) ? 'ar' : 'en'

// '/ar/about' -> '/about', '/ar' -> '/', English paths unchanged.
export const stripLocale = (pathname) =>
  getLocaleFromPath(pathname) === 'ar' ? pathname.slice(AR_PREFIX.length) || '/' : pathname

// '/about' -> '/ar/about' for Arabic, '/' -> '/ar'.
export const localizedPath = (pathname, language) => {
  if (language !== 'ar') return pathname
  return pathname === '/' ? AR_PREFIX : `${AR_PREFIX}${pathname}`
}

export const getRouteMeta = (pathname, language) =>
  (language === 'ar' && ROUTE_META_AR[pathname]) || ROUTE_META[pathname]

export const hasArabicVersion = (pathname) =>
  Boolean(ROUTE_META_AR[pathname]) || pathname.startsWith('/collections/')

export const fabricTitle = (fabric, language = 'en') =>
  language === 'ar'
    ? `${fabric.name} | ${fabric.collection || 'مجموعة'} | SA Studio`
    : `${fabric.name} | ${fabric.collection || 'Collection'} | SA Studio`

export const fabricDescription = (fabric, language = 'en') =>
  language === 'ar'
    ? `اكتشف ${fabric.name}${fabric.collection ? ` من مجموعة ${fabric.collection}` : ''}، من الأقمشة المختارة في استوديو SA بدمشق.`
    : fabric.description || `Explore ${fabric.name}, a curated SA Studio textile available in Damascus.`

// Language versions of one page for hreflang links. Returns [] when the page
// has no Arabic version, so no alternate links are written for it.
export const alternateUrls = (pathname) =>
  hasArabicVersion(pathname)
    ? [
        { hreflang: 'en', href: absoluteUrl(pathname) },
        { hreflang: 'ar', href: absoluteUrl(localizedPath(pathname, 'ar')) },
        { hreflang: 'x-default', href: absoluteUrl(pathname) },
      ]
    : []

// JSON-LD for one page. The Organization, WebSite and showroom entries live
// statically in index.html; this adds the page itself (and its fabric, if any)
// and points back to them by @id.
export function buildPageSchema({ url, title, description, image, product, language = 'en' }) {
  const graph = [
    {
      '@type': 'WebPage',
      '@id': `${url}#webpage`,
      url,
      name: title,
      description,
      inLanguage: language,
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
