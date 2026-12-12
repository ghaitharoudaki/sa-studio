import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useSearchParams, useLocation } from 'react-router-dom'
import { getWebpSource } from '../data/fabrics'
import { useSite } from '../context/SiteContext'
import { formatCount, getCategoryTranslationKey } from '../lib/i18nHelpers'
import { buildFacets, fibreLabel, formatComposition, matchesFacets, readListParam } from '../lib/fabricFacets'
import { genericQuoteMessage, whatsappLink } from '../lib/quote'
import SEO from '../components/SEO'
import { useFavorites } from '../hooks/useFavorites'
import { useModalBehavior } from '../hooks/useModalBehavior'

const PAGE_SIZE = 24
const FACET_PARAMS = ['category', 'collection', 'fibre']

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

function FabricCard({ fabric, compareIds, onToggleCompare }) {
  const { t, tf, language } = useSite()
  const { isFavorite, toggleFavorite } = useFavorites()
  const location = useLocation()
  // Collection name, else a readable composition; nothing rather than a filler label.
  const detail = fabric.collection || formatComposition(fabric.specs?.Composition || fabric.specs?.Material, language)

  return (
    <article className="collections-product-card group">
      <div className={`collections-product-image ${fabric.texture || 'tex-forest'}`}>
        <Link to={{ pathname: `/collections/${fabric.id}`, search: location.search }} aria-label={tf('viewFabricNamed', { name: fabric.name })}>
          {fabric.image ? (
            <picture>
              {getWebpSource(fabric.image) && <source srcSet={getWebpSource(fabric.image)} type="image/webp" />}
              <img
                src={fabric.image}
                alt={`${fabric.name} ${fabric.collection || ''} textile`}
                loading="lazy"
                decoding="async"
              />
            </picture>
          ) : (
            <div className={`h-full w-full ${fabric.texture || 'tex-forest'}`} />
          )}
        </Link>
        <span className="collections-product-tag">
          {getCategoryTranslationKey(fabric.categories?.[0]) ? t(getCategoryTranslationKey(fabric.categories[0])) : fabric.categories?.[0] || t('newArrival')}
        </span>
        <button 
          type="button" 
          className={`collections-favorite-button ${isFavorite(fabric.id) ? 'is-favorite' : ''}`} 
          onClick={() => toggleFavorite(fabric.id)}
          aria-label={tf(isFavorite(fabric.id) ? 'removeFavoriteNamed' : 'addFavoriteNamed', { name: fabric.name })}
          aria-pressed={isFavorite(fabric.id)}
        >
          <HeartIcon filled={isFavorite(fabric.id)} />
        </button>
        <button
          type="button"
          className={`collections-compare-button ${compareIds.includes(fabric.id) ? 'is-selected' : ''}`}
          onClick={() => onToggleCompare(fabric.id)}
          aria-pressed={compareIds.includes(fabric.id)}
          aria-label={`${compareIds.includes(fabric.id) ? t('compareRemoveFrom') : t('compareAdd')}: ${fabric.name}`}
          title={compareIds.includes(fabric.id) ? t('compareRemoveFrom') : t('compareAdd')}
        >
          {compareIds.includes(fabric.id) ? t('selected') : t('compare')}
        </button>
      </div>
      <Link to={{ pathname: `/collections/${fabric.id}`, search: location.search }} className="collections-product-copy">
        <h2>{fabric.name}</h2>
        {detail && <p>{detail}</p>}
      </Link>
    </article>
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
              <h3>{t('compareQuote')}</h3>
              <div>
                {fabrics.map((fabric) => <p key={fabric.id}><strong>{fabric.name}</strong><Link to={`/collections/${fabric.id}`} className="comparison-quote-link">{t('compareViewQuote')}</Link></p>)}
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
              <tr><th scope="row">{t('compareQuote')}</th>{fabrics.map((fabric) => <td key={fabric.id}><Link to={`/collections/${fabric.id}`} className="comparison-quote-link">{t('compareViewQuote')}</Link></td>)}</tr>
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

function SortIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4" />
    </svg>
  )
}

