import { useEffect, useMemo, useRef, useState } from 'react'
import { useSite } from '../context/SiteContext'
import { fill, getCategoryTranslationKey } from '../lib/i18nHelpers'
import { findProducts, importProduct, listBrands, mapLimit, previewProduct } from '../lib/brandImport'
import { findImportedFabrics, setFabricCollections } from '../data/fabrics'
import { buildCatalogueIndex, findInCatalogue } from '../lib/catalogueMatch'

const CATEGORY_OPTIONS = ['', 'Upholstery', 'Curtains', 'Wallpaper', 'Borders', 'Outdoor Upholstery']
const inputClass = 'w-full min-h-[44px] border border-cream-dark bg-white px-4 py-3 text-sm text-charcoal focus:outline-none focus:border-forest'
const labelClass = 'block text-[11px] tracking-[0.15em] uppercase text-charcoal-light mb-2'

const isUrl = (line) => /^https?:\/\//i.test(line)
const PREVIEW_WORKERS = 3
const FIND_WORKERS = 3
const IMPORT_WORKERS = 2

export default function BrandImporter({ onImported, catalogue = [] }) {
  // Every fabric already on the site, imported or typed in by hand.
  const catalogueIndex = useMemo(() => buildCatalogueIndex(catalogue), [catalogue])
  const inCatalogue = (item) => {
    const hit = findInCatalogue(catalogueIndex, item)
    if (!hit) return null
    const label = [hit.fabric.name, hit.fabric.collection].filter(Boolean).join(' · ')
    return hit.sure
      ? { selected: false, message: fill(t('importInList'), { name: label }) }
      : { message: fill(t('importMaybeInList'), { name: label }) }
  }
  const { t } = useSite()
  const [brands, setBrands] = useState([])
  const [brandsError, setBrandsError] = useState('')
  const [brandId, setBrandId] = useState('')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [finding, setFinding] = useState(false)
  const [error, setError] = useState('')
  const [rows, setRows] = useState([])
  const [collectionName, setCollectionName] = useState('')
  const [running, setRunning] = useState(false)
  const [summary, setSummary] = useState(null)
  const stopRef = useRef(false)
  const previewRun = useRef(0)
  const blobUrls = useRef([])

  const releasePreviews = () => {
    previewRun.current += 1
    blobUrls.current.forEach((url) => URL.revokeObjectURL(url))
    blobUrls.current = []
  }

  useEffect(() => releasePreviews, [])

  useEffect(() => {
    let ignore = false
    listBrands()
      .then((items) => {
        if (ignore) return
        setBrands(items)
        setBrandId((current) => current || items[0]?.id || '')
      })
      .catch((err) => { if (!ignore) setBrandsError(err.message) })
    return () => { ignore = true }
  }, [])

  const brand = brands.find((item) => item.id === brandId)
  const updateRow = (url, patch) => setRows((current) => current.map((row) => (row.url === url ? { ...row, ...patch } : row)))

  // Reads each found product's name and main picture, a few at a time, so the
  // list shows what each item looks like before anything is imported.
  // A brand can link one design twice (Casamance links both a colour's page
  // and the design page, which lead to the same design). The first row that
  // shows a design keeps it; later rows for the same design are dropped.
  const designKey = (product) => {
    const ref = String(product?.reference || '').trim().toLowerCase()
    const name = String(product?.name || '').trim().toLowerCase()
    return ref && name ? `${name}|${ref}` : String(product?.sourceUrl || '')
  }

  const loadPreviews = (brandKey, items) => {
    const run = previewRun.current
    const seen = new Map()
    const queue = items.filter((row) => row.state !== 'exists')
    const worker = async () => {
      while (queue.length && previewRun.current === run) {
        const row = queue.shift()
        updateRow(row.url, { preview: 'loading' })
        try {
          const { product, imageUrl } = await previewProduct(brandKey, row.url, row.collection)
          if (previewRun.current !== run) {
            if (imageUrl) URL.revokeObjectURL(imageUrl)
            return
          }
          if (imageUrl) blobUrls.current.push(imageUrl)
          const keys = [designKey(product), product.sourceUrl].filter(Boolean)
          if (keys.some((key) => seen.has(key) && seen.get(key) !== row.url)) {
            setRows((current) => current.filter((item) => item.url !== row.url))
            continue
          }
          keys.forEach((key) => seen.set(key, row.url))
          const listed = inCatalogue({ name: product.name || row.name, reference: product.reference, collection: product.collection || row.collection })
          updateRow(row.url, { preview: 'ready', product, imageUrl, name: product.name || row.name, ...(listed || {}) })
          // The design's own page may already be imported under its canonical link.
          if (product.sourceUrl && product.sourceUrl !== row.url) {
            findImportedFabrics([product.sourceUrl]).then((already) => {
              if (previewRun.current === run && already.has(product.sourceUrl)) {
                updateRow(row.url, { selected: false, state: 'exists', message: t('importAlready') })
              }
            }).catch(() => {})
          }
        } catch (err) {
          if (previewRun.current !== run) return
          // The brand's own link leads nowhere (discontinued design): untick it.
          if (err.status === 404) updateRow(row.url, { preview: 'error', previewError: err.message, selected: false, message: t('importGone') })
          else updateRow(row.url, { preview: 'error', previewError: err.message })
        }
      }
    }
    for (let i = 0; i < PREVIEW_WORKERS; i += 1) worker()
  }

  const handleFind = async (event) => {
    event.preventDefault()
    const lines = query.split('\n').map((line) => line.trim()).filter(Boolean)
    if (!brandId || !lines.length) return
    releasePreviews()
    setFinding(true)
    setError('')
    setSummary(null)
    setRows([])
    try {
      const found = []
      const errors = []
      const names = lines.filter((line) => !isUrl(line))
      // Look up every line at once (a few at a time), then merge in order.
      const results = await mapLimit(lines, FIND_WORKERS, (line) => findProducts(brandId, line)
        .then((result) => ({ result }), (err) => ({ err })))
      lines.forEach((line, index) => {
        const { result, err } = results[index]
        if (err) {
          errors.push(`${line}: ${err.message}`)
          return
        }
        for (const product of result.products || []) {
          if (found.some((row) => row.url === product.url)) continue
          found.push({
            url: product.url,
            name: product.name || '',
            collection: product.collection || (isUrl(line) ? '' : line),
            selected: !product.sibling,
            state: 'ready',
            message: '',
          })
        }
      })
      const already = await findImportedFabrics(found.map((row) => row.url)).catch((err) => {
        errors.push(err.message)
        return new Map()
      })
      const nextRows = found.map((row) => {
        if (already.has(row.url)) {
          const existing = already.get(row.url)
          // An earlier import may have saved no collection name: offer to add it.
          const missing = !existing.collection && row.collection ? { fillId: existing.id } : {}
          return { ...row, ...missing, selected: false, state: 'exists', message: t('importAlready') }
        }
        const listed = row.name ? inCatalogue(row) : null
        return listed ? { ...row, ...listed } : row
      })
      setRows(nextRows)
      setCollectionName(names[0] || '')
      if (errors.length) setError(errors.join('\n'))
      loadPreviews(brandId, nextRows)
    } finally {
      setFinding(false)
    }
  }

  const fillRows = rows.filter((row) => row.state === 'exists' && row.fillId)
  const [filling, setFilling] = useState(false)
  const handleFillCollections = async () => {
    setFilling(true)
    const { saved, error: fillError } = await setFabricCollections(fillRows.map((row) => ({ id: row.fillId, collection: row.collection })))
    const savedIds = new Set(fillRows.slice(0, saved).map((row) => row.fillId))
    setRows((current) => current.map((row) => (savedIds.has(row.fillId) ? { ...row, fillId: undefined, message: `${t('importAlready')} · ${row.collection}` } : row)))
    if (fillError) setError(fillError.message)
    setFilling(false)
    if (saved) onImported?.({ showDrafts: false })
  }

  const selectedRows = rows.filter((row) => row.selected && row.state !== 'exists' && row.state !== 'done')
  const allSelected = rows.length > 0 && rows.filter((row) => row.state !== 'exists').every((row) => row.selected)

  const handleImport = async () => {
    if (!selectedRows.length) return
    stopRef.current = false
    setRunning(true)
    setSummary(null)
    let saved = 0
    let failed = 0
    let done = 0
    const queue = [...selectedRows]
    // Two products at a time: each one already copies its pictures in
    // parallel, and brand sites shouldn't get more than a few requests at once.
    await mapLimit(queue, IMPORT_WORKERS, async (row) => {
      if (stopRef.current) return
      try {
        const { warnings } = await importProduct(brandId, row.url, {
          collection: row.collection || collectionName,
          category,
          product: row.product || null,
          onStep: (step) => updateRow(row.url, {
            state: 'working',
            message: t(step === 'reading' ? 'importStepReading' : step === 'images' ? 'importStepImages' : 'importStepSaving'),
          }),
        })
        saved += 1
        updateRow(row.url, { state: 'done', selected: false, message: [t('importSaved'), ...warnings].join(' · ') })
      } catch (err) {
        failed += 1
        updateRow(row.url, { state: 'error', message: `${t('importFailed')}: ${err.message}` })
      }
      done += 1
      setSummary({ done, total: queue.length, saved, failed, finished: false })
    })
    setSummary((current) => ({ ...(current || { saved, failed }), saved, failed, finished: true }))
    setRunning(false)
    if (saved) onImported?.({ showDrafts: false })
  }

  if (brandsError) {
    return <div className="border border-red-200 bg-red-50 p-6 text-sm text-red-700">{t('importNoBrands')} ({brandsError})</div>
  }

  return (
    <div className="space-y-8">
      <p className="text-sm text-charcoal-light max-w-3xl">{t('importIntro')}</p>

      <form onSubmit={handleFind} className="grid gap-6 border border-cream-dark bg-cream p-6 md:grid-cols-[1fr_1fr]">
        <div>
          <label htmlFor="import-brand" className={labelClass}>{t('importBrand')}</label>
          <select id="import-brand" value={brandId} onChange={(event) => setBrandId(event.target.value)} className={inputClass} disabled={finding || running}>
            {brands.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          {brand?.note && <p className="mt-2 text-xs text-charcoal-light">{brand.note}</p>}

          <label htmlFor="import-category" className={`${labelClass} mt-6`}>{t('importCategory')}</label>
          <select id="import-category" value={category} onChange={(event) => setCategory(event.target.value)} className={inputClass} disabled={running}>
            {CATEGORY_OPTIONS.map((value) => (
              <option key={value || 'auto'} value={value}>
                {value ? (getCategoryTranslationKey(value) ? t(getCategoryTranslationKey(value)) : value) : t('importCategoryAuto')}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="import-query" className={labelClass}>{t('importQuery')}</label>
          <textarea
            id="import-query"
            rows={5}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('importQueryPlaceholder')}
            className={`${inputClass} font-mono`}
            disabled={finding || running}
            dir="ltr"
          />
          <button
            type="submit"
            disabled={finding || running || !brandId || !query.trim()}
            className="mt-4 min-h-[44px] px-8 py-3 bg-forest text-white text-[11px] tracking-[0.2em] uppercase hover:bg-forest-light transition-colors disabled:opacity-50"
          >
            {finding ? t('importFinding') : t('importFind')}
          </button>
        </div>
      </form>

      {error && <p role="alert" className="whitespace-pre-line border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}

      {rows.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-4 border border-cream-dark bg-cream p-4">
            <span className="text-sm text-charcoal">{fill(t('importFound'), { n: rows.length })}</span>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={allSelected}
                disabled={running}
                onChange={() => setRows((current) => current.map((row) => (row.state === 'exists' || row.state === 'done' ? row : { ...row, selected: !allSelected })))}
              />
              {t('importSelectAll')}
            </label>
            {running ? (
              <button type="button" onClick={() => { stopRef.current = true }} className="px-4 py-2 bg-charcoal-light/20 text-charcoal text-xs uppercase tracking-[0.1em]">
                {t('importStop')}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleImport}
                disabled={!selectedRows.length}
                className="px-4 py-2 bg-forest text-white text-xs uppercase tracking-[0.1em] disabled:opacity-50"
              >
                {fill(t('importSelected'), { n: selectedRows.length })}
              </button>
            )}
            {!running && fillRows.length > 0 && (
              <button type="button" onClick={handleFillCollections} disabled={filling} className="px-4 py-2 border border-forest text-forest text-xs uppercase tracking-[0.1em] disabled:opacity-50">
                {fill(t('importFillCollections'), { n: fillRows.length })}
              </button>
            )}
            {summary && (
              <span role="status" className="text-sm text-charcoal-light">
                {summary.finished
                  ? fill(t('importDone'), { saved: summary.saved, failed: summary.failed })
                  : fill(t('importRunning'), { done: summary.done, total: summary.total })}
              </span>
            )}
            {summary?.finished && summary.saved > 0 && (
              <button type="button" onClick={() => onImported?.({ showDrafts: true })} className="px-4 py-2 border border-forest text-forest text-xs uppercase tracking-[0.1em]">
                {t('importReviewDrafts')}
              </button>
            )}
          </div>

          <ul className="divide-y divide-cream-dark border border-cream-dark bg-white">
            {rows.map((row) => (
              <li key={row.url} className="flex items-start gap-3 p-4">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={row.selected}
                  disabled={running || row.state === 'exists' || row.state === 'done'}
                  onChange={() => updateRow(row.url, { selected: !row.selected })}
                  aria-label={row.name || row.url}
                />
                <div className="h-20 w-20 shrink-0 overflow-hidden border border-cream-dark bg-cream">
                  {row.imageUrl ? (
                    <img src={row.imageUrl} alt={row.name || ''} className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center p-1 text-center text-[10px] text-charcoal-light">
                      {row.preview === 'loading' ? t('importPreviewLoading') : row.preview === 'error' ? t('importPreviewFailed') : ''}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-charcoal">{row.name || row.url.split('/').filter(Boolean).pop()}</p>
                  {(row.product?.reference || row.product?.collection) && (
                    <p className="text-xs text-charcoal-light">{[row.product.reference, row.product.collection].filter(Boolean).join(' · ')}</p>
                  )}
                  {row.product?.colors?.length > 1 && (
                    <p className="text-xs text-charcoal-light">{t('importColourCount').replace('{count}', row.product.colors.length)}</p>
                  )}
                  {row.product?.swatchGuessed && <p className="text-xs text-amber-700">{t('importCheckPicture')}</p>}
                  <a href={row.url} target="_blank" rel="noopener noreferrer" className="block truncate text-xs text-charcoal-light hover:text-forest" dir="ltr">{row.url}</a>
                  {row.message && (
                    <p className={`mt-1 text-xs ${row.state === 'error' ? 'text-red-700' : row.state === 'done' ? 'text-forest' : 'text-charcoal-light'}`}>{row.message}</p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
