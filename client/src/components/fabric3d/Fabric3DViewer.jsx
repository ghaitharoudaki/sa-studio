// The "View in 3D" dialog: top bar, canvas, object tabs, colour rail,
// WhatsApp link, credits, live region, loading and error states. Loaded
// lazily from the fabric page, so three.js never reaches the main bundle.
import { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { useSite } from '../../context/SiteContext'
import { useModalBehavior } from '../../hooks/useModalBehavior'
import { useFabricColours } from '../../hooks/useFabricColours'
import { getCategoryTranslationKey } from '../../lib/i18nHelpers'
import { fabricBookingMessage, whatsappLink } from '../../lib/booking'
import { parsePillow, plainPillow } from '../../lib/pillowChoice'
import { lookOf } from '../../lib/roomColours'
import { borderWidthCm, colorHasOwnTexture, getRepeatCm, getScenesForFabric, mainTexture, photoPanelCm, photoTileCm, shortColourName, textureForColor } from '../../lib/swatch'
import { getDevice3DSupport } from '../../lib/webgl3d'
import { finishFor } from '../roomDesigner/fabricFinish'
import { DEFAULT_SHADE, OUTDOOR_SKY, backdropTones, clampShade } from './backdropTones'
import PillowPicker from './PillowPicker'
import SceneStage from './SceneStage'
import { MODEL_CREDITS, ROOM_CAMERA, SCENE_PRESETS, SOFA_STYLES } from './models'
import RoomSet from './rooms/RoomSet'
import { SCENE_COMPONENTS } from './scenes'

const HINT_KEY = 'sa-studio-3d-hint-seen'
const HINT_MS = 4000
const SLOW_AFTER_MS = 15000
const ORBIT_STEP = 20
const TILT_STEP = 10
const ZOOM_IN = 0.85
const ZOOM_OUT = 1.15
const SHADE_KEY = 'sa-studio-3d-backdrop-shade'
const ROOM_KEY = 'sa-studio-3d-room'
const PILLOW_KEY = 'sa-studio-3d-pillow'
// Scenes whose room view is outdoors, under a daylight sky.
const OUTDOOR_ROOMS = new Set(['loungeChair'])

const SCENE_LABEL_KEYS = {
  sofa: 'view3dSceneSofa',
  curtains: 'view3dSceneCurtains',
  wall: 'view3dSceneWall',
  loungeChair: 'view3dSceneLoungeChair',
  borders: 'view3dSceneBorders',
}

// The backdrop shade the visitor picked last, kept for their next fabric.
function readShade() {
  try {
    const saved = window.localStorage.getItem(SHADE_KEY)
    return saved === null ? DEFAULT_SHADE : clampShade(saved)
  } catch {
    return DEFAULT_SHADE
  }
}

function saveShade(value) {
  try {
    window.localStorage.setItem(SHADE_KEY, String(value))
  } catch {
    // Private browsing: the shade just isn't remembered.
  }
}

// Whether the visitor last chose to see the object in a furnished room. Off
// (the plain studio) until they turn it on.
function readRoom() {
  try {
    return window.localStorage.getItem(ROOM_KEY) === '1'
  } catch {
    return false
  }
}

function saveRoom(on) {
  try {
    window.localStorage.setItem(ROOM_KEY, on ? '1' : '0')
  } catch {
    // Private browsing: the choice just isn't remembered.
  }
}

// The pillow the visitor last put a border on, kept while they compare borders.
function readPillow() {
  try {
    return parsePillow(window.sessionStorage.getItem(PILLOW_KEY))
  } catch {
    return parsePillow(null)
  }
}

function savePillow(pillow) {
  try {
    window.sessionStorage.setItem(PILLOW_KEY, JSON.stringify(pillow))
  } catch {
    // Private browsing: the next border starts on the plain pillow.
  }
}

function readHintSeen() {
  try {
    return window.sessionStorage.getItem(HINT_KEY) === '1'
  } catch {
    return true
  }
}

const warned = new Set()
function warnOnce(key, ...details) {
  if (warned.has(key)) return
  warned.add(key)
  console.warn(...details)
}

// Catches a model or swatch that fails to load inside the canvas, so the
// dialog can show its own error state instead of the site-wide error page.
class SceneErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    this.props.onError?.(error)
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

const iconProps = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }

