// The room designer's three panels: size, walls and furniture. Everything
// that can be done by dragging in the 3D view can also be done here.
import { useSite } from '../../context/SiteContext'
import { roomCopy } from '../../lib/roomCopy'
import { MAX_ITEMS, PIECES, SIZE_LIMITS, WALLS, hangsOnWall, setRoomSize, setWall } from '../../lib/roomPlan'
import FabricPicker from './FabricPicker'
import PieceEditor, { Pills } from './PieceEditor'
import SizeField from './SizeField'
import RoomIcon from './icons'
import { WALL_LABELS } from './wallLabels'

const FURNITURE = [
  ['groupSeating', ['couch1', 'couch2', 'couch3', 'ottoman', 'diningChair']],
  ['groupTables', ['coffeeTable', 'sideTable', 'diningTable', 'desk']],
  ['groupBedroom', ['bedSingle', 'bed', 'closet']],
  ['groupStorage', ['tvUnit', 'bookcase']],
  ['groupDecor', ['rug', 'plant', 'planter', 'floorLamp', 'lamp']],
]
const WALL_PIECES = Object.keys(PIECES).filter(hangsOnWall)

function AddButtons({ types, disabled, onAdd }) {
  const { language } = useSite()
  const { c, cf } = roomCopy(language)
  return (
    <div className="room-add">
      {types.map((type) => {
        const { width, depth, height } = PIECES[type]
        return (
          <button key={type} type="button" disabled={disabled} onClick={() => onAdd(type)}>
            <RoomIcon name={type} size={28} />
            <span>{c(type)}</span>
            <small>{cf('pieceSize', { width, depth: depth ?? height })}</small>
          </button>
        )
      })}
    </div>
  )
}

function RoomFull({ room }) {
  const { language } = useSite()
  const { cf } = roomCopy(language)
  return room.items.length >= MAX_ITEMS ? <p className="room-note" role="status">{cf('roomFull', { max: MAX_ITEMS })}</p> : null
}

function PieceList({ items, empty, onSelectItem }) {
  const { language } = useSite()
  const { c } = roomCopy(language)
  if (!items.length) return empty ? <p className="room-note">{empty}</p> : null
  return (
    <ul className="room-list" role="list">
      {items.map((item) => (
        <li key={item.id}>
          <button type="button" onClick={() => onSelectItem(item.id)}>
            <RoomIcon name={item.type} />
            {c(item.type)}
          </button>
        </li>
      ))}
    </ul>
  )
}

export function SizePanel({ room, change }) {
  const { language } = useSite()
  const { c } = roomCopy(language)
  return (
    <>
      <p className="room-help">{c('sizeHelp')}</p>
      {Object.entries(SIZE_LIMITS).map(([name, { min, max }]) => (
        <SizeField
          key={name}
          id={`room-size-${name}`}
          label={c(name)}
          min={min}
          max={max}
          value={room.size[name]}
          onChange={(value) => change((current) => setRoomSize(current, { [name]: value }), `size-${name}`, c('blockedSize'))}
        />
      ))}
    </>
  )
}

export function WallsPanel({ room, change, palette, wall, onSelectWall, item, onSelectItem, onAdd, ...editor }) {
  const { language } = useSite()
  const { c, paints } = roomCopy(language)
  if (item) return <PieceEditor key={item.id} room={room} item={item} change={change} palette={palette} backLabel={c('backToWall')} {...editor} />

  const finish = room.walls[wall]
  const colour = finish.kind === 'paint' ? finish.colour : ''
  const paint = (value, group) => change((current) => setWall(current, wall, { kind: 'paint', colour: value }), group)
  const isCustom = colour && !paints.some(([value]) => value.toLowerCase() === colour.toLowerCase())
  return (
    <>
      <h3>{c('chooseWall')}</h3>
      <Pills label={c('chooseWall')} options={WALLS.map((name) => [name, c(WALL_LABELS[name])])} value={wall} onChoose={onSelectWall} />
      <p className="room-help">{c('wallTapTip')}</p>

      <h3>{c('onThisWall')}</h3>
      <AddButtons types={WALL_PIECES} disabled={room.items.length >= MAX_ITEMS} onAdd={onAdd} />
      <RoomFull room={room} />
      <PieceList items={room.items.filter((entry) => entry.wall === wall)} onSelectItem={onSelectItem} />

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
        value={finish.kind === 'wallpaper' ? finish : null}
        label={c('wallpaper')}
        palette={palette}
        onChoose={(cover) => change((current) => setWall(current, wall, { kind: 'wallpaper', ...cover }))}
      />
    </>
  )
}

export function FurniturePanel({ room, change, palette, item, onSelectItem, onAdd, ...editor }) {
  const { language } = useSite()
  const { c } = roomCopy(language)
  if (item) return <PieceEditor key={item.id} room={room} item={item} change={change} palette={palette} backLabel={c('back')} {...editor} />
  return (
    <>
      <RoomFull room={room} />
      {FURNITURE.map(([group, types]) => (
        <section key={group} className="room-group">
          <h3>{c(group)}</h3>
          <AddButtons types={types} disabled={room.items.length >= MAX_ITEMS} onAdd={onAdd} />
        </section>
      ))}
      <h3>{c('inRoom')}</h3>
      <PieceList items={room.items.filter((entry) => !hangsOnWall(entry.type))} empty={c('emptyRoom')} onSelectItem={onSelectItem} />
    </>
  )
}
