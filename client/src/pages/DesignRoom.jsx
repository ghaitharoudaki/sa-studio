// "Design your room": a visitor sets up a simple 3D version of their room,
// tries the studio's fabrics and wallpapers in it, then saves a picture or
// books a session at the showroom. The rules are in lib/roomPlan.js and the 3D view in
// components/roomDesigner/RoomScene.jsx, which loads separately.
import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { useReducedMotion } from 'framer-motion'
import SEO from '../components/SEO'
import PartBoundary from '../components/roomDesigner/PartBoundary'
import { FurniturePanel, SizePanel, WallsPanel } from '../components/roomDesigner/RoomPanels'
import RoomIcon from '../components/roomDesigner/icons'
import { useSite } from '../context/SiteContext'
import { useFabricColours } from '../hooks/useFabricColours'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { useRoomPlan } from '../hooks/useRoomPlan'
import { whatsappLink } from '../lib/booking'
import { roomBookingMessage } from '../lib/roomBooking'
import { fabricIdsIn, lookOf } from '../lib/roomColours'
import { roomCopy } from '../lib/roomCopy'
import { PIECES, addItem, clearRoom, duplicateItem, hangsOnWall, moveItem, removeItem, rotateItem, setWallPiece, wallFacesView } from '../lib/roomPlan'
import { peekDevice3DSupport, subscribeDevice3DSupport } from '../lib/webgl3d'
import './DesignRoom.css'

const RoomScene = lazy(() => import('../components/roomDesigner/RoomScene'))

