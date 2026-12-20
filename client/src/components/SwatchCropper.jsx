import { useEffect, useRef, useState } from 'react'
import { useSite } from '../context/SiteContext'
import { useModalBehavior } from '../hooks/useModalBehavior'
import { encodeSwatch, isSecurityError, loadCroppableImage, LOW_RES_SWATCH_PX, MIN_SWATCH_PX } from '../lib/swatchImage'

// A square crop is stored as fractions of the photo: x and y of its width and
// height, size of its shorter side.
const STEP = 0.01
const MIN_HANDLE_PX = 32
const TILE_PX = 64

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const round4 = (value) => Math.round(value * 10000) / 10000

function clampCrop(crop, width, height) {
  const shorter = Math.min(width, height)
  const size = clamp(crop.size, Math.min(1, MIN_HANDLE_PX / shorter), 1)
  const side = size * shorter
  return {
    x: clamp(crop.x, 0, Math.max(0, 1 - side / width)),
    y: clamp(crop.y, 0, Math.max(0, 1 - side / height)),
    size,
  }
}

const centredCrop = (width, height, size = 0.5) => {
  const side = size * Math.min(width, height)
  return { x: (1 - side / width) / 2, y: (1 - side / height) / 2, size }
}

const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

// photos: [{ src, label }] to choose from. initialSrc skips the photo step.
// onSave({ blob, fallback, outputSize, crop }) gets the encoded square swatch.
export default function SwatchCropper({ photos = [], initialSrc = '', onSave, onCancel, onRequestUpload }) {
  const { t, tf } = useSite()
  const closeRef = useRef(null)
  const stageRef = useRef(null)
  const dragRef = useRef(null)
  const [src, setSrc] = useState(initialSrc)
  const [loaded, setLoaded] = useState(null)
  const [crop, setCrop] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useModalBehavior(onCancel, closeRef)

  useEffect(() => {
    if (!src) return undefined
    let cancelled = false
    loadCroppableImage(src)
      .then((image) => {
        if (cancelled) return
        setLoaded({ src, image })
        setCrop(centredCrop(image.naturalWidth, image.naturalHeight))
      })
      .catch((loadError) => {
        if (!cancelled) setError(loadError.code === 'cors' ? 'cors' : 'load')
      })
    return () => { cancelled = true }
  }, [src])

  const image = loaded?.src === src ? loaded.image : null
  const width = image?.naturalWidth || 1
  const height = image?.naturalHeight || 1
  const shorter = Math.min(width, height)
  const sidePx = image && crop ? Math.round(crop.size * shorter) : 0
  const tooSmall = sidePx > 0 && sidePx < MIN_SWATCH_PX
  const lowRes = !tooSmall && sidePx > 0 && sidePx < LOW_RES_SWATCH_PX

  const choosePhoto = (photoSrc) => {
    setSrc(photoSrc)
    setLoaded(null)
    setCrop(null)
    setError('')
  }

  const startDrag = (mode) => (event) => {
    if (!image || !crop || !stageRef.current) return
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture?.(event.pointerId)
    dragRef.current = {
      mode,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      crop,
      rect: stageRef.current.getBoundingClientRect(),
    }
  }

  const moveDrag = (event) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    if (drag.mode === 'move') {
      setCrop(clampCrop({ ...drag.crop, x: drag.crop.x + dx / drag.rect.width, y: drag.crop.y + dy / drag.rect.height }, width, height))
      return
    }
    // Resize from the corner, keeping the top-left corner where it is.
    const sourcePxPerScreenPx = width / drag.rect.width
    const deltaPx = ((dx + dy) / 2) * sourcePxPerScreenPx
    const maxSide = Math.min(width * (1 - drag.crop.x), height * (1 - drag.crop.y))
    const size = Math.min(drag.crop.size + deltaPx / shorter, maxSide / shorter)
    setCrop(clampCrop({ ...drag.crop, size }, width, height))
  }

  const endDrag = (event) => {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null
  }

  // Arrow keys move the square by 1%; Shift + arrows resize it by 1%.
  const handleKeyDown = (event) => {
    const direction = ARROWS[event.key]
    if (!direction || !crop) return
    event.preventDefault()
    if (event.shiftKey) {
      const grow = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? STEP : -STEP
      setCrop(clampCrop({ ...crop, size: crop.size + grow }, width, height))
    } else {
      setCrop(clampCrop({ ...crop, x: crop.x + direction[0] * STEP, y: crop.y + direction[1] * STEP }, width, height))
    }
  }

  const save = async () => {
    if (!image || !crop || tooSmall || saving) return
    setSaving(true)
    try {
      const result = await encodeSwatch(image, { sx: crop.x * width, sy: crop.y * height, side: crop.size * shorter })
      onSave({
        ...result,
        crop: { source: src, x: round4(crop.x), y: round4(crop.y), size: round4(crop.size), naturalWidth: width, naturalHeight: height },
      })
    } catch (saveError) {
      setSaving(false)
      setError(isSecurityError(saveError) ? 'cors' : 'load')
    }
  }

  const selectionStyle = image && crop ? {
    left: `${crop.x * 100}%`,
    top: `${crop.y * 100}%`,
    width: `${((crop.size * shorter) / width) * 100}%`,
    height: `${((crop.size * shorter) / height) * 100}%`,
  } : null

  // Each tile shows exactly the selected square, so the 3 × 3 grid shows the
  // seams and colour drift the 3D view will repeat.
  const tileScale = image && crop ? TILE_PX / (crop.size * shorter) : 1
  const tileStyle = image && crop ? {
    backgroundImage: `url("${image.src}")`,
    backgroundSize: `${width * tileScale}px ${height * tileScale}px`,
    backgroundPosition: `${-crop.x * width * tileScale}px ${-crop.y * height * tileScale}px`,
  } : undefined

  const buttonClass = 'min-h-[44px] px-5 py-2 text-[11px] uppercase tracking-[0.15em] transition-colors disabled:opacity-50'

  return (
    <div className="swatch-cropper-backdrop" role="dialog" aria-modal="true" aria-labelledby="swatch-cropper-title">
      <div className="swatch-cropper-panel">
        <div className="swatch-cropper-header">
          <h2 id="swatch-cropper-title" className="font-serif text-xl">{t('swatch3dCreate')}</h2>
          <button ref={closeRef} type="button" onClick={onCancel} className="swatch-cropper-close" aria-label={t('close')}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>

        {!src ? (
          <div>
            <p className="mb-3 text-sm text-charcoal-light">{t('swatch3dPickPhoto')}</p>
            <div className="swatch-cropper-photos">
              {photos.map((photo, index) => (
                <button key={`${photo.src}-${index}`} type="button" onClick={() => choosePhoto(photo.src)} aria-label={photo.label}>
                  <img src={photo.src} alt="" loading="lazy" decoding="async" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div>
            <p id="swatch-cropper-hint" className="mb-3 text-sm text-charcoal-light">{t('swatch3dDragHint')}</p>
            <div className="swatch-cropper-body">
              {/* The photo is never mirrored, so the crop area works left-to-right in both languages. */}
              <div className="swatch-cropper-stage-wrap" dir="ltr">
                {image && selectionStyle ? (
                  <div ref={stageRef} className="swatch-cropper-stage">
                    <img src={image.src} alt="" draggable={false} crossOrigin={image.crossOrigin || undefined} />
                    <button
                      type="button"
                      className="swatch-cropper-selection"
                      style={selectionStyle}
                      aria-label={t('swatch3dSelection')}
                      aria-describedby="swatch-cropper-hint swatch-cropper-size"
                      onPointerDown={startDrag('move')}
                      onPointerMove={moveDrag}
                      onPointerUp={endDrag}
                      onPointerCancel={endDrag}
                      onKeyDown={handleKeyDown}
                    >
                      <span className="swatch-cropper-handle" onPointerDown={startDrag('resize')} title={t('swatch3dResize')} aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  !error && <p className="p-6 text-sm text-charcoal-light" role="status">{t('swatch3dLoadingPhoto')}</p>
                )}
              </div>

              {image && crop && (
                <div className="swatch-cropper-side">
                  <p className="mb-2 text-[10px] uppercase tracking-[0.2em] text-charcoal-light">{t('swatch3dTilePreview')}</p>
                  <div className="swatch-cropper-tiles" aria-hidden="true">
                    {Array.from({ length: 9 }, (_, index) => <span key={index} style={tileStyle} />)}
                  </div>
                  <p id="swatch-cropper-size" className="mt-3 text-sm text-charcoal" dir="auto">{tf('swatch3dSelectedSize', { px: sidePx })}</p>
                  {tooSmall && <p className="mt-1 text-sm text-red-600" role="alert">{tf('swatch3dTooSmall', { px: sidePx })}</p>}
                  {lowRes && <p className="mt-1 text-sm swatch-cropper-warning">{tf('swatch3dLowRes', { px: sidePx })}</p>}
                </div>
              )}
            </div>
          </div>
        )}

        {error && (
          <div className="mt-4 flex flex-wrap items-center gap-3" role="alert">
            <p className="text-sm text-red-600">{t('swatch3dCorsError')}</p>
            {onRequestUpload && (
              <button type="button" onClick={onRequestUpload} className={`${buttonClass} border border-forest text-forest hover:bg-forest hover:text-white`}>
                {t('swatch3dUpload')}
              </button>
            )}
          </div>
        )}

        <div className="swatch-cropper-footer">
          {src && photos.length > 0 && (
            <button type="button" onClick={() => choosePhoto('')} className={`${buttonClass} me-auto border border-cream-dark text-charcoal hover:border-forest`}>
              {t('swatch3dPickPhoto')}
            </button>
          )}
          <button type="button" onClick={onCancel} className={`${buttonClass} bg-charcoal-light/20 text-charcoal hover:bg-charcoal-light/30`}>
            {t('cancel')}
          </button>
          {src && (
            <button type="button" onClick={save} disabled={!image || tooSmall || saving} className={`${buttonClass} bg-forest text-white hover:bg-forest-light`}>
              {t('swatch3dSave')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
