import { useParams, Link, useNavigate } from 'react-router-dom'
import { SHOWROOMS, fetchFabricById, fetchFabricColors, getWebpSource } from '../data/fabrics'
import { useState, useEffect, useRef, lazy, Suspense } from 'react'
import { useSite } from '../context/SiteContext'
import { getCategoryTranslationKey, getSpecTranslationKey } from '../lib/i18nHelpers'
import { formatComposition, tidyDescription } from '../lib/fabricFacets'
import { fabricQuoteMessage, whatsappLink } from '../lib/quote'
import SEO from '../components/SEO'
import { fabricTitle, fabricDescription } from '../seo/siteMeta'
import { useFavorites } from '../hooks/useFavorites'
import CompleteTheLook from '../components/CompleteTheLook'
import Lightbox from '../components/Lightbox'
import View3DButton from '../components/fabric3d/View3DButton'
import Viewer3DBoundary, { Viewer3DLoading } from '../components/fabric3d/Viewer3DBoundary'

// three.js and the scenes only download when someone opens the 3D view.
const Fabric3DViewer = lazy(() => import('../components/fabric3d/Fabric3DViewer'))

function HeartIcon({ filled = false }) {
  return (
    <svg viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78Z" />
    </svg>
  )
}

function WhatsAppIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  )
}

function UsageIcon({ category }) {
  if (category === 'Upholstery') {
    return (
      <svg viewBox="0 0 48 48" aria-hidden="true" className="h-8 w-8 fill-none stroke-current stroke-[1.5]">
        <path d="M9 25v-4a5 5 0 0 1 5-5h20a5 5 0 0 1 5 5v4" />
        <path d="M6 26a4 4 0 0 1 4-4h28a4 4 0 0 1 4 4v9H6v-9Z" />
        <path d="M10 35v4M38 35v4M12 27h24" />
      </svg>
    )
  }

  if (category === 'Curtains') {
    return (
      <svg viewBox="0 0 48 48" aria-hidden="true" className="h-8 w-8 fill-none stroke-current stroke-[1.5]">
        <path d="M8 9h32M12 9v29M36 9v29M12 15c3 2 3 5 0 8s-3 6 0 9M36 15c-3 2-3 5 0 8s3 6 0 9" />
        <path d="M8 39h32" />
      </svg>
    )
  }

  if (category === 'Wallpaper') {
    return (
      <svg viewBox="0 0 48 48" aria-hidden="true" className="h-8 w-8 fill-none stroke-current stroke-[1.5]">
        <path d="M8 10h32v28H8zM14 10v28M34 10v28" />
        <path d="m14 18 5-4 5 4 5-4 5 4M14 28l5-4 5 4 5-4 5 4" />
      </svg>
    )
  }

  if (category === 'Borders') {
    return (
      <svg viewBox="0 0 48 48" aria-hidden="true" className="h-8 w-8 fill-none stroke-current stroke-[1.5]">
        <path d="M6 14h36M6 34h36" />
        <path d="M10 14v20M16 14v20M28 14v20M34 14v20M38 14v20M38 14v20" strokeDasharray="2 4" />
      </svg>
    )
  }

  if (category === 'Outdoor Upholstery') {
    return (
      <svg viewBox="0 0 48 48" aria-hidden="true" className="h-8 w-8 fill-none stroke-current stroke-[1.5]">
        <path d="M24 6v4M24 8c9 0 16 5 16 12H8c0-7 7-12 16-12Z" />
        <path d="M24 20v18M18 38h12M20 44h8" />
      </svg>
    )
  }

  return null
}