const TABS = [['size', 'tabRoom'], ['walls', 'tabWalls'], ['furniture', 'tabFurniture']]
const NUDGE_METRES = 0.1
const NOTICE_MS = 5000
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
    ...(onRotate ? [['turnLeft', () => onRotate(-1)], ['turnRight', () => onRotate(1)]] : []),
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
  const { t, theme, language, fabrics, setBookingMessage } = useSite()
  const { c, cf } = roomCopy(language)
  const reducedMotion = Boolean(useReducedMotion())
  const { room, change: applyChange, undo, canUndo } = useRoomPlan()
  const [tab, setTab] = useState('furniture')
  const [selection, setSelection] = useState(null)
  const [wall, setWall] = useState('back')
  const [attempt, setAttempt] = useState(0)
  const [failed, setFailed] = useState(false)
  const [partFailed, setPartFailed] = useState(false)
  const [touched, setTouched] = useState(false)
  const [locked, setLocked] = useState(false)
  const touchScreen = useMediaQuery('(pointer: coarse)')
  const [picture, setPicture] = useState('idle')
  const [said, setSaid] = useState('')
  const [notice, setNotice] = useState(null)
  const controlsRef = useRef(null)
  const captureRef = useRef(null)
  const canvasRef = useRef(null)
  const tabRefs = useRef({})
  const stageRef = useRef(null)
  const panelRef = useRef(null)

  // Why the last change couldn't be made, shown over the room for a moment.
  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(() => setNotice(null), NOTICE_MS)
    return () => window.clearTimeout(timer)
  }, [notice])

  // blocked: what to say if the change leaves the room as it was.
  const change = (next, group = null, blocked = '') => {
    if (blocked && next(room) === room) {
      setNotice({ text: blocked })
      return
    }
    setNotice(null)
    applyChange(next, group)
  }

  const fabricsById = useMemo(() => new Map(fabrics.map((fabric) => [fabric.id, fabric])), [fabrics])
  const fabricIds = useMemo(() => fabricIdsIn(room), [room])
  const palette = useFabricColours(fabricIds)
  const { coloursById } = palette
  const lookFor = useCallback((cover) => lookOf(cover, fabricsById, coloursById), [fabricsById, coloursById])
  // Undo can take the selected piece away.
  const item = selection?.kind === 'item' ? room.items.find((entry) => entry.id === selection.id) || null : null
  const shownSelection = selection?.kind === 'item' && !item ? null : selection
  const message = roomBookingMessage(room, fabrics, language, coloursById)
  const dark = theme === 'dark'
  const itemOnWall = Boolean(item) && hangsOnWall(item.type)

  // The header's booking button sends the room too, once it has fabrics in it.
  const headerMessage = fabricIds.length ? message : ''
  useEffect(() => {
    setBookingMessage(headerMessage)
    return () => setBookingMessage('')
  }, [headerMessage, setBookingMessage])

  // Each tab and each piece's options open at their top. On phones the whole
  // page scrolls, with the panel starting below the view and the tabs.
  const panelView = `${tab} ${item?.id ?? ''}`
  const shownPanelRef = useRef(panelView)
  useLayoutEffect(() => {
    if (shownPanelRef.current === panelView) return
    shownPanelRef.current = panelView
    const panel = panelRef.current
    const stage = stageRef.current
    panel.scrollTop = 0
    panel.parentElement.scrollTop = 0 // phones held sideways
    const { position, top } = getComputedStyle(stage)
    if (position !== 'sticky') return
    const above = parseFloat(top) + stage.offsetHeight + tabRefs.current.size.offsetHeight
    const start = panel.getBoundingClientRect().top + window.scrollY - above
    if (window.scrollY > start) window.scrollTo({ top: start, behavior: 'instant' })
  }, [panelView])

  // Turns the view if a wall can't be seen from where the camera is.
  const showWall = (id) => {
    const view = controlsRef.current
    if (view && !wallFacesView(id, view.azimuth())) view.faceTo(WALL_VIEW[id])
  }

  // Wall pieces are edited beside their wall, the rest under Furniture.
  const openPieceTab = (entry) => {
    const onWall = hangsOnWall(entry.type)
    setTab(onWall ? 'walls' : 'furniture')
    if (!onWall) return
    setWall(entry.wall)
    showWall(entry.wall)
  }

  const select = (next) => {
    setTouched(true)
    setSelection(next)
    if (next?.kind === 'wall') {
      setWall(next.id)
      setTab('walls')
    }
    if (next?.kind === 'item') {
      const entry = room.items.find(({ id }) => id === next.id)
      if (!entry) return
      openPieceTab(entry)
      setSaid(cf('saidSelected', { name: c(entry.type) }))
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
    if (updated === room) {
      setNotice({ text: c(hangsOnWall(type) ? 'blockedWall' : 'blockedFloor') })
      return
    }
    change(() => updated)
    const added = updated.items.at(-1)
    setSelection({ kind: 'item', id: added.id })
    openPieceTab(added)
    setSaid(cf('saidAdded', { name: c(type) }))
  }
  const rotate = (direction) => !itemOnWall && change((current) => rotateItem(current, item.id, direction * PIECES[item.type].turn), null, c('blockedTurn'))
  const remove = () => {
    change((current) => removeItem(current, item.id))
    setSelection(null)
    // The button just pressed is about to go.
    canvasRef.current?.focus({ preventScroll: true })
    setSaid(cf('saidRemoved', { name: c(item.type) }))
  }
  // place: { x, z } on the floor or { wall, along, up } on a wall.
  const movePiece = (id, place) => {
    if (place.wall) setWall(place.wall)
    change((current) => (place.wall ? setWallPiece(current, id, place) : moveItem(current, id, place.x, place.z)))
  }
  const changeWall = (id) => {
    showWall(id)
    if (id === item.wall) return
    if (setWallPiece(room, item.id, { wall: id }) === room) setNotice({ text: c('blockedWall') })
    else movePiece(item.id, { wall: id })
  }
  // "right" and "away" are as seen on screen, to the nearest side of the room.
  // On a wall, "away" is up.
  const nudge = (right, away) => {
    if (itemOnWall) {
      change((current) => {
        const now = current.items.find((entry) => entry.id === item.id)
        return now ? setWallPiece(current, item.id, { along: now.along + right * NUDGE_METRES, up: now.up + away * NUDGE_METRES }) : current
      }, `nudge-${item.id}`)
      return
    }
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

  const panel = { room, change, palette, onSelectItem: selectItem, onNudge: nudge }

  const viewButtons = [
    ['rotateLeft', t('view3dRotateLeft'), (view) => view.orbit(20)],
    ['rotateRight', t('view3dRotateRight'), (view) => view.orbit(-20)],
    ['zoomIn', t('view3dZoomIn'), (view) => view.zoom(0.85)],
    ['zoomOut', t('view3dZoomOut'), (view) => view.zoom(1.15)],
    ['reset', t('view3dReset'), (view) => view.reset()],
  ]

  return (
    <div className="room-layout">
      <div ref={stageRef} className="room-stage fabric-3d-stage" data-tone={dark ? 'dark' : 'light'}>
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
                    lookFor={lookFor}
                    selection={shownSelection}
                    locked={locked}
                    tier={tier}
                    dark={dark}
                    reducedMotion={reducedMotion}
                    controlsRef={controlsRef}
                    captureRef={captureRef}
                    onSelect={select}
                    onMovePiece={movePiece}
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
              <span>{c('undo')}</span>
            </button>
            <div className="room-notice" role="status">{notice && <p className="fabric-3d-hint">{notice.text}</p>}</div>
            {!touched && !item && !notice && <p className="fabric-3d-hint">{c(touchScreen ? 'hintTouch' : 'hint')}</p>}
            {item && (
              <PieceTools
                name={c(item.type)}
                label={c}
                onRotate={itemOnWall ? null : rotate}
                onDuplicate={() => insert((current) => duplicateItem(current, item.id), item.type)}
                onRemove={remove}
              />
            )}
            <div className="fabric-3d-view-controls" role="group" aria-label={t('view3dViewControls')}>
              {touchScreen && (
                <button
                  type="button"
                  className="fabric-3d-view-button room-lock"
                  aria-pressed={locked}
                  aria-label={c('lock')}
                  title={c('lock')}
                  onClick={() => setLocked((on) => !on)}
                >
                  <RoomIcon name={locked ? 'locked' : 'unlocked'} />
                </button>
              )}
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
        <div ref={panelRef} id="room-panel" className="room-panel" role="tabpanel" aria-labelledby={`room-tab-${tab}`}>
          {partFailed && <p className="room-note" role="status">{c('partError')}</p>}
          {tab === 'size' && <SizePanel room={room} change={change} />}
          {tab === 'walls' && (
            <WallsPanel
              {...panel}
              wall={wall}
              onSelectWall={selectWall}
              item={itemOnWall ? item : null}
              onAdd={(type) => insert((current) => addItem(current, type, wall), type)}
              onChangeWall={changeWall}
              onBack={() => {
                setSelection({ kind: 'wall', id: wall })
                tabRefs.current.walls?.focus({ preventScroll: true })
              }}
            />
          )}
          {tab === 'furniture' && (
            <FurniturePanel
              {...panel}
              item={itemOnWall ? null : item}
              onBack={() => {
                setSelection(null)
                tabRefs.current.furniture?.focus({ preventScroll: true })
              }}
              onAdd={(type) => insert((current) => addItem(current, type), type)}
            />
          )}
          <p className="room-help room-saved">{c('savedNote')}</p>
        </div>
        <div className="room-actions">
          <a className="room-button is-primary" href={whatsappLink(message)} target="_blank" rel="noreferrer">{t('bookSession')}</a>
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
  const { t, language } = useSite()
  const { c } = roomCopy(language)
  const support = useSyncExternalStore(subscribeDevice3DSupport, peekDevice3DSupport, () => null)
  return (
    <div className="room-page">
      <SEO route="/design-your-room" />
      <header className="room-intro">
        <h1>{c('title')}</h1>
        <p>{c('intro')}</p>
        <p className="room-disclaimer">
          <span className="fabric-3d-desktop-tip">{t('view3dDesktopTip')} </span>
          {t('view3dDisclaimer')}
        </p>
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
