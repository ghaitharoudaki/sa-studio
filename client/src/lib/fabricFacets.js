// Filter facets and display helpers for the fabric catalogue. Everything here
// is worked out from data the site already loads (categories, collection,
// specs.Composition and color_groups).
import { COLOUR_ORDER, getFabricColours } from './colourGroups.js'

// Supplier composition strings come in many shapes: "59 % li ; 41 % co",
// "100% Polyester", "Linen 70%, Cotton 30%". Each fibre code or word maps to
// one fibre family that the filter and the product page can show.
const FIBRE_ALIASES = {
  linen: ['li', 'lin', 'linen', 'lino', 'leinen', 'flax'],
  cotton: ['co', 'cot', 'cotton', 'coton', 'cotone', 'baumwolle'],
  polyester: ['pes', 'pl', 'pe', 'poly', 'polyester', 'poliestere', 'trevira', 'fr polyester'],
  viscose: ['vi', 'cv', 'vis', 'viscose', 'viscosa', 'rayon', 'modal', 'md', 'cmd', 'lyocell', 'ly', 'cly'],
  silk: ['se', 'si', 'silk', 'soie', 'seta', 'seide'],
  wool: ['wo', 'wv', 'wool', 'laine', 'lana', 'wolle', 'mohair', 'wm', 'cashmere', 'wk'],
  acrylic: ['pan', 'pc', 'ac', 'acrylic', 'acrylique', 'acrilico', 'dralon'],
  nylon: ['pa', 'nylon', 'polyamide', 'poliammide'],
  elastane: ['ea', 'el', 'elastane', 'spandex'],
  jute: ['ju', 'jute'],
  polypropylene: ['pp', 'polypropylene'],
  polyurethane: ['pu', 'polyurethane'],
  metal: ['mtf', 'metal', 'metallic', 'lurex'],
  other: ['other', 'other fibres', 'autres', 'autres fibres', 'altre', 'altre fibre', 'af'],
}

// Rare fibres share one "Other fibres" chip in the filter.
const FILTER_GROUP = { elastane: 'other', jute: 'other', polypropylene: 'other', polyurethane: 'other', metal: 'other' }

const ALIAS_TO_FIBRE = Object.fromEntries(
  Object.entries(FIBRE_ALIASES).flatMap(([fibre, aliases]) => aliases.map((alias) => [alias, fibre])),
)

// The order fibres are listed in the filter.
export const FIBRE_ORDER = ['linen', 'cotton', 'velvet', 'silk', 'wool', 'viscose', 'polyester', 'acrylic', 'nylon', 'other']

const FIBRE_LABELS = {
  en: {
    linen: 'Linen', cotton: 'Cotton', velvet: 'Velvet', silk: 'Silk', wool: 'Wool', viscose: 'Viscose',
    polyester: 'Polyester', acrylic: 'Acrylic', nylon: 'Nylon', other: 'Other fibres',
    elastane: 'Elastane', jute: 'Jute', polypropylene: 'Polypropylene', polyurethane: 'Polyurethane', metal: 'Metallic',
  },
  ar: {
    linen: 'كتان', cotton: 'قطن', velvet: 'مخمل', silk: 'حرير', wool: 'صوف', viscose: 'فيسكوز',
    polyester: 'بوليستر', acrylic: 'أكريليك', nylon: 'نايلون', other: 'ألياف أخرى',
    elastane: 'إيلاستين', jute: 'جوت', polypropylene: 'بولي بروبيلين', polyurethane: 'بولي يوريثان', metal: 'خيوط معدنية',
  },
}

export const fibreLabel = (fibre, language = 'en') => FIBRE_LABELS[language]?.[fibre] || FIBRE_LABELS.en[fibre] || fibre

