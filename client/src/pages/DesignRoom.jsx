// "Design your room": a visitor sets up a simple 3D version of their room,
// tries the studio's fabrics and wallpapers in it, then saves a picture or
// asks for a quote. The rules are in lib/roomPlan.js and the 3D view in
// components/roomDesigner/RoomScene.jsx, which loads separately.
import { Suspense, lazy, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { useReducedMotion } from 'framer-motion'
import SEO from '../components/SEO'
import PartBoundary from '../components/roomDesigner/PartBoundary'
import { FurniturePanel, SizePanel, WallsPanel } from '../components/roomDesigner/RoomPanels'
import RoomIcon from '../components/roomDesigner/icons'
import { useSite } from '../context/SiteContext'
import { useRoomPlan } from '../hooks/useRoomPlan'
import { whatsappLink } from '../lib/quote'
import { roomCopy } from '../lib/roomCopy'
import { PIECES, addItem, clearRoom, duplicateItem, moveItem, removeItem, rotateItem } from '../lib/roomPlan'
import { roomQuoteMessage } from '../lib/roomQuote'
import { peekDevice3DSupport, subscribeDevice3DSupport } from '../lib/webgl3d'
import './DesignRoom.css'

const RoomScene = lazy(() => import('../components/roomDesigner/RoomScene'))

const TABS = [['size', 'tabRoom'], ['walls', 'tabWalls'], ['furniture', 'tabFurniture']]
const NUDGE_METRES = 0.1
// The side to look from so that a wall is across the room.
const WALL_VIEW = { back: 0, right: -90, front: 180, left: 90 }

function savePicture(blob) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'sa-studio-room.png'
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 10000)
}

function Unsupported() {
  const { t, language } = useSite()
  const { c } = roomCopy(language)
  return (
    <div className="room-unsupported">
      <h2>{c('unsupportedTitle')}</h2>
      <p>{c('unsupportedBody')}</p>
      <Link to="/collections" className="room-button is-primary">{t('browseCollections')}</Link>
    </div>
  )
}

// What can be done to the selected piece, over the 3D view.
function PieceTools({ name, label, onRotate, onDuplicate, onRemove }) {
  const tools = [
    ['rotateLeft', () => onRotate(-1)],
    ['rotateRight', () => onRotate(1)],
    ['duplicate', onDuplicate],
    ['remove', onRemove],
  ]
  return (
    <div className="room-glass room-piece-tools" role="group" aria-label={name}>
      <span className="room-piece-name" aria-hidden="true">{name}</span>
      {tools.map(([key, action]) => (
        <button key={key} type="button" className="fabric-3d-view-button" aria-label={label(key)} title={label(key)} onClick={action}>
          <RoomIcon name={key} />
        </button>
      ))}
    </div>
  )
}

