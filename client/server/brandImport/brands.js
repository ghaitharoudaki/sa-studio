// One entry per brand site. Adding a brand means adding an entry here, not new
// code. Every host the importer may fetch from must be listed, because the
// server refuses any other address.
//
// listing.urlTemplates   collection page addresses to try for a typed name.
//                        {slug} is the name in lower case with dashes,
//                        {query} is the name exactly as typed (URL-encoded).
// listing.sitemaps       sitemap files whose product links are filtered by
//                        the collection name, for sites whose collection
//                        pages are built by JavaScript.
// listing.pageParam      query parameter for "next page" on long listings.
// listing.searchPost     the site's own search requests (Jannelli&Volpi); their
//                        answers list every design with its collection name.
// panelSheets            murals whose swatch row shows the sheets of one panel:
//                        only the whole panel is kept.
// singleColour           a design with one swatch still gets that one colour.
// productLinkPattern     which links on a collection page are products.
//                        {slug} is replaced by the collection slug.
// variantSuffix          strips the colour part from a product link so that
//                        one fabric is made per design, not per colour.
// swatchPattern          image file names that are a flat swatch or packshot.
//                        Only these are imported; room shots are left out.
// swatchFirstOnly        only the first matching picture is the swatch (the
//                        site's other product pictures are drapes or rooms).
// colorsFromSwatches     each distinct swatch image becomes a colour, named
//                        by colorCodePattern (first capture group).
// colorNamesFromText     add the colour name printed beside its code.
// mainImageOnly          keep one main picture; the rest go in the colours.
// colourLinkPattern      links on a product page that each open one colour
//                        (Texam); their cards give the colour code and picture.
// fullSizeImage          turns a resized picture link into the original.
// category               default category, or a function of the page URL.

const wallpaper = () => 'Wallpaper'
const upholstery = () => 'Upholstery'

const byPath = (rules, fallback) => (url = '') => {
  const path = (() => { try { return new URL(url).pathname.toLowerCase() } catch { return '' } })()
  for (const [pattern, category] of rules) if (pattern.test(path)) return category
  return fallback
}

const JV_HOSTS = ['jannellievolpi.it', 'www.jannellievolpi.it']
const JV_IMAGES = ['content.disignum.it']

