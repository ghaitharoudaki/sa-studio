// The options of the selected piece: moving it, and its fabric, pillows, size
// or curtains where it has them.
import { useState } from 'react'
import { useSite } from '../../context/SiteContext'
import { roomCopy } from '../../lib/roomCopy'
import { PIECES, WALLS, hangsOnWall, roomOnWall, setCover, setCurtains, setPillowCount, setWallPiece } from '../../lib/roomPlan'
import FabricPicker from './FabricPicker'
import SizeField from './SizeField'
import RoomIcon from './icons'
import { WALL_LABELS } from './wallLabels'

// options: [value, label] pairs, one of which is in use.
export function Pills({ label, options, value, onChoose }) {
  return (
    <div className="room-pills" role="group" aria-label={label} style={{ '--pills': Math.min(options.length, 6) }}>
      {options.map(([option, name]) => (
        <button key={option} type="button" className="room-pill" aria-pressed={option === value} onClick={() => onChoose(option)}>
          {name}
        </button>
      ))}
    </div>
  )
}

function Nudge({ onWall, onFloor, onNudge }) {
  const { language } = useSite()
  const { c } = roomCopy(language)
  const arrows = [
    ['up', 0, 1, onWall ? 'moveUp' : 'moveAway'],
    ['left', -1, 0, 'moveLeft'],
    ['right', 1, 0, 'moveRight'],
    ['down', 0, -1, onWall ? 'moveDown' : 'moveCloser'],
  ].filter(([, right]) => right || !onFloor)
  return (
    <div className="room-nudge" role="group" aria-label={c('move')}>
      {arrows.map(([name, right, away, label]) => (
        <button key={name} type="button" className={`room-nudge-${name}`} aria-label={c(label)} title={c(label)} onClick={() => onNudge(right, away)}>
          <RoomIcon name={name} />
        </button>
      ))}
    </div>
  )
}

function PillowOptions({ item, change, palette }) {
  const { language } = useSite()
  const { c, cf } = roomCopy(language)
  const [chosen, setChosen] = useState('pillows')
  const { max } = PIECES[item.type].pillows
  const count = item.pillows.length
  // Which pillow is being covered; all of them once the chosen one is gone.
  const part = typeof chosen === 'number' && chosen < count && count > 1 ? chosen : 'pillows'
  const [firstCover] = item.pillows
  const alike = item.pillows.every((cover) => cover?.fabricId === firstCover?.fabricId && cover?.colour === firstCover?.colour)
  const value = part === 'pillows' ? (alike ? firstCover : undefined) : item.pillows[part]
  const setCount = (total) => change((current) => setPillowCount(current, item.id, total))
  return (
    <>
      <div className="room-stepper" role="group" aria-label={c('pillowCount')}>
        <span>{c('pillowCount')}</span>
        <button type="button" aria-label={c('pillowLess')} disabled={count === 0} onClick={() => setCount(count - 1)}>−</button>
        <output aria-live="polite">{count}</output>
        <button type="button" aria-label={c('pillowMore')} disabled={count === max} onClick={() => setCount(count + 1)}>+</button>
      </div>
      {count > 1 && (
        <>
          <Pills
            label={c('whichPillow')}
            options={[['pillows', c('allPillows')], ...item.pillows.map((_, index) => [index, cf('pillowNumber', { n: index + 1 })])]}
            value={part}
            onChoose={setChosen}
          />
          <p className="room-help">{c(PIECES[item.type].pillowsMatch ? 'pillowOrder' : 'bedPillowOrder')}</p>
        </>
      )}
      {count > 0 && (
        <FabricPicker
          key={part}
          target="pillow"
          value={value}
          label={c('coverWith')}
          plainLabel={c(PIECES[item.type].pillowsMatch ? 'sameAsCouch' : 'plainWhite')}
          palette={palette}
          onChoose={(cover) => change((current) => setCover(current, item.id, part, cover))}
        />
      )}
    </>
  )
}