// Half-filled circle: the backdrop shade, from light to dark.
function ShadeIcon() {
  return <svg {...iconProps}><circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none" /></svg>
}

// An armchair: the room view.
function RoomIcon() {
  return <svg {...iconProps}><path d="M5 11V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v3" /><path d="M3 13a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v4H3z" /><path d="M6 17v2M18 17v2" /></svg>
}

function CloseIcon() {
  return <svg {...iconProps}><path d="M6 6l12 12M18 6L6 18" /></svg>
}

// Rotation icons show which way the (never mirrored) model turns, so they
// don't flip in Arabic.
function RotateLeftIcon() {
  return <svg {...iconProps}><path d="M4 9a8 8 0 1 1 1.8 8.4" /><path d="M4 4v5h5" /></svg>
}

function RotateRightIcon() {
  return <svg {...iconProps}><path d="M20 9a8 8 0 1 0-1.8 8.4" /><path d="M20 4v5h-5" /></svg>
}

function ZoomInIcon() {
  return <svg {...iconProps}><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.4-4.4M11 8v6M8 11h6" /></svg>
}

function ZoomOutIcon() {
  return <svg {...iconProps}><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.4-4.4M8 11h6" /></svg>
}

function ResetIcon() {
  return <svg {...iconProps}><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" /><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" /></svg>
}

function WhatsAppIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  )
}

