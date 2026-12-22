// Catalogue fabrics for a couch or wallpapers for a wall, as small photos.
// Saved favourites come first. The first tile takes the fabric off again.
import { useDeferredValue, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSite } from '../../context/SiteContext'
import { useFavorites } from '../../hooks/useFavorites'
import { roomCopy } from '../../lib/roomCopy'
import { canCover } from './fabricFinish'

const PAGE = 24

const searchText = (fabric) => `${fabric.name} ${fabric.collection} ${fabric.reference || ''}`.toLowerCase()

export default function FabricPicker({ target, value, label, onChoose, plainLabel = '' }) {
  const { language, t, fabrics, isLoadingFabrics, fabricsError, reloadFabrics } = useSite()
  const { c, cf } = roomCopy(language)
  const { favoriteIds } = useFavorites()
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(PAGE)
  const search = useDeferredValue(query.trim().toLowerCase())

  const available = useMemo(() => {
    const saved = new Set(favoriteIds)
    const usable = fabrics.filter((fabric) => canCover(fabric, target))
    return [...usable.filter((fabric) => saved.has(fabric.id)), ...usable.filter((fabric) => !saved.has(fabric.id))]
  }, [fabrics, favoriteIds, target])
  const matches = useMemo(() => {
    const words = search.split(/\s+/).filter(Boolean)
    return words.length ? available.filter((fabric) => words.every((word) => searchText(fabric).includes(word))) : available
  }, [available, search])
  const chosen = available.find((fabric) => fabric.id === value)

  if (fabricsError && !fabrics.length) {
    return (
      <div className="room-note" role="alert">
        <p>{c('fabricsError')}</p>
        <button type="button" className="room-button" onClick={reloadFabrics}>{t('tryAgain')}</button>
      </div>
    )
  }
  if (isLoadingFabrics && !fabrics.length) return <p className="room-note" role="status">{c('fabricsLoading')}</p>
  if (!available.length) return <p className="room-note">{c('noneAvailable')}</p>

  return (
    <div className="room-picker">
      <input
        type="search"
        className="room-search"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setShown(PAGE)
        }}
        placeholder={c('searchFabrics')}
        aria-label={c('searchFabrics')}
      />
      {chosen && (
        <p className="room-chosen">
          <span>{cf('selectedFabric', { name: chosen.name })}</span>
          <Link to={`/collections/${chosen.id}`}>{c('seeFabric')}</Link>
        </p>
      )}
      <div className="room-swatches" role="group" aria-label={label}>
        {plainLabel && (
          <button type="button" className="room-swatch" aria-pressed={!chosen} onClick={() => onChoose(null)}>
            <span className="room-swatch-plain" aria-hidden="true" />
            <span className="room-swatch-name">{plainLabel}</span>
          </button>
        )}
        {matches.slice(0, shown).map((fabric) => (
          <button
            key={fabric.id}
            type="button"
            className="room-swatch"
            aria-pressed={fabric.id === value}
            title={fabric.collection ? `${fabric.name}, ${fabric.collection}` : fabric.name}
            onClick={() => onChoose(fabric.id)}
          >
            <img src={fabric.swatch_image || fabric.image || fabric.images[0]} alt="" loading="lazy" decoding="async" />
            <span className="room-swatch-name">{fabric.name}</span>
          </button>
        ))}
      </div>
      {!matches.length && <p className="room-note" role="status">{c('noMatches')}</p>}
      {matches.length > shown && (
        <button type="button" className="room-button is-wide" onClick={() => setShown((count) => count + PAGE)}>{c('showMore')}</button>
      )}
    </div>
  )
}