function FabricOptions({ item, change, palette }) {
  const { language } = useSite()
  const { c } = roomCopy(language)
  const [part, setPart] = useState('main')
  return (
    <>
      <h3>{c('coverWith')}</h3>
      {item.pillows && (
        <Pills
          label={c('whichPart')}
          options={[['main', c(PIECES[item.type].pillowsMatch ? 'partCouch' : 'partBed')], ['pillows', c('partPillows')]]}
          value={part}
          onChoose={setPart}
        />
      )}
      {part === 'pillows' ? <PillowOptions item={item} change={change} palette={palette} /> : (
        <FabricPicker
          target="couch"
          value={item.cover}
          label={c('coverWith')}
          plainLabel={c('noFabric')}
          palette={palette}
          onChoose={(cover) => change((current) => setCover(current, item.id, 'main', cover))}
        />
      )}
    </>
  )
}

function CurtainOptions({ item, change, palette }) {
  const { language } = useSite()
  const { c } = roomCopy(language)
  const { curtains } = item
  return (
    <>
      <h3>{c('curtains')}</h3>
      <Pills
        label={c('curtains')}
        options={[['none', c('curtainsNone')], ['open', c('curtainsOpen')], ['closed', c('curtainsClosed')]]}
        value={curtains ? (curtains.closed ? 'closed' : 'open') : 'none'}
        onChoose={(hang) => change((current) => setCurtains(current, item.id, hang), null, c('blockedCurtains'))}
      />
      {curtains && (
        <FabricPicker
          target="curtains"
          value={curtains.cover}
          label={c('curtains')}
          plainLabel={c('noFabric')}
          palette={palette}
          onChoose={(cover) => change((current) => setCover(current, item.id, 'curtains', cover))}
        />
      )}
    </>
  )
}

function WallOptions({ room, item, change, onChangeWall }) {
  const { language } = useSite()
  const { c } = roomCopy(language)
  const { resize } = PIECES[item.type]
  const space = roomOnWall(room.size, item.wall)
  const limits = resize && {
    width: { min: resize.width.min, max: Math.min(resize.width.max, space.width) },
    height: { min: resize.height.min, max: Math.min(resize.height.max, space.height) },
    up: { min: 0, max: Math.max(0, space.height - item.height) },
  }
  const metres = (value) => Math.round(value * 100) / 100
  return (
    <>
      <h3>{c('chooseWall')}</h3>
      <Pills label={c('chooseWall')} options={WALLS.map((name) => [name, c(WALL_LABELS[name])])} value={item.wall} onChoose={onChangeWall} />
      {limits && Object.entries(limits).map(([name, { min, max }]) => (
        <SizeField
          key={name}
          id={`room-piece-${name}`}
          label={c(name === 'up' ? 'fromFloor' : name)}
          min={min}
          max={metres(max)}
          value={item[name]}
          onChange={(value) => change((current) => setWallPiece(current, item.id, { [name]: value }), `${name}-${item.id}`)}
        />
      ))}
    </>
  )
}

// Opening a piece's options replaces the button that was pressed, so keyboard
// focus moves on to the panel instead of being lost.
const catchFocus = (element) => {
  if (element && document.activeElement === document.body) element.focus({ preventScroll: true })
}

export default function PieceEditor({ room, item, change, palette, backLabel, onBack, onNudge, onChangeWall }) {
  const { language } = useSite()
  const { c } = roomCopy(language)
  const { takesFabric, curtains, onFloor } = PIECES[item.type]
  const onWall = hangsOnWall(item.type)
  return (
    <>
      <button ref={catchFocus} type="button" className="room-back" onClick={onBack}>
        <RoomIcon name="left" size={16} />
        {backLabel}
      </button>
      <h3>{c(item.type)}</h3>
      <p className="room-help room-move-help">{c('moveHelp')}</p>
      <Nudge onWall={onWall} onFloor={onFloor} onNudge={onNudge} />
      {takesFabric && <FabricOptions item={item} change={change} palette={palette} />}
      {onWall && <WallOptions room={room} item={item} change={change} onChangeWall={onChangeWall} />}
      {curtains && <CurtainOptions item={item} change={change} palette={palette} />}
    </>
  )
}