export default function Fabric3DViewer({ fabric, colors = [], activeColorId = null, onColorChange, onClose }) {
  const { t, tf, language, fabrics } = useSite()
  const isRTL = language === 'ar'
  const reducedMotion = Boolean(useReducedMotion())
  const tier = getDevice3DSupport().tier === 'high' ? 'high' : 'mid'
  const closeRef = useRef(null)
  const controlsRef = useRef(null)
  const tabRefs = useRef([])
  useModalBehavior(onClose, closeRef)

  const scenes = useMemo(() => getScenesForFabric(fabric), [fabric])
  const [sceneIndex, setSceneIndex] = useState(0)
  const [status, setStatus] = useState('loading')
  const [slow, setSlow] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [shownUrl, setShownUrl] = useState('')
  const [shade, setShade] = useState(readShade)
  const [room, setRoom] = useState(readRoom)
  const [sofaStyle, setSofaStyle] = useState(SOFA_STYLES[0].id)
  const [pillow, setPillow] = useState(readPillow)
  const [pillowShownUrl, setPillowShownUrl] = useState('')
  // Which of a border preview's two rows is open: 'border' or 'pillow'.
  const [editing, setEditing] = useState('border')
  const fabricsById = useMemo(() => new Map(fabrics.map((entry) => [entry.id, entry])), [fabrics])
  const pillowPalette = useFabricColours(pillow.fabricId && scenes.some((entry) => entry.scene === 'borders') ? [pillow.fabricId] : [])
  const [failedUrls, setFailedUrls] = useState(() => new Set())
  const [creditsOpen, setCreditsOpen] = useState(false)
  const [hintVisible, setHintVisible] = useState(() => !readHintSeen())

  const current = scenes[Math.min(sceneIndex, scenes.length - 1)]
  const sceneId = current?.scene
  const SceneComponent = SCENE_COMPONENTS[sceneId]
  const preset = SCENE_PRESETS[sceneId]
  const objectLabel = sceneId ? t(SCENE_LABEL_KEYS[sceneId]) : ''

  const selectedColor = colors.find((color) => color.id === activeColorId) || null
  // Each colour shows its 3D swatch or its photo. One whose texture failed
  // falls back to the main texture, so the note's "shows the main colour" is
  // true; the previous texture stays on screen until that has loaded.
  const mainSwatch = mainTexture(fabric)
  const colourSwatch = textureForColor(fabric, selectedColor)
  const colourSwatchFailed = Boolean(colourSwatch && mainSwatch)
    && colourSwatch.url !== mainSwatch.url
    && failedUrls.has(colourSwatch.url)
  const swatch = colourSwatchFailed ? mainSwatch : colourSwatch
  const swatchUrl = swatch?.url || ''
  const unavailable = !SceneComponent || !preset || !swatchUrl
  const shownStatus = unavailable ? 'error' : status
  const colourName = selectedColor?.color_name || t('view3dMainColour')
  const colourSwatchMissing = Boolean(selectedColor) && (!colorHasOwnTexture(selectedColor) || colourSwatchFailed)
  const colourBusy = shownStatus === 'ready' && shownUrl !== swatchUrl && !failedUrls.has(swatchUrl)
  const repeatCm = sceneId === 'borders' ? borderWidthCm(fabric) : swatch?.photo ? photoTileCm(fabric, current?.category) : getRepeatCm(fabric, current?.category)
  // A wallpaper's photo hangs full height on the wall instead of being tiled
  // (only the wall scene uses this).
  const panelCm = swatch?.photo ? photoPanelCm(fabric) : 0
  // The pillow a border is sewn onto. A fabric that has left the catalogue, or
  // can't be loaded, leaves it plain.
  const onPillow = sceneId === 'borders'
  const pillowLook = onPillow && pillow.fabricId ? lookOf(pillow, fabricsById, pillowPalette.coloursById) : null
  const pillowFinish = finishFor(pillowLook, 'pillow')
  const pillowFailed = Boolean(pillowFinish) && failedUrls.has(pillowFinish.url)
  const pillowFabric = onPillow ? fabricsById.get(pillow.fabricId) || null : null
  const bookingHref = whatsappLink(fabricBookingMessage(fabric, {
    colorName: selectedColor?.color_name || '',
    language,
    pillow: pillowFabric && { fabric: pillowFabric, colorName: pillow.colour },
  }))
  const announcement = shownStatus === 'ready' && shownUrl === swatchUrl
    ? tf('view3dShowing', { object: objectLabel, color: colourName })
    : ''
  const showHint = hintVisible && shownStatus === 'ready'
  const tones = useMemo(() => backdropTones(shade), [shade])
  const currentSofa = SOFA_STYLES.find((style) => style.id === sofaStyle) || SOFA_STYLES[0]
  // With the room on, the camera stays inside it, and a terrace gets daylight.
  const showRoom = room && Boolean(preset)
  const stagePreset = useMemo(() => (showRoom ? { ...preset, ...ROOM_CAMERA[sceneId] } : preset), [showRoom, preset, sceneId])
  const outdoor = showRoom && OUTDOOR_ROOMS.has(sceneId)
  const stageTones = useMemo(() => (outdoor ? { ...tones, ...OUTDOOR_SKY } : tones), [outdoor, tones])
  // From halfway down the shade slider the controls over the view turn to
  // smoky glass with light ink; the terrace's daylight sky stays light.
  const darkStage = !outdoor && shade >= 50

  const textureCallbacks = useMemo(() => ({
    onShown: (url) => setShownUrl(url),
    onError: (url, error) => {
      warnOnce(`swatch:${url}`, '3D preview: a swatch could not be loaded.', url, error)
      setFailedUrls((previous) => new Set(previous).add(url))
    },
  }), [])

  const pillowCallbacks = useMemo(() => ({
    onShown: (url) => setPillowShownUrl(url),
    onError: textureCallbacks.onError,
  }), [textureCallbacks])

  const choosePillow = (next) => {
    // Choosing a fabric that failed before tries it again.
    if (pillowFinish) setFailedUrls((previous) => new Set([...previous].filter((url) => url !== pillowFinish.url)))
    setPillow(next)
    savePillow(next)
  }

  const handleReady = () => {
    setStatus((previous) => (previous === 'error' ? previous : 'ready'))
    setSlow(false)
  }

  const handleSceneError = (error) => {
    warnOnce(`scene:${sceneId}:${error?.message}`, '3D preview: the scene could not be loaded.', error)
    setStatus('error')
  }

  const handleRoomError = (error) => {
    warnOnce(`room:${sceneId}:${error?.message}`, '3D preview: the room could not be loaded.', error)
  }

  const selectSofaStyle = (id) => {
    if (id === sofaStyle) return
    setSofaStyle(id)
    setStatus('loading')
    setSlow(false)
  }

  const toggleRoom = () => {
    const next = !room
    setRoom(next)
    saveRoom(next)
    dismissHint()
  }

  const handleContextLost = () => {
    warnOnce('context-lost', '3D preview: the WebGL context was lost.')
    setStatus('error')
  }

  useEffect(() => {
    if (status !== 'loading') return undefined
    const timer = window.setTimeout(() => setSlow(true), SLOW_AFTER_MS)
    return () => window.clearTimeout(timer)
  }, [status, sceneIndex, attempt])

  // The hint shows once per session, for 4 s (until the first interaction
  // under reduced motion).
  useEffect(() => {
    if (!showHint) return undefined
    try {
      window.sessionStorage.setItem(HINT_KEY, '1')
    } catch {
      // Private browsing: the hint may show again next time.
    }
    if (reducedMotion) return undefined
    const timer = window.setTimeout(() => setHintVisible(false), HINT_MS)
    return () => window.clearTimeout(timer)
  }, [showHint, reducedMotion])

  const dismissHint = () => {
    if (hintVisible) setHintVisible(false)
  }

  const selectScene = (index) => {
    if (index === sceneIndex) return
    setSceneIndex(index)
    setStatus('loading')
    setSlow(false)
  }

  const retry = () => {
    setAttempt((previous) => previous + 1)
    setStatus('loading')
    setSlow(false)
    setShownUrl('')
    setFailedUrls(new Set())
  }

  const runView = (action) => {
    dismissHint()
    if (controlsRef.current) action(controlsRef.current)
  }

  const viewButtons = [
    { key: 'left', label: t('view3dRotateLeft'), icon: <RotateLeftIcon />, action: (api) => api.orbit(ORBIT_STEP) },
    { key: 'right', label: t('view3dRotateRight'), icon: <RotateRightIcon />, action: (api) => api.orbit(-ORBIT_STEP) },
    { key: 'in', label: t('view3dZoomIn'), icon: <ZoomInIcon />, action: (api) => api.zoom(ZOOM_IN) },
    { key: 'out', label: t('view3dZoomOut'), icon: <ZoomOutIcon />, action: (api) => api.zoom(ZOOM_OUT) },
    { key: 'reset', label: t('view3dReset'), icon: <ResetIcon />, action: (api) => api.reset() },
  ]

  // Only while the canvas has focus, so these never fight the page or tabs.
  const handleCanvasKeyDown = (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const actions = {
      ArrowLeft: (api) => api.orbit(ORBIT_STEP),
      ArrowRight: (api) => api.orbit(-ORBIT_STEP),
      ArrowUp: (api) => api.tilt(-TILT_STEP),
      ArrowDown: (api) => api.tilt(TILT_STEP),
      '+': (api) => api.zoom(ZOOM_IN),
      '=': (api) => api.zoom(ZOOM_IN),
      '-': (api) => api.zoom(ZOOM_OUT),
      _: (api) => api.zoom(ZOOM_OUT),
      0: (api) => api.reset(),
    }
    const action = actions[event.key]
    if (!action) return
    event.preventDefault()
    runView(action)
  }

  const handleTabKeyDown = (event, index) => {
    const last = scenes.length - 1
    const nextKey = isRTL ? 'ArrowLeft' : 'ArrowRight'
    const previousKey = isRTL ? 'ArrowRight' : 'ArrowLeft'
    let target = null
    if (event.key === nextKey) target = index === last ? 0 : index + 1
    else if (event.key === previousKey) target = index === 0 ? last : index - 1
    else if (event.key === 'Home') target = 0
    else if (event.key === 'End') target = last
    if (target === null) return
    event.preventDefault()
    selectScene(target)
    tabRefs.current[target]?.focus()
  }

  return (
    <div className="fabric-3d-viewer" role="dialog" aria-modal="true" aria-labelledby="fabric-3d-title">
      <header className="fabric-3d-topbar">
        <div className="min-w-0 flex-1">
          <h2 id="fabric-3d-title" className="font-serif text-lg leading-tight truncate">{fabric.name}</h2>
          <p className="text-sm truncate" title={colourName}>{shortColourName(colourName)}</p>
        </div>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="fabric-3d-close"
          aria-label={t('view3dClose')}
          title={t('view3dClose')}
        >
          <CloseIcon />
        </button>
      </header>

      <div className="fabric-3d-stage" data-tone={darkStage ? 'dark' : 'light'} style={{ backgroundColor: stageTones.sky }}>
        {shownStatus === 'error' ? (
          <div className="fabric-3d-error" role="alert">
            <p>{t('view3dError')}</p>
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" className="fabric-3d-text-button" onClick={onClose}>{t('view3dBackToPhotos')}</button>
              {!unavailable && (
                <button type="button" className="fabric-3d-text-button is-primary" onClick={retry}>{t('tryAgain')}</button>
              )}
            </div>
          </div>
        ) : (
          <div
            id="fabric-3d-canvas"
            className="fabric-3d-canvas"
            role="img"
            aria-label={tf('view3dCanvasLabel', { name: fabric.name, object: objectLabel })}
            tabIndex={0}
            onKeyDown={handleCanvasKeyDown}
            onPointerDown={dismissHint}
            onWheel={dismissHint}
          >
            <SceneStage
              key={attempt}
              tier={tier}
              reducedMotion={reducedMotion}
              preset={stagePreset}
              backdrop={stageTones}
              showFloor={!showRoom}
              controlsRef={controlsRef}
              onContextLost={handleContextLost}
            >
              <SceneErrorBoundary key={`${sceneId}-${attempt}`} onError={handleSceneError}>
                <Suspense fallback={null}>
                  <SceneComponent
                    key={sceneId === 'sofa' ? sofaStyle : sceneId}
                    scene={sceneId}
                    sofaStyle={sofaStyle}
                    swatchUrl={swatchUrl}
                    swatchIsPhoto={Boolean(swatch?.photo)}
                    panelCm={panelCm}
                    pillowColour={plainPillow(pillow.plain).colour}
                    pillowFinish={pillowFailed ? null : pillowFinish}
                    pillowCallbacks={pillowCallbacks}
                    repeatCm={repeatCm}
                    wallTone={tones.wall}
                    tier={tier}
                    onReady={handleReady}
                    textureCallbacks={textureCallbacks}
                  />
                </Suspense>
              </SceneErrorBoundary>
              {showRoom && (
                <SceneErrorBoundary key={`room-${sceneId}-${attempt}`} onError={handleRoomError}>
                  <Suspense fallback={null}>
                    <RoomSet scene={sceneId} wallColour={tones.wall} sofaHalfWidth={currentSofa.halfWidth} />
                  </Suspense>
                </SceneErrorBoundary>
              )}
            </SceneStage>
          </div>
        )}

        {shownStatus === 'loading' && (
          <div className="fabric-3d-loading">
            <div className="fabric-3d-pill" role="status">
              <p className="flex items-center justify-center gap-2">
                <span className="fabric-3d-spinner" aria-hidden="true" />
                {t('view3dLoading')}
              </p>
              {slow && (
                <>
                  <p className="mt-2">{t('view3dSlow')}</p>
                  <button type="button" className="fabric-3d-text-button mt-3" onClick={onClose}>{t('view3dBackToPhotos')}</button>
                </>
              )}
            </div>
          </div>
        )}

        {showHint && <p className="fabric-3d-hint">{t('view3dHint')}</p>}

        {shownStatus !== 'error' && (
          <div className="fabric-3d-stage-tools">
            <label className="fabric-3d-shade" title={t('view3dBackdrop')}>
              <ShadeIcon />
              <span className="sr-only">{t('view3dBackdrop')}</span>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={shade}
                onChange={(event) => {
                  const value = clampShade(event.target.value)
                  setShade(value)
                  saveShade(value)
                }}
              />
            </label>
            <button
              type="button"
              className="fabric-3d-room-toggle"
              aria-pressed={room}
              onClick={toggleRoom}
              title={t('view3dRoomHint')}
            >
              <RoomIcon />
              <span>{t('view3dRoom')}</span>
            </button>
          </div>
        )}

        {shownStatus !== 'error' && (
          <div className="fabric-3d-view-controls" role="group" aria-label={t('view3dViewControls')}>
            {viewButtons.map((button) => (
              <button
                key={button.key}
                type="button"
                className="fabric-3d-view-button"
                onClick={() => runView(button.action)}
                aria-label={button.label}
                title={button.label}
              >
                {button.icon}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="fabric-3d-panel">
        <p className="fabric-3d-guide">
          <span className="fabric-3d-desktop-tip">{t('view3dDesktopTip')} </span>
          {t('view3dDisclaimer')}{' '}
          <button
            type="button"
            className="fabric-3d-credits-toggle"
            aria-expanded={creditsOpen}
            aria-controls="fabric-3d-credits"
            onClick={() => setCreditsOpen((open) => !open)}
          >
            {t('view3dCredits')}
          </button>
        </p>
        <ul id="fabric-3d-credits" className="fabric-3d-credits" lang="en" dir="ltr" hidden={!creditsOpen}>
          {MODEL_CREDITS.map((credit) => <li key={credit}>{credit}</li>)}
        </ul>

        {scenes.length > 1 && (
          <div className="fabric-3d-tabs" role="tablist" aria-label={t('view3dObjects')}>
            {scenes.map((entry, index) => (
              <button
                key={entry.scene}
                ref={(element) => {
                  tabRefs.current[index] = element
                }}
                type="button"
                role="tab"
                id={`fabric-3d-tab-${entry.scene}`}
                aria-selected={index === sceneIndex}
                aria-controls="fabric-3d-canvas"
                tabIndex={index === sceneIndex ? 0 : -1}
                className="fabric-3d-tab"
                onClick={() => selectScene(index)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                {t(getCategoryTranslationKey(entry.category))}
              </button>
            ))}
          </div>
        )}

        {sceneId === 'sofa' && (
          <div className="fabric-3d-styles" role="group" aria-label={t('view3dSofaStyle')}>
            {SOFA_STYLES.map((style) => (
              <button
                key={style.id}
                type="button"
                className="fabric-3d-style"
                aria-pressed={style.id === sofaStyle}
                onClick={() => selectSofaStyle(style.id)}
              >
                {t(style.labelKey)}
              </button>
            ))}
          </div>
        )}

        {pillowFailed && <p className="fabric-3d-note" role="alert">{t('view3dPillowFailed')}</p>}

        {colourSwatchMissing && (
          <p className="fabric-3d-note">{tf('view3dNoColourSwatch', { color: selectedColor.color_name })}</p>
        )}

        <div className="fabric-3d-actions">
          <div className="fabric-3d-choices">
            {onPillow && (
              <div className="fabric-3d-styles" role="group" aria-label={t('view3dChoose')}>
                {[['border', t('view3dBorderColour')], ['pillow', t('view3dPillowFabric')]].map(([part, label]) => (
                  <button key={part} type="button" className="fabric-3d-style" aria-pressed={editing === part} onClick={() => setEditing(part)}>
                    {label}
                  </button>
                ))}
              </div>
            )}
            {onPillow && editing === 'pillow' ? (
              <PillowPicker
                value={pillow}
                fabric={pillowFabric}
                palette={pillowPalette}
                busy={Boolean(pillowFinish) && !pillowFailed && pillowShownUrl !== pillowFinish.url}
                onChoose={choosePillow}
              />
            ) : (
              <div className="fabric-3d-rail" role="group" aria-label={t('view3dColours')}>
                <figure className={`fabric-3d-chip ${selectedColor ? '' : 'is-active'}`}>
                  <button
                    type="button"
                    onClick={() => onColorChange?.(null)}
                    aria-pressed={!selectedColor}
                    aria-busy={!selectedColor && colourBusy ? 'true' : undefined}
                    aria-label={t('view3dMainColour')}
                    title={t('view3dMainColour')}
                  >
                    <img src={fabric.image || fabric.swatch_image} alt="" loading="lazy" decoding="async" />
                  </button>
                  <figcaption>{t('view3dMainColour')}</figcaption>
                </figure>
                {colors.map((color) => {
                  const active = selectedColor?.id === color.id
                  return (
                    <figure key={color.id} className={`fabric-3d-chip ${active ? 'is-active' : ''}`}>
                      <button
                        type="button"
                        onClick={() => onColorChange?.(color)}
                        aria-pressed={active}
                        aria-busy={active && colourBusy ? 'true' : undefined}
                        aria-label={tf('viewColorway', { color: color.color_name })}
                        title={color.color_name}
                      >
                        <img src={color.image} alt="" loading="lazy" decoding="async" />
                      </button>
                      <figcaption>{shortColourName(color.color_name)}</figcaption>
                    </figure>
                  )
                })}
              </div>
            )}
          </div>
          <a className="fabric-booking-button fabric-3d-booking" href={bookingHref} target="_blank" rel="noreferrer">
            <WhatsAppIcon />
            {t('bookSession')}
          </a>
        </div>

        <p className="sr-only" aria-live="polite">{announcement}</p>
      </div>
    </div>
  )
}