export const BRANDS = {
  marburg: {
    name: 'Marburg',
    site: 'https://marburg.com',
    hosts: ['marburg.com', 'www.marburg.com'],
    imageHosts: ['marburg.com', '*.r2.dev'],
    adapter: 'wcStore',
    language: 'en',
    swatchPattern: /_scan/i,
    coloursFromArticles: true,
    category: wallpaper,
  },
  lizzo: {
    name: 'Lizzo',
    site: 'https://www.lizzo.net',
    hosts: ['www.lizzo.net', 'lizzo.net'],
    imageHosts: ['b2b.lizzo.net', 'www.lizzo.net'],
    adapter: 'html',
    listing: { urlTemplates: ['/en/collections/{slug}/', '/colecciones/{slug}/'] },
    productLinkPattern: /\/articulo\/[^/]+\/[^/]+\/SKU-\d+/i,
    variantSuffix: /\/[^/]+\/SKU-\d+\/?$/i,
    swatchPattern: /TELAS/i,
    mainImageOnly: true,
    category: byPath([[/wallpaper|papel|papier/, 'Wallpaper']], 'Upholstery'),
  },
  texam: {
    name: 'Texam Home',
    site: 'https://texamhome.com',
    hosts: ['texamhome.com', 'www.texamhome.com'],
    imageHosts: ['texamhome.com', 'www.texamhome.com'],
    adapter: 'html',
    listing: { urlTemplates: ['/en/{slug}'] },
    // A collection lists its patterns; each pattern page lists its colours.
    // Older collections link patterns as "/en/stone/stone-pattern", newer ones
    // as "/en/kata/shiru"; colour pages ("/en/kata/ka307") are left out.
    productLinkPattern: /^\/en\/[a-z0-9-]+\/(?![a-z]{1,4}\d{2,6}\/?$)[a-z0-9-]+\/?$/i,
    colourLinkPattern: /^\/en\/[a-z0-9-]+\/[a-z]{1,4}\d{2,6}\/?$/i,
    swatchPattern: /\/[A-Z]{1,4}\d{2,6}\.(jpe?g|png|webp)$/i,
    category: wallpaper,
  },
  degrape: {
    name: 'Degrape',
    site: 'https://www.degrape.com',
    hosts: ['www.degrape.com', 'degrape.com'],
    imageHosts: ['cdn.kommerz.io', 'www.degrape.com', 'degrape.com'],
    adapter: 'html',
    listing: { sitemaps: ['/sitemaps/products-1.xml', '/sitemaps/products-2.xml', '/sitemaps/products-3.xml'] },
    productLinkPattern: /^\/[a-z0-9-]+-\d{2}\/?$/i,
    variantSuffix: /-\d{2}\/?$/,
    // The page's own picture is the full-size one; sibling colours are thumbnails.
    swatchPattern: /\/images\/original\//i,
    category: byPath([[/tul|perde/, 'Curtains'], [/duvar/, 'Wallpaper']], 'Upholstery'),
  },
  agena: {
    name: 'Agena',
    site: 'https://www.agenagroup.it',
    hosts: ['www.agenagroup.it', 'agenagroup.it'],
    imageHosts: ['www.agenagroup.it', 'agenagroup.it'],
    adapter: 'html',
    listing: { urlTemplates: ['/catalogo/?search={query}'] },
    productLinkPattern: /^\/(cartedaparati|tessutiarredamento|tappeti)\/[^/?#]+$/i,
    swatchPattern: /\/images\/articoli\//i,
    // "262-unito-120.jpg": each swatch is one colour, named by its article.
    colorsFromSwatches: true,
    colorCodePattern: /\/\d+-([^/]+?)(?:_t)?\.(?:jpe?g|png|webp)$/i,
    mainImageOnly: true,
    category: byPath([[/cartedaparati/, 'Wallpaper']], 'Upholstery'),
  },
  zoffany: {
    name: 'Zoffany',
    site: 'https://www.zoffany.design',
    hosts: ['www.zoffany.design', 'zoffany.design'],
    imageHosts: ['www.zoffany.design', 'trade.sandersondesigngroup.com'],
    adapter: 'html',
    listing: { urlTemplates: ['/fabric/collection/{slug}', '/wallpaper/collection/{slug}'], pageParam: 'p' },
    productLinkPattern: /^\/(fabric|wallpaper|made-to-measure-roman-blinds)\/[a-z0-9-]+-zo[fw]\d{3,}(-\d+)?\/?$/i,
    // One design per code: "orissa-velvet-blue-zof0029-03" is colour 03 of ZOF0029.
    designCode: /-(zo[fw]\d{3,})(?:-\d+)?\/?$/i,
    listingNames: true,
    swatchPattern: /\/catalog\/product\//i,
    swatchFirstOnly: true,
    // Colourways: the row of swatches, named by the reference in each file name.
    colourwaySwatches: '._colourway-swatches',
    colorCodePattern: /^([A-Z]{2,6}\d{3,7})(?:_[a-z0-9]+)?\.(?:jpe?g|png|webp)$/i,
    mainImageOnly: true,
    category: byPath([[/^\/wallpaper/, 'Wallpaper']], 'Upholstery'),
  },
  harlequin: {
    name: 'Harlequin',
    site: 'https://www.harlequin.design',
    hosts: ['www.harlequin.design', 'harlequin.design'],
    imageHosts: ['www.harlequin.design', 'trade.sandersondesigngroup.com'],
    adapter: 'html',
    listing: { urlTemplates: ['/fabric/collection/{slug}', '/wallpaper/collection/{slug}'], pageParam: 'p' },
    productLinkPattern: /^\/(fabric|wallpaper|made-to-measure-roman-blinds)\/[a-z0-9-]+-ha[fw]\d{3,}(-\d+)?\/?$/i,
    // One design per code: "orissa-velvet-blue-zof0029-03" is colour 03 of ZOF0029.
    designCode: /-(ha[fw]\d{3,})(?:-\d+)?\/?$/i,
    listingNames: true,
    swatchPattern: /\/catalog\/product\//i,
    swatchFirstOnly: true,
    // Colourways: the row of swatches, named by the reference in each file name.
    colourwaySwatches: '._colourway-swatches',
    colorCodePattern: /^([A-Z]{2,6}\d{3,7})(?:_[a-z0-9]+)?\.(?:jpe?g|png|webp)$/i,
    mainImageOnly: true,
    category: byPath([[/^\/wallpaper/, 'Wallpaper']], 'Upholstery'),
  },
  arte: {
    name: 'Arte',
    site: 'https://www.arte-international.com',
    hosts: ['www.arte-international.com', 'arte-international.com'],
    imageHosts: ['edge.arte-international.com', 'www.arte-international.com'],
    adapter: 'html',
    listing: { urlTemplates: ['/en/collections/{slug}'], pageParam: 'page' },
    productLinkPattern: /^\/en\/collections\/{slug}\/[^/?#]+\/?$/i,
    // Colour pictures are called Packshot in some collections and Flatshot in
    // others (Sculptura: Sculptura_Shards_42501_Flatshot_Print_HR.jpg).
    swatchPattern: /_(packshot|flatshot)_/i,
    colorsFromSwatches: true,
    colorCodePattern: /_(\d{4,6})_(?:Packshot|Flatshot)_/i,
    colorNamesFromText: true,
    swatchesNameDesign: true,
    mainImageOnly: true,
    // .../media/<id>/conversions/<name>-thumb-square.jpg is a small copy of
    // .../media/<id>/<name>.jpg (the full packshot, about 680 x 1020 px).
    fullSizeImage: (url) => url.replace(/\/conversions\/([^/]+?)-(thumb|medium|fullscreen|hero)[a-z-]*(\.[a-z]+)$/i, '/$1$3'),
    category: wallpaper,
  },
  fine: {
    name: 'Fine (fine.at)',
    site: 'https://www.fine.at',
    hosts: ['www.fine.at', 'fine.at'],
    imageHosts: ['www.fine.at', 'fine.at'],
    adapter: 'html',
    listing: { urlTemplates: ['/en/{slug}.html', '/de/{slug}.html'] },
    productLinkPattern: /\/(kollektion|collection)\/[^/]+\/[^/]+\.html$/i,
    variantSuffix: /-\d+\.html$/i,
    // The large picture of this colour; the others' thumbnails are its colours.
    swatchPattern: /\/media\/produkte\/zoom\//i,
    mainImageOnly: true,
    category: upholstery,
  },
  adawall: {
    name: 'Adawall',
    site: 'https://www.adawall.com.tr',
    hosts: ['www.adawall.com.tr', 'adawall.com.tr'],
    imageHosts: ['www.adawall.com.tr', 'adawall.com.tr'],
    adapter: 'html',
    listing: {
      // /en/wallpaper-collections lists every collection on one page.
      collectionIndex: { path: '/en/wallpaper-collections', maxPages: 1, linkPattern: /^\/en\/wallpaper-collections\/[^/]+\/?$/i },
    },
    note: 'Type a collection name (like Seven or Fulya) or paste a collection or product link.',
    // Older pages end in /product-106, newer ones in a slug like /25101-series-urban-still.
    productLinkPattern: /\/(wallpaper-collections|koleksiyonlar)\/[^/]+\/[^/]+\/?$/i,
    // The h2 reads "7800 | Branches of Tree in Blossom - flower motif wallpaper".
    nameSelector: 'h2.product_title',
    // Newer pages: "25101 Series | Urban Still Design Wallpaper".
    nameReference: /^([A-Z0-9][A-Z0-9-]*)(?:\s+series)?\s*\|\s*(.+?)(?:\s+design)?(?:\s+wallpaper)?(?:\s+-\s+[^-]+)?$/i,
    collectionSelector: 'h2.fs-s',
    collectionPattern: /^(.+?)\s*\//,
    // Colours are /resimler/<size>/Product-Variations/7800-1.jpg (older) or
    // /resimler/<size>/12643/25101-1-.jpg (newer); 800 is the biggest. Room
    // shots (25101-1-int2.jpg, /Products/1__10_.jpg) don't match.
    swatchPattern: /\/resimler\/[0-9x]+\/(?:Product-Variations|\d+)\/[A-Z0-9]+-\d+-?\.(?:jpe?g|png|webp)$/i,
    fullSizeImage: (url) => url.replace(/\/resimler\/[0-9x]+\//i, '/resimler/800/'),
    colorsFromSwatches: true,
    colorCodePattern: /\/([A-Z0-9]+-\d+)-?\.(?:jpe?g|png|webp)$/i,
    mainImageOnly: true,
    category: wallpaper,
  },
  jannellivolpi: {
    name: 'Jannelli&Volpi',
    site: 'https://jannellievolpi.it',
    hosts: JV_HOSTS,
    imageHosts: JV_IMAGES,
    adapter: 'html',
    listing: {
      searchPost: [
        { endpoint: '/en/ajax/ricerca_collezioni/', referer: '/en/disegni/' },
        { endpoint: '/en/ajax/ricerca_collezioni_f/', referer: '/en/disegni_f/' },
      ],
    },
    note: 'Type a collection name such as "Cromie" or "JV 102 Cromie", or paste a design link.',
    productLinkPattern: /\/dettaglio-disegno\//i,
    swatchPattern: /SCAN_/i,
    colorsFromSwatches: true,
    // Murals: the swatch row shows the sheets one panel is cut into, not
    // colours. Keep only the whole panel, and one colour when only one is shown.
    panelSheets: true,
    singleColour: true,
    mainImageOnly: true,
    colorCodePattern: /SCAN_([A-Z0-9]+)\./i,
    category: byPath([[/disegni_f|tessut|fabric/, 'Upholstery']], 'Wallpaper'),
  },
  code: {
    name: 'CO.DE',
    site: 'https://www.codewall.it',
    hosts: ['www.codewall.it', 'codewall.it'],
    imageHosts: [...JV_IMAGES, 'www.codewall.it'],
    adapter: 'html',
    // The design list is the same search as Jannelli&Volpi's, drawn as cards.
    listing: { searchPost: [{ endpoint: '/en/ajax/ricerca_collezioni/', referer: '/en/disegni/' }] },
    searchExample: '"Ribot" or "Volterra"',
    note: 'Type a design name such as "Ribot", or paste a design link.',
    productLinkPattern: /\/dettaglio-(disegno|parato)\//i,
    // Design pages have no h1: the name is the h2, the collection the breadcrumb.
    nameSelector: 'h2',
    collectionSelector: 'a[href*="/collezioni/?c="]',
    // Colours show as THUMB_RR_00001; FILE_RR_00001 is the full-size picture.
    swatchPattern: /\/(FILE|THUMB)_/i,
    fullSizeImage: (url) => url.replace('/THUMB_', '/FILE_'),
    colorsFromSwatches: true,
    colorCodePattern: /(?:FILE|THUMB)_(?:[A-Z]+_)?([A-Z0-9]+)\./i,
    mainImageOnly: true,
    category: wallpaper,
  },
  palazzo: {
    name: 'Palazzo Fabric',
    site: 'https://www.palazzofabric.com',
    hosts: ['www.palazzofabric.com', 'palazzofabric.com'],
    imageHosts: ['www.palazzofabric.com', 'palazzofabric.com'],
    adapter: 'html',
    // Collections are product categories ("Design Studio"); each card is one
    // design whose colours sit under it ("/product/arezzo/arezzo-05/").
    // Design pages don't name their collection: the "Collections" filter on
    // /collections/ does. Most collections hold one design of the same name.
    listing: { urlTemplates: ['/product-category/{slug}/'], pageParam: 'page', collectionFilter: '/collections/' },
    collectionFromName: true,
    note: 'Type a collection name (like Design Studio) or paste a collection or design link.',
    productLinkPattern: /^\/product\/[a-z0-9-]+\/?$/i,
    colourLinkPattern: /^\/product\/[a-z0-9-]+\/[a-z0-9-]+\/?$/i,
    colourLinksUnderPage: true,
    swatchPattern: /\/uploads\/products\/\d+\/(main|variation)/i,
    // "variation-21616-600x708.webp" is a resized copy of "variation-21616.jpg".
    fullSizeImage: (url) => url.replace(/-\d+x\d+\.(webp|jpe?g|avif)$/i, '.jpg'),
    category: byPath([[/curtain|perde/, 'Curtains'], [/outdoor/, 'Outdoor Upholstery']], 'Upholstery'),
  },
  armanicasawall: {
    name: 'Armani Casa wallcoverings',
    site: 'https://www.armanicasa-wallcoverings.com',
    hosts: ['www.armanicasa-wallcoverings.com', 'armanicasa-wallcoverings.com', ...JV_HOSTS],
    imageHosts: JV_IMAGES,
    adapter: 'html',
    listing: null,
    note: 'Made by Jannelli&Volpi. Paste product page links.',
    // The h1 is the maker's banner; the design name is the h2.
    nameSelector: 'h2',
    collectionSelector: 'a[href*="/collezione/"]',
    // Colour pages (dettaglio-parato) are colours of one design, not designs.
    productLinkPattern: /\/dettaglio-disegno\//i,
    swatchPattern: /SCAN_/i,
    colorsFromSwatches: true,
    colorCodePattern: /SCAN_([A-Z0-9]+)\./i,
    category: wallpaper,
  },
  rubelli: {
    name: 'Armani Casa textiles (Rubelli)',
    site: 'https://www.rubelli.com',
    hosts: ['www.rubelli.com', 'rubelli.com'],
    imageHosts: ['cdn.rubelli.com'],
    adapter: 'html',
    listing: null,
    note: 'Rubelli asks bots not to read its collection filters. Paste product page links.',
    productLinkPattern: /^\/en\/[a-z0-9-]+-[a-z]{1,3}\d{3,}\/?$/i,
    swatchPattern: /cdn\.rubelli\.com/i,
    mainImageOnly: true,
    category: upholstery,
  },
  casamance: {
    name: 'Casamance',
    site: 'https://www.casamance.com',
    hosts: ['www.casamance.com', 'casamance.com'],
    imageHosts: ['www.casamance.com', 'casamance.com'],
    adapter: 'html',
    listing: {
      // casamance.com/en/collections lists the current collections, 36 a page.
      collectionIndex: { path: '/en/collections', pageParam: 'p', maxPages: 10, linkPattern: /\/collections\/single\/view\/id\/\d+/i },
    },
    note: 'Type a current collection name (like Racines) or paste a collection or product link.',
    productLinkPattern: /\/catalog\/product\/view\/id\/\d+/i,
    // Product pictures live under /media/catalog/product/ (the rest of
    // /media/ is menu and banner art).
    swatchPattern: /\/media\/catalog\/product\/|zoom/i,
    // The product's own main picture, from the shop's media endpoint
    // (/swatches/ajax/media/?product_id=…). Other pictures on the page are
    // room shots or other designs.
    mainImageFromMedia: (id) => `https://www.casamance.com/en/swatches/ajax/media/?product_id=${encodeURIComponent(id)}`,
    mainImageOnly: true,
    // Product links redirect to a colour page whose address no longer says
    // "papier-peint", so the "Wallpaper CASAMANCE" line under the name decides.
    category: (url, lines = []) => (
      /papier|wallpaper|wallcovering|panoramique/i.test(url)
      || lines.slice(0, 80).some((line) => /^(wallpaper|wallpanel|wallcovering)s?\b.{0,20}casamance$/i.test(line))
        ? 'Wallpaper'
        : 'Upholstery'),
  },
  robertocavalli: {
    name: 'Roberto Cavalli Home wallpaper',
    site: 'https://robertocavalli.emilianaparati.com',
    hosts: ['robertocavalli.emilianaparati.com'],
    imageHosts: ['robertocavalli.emilianaparati.com'],
    adapter: 'imageList',
    listing: {},
    note: 'Paste a collection page link (collezione.asp?ID=…). The site lists codes and pictures only, so specs stay empty.',
    imageLinkPattern: /\/parati\/[^/]+\.jpe?g$/i,
    // The site lists colour codes only, with no design names, so which codes
    // are colours of one design was read from the pictures. Collection page
    // ID -> designs, each a list of codes in the order the site shows them.
    designGroups: {
      175: [
        ['RC19001', 'RC19002', 'RC19004', 'RC19005', 'RC19006', 'RC19007', 'RC19008'],
        ['RC19023', 'RC19026', 'RC19025', 'RC19024', 'RC19027'],
        ['RC19065', 'RC19066', 'RC19067', 'RC19068', 'RC19069', 'RC19070', 'RC19071', 'RC19072'],
        ['RC19041', 'RC19042', 'RC19043', 'RC19050', 'RC19044', 'RC19045', 'RC19046', 'RC19047'],
        ['RC19052', 'RC19053', 'RC19054', 'RC19061', 'RC19055', 'RC19056', 'RC19057'],
        ['RC19009', 'RC19013', 'RC19012', 'RC19010', 'RC19011', 'RC19014'],
        ['RC19019', 'RC19018', 'RC19017', 'RC19020', 'RC19021', 'RC19016'],
        ['RC19040', 'RC19037', 'RC19038', 'RC19039', 'RC19034', 'RC19035', 'RC19036'],
      ],
    },
    category: wallpaper,
  },
}

export const getBrand = (id) => (Object.hasOwn(BRANDS, id) ? BRANDS[id] : null)

export const publicBrandList = () => Object.entries(BRANDS).map(([id, brand]) => ({
  id,
  name: brand.name,
  site: brand.site,
  canSearchByName: Boolean(brand.adapter === 'wcStore' || brand.listing?.urlTemplates?.length || brand.listing?.sitemaps?.length || brand.listing?.collectionIndex || brand.listing?.searchPost?.length),
  note: brand.note || '',
}))
