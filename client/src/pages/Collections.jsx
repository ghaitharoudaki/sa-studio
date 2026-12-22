import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useSearchParams, useLocation } from 'react-router-dom'
import { getWebpSource } from '../data/fabrics'
import { useSite } from '../context/SiteContext'
import { formatCount, getCategoryTranslationKey } from '../lib/i18nHelpers'
import { buildFacets, collectionKey, fibreLabel, formatComposition, matchesFacets, readListParam } from '../lib/fabricFacets'
import { COLOUR_DOTS, cardPhoto, colourLabel } from '../lib/colourGroups'
import { collectionsCopy } from '../lib/collectionsCopy'
import { genericBookingMessage, whatsappLink } from '../lib/booking'
import SEO from '../components/SEO'
import { useFavorites } from '../hooks/useFavorites'
import { useModalBehavior } from '../hooks/useModalBehavior'
import './Collections.css'

const PAGE_SIZE = 24
const FACET_PARAMS = ['category', 'collection', 'colour', 'fibre']

const normalizeSearchText = (value = '') => String(value)
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .trim()
  .replace(/\s+/g, ' ')

const getSearchFields = (fabric) => [
  fabric.name,
  fabric.collection,
  fabric.reference,
  fabric.description,
  ...(fabric.categories || []),
  ...Object.values(fabric.specs || {}),
].map(normalizeSearchText).filter(Boolean)

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// A fabric matches if the whole phrase appears, or if every word of the query
// starts a word somewhere in its fields (in any order). Unicode-aware, so it
// works for Arabic as well as Latin text.
const matchesQuery = (fabric, rawQuery) => {
  const query = normalizeSearchText(rawQuery)
  if (!query) return true
  const fields = getSearchFields(fabric)
  if (fields.join(' ').includes(query)) return true
  return query.split(' ').every((token) => {
    const wordStart = new RegExp(`(?:^|[^\\p{L}\\p{N}])${escapeRegex(token)}`, 'u')
    return fields.some((field) => wordStart.test(field))
  })
}

function HeartIcon({ filled = false }) {
  return (
    <svg viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78Z" />
    </svg>
  )
}


// One design in the grid: tall image, name, then its collection, as on Arte.
// photo is the colour picked in the filter, or the design's main photo.
function FabricCard({ fabric, photo, compareIds, onToggleCompare, eager = false }) {
  const { t, tf, language } = useSite()
  const { c } = collectionsCopy(language)
  const { isFavorite, toggleFavorite } = useFavorites()
  const location = useLocation()
  const to = { pathname: `/collections/${fabric.id}`, search: location.search }
  const favorite = isFavorite(fabric.id)
  const comparing = compareIds.includes(fabric.id)
  // Collection name, else a readable composition; nothing rather than a filler label.
  const detail = fabric.collection
    ? `${c('collectionLabel')} ${fabric.collection}`
    : formatComposition(fabric.specs?.Composition || fabric.specs?.Material, language)

  return (
    <article className="cat-card">
      <div className={`cat-card-media ${fabric.texture || 'tex-forest'}`}>
        <Link to={to} className="cat-card-media-link" tabIndex={-1} aria-hidden="true">
          {photo ? (
            <picture>
              {getWebpSource(photo) && <source srcSet={getWebpSource(photo)} type="image/webp" />}
              <img
                src={photo}
                alt=""
                loading={eager ? 'eager' : 'lazy'}
                decoding="async"
              />
            </picture>
          ) : null}
        </Link>
        <div className={`cat-card-actions ${favorite || comparing ? 'is-pinned' : ''}`}>
          <button
            type="button"
            className={`cat-card-icon ${favorite ? 'is-on' : ''}`}
            onClick={() => toggleFavorite(fabric.id)}
            aria-label={tf(favorite ? 'removeFavoriteNamed' : 'addFavoriteNamed', { name: fabric.name })}
            aria-pressed={favorite}
          >
            <HeartIcon filled={favorite} />
          </button>
          <button
            type="button"
            className={`cat-card-icon ${comparing ? 'is-on' : ''}`}
            onClick={() => onToggleCompare(fabric.id)}
            aria-pressed={comparing}
            aria-label={`${comparing ? t('compareRemoveFrom') : t('compareAdd')}: ${fabric.name}`}
            title={comparing ? t('compareRemoveFrom') : t('compareAdd')}
          >
            <CompareIcon on={comparing} />
          </button>
        </div>
      </div>
      <Link to={to} className="cat-card-copy">
        <h2>{fabric.name}</h2>
        {detail && <p>{detail}</p>}
      </Link>
    </article>
  )
}

