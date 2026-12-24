import { useCallback, useEffect, useState } from 'react'
import { fetchFabrics, deleteFabric, updateFabric, bulkUpdateFeatured, bulkDeleteFabrics, setFabricsPublished } from '../data/fabrics'
import FabricForm from '../components/FabricForm'
import BrandImporter from '../components/BrandImporter'
import ColourSorter from '../components/ColourSorter'
import ThumbnailMaker from '../components/ThumbnailMaker'
import CatalogueImage from '../components/CatalogueImage'
import { findRepeats } from '../lib/catalogueMatch'
import { useSite } from '../context/SiteContext'
import { fill, getCategoryTranslationKey } from '../lib/i18nHelpers'

export default function AdminDashboard() {
  const { t } = useSite()
  const [fabrics, setFabrics] = useState([])
  const [loading, setLoading] = useState(true)
  const [view, setView] = useState('list') // 'list', 'featured', 'import' or 'form'
  const [showDrafts, setShowDrafts] = useState(false)
  const [selectedFabric, setSelectedFabric] = useState(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [deleteConfirm, setDeleteConfirm] = useState(null)
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false)
  const [selectedIds, setSelectedIds] = useState([])
  const [toast, setToast] = useState(null)
  const [featuredOrder, setFeaturedOrder] = useState(() => {
    try { return JSON.parse(localStorage.getItem('sa-studio-featured-order') || '[]') } catch { return [] }
  })
  const [draggedId, setDraggedId] = useState(null)

  const loadFabrics = useCallback(async () => {
    setLoading(true)
    const items = await fetchFabrics({ includeDrafts: true })
    setFabrics(items)
    setLoading(false)
  }, [])

  useEffect(() => {
    let ignore = false
    fetchFabrics({ includeDrafts: true }).then((items) => {
      if (!ignore) {
        setFabrics(items)
        setLoading(false)
      }
    })

    return () => {
      ignore = true
    }
  }, [])

  const handleDelete = async (id) => {
    const { error } = await deleteFabric(id)
    if (error) {
      console.error('Delete error:', error)
      setToast({ type: 'error', message: t('actionFailed') })
      return
    }
    setFabrics((current) => current.filter((f) => f.id !== id))
    setDeleteConfirm(null)
    setSelectedIds((current) => current.filter((selectedId) => selectedId !== id))
    setToast({ type: 'success', message: t('deleteSuccess') })
  }

  const handleFormSubmit = async () => {
    await loadFabrics()
    setView('list')
    setSelectedFabric(null)
    setToast({ type: 'success', message: t('saveSuccess') })
  }

  const handleToggleFeatured = async (fabric) => {
    const nextFeatured = !fabric.featured
    const { data, error } = await updateFabric(fabric.id, { ...fabric, featured: nextFeatured })
    if (error) {
      console.error('Featured toggle error:', error)
      setToast({ type: 'error', message: t('actionFailed') })
      return
    }
    setFabrics((current) => current.map((item) => (item.id === fabric.id ? data : item)))
    setToast({ type: 'success', message: nextFeatured ? t('feature') : t('unfeature') })
  }

  const handleBulkFeatured = async (featured) => {
    if (!selectedIds.length) return
    const { data, error } = await bulkUpdateFeatured(selectedIds, featured)
    if (error) {
      console.error('Bulk featured update error:', error)
      setToast({ type: 'error', message: t('actionFailed') })
      return
    }
    const updatedById = new Map(data.map((item) => [item.id, item]))
    setFabrics((current) => current.map((item) => updatedById.get(item.id) || item))
    setSelectedIds([])
    setToast({ type: 'success', message: t('bulkSaveSuccess') })
  }

  const handleBulkDelete = async () => {
    if (!selectedIds.length) return
    const { error } = await bulkDeleteFabrics(selectedIds)
    if (error) {
      console.error('Bulk delete error:', error)
      setToast({ type: 'error', message: t('actionFailed') })
      return
    }
    const selectedSet = new Set(selectedIds)
    setFabrics((current) => current.filter((item) => !selectedSet.has(item.id)))
    setSelectedIds([])
    setToast({ type: 'success', message: t('bulkDeleteSuccess') })
  }

  const handlePublish = async (requestedIds, published) => {
    // A design with no collection can't be found from the collections page or
    // its filter, so it stays a draft until it has one.
    const noCollection = published
      ? new Set(fabrics.filter((item) => requestedIds.includes(item.id) && !item.collection).map((item) => item.id))
      : new Set()
    const ids = requestedIds.filter((id) => !noCollection.has(id))
    const skippedNote = noCollection.size
      ? ` ${noCollection.size === 1 ? '1 design was' : `${noCollection.size} designs were`} left as drafts: add a collection first.`
      : ''
    if (!ids.length) {
      if (skippedNote) setToast({ type: 'error', message: skippedNote.trim() })
      return
    }
    const { data, error } = await setFabricsPublished(ids, published)
    if (error) {
      console.error('Publish error:', error)
      setToast({ type: 'error', message: error.message || t('actionFailed') })
      return
    }
    const updatedById = new Map(data.map((item) => [item.id, item]))
    setFabrics((current) => current.map((item) => updatedById.get(item.id) || item))
    setSelectedIds([])
    setToast({ type: skippedNote ? 'error' : 'success', message: `${published ? t('publishSuccess') : t('unpublishSuccess')}${skippedNote}` })
  }

  const handleImported = async ({ showDrafts: openDrafts } = {}) => {
    await loadFabrics()
    if (openDrafts) {
      setShowDrafts(true)
      setSearchTerm('')
      setView('list')
    }
  }

  const handleColoursSorted = (id, map) => {
    setFabrics((current) => current.map((item) => (item.id === id ? { ...item, color_groups: map } : item)))
  }

  const toggleSelected = (id) => {
    setSelectedIds((current) => current.includes(id)
      ? current.filter((selectedId) => selectedId !== id)
      : [...current, id])
  }

  const handleEditClick = (fabric) => {
    setSelectedFabric(fabric)
    setView('form')
  }

  const handleAddClick = () => {
    setSelectedFabric(null)
    setView('form')
  }

  const handleCancel = () => {
    setView('list')
    setSelectedFabric(null)
  }

  const draftCount = fabrics.filter((fabric) => fabric.published === false).length
  const featuredCount = fabrics.filter((fabric) => fabric.featured).length
  const query = searchTerm.trim().toLowerCase()
  // showDrafts: false (all), true (drafts) or 'repeats' (same fabric entered twice).
  const repeatGroups = findRepeats(fabrics)
  const repeatOrder = new Map(repeatGroups.flatMap((group, g) => group.map((fabric, i) => [fabric.id, g * 1000 + i])))
  const shownFabrics = showDrafts === 'repeats'
    ? fabrics.filter((fabric) => repeatOrder.has(fabric.id)).sort((a, b) => repeatOrder.get(a.id) - repeatOrder.get(b.id))
    : fabrics.filter((fabric) => !showDrafts || fabric.published === false)
  const filteredFabrics = shownFabrics.filter(
    (fabric) => !query
      || fabric.name.toLowerCase().includes(query)
      || fabric.collection.toLowerCase().includes(query)
      || (fabric.reference || '').toLowerCase().includes(query)
      || (fabric.categories || []).some((c) => c.toLowerCase().includes(query)),
  )
  const featuredFabrics = filteredFabrics.filter((fabric) => fabric.featured)
  const orderedFeaturedFabrics = [...featuredFabrics].sort((a, b) => {
    const aIndex = featuredOrder.indexOf(a.id)
    const bIndex = featuredOrder.indexOf(b.id)
    return (aIndex === -1 ? Number.MAX_SAFE_INTEGER : aIndex) - (bIndex === -1 ? Number.MAX_SAFE_INTEGER : bIndex)
  })
  const allVisibleSelected = filteredFabrics.length > 0 && filteredFabrics.every((fabric) => selectedIds.includes(fabric.id))

  useEffect(() => {
    try { localStorage.setItem('sa-studio-featured-order', JSON.stringify(featuredOrder)) } catch { /* optional preference */ }
  }, [featuredOrder])

  // Each view opens at the top of the page.
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [view, selectedFabric])

  const moveFeatured = (targetId) => {
    if (!draggedId || draggedId === targetId) return
    setFeaturedOrder((current) => {
      const currentOrder = [...orderedFeaturedFabrics.map((fabric) => fabric.id)]
      const fromIndex = currentOrder.indexOf(draggedId)
      const toIndex = currentOrder.indexOf(targetId)
      if (fromIndex < 0 || toIndex < 0) return current
      currentOrder.splice(fromIndex, 1)
      currentOrder.splice(toIndex, 0, draggedId)
      return currentOrder
    })
    setDraggedId(null)
  }

  useEffect(() => {
    if (!toast) return undefined
    const timeout = window.setTimeout(() => setToast(null), 3200)
    return () => window.clearTimeout(timeout)
  }, [toast])

  const categoryLabel = (category) => (getCategoryTranslationKey(category) ? t(getCategoryTranslationKey(category)) : category)
  const tabClass = (active) => `min-h-[44px] px-4 sm:px-5 py-3 text-xs tracking-[0.12em] uppercase transition-colors border-b-2 ${
    active ? 'text-forest border-forest' : 'text-charcoal-light border-transparent hover:text-charcoal'
  }`
  const smallButton = 'min-h-[36px] px-3 py-1.5 text-[11px] tracking-[0.1em] uppercase transition-colors'
  const visibleRows = view === 'featured' ? orderedFeaturedFabrics : filteredFabrics

  const renderRow = (fabric, index) => {
    const isDraft = fabric.published === false
    const meta = [fabric.reference, fabric.collection, (fabric.categories || []).map(categoryLabel).join(', ')].filter(Boolean)
    return (
      <li
        key={fabric.id}
        draggable={view === 'featured'}
        onDragStart={() => setDraggedId(fabric.id)}
        onDragOver={(event) => { if (view === 'featured') event.preventDefault() }}
        onDrop={() => view === 'featured' && moveFeatured(fabric.id)}
        className={`bg-cream ${selectedIds.includes(fabric.id) ? 'outline outline-1 outline-forest' : ''}`}
      >
        <div className="flex items-center gap-3 sm:gap-4 p-3 sm:p-4">
          {view === 'list' ? (
            <input
              type="checkbox"
              className="h-4 w-4 shrink-0 accent-forest"
              checked={selectedIds.includes(fabric.id)}
              onChange={() => toggleSelected(fabric.id)}
              aria-label={fill(t('selectFabric'), { name: fabric.name })}
            />
          ) : (
            <span className="w-6 shrink-0 cursor-grab text-center text-sm text-charcoal-light" aria-hidden="true">{index + 1}</span>
          )}
          <button type="button" onClick={() => handleEditClick(fabric)} className="h-16 w-16 shrink-0 overflow-hidden border border-cream-dark bg-white" aria-label={`${t('edit')} ${fabric.name}`}>
            {fabric.image && <CatalogueImage src={fabric.image} className="h-full w-full object-cover" />}
          </button>
          <div className="min-w-0 flex-1">
            <button type="button" onClick={() => handleEditClick(fabric)} className="block max-w-full truncate text-start font-serif text-lg leading-tight text-charcoal hover:text-forest">
              {fabric.name}
            </button>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-charcoal-light">
              {isDraft && <span className="border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] uppercase tracking-[0.12em] text-amber-800">{t('draftBadge')}</span>}
              {fabric.featured && <span className="border border-forest/30 px-1.5 py-0.5 text-[10px] uppercase tracking-[0.12em] text-forest">{t('featured')}</span>}
              {meta.length > 0 && <span className="truncate">{meta.join(' · ')}</span>}
            </div>
          </div>
          <div className="hidden sm:flex shrink-0 flex-wrap items-center justify-end gap-2">
            <button type="button" onClick={() => handleEditClick(fabric)} className={`${smallButton} bg-forest text-white hover:bg-forest-light`}>{t('edit')}</button>
            <button type="button" onClick={() => handlePublish([fabric.id], isDraft)} className={`${smallButton} border ${isDraft ? 'border-forest text-forest hover:bg-forest hover:text-white' : 'border-cream-dark text-charcoal hover:border-charcoal'}`}>
              {isDraft ? t('publish') : t('unpublish')}
            </button>
            <button type="button" onClick={() => handleToggleFeatured(fabric)} className={`${smallButton} border border-cream-dark text-charcoal hover:border-charcoal`}>
              {fabric.featured ? t('unfeature') : t('feature')}
            </button>
            {fabric.source_url && (
              <a href={fabric.source_url} target="_blank" rel="noopener noreferrer" className={`${smallButton} text-charcoal-light hover:text-forest`}>{t('viewSource')}</a>
            )}
            <button type="button" onClick={() => setDeleteConfirm(fabric.id)} className={`${smallButton} text-red-700 hover:bg-red-50`} aria-label={`${t('delete')} ${fabric.name}`}>{t('delete')}</button>
          </div>
        </div>
        {/* Phones: actions on their own line so they stay tappable. */}
        <div className="flex sm:hidden flex-wrap gap-2 px-3 pb-3">
          <button type="button" onClick={() => handlePublish([fabric.id], isDraft)} className={`${smallButton} border border-forest text-forest`}>{isDraft ? t('publish') : t('unpublish')}</button>
          <button type="button" onClick={() => handleToggleFeatured(fabric)} className={`${smallButton} border border-cream-dark text-charcoal`}>{fabric.featured ? t('unfeature') : t('feature')}</button>
          <button type="button" onClick={() => setDeleteConfirm(fabric.id)} className={`${smallButton} text-red-700`}>{t('delete')}</button>
        </div>
        {deleteConfirm === fabric.id && (
          <div role="alertdialog" aria-label={t('deleteConfirm')} className="mx-3 mb-3 flex flex-wrap items-center gap-3 border border-red-200 bg-red-50 p-3 text-sm text-charcoal">
            <span className="flex-1">{t('deleteConfirm')}</span>
            <button type="button" onClick={() => handleDelete(fabric.id)} className={`${smallButton} bg-red-600 text-white hover:bg-red-700`}>{t('yesDelete')}</button>
            <button type="button" onClick={() => setDeleteConfirm(null)} className={`${smallButton} bg-charcoal-light/20 text-charcoal`}>{t('cancel')}</button>
          </div>
        )}
      </li>
    )
  }

  return (
    <div className="px-4 sm:px-8 lg:px-12 py-10 max-w-6xl mx-auto">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">{t('dashboard')}</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-light text-charcoal">{t('fabricManagement')}</h1>
        </div>
        {view !== 'form' && (
          <button type="button" onClick={handleAddClick} className="min-h-[44px] px-6 py-3 bg-forest text-white text-[11px] tracking-[0.2em] uppercase hover:bg-forest-light transition-colors">
            + {t('addNewFabric')}
          </button>
        )}
      </div>

      <nav className="mb-6 flex flex-wrap gap-1 border-b border-cream-dark" aria-label={t('dashboard')}>
        <button type="button" onClick={() => setView('list')} className={tabClass(view === 'list')} aria-current={view === 'list' ? 'page' : undefined}>
          {t('fabricsList')} <span className="text-charcoal-light">({fabrics.length})</span>
        </button>
        <button type="button" onClick={() => setView('featured')} className={tabClass(view === 'featured')} aria-current={view === 'featured' ? 'page' : undefined}>
          {t('featuredFabrics')} <span className="text-charcoal-light">({featuredCount})</span>
        </button>
        <button type="button" onClick={() => setView('import')} className={tabClass(view === 'import')} aria-current={view === 'import' ? 'page' : undefined}>
          {t('importTab')}
        </button>
        {view === 'form' && (
          <span className={tabClass(true)}>{selectedFabric ? `${t('edit')}: ${selectedFabric.name}` : t('addNewFabric')}</span>
        )}
      </nav>

      {toast && (
        <div role="status" className={`fixed end-5 top-5 z-50 max-w-sm border px-5 py-4 text-sm shadow-lg ${toast.type === 'error' ? 'border-red-200 bg-red-50 text-red-700' : 'border-forest/20 bg-forest text-white'}`}>
          {toast.message}
        </div>
      )}

      {/* Stays mounted on every tab and while the list reloads, so a sort in
          progress keeps going. */}
      <div hidden={view !== 'list'}>
        <ColourSorter fabrics={fabrics} onSorted={handleColoursSorted} />
        <ThumbnailMaker fabrics={fabrics} />
      </div>

      {view === 'import' ? (
        <BrandImporter onImported={handleImported} catalogue={fabrics} />
      ) : view === 'list' || view === 'featured' ? (
        <div>
          <div className="mb-4 space-y-3 border-b border-cream-dark pb-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative min-w-[220px] flex-1">
                <input
                  type="search"
                  placeholder={t('searchFabrics')}
                  aria-label={t('searchFabrics')}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full min-h-[44px] border border-cream-dark bg-white px-4 py-2 text-sm text-charcoal focus:outline-none focus:border-forest"
                />
              </div>
              {view === 'list' && (
                <div className="flex" role="group" aria-label={t('draftsFilter')}>
                  {[false, true, 'repeats'].map((drafts) => (
                    <button
                      key={String(drafts)}
                      type="button"
                      aria-pressed={showDrafts === drafts}
                      onClick={() => { setShowDrafts(drafts); setSelectedIds([]) }}
                      className={`min-h-[44px] px-4 text-xs uppercase tracking-[0.1em] border ${drafts ? 'border-s-0' : ''} ${showDrafts === drafts ? 'border-forest bg-forest text-white' : 'border-cream-dark bg-white text-charcoal'}`}
                    >
                      {drafts === 'repeats'
                        ? `${t('repeatsFilter')} (${repeatGroups.reduce((sum, group) => sum + group.length, 0)})`
                        : drafts ? `${t('draftsFilter')} (${draftCount})` : `${t('allFilter')} (${fabrics.length})`}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {view === 'list' && filteredFabrics.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <label className="flex min-h-[36px] items-center gap-2 pe-2">
                  <input type="checkbox" className="h-4 w-4 accent-forest" checked={allVisibleSelected} onChange={() => setSelectedIds(allVisibleSelected ? [] : filteredFabrics.map((fabric) => fabric.id))} />
                  {selectedIds.length ? `${selectedIds.length} ${t('selected')}` : t('selectAll')}
                </label>
                {selectedIds.length > 0 && (
                  <>
                    <button type="button" onClick={() => handlePublish(selectedIds, true)} className={`${smallButton} border border-forest text-forest hover:bg-forest hover:text-white`}>{t('publishSelected')}</button>
                    <button type="button" onClick={() => handleBulkFeatured(true)} className={`${smallButton} border border-cream-dark bg-white text-charcoal`}>{t('featureSelected')}</button>
                    <button type="button" onClick={() => handleBulkFeatured(false)} className={`${smallButton} border border-cream-dark bg-white text-charcoal`}>{t('unfeatureSelected')}</button>
                    {bulkDeleteConfirm ? (
                      <span className="flex flex-wrap items-center gap-2 border border-red-200 bg-red-50 px-2 py-1">
                        <span className="text-xs text-red-700">{fill(t('bulkDeleteConfirm'), { n: selectedIds.length })}</span>
                        <button type="button" onClick={async () => { setBulkDeleteConfirm(false); await handleBulkDelete() }} className={`${smallButton} bg-red-600 text-white`}>{t('yesDelete')}</button>
                        <button type="button" onClick={() => setBulkDeleteConfirm(false)} className={`${smallButton} text-charcoal`}>{t('cancel')}</button>
                      </span>
                    ) : (
                      <button type="button" onClick={() => setBulkDeleteConfirm(true)} className={`${smallButton} text-red-700 hover:bg-red-50`}>{t('deleteSelected')}</button>
                    )}
                  </>
                )}
              </div>
            )}
            {view === 'featured' && featuredFabrics.length > 0 && (
              <p className="text-xs text-charcoal-light">{t('featuredReorderHint')}</p>
            )}
          </div>

          {loading ? (
            <div className="text-center py-12 text-charcoal-light" role="status">{t('loadingFabrics')}</div>
          ) : visibleRows.length === 0 ? (
            <div className="text-center bg-cream border border-cream-dark p-10">
              <p className="text-charcoal-light mb-4">{view === 'featured' ? t('noFeaturedFabrics') : t('noFabricsFound')}</p>
              {query || showDrafts ? (
                <button type="button" onClick={() => { setSearchTerm(''); setShowDrafts(false) }} className="min-h-[44px] px-6 py-3 border border-forest text-forest text-[11px] tracking-[0.2em] uppercase">
                  {t('clearFilters')}
                </button>
              ) : fabrics.length === 0 && (
                <button type="button" onClick={handleAddClick} className="min-h-[44px] px-8 py-3 bg-forest text-white text-[11px] tracking-[0.2em] uppercase hover:bg-forest-light transition-colors">
                  {t('addFirstFabric')}
                </button>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-cream-dark border border-cream-dark">
              {visibleRows.map(renderRow)}
            </ul>
          )}
        </div>
      ) : (
        <div>
          <button type="button" onClick={handleCancel} className="mb-4 min-h-[36px] text-xs uppercase tracking-[0.12em] text-charcoal-light hover:text-forest">
            ← {t('backToList')}
          </button>
          <FabricForm key={selectedFabric?.id || 'new'} fabric={selectedFabric} onSubmit={handleFormSubmit} onCancel={handleCancel} isLoading={loading} />
        </div>
      )}
    </div>
  )
}