// One group of toggle chips (Usage, Collection, Composition).
function FacetGroup({ id, title, options, selected, onToggle, collapseAfter = 0 }) {
  const { t } = useSite()
  const [expanded, setExpanded] = useState(false)
  if (!options.length) return null
  const selectedHidden = collapseAfter > 0 && options.slice(collapseAfter).some((option) => selected.includes(option.value))
  const visible = collapseAfter > 0 && !expanded && !selectedHidden ? options.slice(0, collapseAfter) : options
  return (
    <fieldset className="facet-group" aria-labelledby={`${id}-title`}>
      <legend id={`${id}-title`} className="facet-group-title">{title}</legend>
      <div className="facet-chips">
        {visible.map((option) => {
          const isOn = selected.includes(option.value)
          return (
            <button
              key={option.value}
              type="button"
              className={`facet-chip ${isOn ? 'is-selected' : ''}`}
              aria-pressed={isOn}
              onClick={() => onToggle(option.value)}
            >
              <span>{option.label}</span>
              <small aria-hidden="true">{option.count}</small>
            </button>
          )
        })}
      </div>
      {visible.length < options.length && (
        <button type="button" className="facet-more" onClick={() => setExpanded(true)} aria-expanded={false}>
          {t('showAll')} ({options.length})
        </button>
      )}
    </fieldset>
  )
}

function FacetGroups({ idPrefix, facetOptions, filters, onToggle }) {
  const { t } = useSite()
  return (
    <>
      <FacetGroup id={`${idPrefix}-usage`} title={t('usage')} options={facetOptions.usage} selected={filters.usage} onToggle={(value) => onToggle('category', value)} />
      <FacetGroup id={`${idPrefix}-collection`} title={t('collectionFilter')} options={facetOptions.collections} selected={filters.collections} onToggle={(value) => onToggle('collection', value)} collapseAfter={12} />
      {facetOptions.fibres.length > 1 && (
        <FacetGroup id={`${idPrefix}-fibre`} title={t('composition')} options={facetOptions.fibres} selected={filters.fibres} onToggle={(value) => onToggle('fibre', value)} />
      )}
    </>
  )
}