// One collection: its first photographed design, "Collection" above the name.
function CollectionCard({ collection, onOpen, eager = false }) {
  const { language } = useSite()
  const { c, cf } = collectionsCopy(language)
  const cover = collection.cover
  return (
    <article className="cat-card is-collection">
      <button type="button" className="cat-card-whole" onClick={() => onOpen(collection.key)} aria-label={cf('openCollection', { name: collection.label })}>
        <span className={`cat-card-media ${cover?.texture || 'tex-forest'}`}>
          {collection.photo ? (
            <picture>
              {getWebpSource(collection.photo) && <source srcSet={getWebpSource(collection.photo)} type="image/webp" />}
              <img src={collection.photo} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" />
            </picture>
          ) : null}
        </span>
        <span className="cat-card-copy">
          <small>{c('collectionLabel')}</small>
          <strong>{collection.label}</strong>
        </span>
      </button>
    </article>
  )
}

function CompareIcon({ on = false }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.5" y="5" width="7" height="14" fill={on ? 'currentColor' : 'none'} />
      <rect x="13.5" y="5" width="7" height="14" fill={on ? 'currentColor' : 'none'} />
    </svg>
  )
}

function ChevronIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4.2-4.2" />
    </svg>
  )
}

function GridIcon({ count }) {
  // 2 per row: one outlined square; 4 per row: four filled squares, as on Arte.
  return count === 2 ? (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true"><rect x="1.5" y="1.5" width="17" height="17" /></svg>
  ) : (
    <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><rect x="1" y="1" width="8.2" height="8.2" /><rect x="10.8" y="1" width="8.2" height="8.2" /><rect x="1" y="10.8" width="8.2" height="8.2" /><rect x="10.8" y="10.8" width="8.2" height="8.2" /></svg>
  )
}

