// Catalogue fabrics for a couch, pillow, curtain or wall, as small photos.
// Saved favourites come first. The chosen one opens a strip with its colours.
import { Fragment, useDeferredValue, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSite } from '../../context/SiteContext'
import { useFavorites } from '../../hooks/useFavorites'
import { COLOUR_DOTS, COLOUR_ORDER, colourLabel, getFabricColours } from '../../lib/colourGroups'
import { colourFromPhoto, namedColours } from '../../lib/roomColours'
import { roomCopy } from '../../lib/roomCopy'
import { shortColourName } from '../../lib/swatch'
import { canCover } from './fabricFinish'

const PAGE = 24

const searchText = (fabric) => `${fabric.name} ${fabric.collection} ${fabric.reference || ''}`.toLowerCase()

function Colours({ fabric, value, colours, failed, onRetry, onChoose }) {
  const { language, t } = useSite()
  const { c } = roomCopy(language)
  if (failed && !colours) {
    return (
      <p className="room-colours-note" role="alert">
        {c('coloursError')}
        <button type="button" className="room-text-button" onClick={onRetry}>{t('tryAgain')}</button>
      </p>
    )
  }
  if (!colours) return <p className="room-colours-note" role="status">{c('coloursLoading')}</p>
  if (!colours.length) return null
  const options = [
    { name: '', label: t('view3dMainColour'), image: fabric.image || fabric.swatch_image },
    ...namedColours(colours).map(({ name, colour }) => ({ name, label: name, image: colour.image || colour.swatch_image })),
  ]
  return (
    <div className="room-colours" role="group" aria-label={t('view3dColours')}>
      {options.map(({ name, label, image }) => (
        <button key={name} type="button" className="room-swatch" aria-pressed={name === value} title={label} onClick={() => onChoose(name)}>
          {image ? <img src={image} alt="" loading="lazy" decoding="async" /> : <span className="room-swatch-plain" aria-hidden="true" />}
          <span className="room-swatch-name">{shortColourName(label)}</span>
        </button>
      ))}
    </div>
  )
}

function ColourFilter({ groups, value, onChange }) {
  const { language } = useSite()
  const { c } = roomCopy(language)
  return (
    <div className="room-filter" role="group" aria-label={c('filterColour')}>
      <p>
        <span>{c('filterColour')}{value && `: ${colourLabel(value, language)}`}</span>
        {value && <button type="button" className="room-text-button" onClick={() => onChange('')}>{c('allColours')}</button>}
      </p>
      {groups.map((group) => (
        <button
          key={group}
          type="button"
          className="room-dot"
          style={{ '--dot': COLOUR_DOTS[group] }}
          aria-label={colourLabel(group, language)}
          title={colourLabel(group, language)}
          aria-pressed={group === value}
          onClick={() => onChange(group === value ? '' : group)}
        />
      ))}
    </div>
  )
}

// value: the cover in use, null for plain, or undefined when several things
// being edited together differ. palette: what useFabricColours returns.
export default function FabricPicker({ target, value, label, onChoose, palette, plainLabel = '' }) {
  const { language, t, fabrics, isLoadingFabrics, fabricsError, reloadFabrics } = useSite()
  const { c } = roomCopy(language)
  const { favoriteIds } = useFavorites()
  const [query, setQuery] = useState('')
  const [colour, setColour] = useState('')
  const [loadingId, setLoadingId] = useState(null)
  const lastTap = useRef(0)
  const [shown, setShown] = useState(PAGE)
  // What was already chosen when the list opened goes first, so it and its
  // colours are in sight. Later choices stay where they were tapped.
  const [first] = useState(value?.fabricId)
  const search = useDeferredValue(query.trim().toLowerCase())

  const available = useMemo(() => {
    const saved = new Set(favoriteIds)
    const rank = (fabric) => (fabric.id === first ? 0 : saved.has(fabric.id) ? 1 : 2)
    return fabrics.filter((fabric) => canCover(fabric, target)).sort((a, b) => rank(a) - rank(b))
  }, [fabrics, favoriteIds, target, first])
  const groups = useMemo(() => {
    const found = new Set(available.flatMap(getFabricColours))
    return COLOUR_ORDER.filter((group) => found.has(group))
  }, [available])
  const matches = useMemo(() => {
    const words = search.split(/\s+/).filter(Boolean)
    return available.filter((fabric) => (!colour || getFabricColours(fabric).includes(colour))
      && words.every((word) => searchText(fabric).includes(word)))
  }, [available, search, colour])

  const choose = (cover) => {
    lastTap.current += 1
    setLoadingId(null)
    onChoose(cover)
  }
  // With a colour picked, a fabric is used in the colour its photo shows. The
  // colour's name may have to load first; a later tap wins over it.
  const chooseFabric = async (fabric) => {
    const photo = fabric.color_groups?.[colour]
    if (!photo) {
      choose({ fabricId: fabric.id, colour: '' })
      return
    }
    lastTap.current += 1
    const tap = lastTap.current
    setLoadingId(fabric.id)
    // If they can't load, the main colour is used and the strip offers a retry.
    const colours = palette.coloursById.get(fabric.id) || await palette.load(fabric.id).catch(() => [])
    if (tap === lastTap.current) choose({ fabricId: fabric.id, colour: colourFromPhoto(colours, photo) })
  }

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
      {groups.length > 1 && (
        <ColourFilter
          groups={groups}
          value={colour}
          onChange={(group) => {
            setColour(group)
            setShown(PAGE)
          }}
        />
      )}
      <div className="room-swatches" role="group" aria-label={label}>
        {plainLabel && (
          <button type="button" className="room-swatch" aria-pressed={value === null} title={plainLabel} onClick={() => choose(null)}>
            <span className="room-swatch-plain" aria-hidden="true" />
            <span className="room-swatch-name is-whole">{plainLabel}</span>
          </button>
        )}
        {matches.slice(0, shown).map((fabric) => {
          const chosen = fabric.id === value?.fabricId
          return (
            <Fragment key={fabric.id}>
              <button
                type="button"
                className="room-swatch"
                aria-pressed={chosen}
                aria-busy={fabric.id === loadingId}
                title={fabric.collection ? `${fabric.name}, ${fabric.collection}` : fabric.name}
                onClick={() => (colour || !chosen) && chooseFabric(fabric)}
              >
                <img src={fabric.color_groups?.[colour] || fabric.swatch_image || fabric.image || fabric.images[0]} alt="" loading="lazy" decoding="async" />
                <span className="room-swatch-name">{fabric.name}</span>
              </button>
              {chosen && (
                <div className="room-chosen">
                  <p>
                    <strong>{fabric.name}</strong>
                    <Link to={`/collections/${fabric.id}`}>{c('seeFabric')}</Link>
                  </p>
                  <Colours
                    fabric={fabric}
                    value={value.colour}
                    colours={palette.coloursById.get(fabric.id)}
                    failed={palette.failedIds.has(fabric.id)}
                    onRetry={palette.retry}
                    onChoose={(name) => choose({ fabricId: fabric.id, colour: name })}
                  />
                </div>
              )}
            </Fragment>
          )
        })}
      </div>
      {!matches.length && <p className="room-note" role="status">{c('noMatches')}</p>}
      {matches.length > shown && (
        <button type="button" className="room-button is-wide" onClick={() => setShown((count) => count + PAGE)}>{c('showMore')}</button>
      )}
    </div>
  )
}