const normalizeToken = (value = '') => String(value)
  .normalize('NFD')
  .replace(/[̀-ͯ]/g, '')
  .toLowerCase()
  .replace(/[^a-z ]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()

// Words that can sit next to a fibre name without changing it.
const QUALIFIERS = new Set(['fr', 'recycled', 'organic', 'pure', 'trevira', 'cs', 'flame', 'retardant'])

// Returns { fibre, exact }: exact is false when the fibre was guessed from one
// word of a longer phrase, so the product page keeps the supplier's wording.
const resolveFibre = (word) => {
  const token = normalizeToken(word)
  if (!token) return { fibre: null, exact: false }
  if (ALIAS_TO_FIBRE[token]) return { fibre: ALIAS_TO_FIBRE[token], exact: true }
  const words = token.split(' ')
  const known = words.filter((part) => part.length > 1 && ALIAS_TO_FIBRE[part])
  if (known.length === 1) {
    const exact = words.every((part) => part === known[0] || QUALIFIERS.has(part))
    return { fibre: ALIAS_TO_FIBRE[known[0]], exact }
  }
  return { fibre: null, exact: false }
}

// Splits a composition string into [{ fibre, label, percent }] parts.
// Unknown words are kept as written so nothing is silently dropped.
export const parseComposition = (raw = '') => {
  const text = String(raw || '').trim()
  if (!text) return []
  const chunks = text.split(/[;,/+|]|\s-\s|\band\b|\bet\b/i).map((chunk) => chunk.trim()).filter(Boolean)
  return chunks.map((chunk) => {
    const percentMatch = chunk.match(/(\d+(?:[.,]\d+)?)\s*%/)
    const percent = percentMatch ? Number(percentMatch[1].replace(',', '.')) : null
    const word = chunk.replace(/(\d+(?:[.,]\d+)?)\s*%/, '').replace(/\d+/g, '').trim()
    const { fibre, exact } = resolveFibre(word)
    return { fibre, exact, raw: word, percent }
  }).filter((part) => part.raw || part.percent != null)
}

// "59 % li ; 41 % co" -> "59% linen, 41% cotton" (or Arabic). Strings that
// can't be read are returned tidied but otherwise unchanged.
export const formatComposition = (raw = '', language = 'en') => {
  const parts = parseComposition(raw)
  // Only rewrite when every part is a fibre we recognise; otherwise keep the original.
  if (!parts.length || parts.some((part) => !part.fibre || !part.exact)) return String(raw || '').trim()
  const pieces = parts.map((part) => {
    const name = fibreLabel(part.fibre, language)
    const lowered = language === 'en' ? name.toLowerCase() : name
    return part.percent != null ? `${part.percent}% ${lowered}` : lowered
  })
  return pieces.join(language === 'ar' ? '، ' : ', ')
}

const VELVET_PATTERN = /velvet|velours|velluto|samt|mokett|moquette|chenille|مخمل/i

// Fibre families a fabric belongs to, for the Composition filter.
export const getFabricFibres = (fabric) => {
  const fibres = new Set()
  for (const part of parseComposition(fabric?.specs?.Composition || fabric?.specs?.Material || '')) {
    if (part.fibre) fibres.add(FILTER_GROUP[part.fibre] || part.fibre)
  }
  const text = [fabric?.name, fabric?.description, fabric?.specs?.Composition, fabric?.specs?.Material].join(' ')
  if (VELVET_PATTERN.test(text)) fibres.add('velvet')
  return [...fibres]
}

// Facet lists with counts, for the filter sheet and the desktop rail.
// Collection names are typed by hand ("Amorgos" and "AMORGOS"), so they are
// grouped without regard to case or extra spaces.
export const collectionKey = (name = '') => String(name).trim().replace(/\s+/g, ' ').toLocaleUpperCase()

export const buildFacets = (fabrics = []) => {
  const usage = new Map()
  const collectionCounts = new Map()
  const collectionSpellings = new Map()
  const fibres = new Map()
  const colours = new Map()
  for (const fabric of fabrics) {
    for (const category of fabric.categories || []) usage.set(category, (usage.get(category) || 0) + 1)
    if (fabric.collection) {
      const key = collectionKey(fabric.collection)
      collectionCounts.set(key, (collectionCounts.get(key) || 0) + 1)
      const spellings = collectionSpellings.get(key) || new Map()
      const spelling = fabric.collection.trim().replace(/\s+/g, ' ')
      spellings.set(spelling, (spellings.get(spelling) || 0) + 1)
      collectionSpellings.set(key, spellings)
    }
    for (const fibre of getFabricFibres(fabric)) fibres.set(fibre, (fibres.get(fibre) || 0) + 1)
    for (const colour of getFabricColours(fabric)) colours.set(colour, (colours.get(colour) || 0) + 1)
  }
  // [key, count, label]: the label is the most used spelling.
  const collections = [...collectionCounts.entries()].map(([key, count]) => {
    const label = [...collectionSpellings.get(key).entries()].sort((a, b) => b[1] - a[1])[0][0]
    return [key, count, label]
  })
  const byCount = (a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]))
  return {
    usage: [...usage.entries()].sort(byCount),
    collections: collections.sort((a, b) => a[2].localeCompare(b[2])),
    fibres: [...fibres.entries()].sort((a, b) => FIBRE_ORDER.indexOf(a[0]) - FIBRE_ORDER.indexOf(b[0])),
    colours: COLOUR_ORDER.filter((colour) => colours.has(colour)).map((colour) => [colour, colours.get(colour)]),
  }
}

// Reads a comma-separated list from the address bar.
export const readListParam = (searchParams, key) => (searchParams.get(key) || '')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean)
  .filter((value) => value !== 'All')

export const matchesFacets = (fabric, { usage = [], collections = [], fibres = [], colours = [] }) => {
  if (usage.length && !usage.some((value) => fabric.categories?.includes(value))) return false
  if (collections.length && !collections.includes(collectionKey(fabric.collection))) return false
  if (fibres.length) {
    const own = getFabricFibres(fabric)
    if (!fibres.some((value) => own.includes(value))) return false
  }
  if (colours.length) {
    const own = getFabricColours(fabric)
    if (!colours.some((value) => own.includes(value))) return false
  }
  return true
}

// Supplier descriptions sometimes run sentences together ("shapes.If").
// Adds the missing space without touching decimals, URLs or initials.
export const tidyDescription = (text = '') => String(text || '')
  .replace(/([a-zÀ-ɏ)])([.!?])([A-ZÀ-Þ])/g, '$1$2 $3')
  .replace(/\s{2,}/g, ' ')
  .trim()