function ComparisonDialog({ fabrics, onClose, onRemove }) {
  const { t } = useSite()
  const [showDetails, setShowDetails] = useState(false)
  const closeRef = useRef(null)
  useModalBehavior(onClose, closeRef)

  // Removing fabrics can drop the selection below two; close instead of showing a near-empty table.
  const tooFew = fabrics.length < 2
  useEffect(() => {
    if (tooFew) onClose()
  }, [tooFew, onClose])
  const specKeys = [...new Set(fabrics.flatMap((fabric) => Object.keys(fabric.specs || {})))]
  const detailRows = [
    { label: t('compareDescription'), values: fabrics.map((fabric) => fabric.description || '—') },
    { label: t('compareCollection'), values: fabrics.map((fabric) => fabric.collection || '—') },
    { label: t('compareColorVariants'), values: fabrics.map((fabric) => fabric.colorCount || (fabric.image ? t('compareGalleryAvailable') : t('compareUnavailable'))) },
    ...specKeys.map((key) => ({ label: key, values: fabrics.map((fabric) => fabric.specs?.[key] || '—') })),
  ]

  // Rendered at the end of <body> so it sits above the bottom nav and compare bar.
  return createPortal(
    <div className="comparison-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="comparison-dialog" role="dialog" aria-modal="true" aria-labelledby="comparison-title">
        <div className="comparison-dialog-header">
          <div>
            <p className="eyebrow">{t('compareEyebrow')}</p>
            <h2 id="comparison-title">{t('compareTitle')}</h2>
          </div>
          <div className="comparison-dialog-actions">
            <button type="button" className="comparison-details-toggle" onClick={() => setShowDetails((current) => !current)} aria-expanded={showDetails}>
              {showDetails ? t('hideCompareDetails') : t('compareDetails')}
            </button>
            <button ref={closeRef} type="button" className="comparison-close" onClick={onClose} aria-label={t('close')}>×</button>
          </div>
        </div>
        <div className="comparison-mobile-products">
          {fabrics.map((fabric) => (
            <article className="comparison-mobile-product" key={fabric.id}>
              <div className={`comparison-mobile-image ${fabric.texture || 'tex-forest'}`}>
                {fabric.image ? (
                  <picture>
                    {getWebpSource(fabric.image) && <source srcSet={getWebpSource(fabric.image)} type="image/webp" />}
                    <img src={fabric.image} alt={`${t('compareImageAlt')}: ${fabric.name}`} loading="lazy" decoding="async" />
                  </picture>
                ) : null}
              </div>
              <strong>{fabric.name}</strong>
              <button type="button" onClick={() => onRemove(fabric.id)}>{t('compareRemove')}</button>
            </article>
          ))}
        </div>
        {showDetails && (
          <div className="comparison-mobile-details is-visible">
            {detailRows.map((row) => (
              <section className="comparison-mobile-detail-row" key={row.label}>
                <h3>{row.label}</h3>
                <div>
                  {row.values.map((value, index) => <p key={`${row.label}-${fabrics[index].id}`}><strong>{fabrics[index].name}</strong>{value}</p>)}
                </div>
              </section>
            ))}
            <section className="comparison-mobile-detail-row">
              <h3>{t('compareBook')}</h3>
              <div>
                {fabrics.map((fabric) => <p key={fabric.id}><strong>{fabric.name}</strong><Link to={`/collections/${fabric.id}`} className="comparison-booking-link">{t('compareViewBook')}</Link></p>)}
              </div>
            </section>
          </div>
        )}
        <div className="comparison-table-wrap">
          <table className="comparison-table">
            <thead>
              <tr>
                <th scope="col">{t('compareDetail')}</th>
                {fabrics.map((fabric) => (
                  <th scope="col" key={fabric.id}>
                    <div className="comparison-product">
                      {fabric.image ? (
                        <picture>
                          {getWebpSource(fabric.image) && <source srcSet={getWebpSource(fabric.image)} type="image/webp" />}
                          <img src={fabric.image} alt={`${t('compareImageAlt')}: ${fabric.name}`} loading="lazy" decoding="async" />
                        </picture>
                      ) : <div className={`comparison-product-placeholder ${fabric.texture || 'tex-forest'}`} />}
                      <strong>{fabric.name}</strong>
                      <button type="button" onClick={() => onRemove(fabric.id)}>{t('compareRemove')}</button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr><th scope="row">{t('compareDescription')}</th>{fabrics.map((fabric) => <td key={fabric.id}>{fabric.description || '—'}</td>)}</tr>
              <tr><th scope="row">{t('compareCollection')}</th>{fabrics.map((fabric) => <td key={fabric.id}>{fabric.collection || '—'}</td>)}</tr>
              <tr><th scope="row">{t('compareColorVariants')}</th>{fabrics.map((fabric) => <td key={fabric.id}>{fabric.colorCount || (fabric.image ? t('compareGalleryAvailable') : t('compareUnavailable'))}</td>)}</tr>
              {specKeys.map((key) => <tr key={key}><th scope="row">{key}</th>{fabrics.map((fabric) => <td key={fabric.id}>{fabric.specs?.[key] || '—'}</td>)}</tr>)}
              <tr><th scope="row">{t('compareBook')}</th>{fabrics.map((fabric) => <td key={fabric.id}><Link to={`/collections/${fabric.id}`} className="comparison-booking-link">{t('compareViewBook')}</Link></td>)}</tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>,
    document.body,
  )
}

function FilterIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
      <path d="M4 6h16M7 12h10M10 18h4" />
    </svg>
  )
}


// One filter group: a title that folds the list, square tick boxes, and
// "More" after the first five, as on Arte.
const VISIBLE_OPTIONS = 5

function FacetGroup({ id, title, options, selected, onToggle, visibleCount = VISIBLE_OPTIONS, className = '' }) {
  const { language } = useSite()
  const { c } = collectionsCopy(language)
  const [open, setOpen] = useState(true)
  const [expanded, setExpanded] = useState(false)
  if (!options.length) return null
  const selectedHidden = options.slice(visibleCount).some((option) => selected.includes(option.value))
  const showAll = expanded || selectedHidden
  const visible = showAll ? options : options.slice(0, visibleCount)
  return (
    <section className={`cat-facet ${open ? 'is-open' : ''}`}>
      <h3 className="cat-facet-title">
        <button type="button" aria-expanded={open} aria-controls={`${id}-list`} onClick={() => setOpen((current) => !current)}>
          <span>{title}</span>
          <ChevronIcon />
        </button>
      </h3>
      <div id={`${id}-list`} hidden={!open}>
        <ul className={`cat-facet-list ${className}`}>
          {visible.map((option) => {
            const isOn = selected.includes(option.value)
            return (
              <li key={option.value}>
                <label className="cat-check">
                  <input type="checkbox" checked={isOn} onChange={() => onToggle(option.value)} />
                  {option.dot && <span className="cat-check-dot" style={{ backgroundColor: option.dot }} aria-hidden="true" />}
                  <span className="cat-check-label">{option.label}</span>
                  <span className="cat-check-count">{option.count}</span>
                </label>
              </li>
            )
          })}
        </ul>
        {options.length > visibleCount && !selectedHidden && (
          <button type="button" className="cat-facet-more" onClick={() => setExpanded((current) => !current)} aria-expanded={showAll}>
            {showAll ? c('less') : c('more')}
          </button>
        )}
      </div>
    </section>
  )
}

function FacetGroups({ idPrefix, facetOptions, filters, onToggle }) {
  const { t, language } = useSite()
  const { c } = collectionsCopy(language)
  return (
    <>
      <FacetGroup id={`${idPrefix}-usage`} title={t('usage')} options={facetOptions.usage} selected={filters.usage} onToggle={(value) => onToggle('category', value)} />
      {facetOptions.colours.length > 1 && (
        <FacetGroup id={`${idPrefix}-colour`} title={c('colour')} options={facetOptions.colours} selected={filters.colours} onToggle={(value) => onToggle('colour', value)} visibleCount={facetOptions.colours.length} className="is-colours" />
      )}
      <FacetGroup id={`${idPrefix}-collection`} title={t('collectionFilter')} options={facetOptions.collections} selected={filters.collections} onToggle={(value) => onToggle('collection', value)} />
      {facetOptions.fibres.length > 1 && (
        <FacetGroup id={`${idPrefix}-fibre`} title={t('composition')} options={facetOptions.fibres} selected={filters.fibres} onToggle={(value) => onToggle('fibre', value)} />
      )}
    </>
  )
}

// Numbered pages with « and », first and last always shown.
function pageList(page, count) {
  if (count <= 7) return Array.from({ length: count }, (_, index) => index + 1)
  const pages = new Set([1, 2, count - 1, count, page - 1, page, page + 1])
  const sorted = [...pages].filter((value) => value >= 1 && value <= count).sort((a, b) => a - b)
  return sorted.flatMap((value, index) => (index > 0 && value - sorted[index - 1] > 1 ? ['gap', value] : [value]))
}

function Pagination({ page, count, onGo }) {
  const { language } = useSite()
  const { c, cf } = collectionsCopy(language)
  if (count <= 1) return null
  return (
    <nav className="cat-pagination" aria-label={c('pagination')}>
      <button type="button" className="cat-page-step" onClick={() => onGo(page - 1)} disabled={page === 1} aria-label={c('previousPage')}>
        <span aria-hidden="true">«</span>
      </button>
      {pageList(page, count).map((value, index) => (value === 'gap' ? (
        <span key={`gap-${index}`} className="cat-page-gap" aria-hidden="true">…</span>
      ) : (
        <button
          key={value}
          type="button"
          className={`cat-pager-num ${value === page ? 'is-current' : ''}`}
          onClick={() => onGo(value)}
          aria-label={cf('pageN', { n: value })}
          aria-current={value === page ? 'page' : undefined}
        >
          {value}
        </button>
      )))}
      <button type="button" className="cat-page-step" onClick={() => onGo(page + 1)} disabled={page === count} aria-label={c('nextPage')}>
        <span aria-hidden="true">»</span>
      </button>
    </nav>
  )
}

// Full-screen panel used for Filter on phones and tablets.
function BottomSheet({ id, title, closeLabel, onClose, footer, className = '', children }) {
  const closeRef = useRef(null)
  useModalBehavior(onClose, closeRef)
  // Rendered at the end of <body> so it covers the bottom nav and its footer stays visible.
  return createPortal(
    <div className={`sheet-backdrop ${className}`} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="sheet" role="dialog" aria-modal="true" aria-labelledby={`${id}-title`}>
        <div className="sheet-header">
          <h2 id={`${id}-title`}>{title}</h2>
          <button ref={closeRef} type="button" className="sheet-close" onClick={onClose} aria-label={closeLabel}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-footer">{footer}</div>}
      </section>
    </div>,
    document.body,
  )
}

const SORT_OPTIONS = [
  { value: 'featured', key: 'sortFeatured' },
  { value: 'newest', key: 'sortNewest' },
  { value: 'oldest', key: 'sortOldest' },
  { value: 'relevant', key: 'sortRelevant', needsQuery: true },
]

const restoreScrollKey = 'sa-studio-collections-scroll'
const perRowKey = 'sa-studio-collections-per-row'

export default function Collections() {
  const { t, tf, language, fabrics, isLoadingFabrics, fabricsError, reloadFabrics } = useSite()
  const { c, cf } = collectionsCopy(language)
  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()
  const [compareIds, setCompareIds] = useState(() => {
    try { return JSON.parse(localStorage.getItem('sa-studio-compare') || '[]').slice(0, 4) } catch { return [] }
  })
  const [showComparison, setShowComparison] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const [perRow, setPerRow] = useState(() => {
    try { return localStorage.getItem(perRowKey) === '2' ? 2 : 4 } catch { return 4 }
  })
  const restoredFilters = useRef(false)
  const resultsRef = useRef(null)

  // The filter panel is for phones and tablets; close it if the window grows to the desktop rail.
  useEffect(() => {
    if (!window.matchMedia) return undefined
    const desktop = window.matchMedia('(min-width: 1024px)')
    const onChange = () => { if (desktop.matches) setFilterOpen(false) }
    desktop.addEventListener('change', onChange)
    return () => desktop.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    try { localStorage.setItem(perRowKey, String(perRow)) } catch { /* optional preference */ }
  }, [perRow])

  const pageParam = parseInt(searchParams.get('page') || '1', 10)
  const page = isNaN(pageParam) || pageParam < 1 ? 1 : pageParam
  const view = searchParams.get('view') === 'collections' ? 'collections' : 'designs'

  const filters = useMemo(() => ({
    usage: readListParam(searchParams, 'category'),
    collections: readListParam(searchParams, 'collection'),
    fibres: readListParam(searchParams, 'fibre'),
    colours: readListParam(searchParams, 'colour'),
  }), [searchParams])
  const sortMode = ['featured', 'newest', 'oldest', 'relevant'].includes(searchParams.get('sort'))
    ? searchParams.get('sort')
    : 'featured'
  const searchQuery = searchParams.get('q') || ''
  const suggestions = useMemo(() => [...new Set(fabrics.flatMap((fabric) => [fabric.name, fabric.collection, ...(fabric.categories || [])].filter(Boolean)))].slice(0, 24), [fabrics])

  useEffect(() => {
    try { localStorage.setItem('sa-studio-compare', JSON.stringify(compareIds)) } catch { /* optional preference */ }
  }, [compareIds])

  // Bring back the last filters when someone opens /collections with none set.
  useEffect(() => {
    if (restoredFilters.current) return
    restoredFilters.current = true
    const hasUrlState = [...FACET_PARAMS, 'q', 'sort', 'page', 'view'].some((key) => searchParams.has(key))
    if (hasUrlState) return
    try {
      const saved = JSON.parse(localStorage.getItem('sa-studio-collection-filters') || 'null')
      if (!saved) return
      const params = new URLSearchParams()
      if (saved.category && saved.category !== 'All') params.set('category', saved.category)
      if (saved.collection) params.set('collection', saved.collection)
      if (saved.fibre) params.set('fibre', saved.fibre)
      if (saved.colour) params.set('colour', saved.colour)
      if (saved.q) params.set('q', saved.q)
      if (saved.sort && saved.sort !== 'featured') params.set('sort', saved.sort)
      if (saved.view === 'collections') params.set('view', 'collections')
      if ([...params.keys()].length) setSearchParams(params, { replace: true })
    } catch { /* optional preference */ }
  }, [searchParams, setSearchParams])

  useEffect(() => {
    try {
      localStorage.setItem('sa-studio-collection-filters', JSON.stringify({
        category: filters.usage.join(','),
        collection: filters.collections.join(','),
        fibre: filters.fibres.join(','),
        colour: filters.colours.join(','),
        q: searchQuery,
        sort: sortMode,
        view,
      }))
    } catch { /* optional preference */ }
  }, [filters, searchQuery, sortMode, view])

  useEffect(() => {
    sessionStorage.setItem('sa-studio-collections-url', `/collections${location.search}`)
  }, [location.search])

  const updateParams = useCallback((change) => {
    setSearchParams((previous) => {
      const params = new URLSearchParams(previous)
      change(params)
      return params
    }, { replace: true })
  }, [setSearchParams])

  const toggleFacet = (key, value) => {
    updateParams((params) => {
      const current = readListParam(params, key)
      const next = current.includes(value) ? current.filter((item) => item !== value) : [...current, value]
      if (next.length) params.set(key, next.join(','))
      else params.delete(key)
      params.delete('page')
    })
  }

  const setSort = (value) => {
    updateParams((params) => {
      if (value === 'featured') params.delete('sort')
      else params.set('sort', value)
      params.delete('page')
    })
  }

  const setView = (next) => {
    updateParams((params) => {
      if (next === 'collections') params.set('view', 'collections')
      else params.delete('view')
      params.delete('page')
    })
  }

  // A collection card opens its designs: the same list, filtered to it.
  const openCollection = (key) => {
    updateParams((params) => {
      params.set('collection', key)
      params.delete('view')
      params.delete('page')
    })
    resultsRef.current?.scrollIntoView({ block: 'start' })
  }

  const setSearchQueryParam = (nextQuery) => {
    updateParams((params) => {
      if (nextQuery.trim()) params.set('q', nextQuery)
      else params.delete('q')
      params.delete('page')
    })
  }

  const clearFilters = () => {
    updateParams((params) => {
      FACET_PARAMS.forEach((key) => params.delete(key))
      params.delete('q')
      params.delete('page')
    })
  }

  const facets = useMemo(() => buildFacets(fabrics), [fabrics])
  const categoryLabel = useCallback((category) => {
    const key = getCategoryTranslationKey(category)
    return key ? t(key) : category
  }, [t])
  const facetOptions = useMemo(() => ({
    usage: facets.usage.map(([value, count]) => ({ value, count, label: categoryLabel(value) })),
    collections: facets.collections.map(([value, count, label]) => ({ value, count, label })),
    fibres: facets.fibres.map(([value, count]) => ({ value, count, label: fibreLabel(value, language) })),
    colours: facets.colours.map(([value, count]) => ({ value, count, label: colourLabel(value, language), dot: COLOUR_DOTS[value] })),
  }), [facets, categoryLabel, language])

  const filtered = useMemo(
    () => fabrics.filter((fabric) => matchesFacets(fabric, filters) && matchesQuery(fabric, searchQuery)),
    [fabrics, filters, searchQuery],
  )

  const sorted = useMemo(() => [...filtered].sort((a, b) => {
    if (sortMode === 'relevant' && searchQuery) {
      const query = normalizeSearchText(searchQuery)
      const tokens = query.split(' ').filter(Boolean)
      const score = (fabric) => {
        const fields = getSearchFields(fabric)
        const name = normalizeSearchText(fabric.name)
        return tokens.reduce((total, token) => {
          const fieldScore = fields.reduce((fieldTotal, field, index) => (
            fieldTotal + (field.includes(token) ? Math.max(1, 8 - index) : 0)
          ), 0)
          return total + fieldScore + (name === token ? 30 : name.includes(token) ? 12 : 0)
        }, 0)
      }
      return score(b) - score(a)
    }
    if (sortMode === 'newest') return new Date(b.created_at || 0) - new Date(a.created_at || 0)
    if (sortMode === 'oldest') return new Date(a.created_at || 0) - new Date(b.created_at || 0)
    return Number(b.featured) - Number(a.featured)
  }), [filtered, searchQuery, sortMode])

  // "All collections": one card per collection among the matching designs,
  // in the order its first design appears. The cover is its first design with a photo.
  const collectionCards = useMemo(() => {
    const labels = new Map(facets.collections.map(([key, , label]) => [key, label]))
    const groups = new Map()
    for (const fabric of sorted) {
      if (!fabric.collection) continue
      const key = collectionKey(fabric.collection)
      const group = groups.get(key) || { key, label: labels.get(key) || fabric.collection, count: 0, cover: null, photo: '' }
      group.count += 1
      if (!group.cover && fabric.image) {
        group.cover = fabric
        group.photo = cardPhoto(fabric, filters.colours)
      }
      groups.set(key, group)
    }
    return [...groups.values()]
  }, [sorted, facets.collections, filters.colours])

  // Chips for every active filter, in the order they were chosen.
  const activeChips = [
    ...filters.usage.map((value) => ({ key: 'category', value, label: categoryLabel(value) })),
    ...filters.collections.map((value) => ({ key: 'collection', value, label: facetOptions.collections.find((option) => option.value === value)?.label || value })),
    ...filters.colours.map((value) => ({ key: 'colour', value, label: colourLabel(value, language) })),
    ...filters.fibres.map((value) => ({ key: 'fibre', value, label: fibreLabel(value, language) })),
  ]
  const facetCount = activeChips.length
  const hasFilters = facetCount > 0 || Boolean(searchQuery)

  const toggleCompare = (id) => {
    setCompareIds((current) => current.includes(id)
      ? current.filter((value) => value !== id)
      : current.length < 4 ? [...current, id] : current)
  }

  // Numbered pages, as on Arte; ?page=N keeps the page when the visitor comes back.
  const items = view === 'collections' ? collectionCards : sorted
  const pageCount = Math.max(1, Math.ceil(items.length / PAGE_SIZE))
  const pageItems = items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const compareFabrics = compareIds.map((id) => fabrics.find((fabric) => fabric.id === id)).filter(Boolean)

  useEffect(() => {
    if (!isLoadingFabrics && fabrics.length > 0 && page > pageCount) {
      updateParams((params) => {
        if (pageCount === 1) params.delete('page')
        else params.set('page', String(pageCount))
      })
    }
  }, [fabrics.length, isLoadingFabrics, page, pageCount, updateParams])

  const goToPage = (next) => {
    const target = Math.min(Math.max(1, next), pageCount)
    updateParams((params) => {
      if (target === 1) params.delete('page')
      else params.set('page', String(target))
    })
    resultsRef.current?.scrollIntoView({ block: 'start' })
  }

  // Coming back from a fabric page puts the visitor where they left off.
  useEffect(() => {
    if (isLoadingFabrics) return undefined
    try {
      const saved = JSON.parse(sessionStorage.getItem(restoreScrollKey) || 'null')
      if (saved && saved.search === location.search && saved.y > 0) {
        requestAnimationFrame(() => window.scrollTo(0, saved.y))
      }
      sessionStorage.removeItem(restoreScrollKey)
    } catch { /* optional */ }
    return undefined
    // Only once, when the catalogue first appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoadingFabrics])
  const rememberScroll = () => {
    try { sessionStorage.setItem(restoreScrollKey, JSON.stringify({ search: location.search, y: window.scrollY })) } catch { /* optional */ }
  }

  const resultLabel = formatCount(items.length, {
    zero: t('resultsZero'), one: t('resultsOne'), two: t('resultsTwo'), few: t('resultsFew'), many: t('resultsMany'), other: t('resultsOther'),
  }, language)
  const emptyFilterNames = [...activeChips.map((chip) => chip.label), ...(searchQuery ? [`“${searchQuery}”`] : [])].join(' + ')
  const lastChip = activeChips[activeChips.length - 1]
  const sortOptions = SORT_OPTIONS.filter((option) => !option.needsQuery || searchQuery)
  const numberLocale = language === 'ar' ? 'ar-SY-u-nu-latn' : 'en-US'

  const searchField = (variant) => (
    <label className={`cat-search cat-search-${variant}`}>
      <span className="sr-only">{t('searchCollections')}</span>
      <input
        type="search"
        value={searchQuery}
        onChange={(event) => setSearchQueryParam(event.target.value)}
        placeholder={c('searchPlaceholder')}
        aria-label={t('searchCollections')}
        list="fabric-search-suggestions"
        enterKeyHint="search"
      />
      {searchQuery ? (
        <button type="button" className="cat-search-clear" onClick={() => setSearchQueryParam('')} aria-label={t('clearSearch')}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      ) : (
        <SearchIcon />
      )}
    </label>
  )

  const viewSwitch = (
    <div className="cat-views" role="group" aria-label={c('viewSwitch')}>
      <button type="button" className={view === 'collections' ? 'is-current' : ''} aria-pressed={view === 'collections'} onClick={() => setView('collections')}>{c('allCollections')}</button>
      <span className="cat-views-divider" aria-hidden="true">|</span>
      <button type="button" className={view === 'designs' ? 'is-current' : ''} aria-pressed={view === 'designs'} onClick={() => setView('designs')}>{c('allDesigns')}</button>
    </div>
  )

  return (
    <div className="cat-page">
      <SEO route="/collections" />
      <header className="cat-intro">
        <h1>{t('theCollections')}</h1>
        <p>{t('collectionIntroShort')}</p>
      </header>

      <datalist id="fabric-search-suggestions">{suggestions.map((suggestion) => <option value={suggestion} key={suggestion} />)}</datalist>

      {/* Phones and tablets: boxed search, count, then the two views as tabs. */}
      <div className="cat-mobile-top">
        {searchField('boxed')}
        {!isLoadingFabrics && !fabricsError && <p className="cat-mobile-count">{resultLabel}</p>}
        {viewSwitch}
      </div>

      <div className="cat-body">
        <aside className="cat-rail" aria-label={t('filtersTitle')}>
          {searchField('line')}
          <div className="cat-rail-head">
            <h2>{c('filter')}</h2>
            {hasFilters && <button type="button" onClick={clearFilters}>{t('resetFilters')}</button>}
          </div>
          <div className="cat-rail-scroll">
            <FacetGroups idPrefix="rail" facetOptions={facetOptions} filters={filters} onToggle={toggleFacet} />
          </div>
        </aside>

        <div className="cat-main" ref={resultsRef}>
          <div className="cat-toolbar">
            {viewSwitch}
            {!isLoadingFabrics && !fabricsError && (
              <div className="cat-toolbar-end">
                <p role="status">{resultLabel}</p>
                <label className="cat-sort">
                  <span className="sr-only">{t('sortBy')}</span>
                  <select value={sortMode} onChange={(event) => setSort(event.target.value)}>
                    {sortOptions.map((option) => <option key={option.value} value={option.value}>{t(option.key)}</option>)}
                  </select>
                </label>
                <div className="cat-per-row" role="group" aria-label={c('perRow')}>
                  {[2, 4].map((count) => (
                    <button key={count} type="button" className={perRow === count ? 'is-current' : ''} aria-pressed={perRow === count} onClick={() => setPerRow(count)} aria-label={cf('perRowOption', { n: count })}>
                      <span aria-hidden="true">{count}</span>
                      <GridIcon count={count} />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {hasFilters && (
            <div className="cat-active">
              {activeChips.map((chip) => (
                <button key={`${chip.key}-${chip.value}`} type="button" className="cat-active-chip" onClick={() => toggleFacet(chip.key, chip.value)} aria-label={tf('removeFilterNamed', { name: chip.label })}>
                  {chip.label} <span aria-hidden="true">×</span>
                </button>
              ))}
              {searchQuery && (
                <button type="button" className="cat-active-chip" onClick={() => setSearchQueryParam('')} aria-label={t('clearSearch')}>
                  “{searchQuery}” <span aria-hidden="true">×</span>
                </button>
              )}
              <button type="button" className="cat-active-clear" onClick={clearFilters}>{t('clearAll')}</button>
            </div>
          )}

          {isLoadingFabrics ? (
            <div className={`cat-grid is-${perRow}`} aria-busy="true">
              {Array.from({ length: 8 }, (_, i) => (
                <div key={i} className="cat-card" aria-hidden="true">
                  <div className="cat-card-media skeleton" />
                  <div className="cat-card-copy">
                    <div className="skeleton skeleton-line h-4 w-2/3" />
                    <div className="skeleton skeleton-line w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : fabricsError ? (
            <div className="cat-empty" role="alert">
              <h2>{t('loadErrorTitle')}</h2>
              <p>{t('loadErrorBody')}</p>
              <div className="cat-empty-actions">
                <button type="button" className="is-primary" onClick={reloadFabrics}>{t('tryAgain')}</button>
                <a href={whatsappLink(genericBookingMessage(language))} target="_blank" rel="noreferrer">{t('chatWhatsApp')}</a>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="cat-empty">
              <p>{hasFilters ? tf('noMatch', { filters: emptyFilterNames }) : view === 'collections' ? c('noCollectionsMatch') : t('noCollections')}</p>
              {hasFilters && (
                <div className="cat-empty-actions">
                  {lastChip && activeChips.length + (searchQuery ? 1 : 0) > 1 && (
                    <button type="button" onClick={() => toggleFacet(lastChip.key, lastChip.value)}>{tf('removeNamed', { name: lastChip.label })}</button>
                  )}
                  <button type="button" className="is-primary" onClick={clearFilters}>{t('clearAll')}</button>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className={`cat-grid is-${perRow}`} aria-label={view === 'collections' ? c('allCollections') : t('fabricCollections')}>
                {view === 'collections'
                  ? pageItems.map((collection, index) => (
                    <CollectionCard key={collection.key} collection={collection} onOpen={openCollection} eager={index < 4} />
                  ))
                  : pageItems.map((fabric, index) => (
                    <div key={fabric.id} className="cat-cell" onClickCapture={rememberScroll}>
                      <FabricCard fabric={fabric} photo={cardPhoto(fabric, filters.colours)} compareIds={compareIds} onToggleCompare={toggleCompare} eager={index < 4} />
                    </div>
                  ))}
              </div>
              <Pagination page={Math.min(page, pageCount)} count={pageCount} onGo={goToPage} />
            </>
          )}
        </div>
      </div>

      {/* Phones and tablets: one floating Filter button, as on Arte. */}
      <button
        type="button"
        className={`cat-filter-fab ${compareFabrics.length > 0 ? 'is-raised' : ''}`}
        onClick={() => setFilterOpen(true)}
        aria-haspopup="dialog"
      >
        <FilterIcon />
        <span>{c('filter')}{facetCount > 0 ? ` (${facetCount.toLocaleString(numberLocale)})` : ''}</span>
      </button>

      {compareFabrics.length > 0 && (
        <aside className="compare-bar" aria-live="polite">
          <span>{compareFabrics.length} / 4 {t('compareSelected')}</span>
          <div className="compare-bar-actions">
            <button type="button" onClick={() => setCompareIds([])}>{t('compareClear')}</button>
            <button type="button" className="compare-bar-primary" disabled={compareFabrics.length < 2} onClick={() => setShowComparison(true)}>{t('compareAction')}</button>
          </div>
        </aside>
      )}

      {showComparison && <ComparisonDialog fabrics={compareFabrics} onClose={() => setShowComparison(false)} onRemove={toggleCompare} />}

      {filterOpen && (
        <BottomSheet
          id="filter-sheet"
          className="is-full"
          title={c('filter')}
          closeLabel={t('closeFilters')}
          onClose={() => setFilterOpen(false)}
          footer={(
            <>
              {hasFilters && <button type="button" className="sheet-secondary" onClick={clearFilters}>{t('clear')}</button>}
              <button type="button" className="sheet-primary" onClick={() => setFilterOpen(false)}>
                {cf('viewResults', { n: items.length.toLocaleString(numberLocale) })}
              </button>
            </>
          )}
        >
          <section className="cat-facet is-open">
            <h3 className="cat-facet-title"><span>{t('sortBy')}</span></h3>
            <ul className="cat-facet-list" role="radiogroup" aria-label={t('sortBy')}>
              {sortOptions.map((option) => (
                <li key={option.value}>
                  <label className="cat-check is-radio">
                    <input type="radio" name="sheet-sort" checked={sortMode === option.value} onChange={() => setSort(option.value)} />
                    <span className="cat-check-label">{t(option.key)}</span>
                  </label>
                </li>
              ))}
            </ul>
          </section>
          <FacetGroups idPrefix="sheet" facetOptions={facetOptions} filters={filters} onToggle={toggleFacet} />
        </BottomSheet>
      )}
    </div>
  )
}
