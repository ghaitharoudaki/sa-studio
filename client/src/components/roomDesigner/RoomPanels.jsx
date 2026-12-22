// The room designer's three panels: size, walls and furniture. Everything
// that can be done by dragging in the 3D view can also be done here.
import { useState } from 'react'
import { useSite } from '../../context/SiteContext'
import { roomCopy } from '../../lib/roomCopy'
import { MAX_ITEMS, PIECES, SIZE_LIMITS, WALLS, setItemFabric, setRoomSize, setWall } from '../../lib/roomPlan'
import FabricPicker from './FabricPicker'
import RoomIcon from './icons'

const WALL_LABELS = { back: 'wallBack', right: 'wallRight', front: 'wallFront', left: 'wallLeft' }

// A slider and a box for the same measurement. Typing only takes effect once
// it is a size the room can have; leaving the box settles it.
function SizeField({ name, value, onChange }) {
  const { language } = useSite()
  const { c, cf } = roomCopy(language)
  const [draft, setDraft] = useState(null)
  const { min, max } = SIZE_LIMITS[name]
  const id = `room-size-${name}`
  const settle = () => {
    const number = Number(draft)
    if (draft !== null && draft !== '' && Number.isFinite(number)) onChange(number)
    setDraft(null)
  }
  return (
    <div className="room-size">
      <label htmlFor={id}>{c(name)} <small>{cf('sizeRange', { min, max })}</small></label>
      <span className="room-size-box">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step="0.05"
          value={draft ?? value}
          onChange={(event) => {
            const text = event.target.value
            const number = Number(text)
            setDraft(text)
            if (text !== '' && number >= min && number <= max) onChange(number)
          }}
          onBlur={settle}
          onKeyDown={(event) => event.key === 'Enter' && settle()}
        />
        <span aria-hidden="true">{c('metres')}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step="0.05"
        value={value}
        aria-label={c(name)}
        aria-valuetext={`${value} ${c('metres')}`}
        onChange={(event) => {
          setDraft(null)
          onChange(Number(event.target.value))
        }}
      />
    </div>
  )
}

export function SizePanel({ room, change }) {
  const { language } = useSite()
  const { c } = roomCopy(language)
  return (
    <>
      <p className="room-help">{c('sizeHelp')}</p>
      {Object.keys(SIZE_LIMITS).map((name) => (
        <SizeField
          key={name}
          name={name}
          value={room.size[name]}
          onChange={(value) => change((current) => setRoomSize(current, { [name]: value }), `size-${name}`)}
        />
      ))}
    </>
  )
}

export function WallsPanel({ room, change, wall, onSelectWall }) {
  const { language } = useSite()
  const { c, paints } = roomCopy(language)
  const finish = room.walls[wall]
  const colour = finish.kind === 'paint' ? finish.colour : ''
  const paint = (value, group) => change((current) => setWall(current, wall, { kind: 'paint', colour: value }), group)
  const isCustom = colour && !paints.some(([value]) => value.toLowerCase() === colour.toLowerCase())
  return (
    <>
      <h3 id="room-which-wall">{c('chooseWall')}</h3>
      <div className="room-pills" role="group" aria-labelledby="room-which-wall">
        {WALLS.map((name) => (
          <button key={name} type="button" className="room-pill" aria-pressed={name === wall} onClick={() => onSelectWall(name)}>
            {c(WALL_LABELS[name])}
          </button>
        ))}
      </div>
      <p className="room-help">{c('wallTapTip')}</p>

      <h3 id="room-paint">{c('paint')}</h3>
      <div className="room-paints" role="group" aria-labelledby="room-paint">
        {paints.map(([value, name]) => (
          <button
            key={value}
            type="button"
            className="room-paint"
            style={{ backgroundColor: value }}
            aria-label={name}
            title={name}
            aria-pressed={colour.toLowerCase() === value.toLowerCase()}
            onClick={() => paint(value)}
          />
        ))}
        <label className="room-paint is-custom" data-active={isCustom || undefined} title={c('customColour')}>
          <span className="sr-only">{c('customColour')}</span>
          <input type="color" value={colour || '#ECE6DC'} onChange={(event) => paint(event.target.value, `paint-${wall}`)} />
        </label>
      </div>
      <button type="button" className="room-button is-wide" onClick={() => change((current) => setWall(current, 'all', current.walls[wall]))}>
        {c('allWalls')}
      </button>

      <h3>{c('wallpaper')}</h3>
      <FabricPicker
        key={wall}
        target="wall"
        value={finish.kind === 'wallpaper' ? finish.fabricId : null}
        label={c('wallpaper')}
        onChoose={(fabricId) => change((current) => setWall(current, wall, { kind: 'wallpaper', fabricId }))}
      />
    </>
  )
}

// Opening a piece's options replaces the button that was pressed, so keyboard
// focus moves on to the panel instead of being lost.
const catchFocus = (element) => {
  if (element && document.activeElement === document.body) element.focus({ preventScroll: true })
}

export function FurniturePanel({ room, change, item, onSelectItem, onBack, onAdd, onNudge }) {
  const { language } = useSite()
  const { c, cf } = roomCopy(language)
  const full = room.items.length >= MAX_ITEMS

  if (item) {
    const arrows = [['up', 0, 1, 'moveAway'], ['left', -1, 0, 'moveLeft'], ['right', 1, 0, 'moveRight'], ['down', 0, -1, 'moveCloser']]
    return (
      <>
        <button ref={catchFocus} type="button" className="room-back" onClick={onBack}>
          <RoomIcon name="left" size={16} />
          {c('back')}
        </button>
        <h3>{c(item.type)}</h3>
        <div className="room-nudge" role="group" aria-label={c('move')}>
          {arrows.map(([name, right, away, label]) => (
            <button key={name} type="button" className={`room-nudge-${name}`} aria-label={c(label)} title={c(label)} onClick={() => onNudge(right, away)}>
              <RoomIcon name={name} />
            </button>
          ))}
        </div>
        {PIECES[item.type].takesFabric && (
          <>
            <h3>{c('coverWith')}</h3>
            <FabricPicker
              key={item.id}
              target="couch"
              value={item.fabricId}
              label={c('coverWith')}
              plainLabel={c('noFabric')}
              onChoose={(fabricId) => change((current) => setItemFabric(current, item.id, fabricId))}
            />
          </>
        )}
      </>
    )
  }

  return (
    <>
      <h3>{c('addFurniture')}</h3>
      <div className="room-add">
        {Object.entries(PIECES).map(([type, { width, depth }]) => (
          <button key={type} type="button" disabled={full} onClick={() => onAdd(type)}>
            <RoomIcon name={type} size={28} />
            <span>{c(type)}</span>
            <small>{cf('pieceSize', { width, depth })}</small>
          </button>
        ))}
      </div>
      {full && <p className="room-note" role="status">{cf('roomFull', { max: MAX_ITEMS })}</p>}
      <h3>{c('inRoom')}</h3>
      {room.items.length ? (
        <ul className="room-list" role="list">
          {room.items.map((entry) => (
            <li key={entry.id}>
              <button type="button" onClick={() => onSelectItem(entry.id)}>
                <RoomIcon name={entry.type} />
                {c(entry.type)}
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="room-note">{c('emptyRoom')}</p>}
    </>
  )
}