function Designer({ tier }) {
  const { t, theme, language, fabrics } = useSite()
  const { c, cf } = roomCopy(language)
  const reducedMotion = Boolean(useReducedMotion())
  const { room, change, undo, canUndo } = useRoomPlan()
  const [tab, setTab] = useState('furniture')
  const [selection, setSelection] = useState(null)
  const [wall, setWall] = useState('back')
  const [attempt, setAttempt] = useState(0)
  const [failed, setFailed] = useState(false)
  const [partFailed, setPartFailed] = useState(false)
  const [touched, setTouched] = useState(false)
  const [picture, setPicture] = useState('idle')
  const [said, setSaid] = useState('')
  const controlsRef = useRef(null)
  const captureRef = useRef(null)
  const canvasRef = useRef(null)
  const tabRefs = useRef({})

  const fabricsById = useMemo(() => new Map(fabrics.map((fabric) => [fabric.id, fabric])), [fabrics])
  // Undo can take the selected piece away.
  const item = selection?.kind === 'item' ? room.items.find((entry) => entry.id === selection.id) || null : null
  const shownSelection = selection?.kind === 'item' && !item ? null : selection
  const quoteHref = whatsappLink(roomQuoteMessage(room, fabrics, language))
  const dark = theme === 'dark'

  const select = (next) => {
    setTouched(true)
    setSelection(next)
    if (next?.kind === 'wall') {
      setWall(next.id)
      setTab('walls')
    }
    if (next?.kind === 'item') {
      setTab('furniture')
      const entry = room.items.find(({ id }) => id === next.id)
      if (entry) setSaid(cf('saidSelected', { name: c(entry.type) }))
    }
  }
  const selectItem = (id) => select({ kind: 'item', id })
  const selectWall = (id) => {
    select({ kind: 'wall', id })
    controlsRef.current?.faceTo(WALL_VIEW[id])
  }
  const openTab = (name) => {
    setTab(name)
    setSelection(name === 'walls' ? { kind: 'wall', id: wall } : null)
  }

  // Adding and copying select the new piece, so it can be placed straight away.
  const insert = (next, type) => {
    const updated = next(room)
    if (updated === room) return
    change(() => updated)
    setSelection({ kind: 'item', id: updated.items.at(-1).id })
    setSaid(cf('saidAdded', { name: c(type) }))
  }
  const rotate = (direction) => change((current) => rotateItem(current, item.id, direction * PIECES[item.type].turn))
  const remove = () => {
    change((current) => removeItem(current, item.id))
    setSelection(null)
    // The button just pressed is about to go.
    canvasRef.current?.focus({ preventScroll: true })
    setSaid(cf('saidRemoved', { name: c(item.type) }))
  }
  // "right" and "away" are as seen on screen, to the nearest side of the room.
  const nudge = (right, away) => {
    const quarter = (Math.round((controlsRef.current?.azimuth() ?? 0) / 90) * Math.PI) / 2
    const x = right * Math.cos(quarter) - away * Math.sin(quarter)
    const z = -right * Math.sin(quarter) - away * Math.cos(quarter)
    change((current) => {
      const now = current.items.find((entry) => entry.id === item.id)
      return now ? moveItem(current, item.id, now.x + x * NUDGE_METRES, now.z + z * NUDGE_METRES) : current
    }, `nudge-${item.id}`)
  }

  const handleKeyDown = (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const view = controlsRef.current
    const pieceKeys = item && {
      ArrowLeft: () => nudge(-1, 0),
      ArrowRight: () => nudge(1, 0),
      ArrowUp: () => nudge(0, 1),
      ArrowDown: () => nudge(0, -1),
      r: () => rotate(1),
      R: () => rotate(-1),
      Delete: remove,
      Backspace: remove,
    }
    const viewKeys = {
      ArrowLeft: () => view?.orbit(20),
      ArrowRight: () => view?.orbit(-20),
      ArrowUp: () => view?.tilt(-10),
      ArrowDown: () => view?.tilt(10),
      '+': () => view?.zoom(0.85),
      '=': () => view?.zoom(0.85),
      '-': () => view?.zoom(1.15),
      0: () => view?.reset(),
      Escape: () => setSelection(null),
    }
    const action = pieceKeys?.[event.key] || viewKeys[event.key]
    if (!action) return
    event.preventDefault()
    setTouched(true)
    action()
  }

  const handleTabKeyDown = (event) => {
    const forward = language === 'ar' ? 'ArrowLeft' : 'ArrowRight'
    const back = language === 'ar' ? 'ArrowRight' : 'ArrowLeft'
    const step = { [forward]: 1, [back]: -1 }[event.key]
    if (!step) return
    event.preventDefault()
    const index = TABS.findIndex(([name]) => name === tab)
    const [next] = TABS[(index + step + TABS.length) % TABS.length]
    openTab(next)
    tabRefs.current[next]?.focus()
  }

  const download = async () => {
    setPicture('saving')
    try {
      savePicture(await captureRef.current())
      setPicture('idle')
    } catch (error) {
      console.warn('Room designer: the picture could not be saved.', error)
      setPicture('failed')
    }
  }

  const viewButtons = [
    ['rotateLeft', t('view3dRotateLeft'), (view) => view.orbit(20)],
    ['rotateRight', t('view3dRotateRight'), (view) => view.orbit(-20)],
    ['zoomIn', t('view3dZoomIn'), (view) => view.zoom(0.85)],
    ['zoomOut', t('view3dZoomOut'), (view) => view.zoom(1.15)],
    ['reset', t('view3dReset'), (view) => view.reset()],
  ]

  return (
    <div className="room-layout">
      <div className="room-stage fabric-3d-stage" data-tone={dark ? 'dark' : 'light'}>
        {failed ? (
          <div className="room-stage-note" role="alert">
            <p>{c('sceneError')}</p>
            <button
              type="button"
              className="fabric-3d-text-button is-primary"
              onClick={() => {
                setFailed(false)
                setAttempt((count) => count + 1)
              }}
            >
              {t('tryAgain')}
            </button>
          </div>
        ) : (
          <>
            <div
              ref={canvasRef}
              className="fabric-3d-canvas"
              role="application"
              tabIndex={0}
              aria-label={c('canvasLabel')}
              aria-describedby="room-canvas-help"
              onKeyDown={handleKeyDown}
              onPointerDown={() => setTouched(true)}
            >
              <PartBoundary key={attempt} onFail={() => setFailed(true)}>
                <Suspense
                  fallback={(
                    <div className="fabric-3d-loading">
                      <p className="fabric-3d-pill flex items-center gap-2" role="status">
                        <span className="fabric-3d-spinner" aria-hidden="true" />
                        {c('loading')}
                      </p>
                    </div>
                  )}
                >
                  <RoomScene
                    room={room}
                    fabricsById={fabricsById}
                    selection={shownSelection}
                    tier={tier}
                    dark={dark}
                    reducedMotion={reducedMotion}
                    controlsRef={controlsRef}
                    captureRef={captureRef}
                    onSelect={select}
                    onMoveItem={(id, x, z) => change((current) => moveItem(current, id, x, z))}
                    onPartFail={() => setPartFailed(true)}
                    onContextLost={() => setFailed(true)}
                  />
                </Suspense>
              </PartBoundary>
            </div>
            <p id="room-canvas-help" className="sr-only">{c('canvasHelp')}</p>

            <button
              type="button"
              className="room-glass room-undo"
              disabled={!canUndo}
              onClick={() => {
                undo()
                setSaid(c('saidUndone'))
              }}
            >
              <RoomIcon name="undo" />
              {c('undo')}
            </button>
            {!touched && !item && <p className="fabric-3d-hint">{c('hint')}</p>}
            {item && (
              <PieceTools
                name={c(item.type)}
                label={c}
                onRotate={rotate}
                onDuplicate={() => insert((current) => duplicateItem(current, item.id), item.type)}
                onRemove={remove}
              />
            )}
            <div className="fabric-3d-view-controls" role="group" aria-label={t('view3dViewControls')}>
              {viewButtons.map(([name, label, action]) => (
                <button
                  key={name}
                  type="button"
                  className="fabric-3d-view-button"
                  aria-label={label}
                  title={label}
                  onClick={() => controlsRef.current && action(controlsRef.current)}
                >
                  <RoomIcon name={name} />
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="room-side">
        <div className="room-tabs" role="tablist" aria-label={c('tabs')} onKeyDown={handleTabKeyDown}>
          {TABS.map(([name, label]) => (
            <button
              key={name}
              ref={(element) => { tabRefs.current[name] = element }}
              type="button"
              role="tab"
              id={`room-tab-${name}`}
              aria-selected={tab === name}
              aria-controls="room-panel"
              tabIndex={tab === name ? 0 : -1}
              onClick={() => openTab(name)}
            >
              {c(label)}
            </button>
          ))}
        </div>
        <div id="room-panel" className="room-panel" role="tabpanel" aria-labelledby={`room-tab-${tab}`}>
          {partFailed && <p className="room-note" role="status">{c('partError')}</p>}
          {tab === 'size' && <SizePanel room={room} change={change} />}
          {tab === 'walls' && <WallsPanel room={room} change={change} wall={wall} onSelectWall={selectWall} />}
          {tab === 'furniture' && (
            <FurniturePanel
              room={room}
              change={change}
              item={item}
              onSelectItem={selectItem}
              onBack={() => {
                setSelection(null)
                tabRefs.current.furniture?.focus({ preventScroll: true })
              }}
              onAdd={(type) => insert((current) => addItem(current, type), type)}
              onNudge={nudge}
            />
          )}
          <p className="room-help room-saved">{c('savedNote')}</p>
        </div>
        <div className="room-actions">
          <a className="room-button is-primary" href={quoteHref} target="_blank" rel="noreferrer">{c('quote')}</a>
          <button type="button" className="room-button" disabled={failed || picture === 'saving'} onClick={download}>
            {c(picture === 'saving' ? 'downloading' : 'download')}
          </button>
          <button
            type="button"
            className="room-link"
            onClick={() => {
              change(clearRoom)
              setSelection(null)
              setSaid(c('saidCleared'))
            }}
          >
            {c('startOver')}
          </button>
          {picture === 'failed' && <p className="room-note" role="alert">{c('downloadFailed')}</p>}
        </div>
      </div>
      <p className="sr-only" aria-live="polite">{said}</p>
    </div>
  )
}

export default function DesignRoom() {
  const { language } = useSite()
  const { c } = roomCopy(language)
  const support = useSyncExternalStore(subscribeDevice3DSupport, peekDevice3DSupport, () => null)
  return (
    <div className="room-page">
      <SEO route="/design-your-room" />
      <header className="room-intro">
        <h1>{c('title')}</h1>
        <p>{c('intro')}</p>
      </header>
      {support && !support.ok && <Unsupported />}
      {support?.ok && <Designer tier={support.tier === 'high' ? 'high' : 'mid'} />}
      {!support && (
        <div className="page-loading" role="status" aria-label={c('loading')}>
          <span />
        </div>
      )}
    </div>
  )
}