// Bottom sheet used for Filter and Sort on phones and tablets.
function BottomSheet({ id, title, closeLabel, onClose, footer, children }) {
  const closeRef = useRef(null)
  useModalBehavior(onClose, closeRef)
  // Rendered at the end of <body> so it covers the bottom nav and its footer stays visible.
  return createPortal(
    <div className="sheet-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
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

export default function Collections() {
  const { t, tf, language, fabrics, isLoadingFabrics, fabricsError, reloadFabrics } = useSite()
  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()
  const [compareIds, setCompareIds] = useState(() => {
    try { return JSON.parse(localStorage.getItem('sa-studio-compare') || '[]').slice(0, 4) } catch { return [] }
  })
  const [showComparison, setShowComparison] = useState(false)
  const [openSheet, setOpenSheet] = useState(null)
  const restoredFilters = useRef(false)

  // The filter sheet is for phones and tablets; close it if the window grows to the desktop rail.
  useEffect(() => {
    if (!window.matchMedia) return undefined
    const desktop = window.matchMedia('(min-width: 1024px)')
    const onChange = () => { if (desktop.matches) setOpenSheet(null) }
    desktop.addEventListener('change', onChange)
    return () => desktop.removeEventListener('change', onChange)
  }, [])

  const pageParam = parseInt(searchParams.get('page') || '1', 10)
  const page = isNaN(pageParam) || pageParam < 1 ? 1 : pageParam

  const filters = useMemo(() => ({
    usage: readListParam(searchParams, 'category'),
    collections: readListParam(searchParams, 'collection'),
    fibres: readListParam(searchParams, 'fibre'),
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
    const hasUrlState = [...FACET_PARAMS, 'q', 'sort', 'page'].some((key) => searchParams.has(key))
    if (hasUrlState) return
    try {
      const saved = JSON.parse(localStorage.getItem('sa-studio-collection-filters') || 'null')
      if (!saved) return
      const params = new URLSearchParams()
      if (saved.category && saved.category !== 'All') params.set('category', saved.category)
      if (saved.collection) params.set('collection', saved.collection)
      if (saved.fibre) params.set('fibre', saved.fibre)
      if (saved.q) params.set('q', saved.q)
      if (saved.sort && saved.sort !== 'featured') params.set('sort', saved.sort)
      if ([...params.keys()].length) setSearchParams(params, { replace: true })
    } catch { /* optional preference */ }
  }, [searchParams, setSearchParams])

  useEffect(() => {
    try {
      localStorage.setItem('sa-studio-collection-filters', JSON.stringify({
        category: filters.usage.join(','),
        collection: filters.collections.join(','),
        fibre: filters.fibres.join(','),
        q: searchQuery,
        sort: sortMode,
      }))
    } catch { /* optional preference */ }
  }, [filters, searchQuery, sortMode])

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

  // Chips for every active filter, in the order they were chosen.
  const activeChips = [
    ...filters.usage.map((value) => ({ key: 'category', value, label: categoryLabel(value) })),
    ...filters.collections.map((value) => ({ key: 'collection', value, label: facetOptions.collections.find((option) => option.value === value)?.label || value })),
    ...filters.fibres.map((value) => ({ key: 'fibre', value, label: fibreLabel(value, language) })),
  ]
  const facetCount = activeChips.length
  const hasFilters = facetCount > 0 || Boolean(searchQuery)

  const toggleCompare = (id) => {
    setCompareIds((current) => current.includes(id)
      ? current.filter((value) => value !== id)
      : current.length < 4 ? [...current, id] : current)
  }

  // "Show more" keeps everything up to page N on screen; ?page=N in the
  // address keeps the count when the visitor comes back.
  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE))
  const shownCount = Math.min(sorted.length, page * PAGE_SIZE)
  const shown = sorted.slice(0, shownCount)
  const firstBatch = shown.slice(0, PAGE_SIZE)
  const restBatch = shown.slice(PAGE_SIZE)
  const compareFabrics = compareIds.map((id) => fabrics.find((fabric) => fabric.id === id)).filter(Boolean)
  const newArrivals = [...fabrics].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)).slice(0, 4)
  const showNewArrivals = newArrivals.length > 0 && !hasFilters && sorted.length > 0
  const recentlyViewed = (() => {
    try {
      const ids = JSON.parse(localStorage.getItem('sa-studio-recently-viewed') || '[]')
      return ids.map((id) => fabrics.find((fabric) => fabric.id === id)).filter(Boolean).slice(0, 4)
    } catch { return [] }
  })()

  useEffect(() => {
    if (!isLoadingFabrics && fabrics.length > 0 && page > pageCount) {
      updateParams((params) => {
        if (pageCount === 1) params.delete('page')
        else params.set('page', String(pageCount))
      })
    }
  }, [fabrics.length, isLoadingFabrics, page, pageCount, updateParams])

  const showMore = () => {
    updateParams((params) => params.set('page', String(page + 1)))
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

  const resultLabel = formatCount(sorted.length, {
    zero: t('resultsZero'), one: t('resultsOne'), two: t('resultsTwo'), few: t('resultsFew'), many: t('resultsMany'), other: t('resultsOther'),
  }, language)
  const showResultsLabel = sorted.length === 1 ? t('showResultsOne') : tf('showResultsOther', { n: sorted.length })
  const emptyFilterNames = [...activeChips.map((chip) => chip.label), ...(searchQuery ? [`“${searchQuery}”`] : [])].join(' + ')
  const lastChip = activeChips[activeChips.length - 1]
  const sortOptions = SORT_OPTIONS.filter((option) => !option.needsQuery || searchQuery)
  const sortSelect = (
    <select value={sortMode} onChange={(event) => setSort(event.target.value)} aria-label={t('sortBy')}>
      {sortOptions.map((option) => <option key={option.value} value={option.value}>{t(option.key)}</option>)}
    </select>
  )

  const renderGrid = (items, label) => (
    <div className="collections-products" aria-label={label}>
      {items.map((fabric) => (
        <div key={fabric.id} className="collections-product-cell" onClickCapture={rememberScroll}>
          <FabricCard fabric={fabric} compareIds={compareIds} onToggleCompare={toggleCompare} />
        </div>
      ))}
    </div>
  )

  return (
    <div className="collections-page">
      <SEO route="/collections" />
      <div className="collections-page-background" aria-hidden="true" />
      <div className="collections-content-card">
        <section className="collections-intro">
          <p className="eyebrow">SA Studio / {t('collections')}</p>
          <h1>{t('theCollections')}</h1>
          <p className="collections-intro-description">{t('collectionIntroShort')}</p>
        </section>

        <div className="collections-toolbar">
          <label className="collections-search">
            <span className="sr-only">{t('searchCollections')}</span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQueryParam(event.target.value)}
              placeholder={t('searchCollections')}
              aria-label={t('searchCollections')}
              list="fabric-search-suggestions"
              enterKeyHint="search"
            />
            <datalist id="fabric-search-suggestions">{suggestions.map((suggestion) => <option value={suggestion} key={suggestion} />)}</datalist>
            {searchQuery && (
              <button type="button" className="collections-search-clear" onClick={() => setSearchQueryParam('')} aria-label={t('clearSearch')}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            )}
          </label>
          <label className="collections-sort-field">
            <span>{t('sortBy')}</span>
            {sortSelect}
          </label>
        </div>

        {/* Phones and tablets: one sticky Filter + Sort row under the header. */}
        <div className="collections-filter-bar">
          <button type="button" className="collections-filter-trigger" onClick={() => setOpenSheet('filter')} aria-haspopup="dialog">
            <FilterIcon />
            <span>{t('filterButton')}{facetCount > 0 ? ` (${facetCount})` : ''}</span>
          </button>
          <button type="button" className="collections-filter-trigger" onClick={() => setOpenSheet('sort')} aria-haspopup="dialog">
            <SortIcon />
            <span>{t('sort')}</span>
          </button>
        </div>

        <div className="collections-body">
          <aside className="collections-rail" aria-label={t('filtersTitle')}>
            <div className="collections-rail-header">
              <h2>{t('filtersTitle')}</h2>
              {hasFilters && <button type="button" onClick={clearFilters}>{t('resetFilters')}</button>}
            </div>
            <FacetGroups idPrefix="rail" facetOptions={facetOptions} filters={filters} onToggle={toggleFacet} />
          </aside>

          <div className="collections-main">
            {!isLoadingFabrics && !fabricsError && (
              <div className="collections-results-meta">
                <p role="status">{resultLabel}</p>
                {activeChips.length > 0 || searchQuery ? (
                  <div className="collections-active-filters">
                    {activeChips.map((chip) => (
                      <button key={`${chip.key}-${chip.value}`} type="button" className="active-filter-chip" onClick={() => toggleFacet(chip.key, chip.value)} aria-label={tf('removeFilterNamed', { name: chip.label })}>
                        {chip.label} <span aria-hidden="true">×</span>
                      </button>
                    ))}
                    {searchQuery && (
                      <button type="button" className="active-filter-chip" onClick={() => setSearchQueryParam('')} aria-label={t('clearSearch')}>
                        “{searchQuery}” <span aria-hidden="true">×</span>
                      </button>
                    )}
                    <button type="button" className="active-filter-clear" onClick={clearFilters}>{t('clearAll')}</button>
                  </div>
                ) : null}
              </div>
            )}

            {isLoadingFabrics ? (
              <div className="collections-products" aria-busy="true">
                {Array.from({ length: 12 }, (_, i) => (
                  <div key={i} className="collections-product-card" aria-hidden="true">
                    <div className="collections-product-image skeleton" />
                    <div className="collections-product-copy">
                      <div className="skeleton skeleton-line h-4 w-2/3" />
                      <div className="skeleton skeleton-line w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            ) : fabricsError ? (
              <div className="collections-empty" role="alert">
                <h2>{t('loadErrorTitle')}</h2>
                <p>{t('loadErrorBody')}</p>
                <div className="collections-empty-actions">
                  <button type="button" className="is-primary" onClick={reloadFabrics}>{t('tryAgain')}</button>
                  <a href={whatsappLink(genericQuoteMessage(language))} target="_blank" rel="noreferrer">{t('chatWhatsApp')}</a>
                </div>
              </div>
            ) : sorted.length === 0 ? (
              <div className="collections-empty">
                <p>{hasFilters ? tf('noMatch', { filters: emptyFilterNames }) : t('noCollections')}</p>
                {hasFilters && (
                  <div className="collections-empty-actions">
                    {lastChip && activeChips.length + (searchQuery ? 1 : 0) > 1 && (
                      <button type="button" onClick={() => toggleFacet(lastChip.key, lastChip.value)}>{tf('removeNamed', { name: lastChip.label })}</button>
                    )}
                    <button type="button" className="is-primary" onClick={clearFilters}>{t('clearAll')}</button>
                  </div>
                )}
              </div>
            ) : (
              <>
                {renderGrid(firstBatch, t('fabricCollections'))}

                {/* New Arrivals sits after the first results so the catalogue comes first. */}
                {showNewArrivals && page === 1 && (
                  <section className="collections-featured-strip" aria-labelledby="new-arrivals-title">
                    <div className="collections-section-heading"><div><p className="eyebrow">{t('justIn')}</p><h2 id="new-arrivals-title">{t('newArrivals')}</h2></div><span>{t('newArrivalsNote')}</span></div>
                    <div className="collections-strip-grid">{newArrivals.map((fabric) => <FabricCard key={`new-${fabric.id}`} fabric={fabric} compareIds={compareIds} onToggleCompare={toggleCompare} />)}</div>
                  </section>
                )}

                {restBatch.length > 0 && renderGrid(restBatch, t('fabricCollections'))}

                {shownCount < sorted.length && (
                  <div className="collections-show-more">
                    <p>{tf('showingCount', { shown: shownCount, total: sorted.length })}</p>
                    <button type="button" onClick={showMore}>{tf('showMore', { shown: shownCount, total: sorted.length })}</button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {recentlyViewed.length > 0 && !searchQuery && (
          <section className="collections-recent-strip" aria-labelledby="recently-viewed-title">
            <div className="collections-section-heading"><div><p className="eyebrow">{t('yourTrail')}</p><h2 id="recently-viewed-title">{t('recentlyViewed')}</h2></div></div>
            <div className="collections-strip-grid">{recentlyViewed.map((fabric) => <FabricCard key={`recent-${fabric.id}`} fabric={fabric} compareIds={compareIds} onToggleCompare={toggleCompare} />)}</div>
          </section>
        )}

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

        {openSheet === 'filter' && (
          <BottomSheet
            id="filter-sheet"
            title={t('filtersTitle')}
            closeLabel={t('closeFilters')}
            onClose={() => setOpenSheet(null)}
            footer={(
              <>
                <button type="button" className="sheet-secondary" onClick={clearFilters} disabled={!hasFilters}>{t('clear')}</button>
                <button type="button" className="sheet-primary" onClick={() => setOpenSheet(null)}>{showResultsLabel}</button>
              </>
            )}
          >
            <FacetGroups idPrefix="sheet" facetOptions={facetOptions} filters={filters} onToggle={toggleFacet} />
          </BottomSheet>
        )}

        {openSheet === 'sort' && (
          <BottomSheet id="sort-sheet" title={t('sortBy')} closeLabel={t('closeSort')} onClose={() => setOpenSheet(null)}>
            <div className="sort-options" role="group" aria-labelledby="sort-sheet-title">
              {sortOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`sort-option ${sortMode === option.value ? 'is-selected' : ''}`}
                  aria-pressed={sortMode === option.value}
                  onClick={() => { setSort(option.value); setOpenSheet(null) }}
                >
                  <span>{t(option.key)}</span>
                  {sortMode === option.value && (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg>
                  )}
                </button>
              ))}
            </div>
          </BottomSheet>
        )}

        <section className="collections-closing-banner">
          <p className="eyebrow eyebrow-on-accent">{t('studioEdit')}</p>
          <h2>{t('materialsRoom')}</h2>
          <Link to="/contact" className="collections-closing-cta">
            {t('contactUs')}
          </Link>
        </section>
      </div>
    </div>
  )
}
