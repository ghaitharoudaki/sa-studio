// What the pillow under a border is covered in: plain colours first, then the
// catalogue's upholstery and curtain fabrics (saved favourites before the
// rest). The chosen fabric's colours open in the same row.
import { useDeferredValue, useMemo, useState } from 'react'
import { useSite } from '../../context/SiteContext'
import { useFavorites } from '../../hooks/useFavorites'
import { PLAIN_PILLOWS } from '../../lib/pillowChoice'
import { namedColours } from '../../lib/roomColours'
import { roomCopy } from '../../lib/roomCopy'
import { shortColourName } from '../../lib/swatch'
import { canCover } from '../roomDesigner/fabricFinish'

const PAGE = 24

const searchText = (fabric) => `${fabric.name} ${fabric.collection || ''} ${fabric.reference || ''}`.toLowerCase()

function Chip({ label, image, colour, active, busy, onClick }) {
  return (
    <figure className={`fabric-3d-chip ${active ? 'is-active' : ''}`}>
      <button type="button" onClick={onClick} aria-pressed={active} aria-busy={busy ? 'true' : undefined} aria-label={label} title={label} style={colour ? { backgroundColor: colour } : undefined}>
        {image && <img src={image} alt="" loading="lazy" decoding="async" />}
      </button>
      <figcaption>{shortColourName(label)}</figcaption>
    </figure>
  )
}

// value: see lib/pillowChoice.js. fabric: the chosen fabric, or null when the
// pillow is plain. palette: what useFabricColours returns.
export default function PillowPicker({ value, fabric, palette, busy, onChoose }) {
  const { language, t, tf, fabrics, isLoadingFabrics, fabricsError, reloadFabrics } = useSite()
  const { c } = roomCopy(language)
  const { favoriteIds } = useFavorites()
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(PAGE)
  const [inColours, setInColours] = useState(false)
  // The fabric already chosen when the list opened goes first, so it is in sight.
  const [first] = useState(value.fabricId)
  const search = useDeferredValue(query.trim().toLowerCase())

  const available = useMemo(() => {
    const saved = new Set(favoriteIds)
    const rank = (entry) => (entry.id === first ? 0 : saved.has(entry.id) ? 1 : 2)
    return fabrics.filter((entry) => canCover(entry, 'pillow')).sort((a, b) => rank(a) - rank(b))
  }, [fabrics, favoriteIds, first])
  const matches = useMemo(() => {
    const words = search.split(/\s+/).filter(Boolean)
    return words.length ? available.filter((entry) => words.every((word) => searchText(entry).includes(word))) : available
  }, [available, search])

  const colours = fabric ? palette.coloursById.get(fabric.id) : null
  const coloursFailed = Boolean(fabric) && !colours && palette.failedIds.has(fabric.id)

  if (inColours && fabric) {
    const chooseColour = (colour) => onChoose({ ...value, colour })
    return (
      <>
        <div className="fabric-3d-pillow-tools">
          <button type="button" className="fabric-3d-style" onClick={() => setInColours(false)}>{t('view3dPillowAllFabrics')}</button>
          <p className="fabric-3d-pillow-name">{fabric.name}</p>
        </div>
        <div className="fabric-3d-rail" role="group" aria-label={tf('view3dPillowColoursOf', { name: fabric.name })}>
          <Chip label={t('view3dMainColour')} image={fabric.image || fabric.swatch_image} active={!value.colour} busy={!value.colour && busy} onClick={() => chooseColour('')} />
          {namedColours(colours || []).map(({ name, colour }) => (
            <Chip key={name} label={name} image={colour.image || colour.swatch_image} active={value.colour === name} busy={value.colour === name && busy} onClick={() => chooseColour(name)} />
          ))}
        </div>
      </>
    )
  }

  const plainShown = !search
  const waiting = isLoadingFabrics && !fabrics.length
  return (
    <>
      <div className="fabric-3d-pillow-tools">
        <input
          type="search"
          className="fabric-3d-pillow-search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setShown(PAGE)
          }}
          placeholder={t('view3dPillowSearch')}
          aria-label={t('view3dPillowSearch')}
        />
        {fabric && colours?.length > 0 && (
          <button type="button" className="fabric-3d-style" onClick={() => setInColours(true)}>
            {tf('view3dPillowColoursOf', { name: fabric.name })}
          </button>
        )}
        {fabric && !colours && !coloursFailed && <p className="fabric-3d-pillow-name" role="status">{c('coloursLoading')}</p>}
        {coloursFailed && (
          <p className="fabric-3d-pillow-name" role="alert">
            {c('coloursError')}{' '}
            <button type="button" className="fabric-3d-credits-toggle" onClick={palette.retry}>{t('tryAgain')}</button>
          </p>
        )}
      </div>
      <div className="fabric-3d-rail" role="group" aria-label={t('view3dPillowFabric')}>
        {plainShown && PLAIN_PILLOWS.map((plain) => (
          <Chip key={plain.id} label={t(plain.labelKey)} colour={plain.colour} active={!fabric && value.plain === plain.id} onClick={() => onChoose({ plain: plain.id, fabricId: '', colour: '' })} />
        ))}
        {matches.slice(0, shown).map((entry) => {
          const active = fabric?.id === entry.id
          return (
            <Chip key={entry.id} label={entry.name} image={entry.swatch_image || entry.image || entry.images?.[0]} active={active} busy={active && busy} onClick={() => !active && onChoose({ ...value, fabricId: entry.id, colour: '' })} />
          )
        })}
        {matches.length > shown && (
          <button type="button" className="fabric-3d-more" onClick={() => setShown((count) => count + PAGE)}>{c('showMore')}</button>
        )}
        {waiting && <p className="fabric-3d-rail-note" role="status">{c('fabricsLoading')}</p>}
        {fabricsError && !fabrics.length && (
          <p className="fabric-3d-rail-note" role="alert">
            {t('view3dPillowFabricsError')}{' '}
            <button type="button" className="fabric-3d-credits-toggle" onClick={reloadFabrics}>{t('tryAgain')}</button>
          </p>
        )}
        {search && !matches.length && !waiting && <p className="fabric-3d-rail-note" role="status">{c('noMatches')}</p>}
      </div>
    </>
  )
}