export default function FabricDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [scrollProgress, setScrollProgress] = useState(0)
  const [magnifier, setMagnifier] = useState(null)
  const [activeImage, setActiveImage] = useState('')
  const [colors, setColors] = useState([])
  const [activeColor, setActiveColor] = useState(null)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState(0)
  const [viewer3dOpen, setViewer3dOpen] = useState(false)
  const [viewer3dFailed, setViewer3dFailed] = useState(false)
  const view3dButtonRef = useRef(null)
  const [touchStart, setTouchStart] = useState(null)
  // A shared fabric link loads that one fabric first instead of waiting for the whole catalogue.
  const [directFabric, setDirectFabric] = useState(null)
  const { t, tf, language, fabrics, isLoadingFabrics, setQuoteTarget } = useSite()
  const { isFavorite, toggleFavorite } = useFavorites()

  // The route element is reused between fabrics (e.g. via Complete the Look),
  // so clear the previous fabric's colorway and gallery state when the id changes.
  const [currentId, setCurrentId] = useState(id)
  if (currentId !== id) {
    setCurrentId(id)
    setColors([])
    setActiveColor(null)
    setActiveImage('')
    setMagnifier(null)
    setLightboxOpen(false)
    setViewer3dOpen(false)
    setViewer3dFailed(false)
  }

  // The "couldn't load" note under the gallery goes away after 6 seconds.
  useEffect(() => {
    if (!viewer3dFailed) return undefined
    const timer = window.setTimeout(() => setViewer3dFailed(false), 6000)
    return () => window.clearTimeout(timer)
  }, [viewer3dFailed])

  useEffect(() => {
    if (!id) return undefined
    let cancelled = false
    try {
      const recent = JSON.parse(localStorage.getItem('sa-studio-recently-viewed') || '[]')
      localStorage.setItem('sa-studio-recently-viewed', JSON.stringify([id, ...recent.filter((value) => value !== id)].slice(0, 8)))
    } catch { /* optional preference */ }
    // The gallery opens on the fabric's main photo; a colourway is only
    // selected when the visitor picks one (or browses to its photo).
    fetchFabricColors(id).then((rows) => {
      if (cancelled) return
      setColors(rows)
    })
    return () => { cancelled = true }
  }, [id])

  const catalogueFabric = fabrics.find((f) => f.id === id)
  useEffect(() => {
    if (!isLoadingFabrics || !id || catalogueFabric) return undefined
    let cancelled = false
    fetchFabricById(id).then((row) => {
      if (!cancelled && row) setDirectFabric(row)
    })
    return () => { cancelled = true }
  }, [catalogueFabric, id, isLoadingFabrics])

  useEffect(() => {
    const updateProgress = () => {
      const scrollY = window.scrollY
      const maxScroll = document.body.scrollHeight - window.innerHeight
      setScrollProgress(maxScroll > 0 ? Math.min(100, Math.round((scrollY / maxScroll) * 100)) : 0)
    }

    updateProgress()
    window.addEventListener('scroll', updateProgress)
    return () => window.removeEventListener('scroll', updateProgress)
  }, [])

  const fabric = catalogueFabric || (directFabric?.id === id ? directFabric : null)
  const imageUrls = fabric?.images?.length ? fabric.images : (fabric?.image ? [fabric.image] : [])
  const displayedImage = activeImage || imageUrls[0]
  const galleryImages = [...new Set([...imageUrls, ...colors.map((color) => color.image).filter(Boolean)])]
  const selectedColor = activeColor || colors.find((color) => color.image === displayedImage) || null
  const quoteHref = fabric ? whatsappLink(fabricQuoteMessage(fabric, { colorName: selectedColor?.color_name || '', language })) : ''

  // Lets the header's quote button send this fabric (and colour) too.
  const quoteFabric = fabric || null
  const quoteColor = selectedColor?.color_name || ''
  useEffect(() => {
    if (!quoteFabric) return undefined
    setQuoteTarget({ fabric: quoteFabric, colorName: quoteColor })
    return () => setQuoteTarget(null)
  }, [quoteFabric, quoteColor, setQuoteTarget])
  const selectGalleryImage = (direction) => {
    const index = Math.max(0, galleryImages.indexOf(displayedImage))
    const nextIndex = (index + direction + galleryImages.length) % galleryImages.length
    setActiveImage(galleryImages[nextIndex])
    setActiveColor(colors.find((color) => color.image === galleryImages[nextIndex]) || null)
    setMagnifier(null)
  }

  const openLightbox = (image = displayedImage) => {
    setLightboxIndex(Math.max(0, galleryImages.indexOf(image)))
    setLightboxOpen(true)
  }

  // The 3D view and the lightbox are never open together.
  const openViewer3d = () => {
    setLightboxOpen(false)
    setMagnifier(null)
    setViewer3dFailed(false)
    setViewer3dOpen(true)
  }

  // A colour picked in the 3D view becomes the page's colour too, exactly as
  // if its card had been clicked; null means the main swatch and photo.
  const handleViewer3dColor = (color) => {
    setActiveColor(color)
    setActiveImage(color?.image || '')
    setMagnifier(null)
  }

  // Focus goes back to the button even in browsers that don't focus a button
  // when it's clicked (Safari), where the dialog can't know where it came from.
  const closeViewer3d = () => {
    setViewer3dOpen(false)
    view3dButtonRef.current?.focus()
  }

  const handleViewer3dFail = (error) => {
    console.warn('3D preview: the viewer could not be loaded.', error)
    setViewer3dOpen(false)
    setViewer3dFailed(true)
    view3dButtonRef.current?.focus()
  }

  const handleBack = () => {
    const savedUrl = sessionStorage.getItem('sa-studio-collections-url')
    navigate(savedUrl || '/collections')
  }

  if (isLoadingFabrics && !fabric) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="font-serif text-xl font-light text-charcoal opacity-60">
          {t('loadingFabrics')}
        </p>
      </div>
    )
  }

  if (!fabric) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-6">
        <p className="font-serif text-3xl font-light text-charcoal">
          {t('fabricNotFound')}
        </p>
        <button
          onClick={handleBack}
          className="min-h-[44px] text-xs tracking-[0.2em] uppercase text-forest hover:underline"
        >
          {t('backCollections')}
        </button>
      </div>
    )
  }

  const detailTitle = fabricTitle(fabric, language)
  const detailDescription = fabricDescription(fabric, language)

  const specEntries = Object.entries(fabric.specs || {})
    .map(([key, value]) => [key, ['Composition', 'Material'].includes(key) ? formatComposition(value, language) : String(value ?? '').trim()])
    .filter(([, value]) => value && value !== '—' && value !== '-')
  const description = tidyDescription(fabric.description)
  const showroom = SHOWROOMS?.[0]

  const related = fabrics
    .filter((f) => f.id !== fabric.id && f.categories?.some((c) => fabric.categories?.includes(c)))
    .slice(0, 3)

  return (
    <div className="fabric-detail-page">
      <SEO title={detailTitle} description={detailDescription} image={fabric.image || undefined} product={fabric} />
      <div className="fixed top-0 left-0 right-0 h-[3px] z-[70] pointer-events-none" aria-hidden="true">
        <div
          className="h-full bg-forest origin-left transition-transform duration-150"
          style={{ transform: `scaleX(${scrollProgress / 100})` }}
        />
      </div>

      {/* Back link */}
      <div className="px-8 lg:px-16 py-4 border-b border-cream-dark">
        <button
          onClick={handleBack}
          className="inline-flex items-center gap-3 text-xs tracking-[0.2em] uppercase text-charcoal-light hover:text-forest transition-colors min-h-[44px]"
        >
          <span className="text-base rtl:-scale-x-100 inline-block" aria-hidden="true">←</span>
          {t('backCollections')}
        </button>
      </div>

      {/* Main layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 lg:items-start">
        {/* Gallery: one panel, the photo fills a square frame and its badge,
            controls, photos and colourways all sit with it. */}
        <div className="fabric-gallery bg-cream-light">
          <div className="fabric-gallery-frame">
            {displayedImage ? (
              <div
                className="relative h-full w-full cursor-pointer overflow-hidden lg:cursor-crosshair"
                onClick={() => openLightbox()}
                onPointerMove={(event) => {
                  // Magnifier is for mouse/pen only so touch users can still scroll past the image
                  if (event.pointerType === 'touch') return
                  const img = event.currentTarget.querySelector('img')
                  if (!img?.naturalWidth) return
                  const bounds = event.currentTarget.getBoundingClientRect()
                  const lensSize = 221
                  const zoom = 2.5
                  const x = Math.min(Math.max(event.clientX - bounds.left, 0), bounds.width)
                  const y = Math.min(Math.max(event.clientY - bounds.top, 0), bounds.height)
                  // The photo is shown with object-fit: cover, so map the pointer onto the
                  // cropped photo: scale to cover the frame, centred.
                  const cover = Math.max(bounds.width / img.naturalWidth, bounds.height / img.naturalHeight)
                  const offsetX = (bounds.width - img.naturalWidth * cover) / 2
                  const offsetY = (bounds.height - img.naturalHeight * cover) / 2
                  setMagnifier({
                    left: Math.max(0, Math.min(x - lensSize / 2, bounds.width - lensSize)),
                    top: Math.max(0, Math.min(y - lensSize / 2, bounds.height - lensSize)),
                    backgroundSize: `${img.naturalWidth * cover * zoom}px ${img.naturalHeight * cover * zoom}px`,
                    backgroundPosition: `${lensSize / 2 - (x - offsetX) * zoom}px ${lensSize / 2 - (y - offsetY) * zoom}px`,
                  })
                }}
                onPointerLeave={() => setMagnifier(null)}
                onTouchStart={(event) => setTouchStart(event.changedTouches[0].clientX)}
                onTouchEnd={(event) => {
                  if (touchStart === null) return
                  const delta = event.changedTouches[0].clientX - touchStart
                  if (Math.abs(delta) > 40) selectGalleryImage(delta < 0 ? 1 : -1)
                  setTouchStart(null)
                }}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowRight') { event.preventDefault(); selectGalleryImage(1) }
                  if (event.key === 'ArrowLeft') { event.preventDefault(); selectGalleryImage(-1) }
                }}
                tabIndex={galleryImages.length > 1 ? 0 : undefined}
                role={galleryImages.length > 1 ? 'group' : undefined}
                aria-label={galleryImages.length > 1 ? tf('imageGalleryHelp', { name: fabric.name }) : undefined}
              >
                <picture className="block h-full w-full">
                  {getWebpSource(displayedImage) && <source srcSet={getWebpSource(displayedImage)} type="image/webp" />}
                  <img src={displayedImage} alt={`${fabric.name} ${fabric.collection || ''} textile detail`} decoding="async" fetchPriority="high" className="h-full w-full object-cover" />
                </picture>
                {magnifier && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute z-10 h-[221px] w-[221px] border-2 border-white bg-no-repeat shadow-[0_4px_18px_rgba(0,0,0,0.28)]"
                    style={{
                      left: magnifier.left,
                      top: magnifier.top,
                      backgroundImage: `url(${displayedImage})`,
                      backgroundSize: magnifier.backgroundSize,
                      backgroundPosition: magnifier.backgroundPosition,
                    }}
                  />
                )}
              </div>
            ) : (
              <div className={`h-full w-full ${fabric.texture}`} />
            )}

            {/* Fixed dark scrim in both themes so the label stays readable on any photo */}
            <div className="pointer-events-none absolute top-3 start-3 bg-black/60 px-3 py-1.5">
              <span className="text-white text-xs tracking-[0.14em] uppercase">
                {fabric.categories?.map((category) => getCategoryTranslationKey(category) ? t(getCategoryTranslationKey(category)) : category).join(' / ')}
              </span>
            </div>

            {displayedImage && (
              <button
                type="button"
                onClick={() => openLightbox()}
                className="absolute top-3 end-3 h-11 w-11 bg-black/60 hover:bg-black/80 text-white transition-colors flex items-center justify-center"
                aria-label={t('viewGallery')}
                title={t('viewGallery')}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
                </svg>
              </button>
            )}

            {galleryImages.length > 1 && (
              <div className="gallery-arrow-controls" role="group" aria-label={t('galleryControls')}>
                <button type="button" onClick={() => selectGalleryImage(-1)} aria-label={t('previousImage')}><span aria-hidden="true" className="gallery-arrow">←</span></button>
                <span dir="ltr">{galleryImages.indexOf(displayedImage) + 1} / {galleryImages.length}</span>
                <button type="button" onClick={() => selectGalleryImage(1)} aria-label={t('nextImage')}><span aria-hidden="true" className="gallery-arrow">→</span></button>
              </div>
            )}

            {displayedImage && <View3DButton ref={view3dButtonRef} fabric={fabric} onOpen={openViewer3d} />}
          </div>

          <p role="status" className={viewer3dFailed ? 'fabric-3d-page-note' : 'sr-only'}>
            {viewer3dFailed ? t('view3dError') : ''}
          </p>

          {imageUrls.length > 1 && (
            <div className="fabric-gallery-thumbs">
              {imageUrls.map((image, index) => (
                <button
                  key={image}
                  type="button"
                  onClick={() => { setActiveImage(image); setMagnifier(null) }}
                  onDoubleClick={() => openLightbox(image)}
                  aria-label={tf('showPhoto', { n: index + 1 })}
                  aria-pressed={image === displayedImage}
                  className={image === displayedImage ? 'is-active' : ''}
                >
                  <picture><img src={image} alt={`${fabric.name} photo ${index + 1}`} loading="lazy" decoding="async" /></picture>
                </button>
              ))}
            </div>
          )}

          {colors.length > 0 && (
            <div className="color-variant-gallery" role="group" aria-label={t('allColorVariants')}>
              {colors.map((color) => (
                <figure
                  key={color.id}
                  className={`color-variant-card ${selectedColor?.id === color.id ? 'is-active' : ''}`}
                >
                  <button type="button" onClick={() => { setActiveColor(color); setActiveImage(color.image); setMagnifier(null) }} title={color.color_name} aria-label={tf('viewColorway', { color: color.color_name })} aria-pressed={selectedColor?.id === color.id}>
                    <picture>{getWebpSource(color.image) && <source srcSet={getWebpSource(color.image)} type="image/webp" />}<img src={color.image} alt={`${fabric.name}, ${color.color_name} color variant`} loading="lazy" decoding="async" /></picture>
                  </button>
                  <figcaption>{color.color_name}</figcaption>
                </figure>
              ))}
            </div>
          )}
        </div>

        {/* Content */}
        <div className="fabric-detail-info px-6 sm:px-8 lg:px-14 py-10 lg:py-12">
          {fabric.collection && (
            <p className="eyebrow mb-2">
              {tf('collectionNamed', { name: fabric.collection })}
            </p>
          )}
          <h1 className="font-serif text-4xl lg:text-5xl font-normal text-charcoal leading-tight mb-1">
            {fabric.name}
          </h1>
          {fabric.reference && (
            <p className="text-xs text-charcoal-light font-medium mb-3">
              {t('refLabel')}: {fabric.reference}
            </p>
          )}
          {selectedColor && (
            <p className="text-sm text-charcoal-light font-medium mb-3">{t('color')}: {selectedColor.color_name}</p>
          )}

          {/* Actions sit right under the name so they're seen without scrolling. */}
          <div className="fabric-detail-actions">
            <a
              href={quoteHref}
              target="_blank"
              rel="noreferrer"
              className="fabric-quote-button hidden md:inline-flex"
            >
              <WhatsAppIcon />
              {t('askForQuote')}
            </a>
            {showroom?.mapsLink && (
              <a href={showroom.mapsLink} target="_blank" rel="noreferrer" className="fabric-showroom-button">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
                </svg>
                <span className="flex flex-col items-start">
                  <span>{t('visitShowroomNamed')}</span>
                  <small>{t('showroomHoursShort')}</small>
                </span>
              </a>
            )}
          </div>
          {colors.length > 0 && !selectedColor && (
            <p className="fabric-colour-hint">{t('chooseColourHint')}</p>
          )}

          <button type="button" onClick={() => toggleFavorite(fabric.id)} className={`fabric-detail-favorite hidden md:inline-flex ${isFavorite(fabric.id) ? 'is-favorite' : ''}`} aria-pressed={isFavorite(fabric.id)} aria-label={tf(isFavorite(fabric.id) ? 'removeFavoriteNamed' : 'addFavoriteNamed', { name: fabric.name })}>
            <HeartIcon filled={isFavorite(fabric.id)} />
            {isFavorite(fabric.id) ? t('removeFavorite') : t('addFavorite')}
          </button>
          {description && (
            <p className="text-sm text-charcoal-light font-medium mb-8 leading-relaxed">
              {description}
            </p>
          )}

          {/* Specs table: empty values are hidden, composition reads as words */}
          {specEntries.length > 0 && (
            <div className="mb-8 space-y-0">
              {specEntries.map(([key, value]) => (
                <div
                  key={key}
                  className="grid grid-cols-2 gap-4 py-3 border-b border-cream-dark last:border-b-0"
                >
                  <span className="text-xs tracking-[0.14em] uppercase text-charcoal-light font-semibold">
                    {getSpecTranslationKey(key) ? t(getSpecTranslationKey(key)) : key}
                  </span>
                  <span className="text-sm text-charcoal text-end font-semibold" dir="auto">
                    {value}
                  </span>
                </div>
              ))}
            </div>
          )}

          {fabric.categories?.length > 0 && (
            <div className="mb-8 border-b border-cream-dark">
              <div className="grid grid-cols-2 items-start py-3">
                <span className="text-xs tracking-[0.14em] uppercase text-charcoal-light font-semibold">
                  {t('usage')}
                </span>
                <div className="flex flex-col items-end gap-3">
                  {fabric.categories.map((cat) => (
                    <span key={cat} className="flex items-center justify-end gap-3 text-sm text-charcoal font-semibold">
                      <UsageIcon category={cat} />
                      {getCategoryTranslationKey(cat) ? t(getCategoryTranslationKey(cat)) : cat}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Phones: favourite + quote stay in reach, just above the bottom nav. */}
      <div className="fabric-action-bar md:hidden">
        <button
          type="button"
          onClick={() => toggleFavorite(fabric.id)}
          className={`fabric-action-bar-heart ${isFavorite(fabric.id) ? 'is-favorite' : ''}`}
          aria-pressed={isFavorite(fabric.id)}
          aria-label={tf(isFavorite(fabric.id) ? 'removeFavoriteNamed' : 'addFavoriteNamed', { name: fabric.name })}
        >
          <HeartIcon filled={isFavorite(fabric.id)} />
        </button>
        <a href={quoteHref} target="_blank" rel="noreferrer" className="fabric-action-bar-quote">
          <WhatsAppIcon />
          {t('askForQuote')}
        </a>
      </div>

      {/* Complete the Look — cross-category pairings */}
      <CompleteTheLook fabric={fabric} />

      {/* More in same category */}
      {related.length > 0 && (
        <div className="px-8 lg:px-16 py-16 border-t border-cream-dark">
          <h2 className="font-serif text-3xl font-light text-charcoal mb-8">
            {t('moreInCollection')} <em className="text-forest">{fabric.categories?.map((category) => getCategoryTranslationKey(category) ? t(getCategoryTranslationKey(category)) : category).join(' / ')}</em>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-0.5 bg-cream-dark">
            {related.map((f) => (
              <Link
                key={f.id}
                to={`/collections/${f.id}`}
                className="group block bg-cream overflow-hidden"
              >
                <div className="relative h-56 overflow-hidden">
                  {f.image ? (
                    <img
                      src={f.image}
                      alt={`${f.name} ${f.collection || ''} textile`}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                  ) : (
                    <div
                      className={`w-full h-full ${f.texture} transition-transform duration-700 group-hover:scale-105`}
                    />
                  )}
                </div>
                <div className="p-4 border-b border-cream-dark">
                  <p className="eyebrow mb-1">
                    {f.categories?.map((category) => getCategoryTranslationKey(category) ? t(getCategoryTranslationKey(category)) : category).join(' / ')}
                  </p>
                  <h3 className="font-sans text-lg font-light text-charcoal">
                    {f.name}
                  </h3>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Lightbox */}
      {lightboxOpen && (
        <Lightbox
          images={galleryImages}
          initialIndex={lightboxIndex}
          onClose={() => setLightboxOpen(false)}
          fabricName={fabric.name}
          fabricCollection={fabric.collection}
        />
      )}

      {viewer3dOpen && (
        <Viewer3DBoundary onFail={handleViewer3dFail}>
          <Suspense fallback={<Viewer3DLoading fabricName={fabric.name} onClose={closeViewer3d} />}>
            <Fabric3DViewer
              fabric={fabric}
              colors={colors}
              activeColorId={selectedColor?.id ?? null}
              onColorChange={handleViewer3dColor}
              onClose={closeViewer3d}
            />
          </Suspense>
        </Viewer3DBoundary>
      )}
    </div>
  )
}