import { useParams, Link, useLocation, useNavigate } from 'react-router-dom'
import { SHOWROOMS, fetchFabricById, fetchFabricColors, getWebpSource } from '../data/fabrics'
import { useState, useEffect, useRef, lazy, Suspense } from 'react'
import { useSite } from '../context/SiteContext'
import { getCategoryTranslationKey, getSpecTranslationKey } from '../lib/i18nHelpers'
import { cardPhoto } from '../lib/colourGroups'
import { collectionKey, formatComposition, readListParam, tidyDescription } from '../lib/fabricFacets'
import { fabricBookingMessage, genericBookingMessage, whatsappLink } from '../lib/booking'
import { quantityBasis } from '../lib/quantity'
import { fabricDetailCopy } from '../lib/fabricDetailCopy'
import SEO from '../components/SEO'
import CatalogueImage from '../components/CatalogueImage'
import { cleanSpecValue } from '../lib/specValues'
import { fabricTitle, fabricDescription } from '../seo/siteMeta'
import { useFavorites } from '../hooks/useFavorites'
import Lightbox from '../components/Lightbox'
import QuantityCalculator from '../components/QuantityCalculator'
import ShareButton from '../components/ShareButton'
import View3DButton from '../components/fabric3d/View3DButton'
import Viewer3DBoundary, { Viewer3DLoading } from '../components/fabric3d/Viewer3DBoundary'
import './FabricDetail.css'

const NotFound = lazy(() => import('./NotFound'))

// three.js and the scenes only download when someone opens the 3D view.
const Fabric3DViewer = lazy(() => import('../components/fabric3d/Fabric3DViewer'))

// The fabric page follows Arte's product page: breadcrumb, the design name
// with previous/next arrows and its description, then a tall view beside
// "All available colours", a grey specifications band and the other designs
// of the collection. Arte's room and mood photos are left out on purpose:
// only SA Studio's own catalogue images are shown.

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </svg>
  )
}

function ExpandIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
    </svg>
  )
}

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


// One design card in "Other designs in this collection", the same tall card
// as the collections page.
function DesignCard({ fabric, detail }) {
  return (
    <Link to={`/collections/${fabric.id}`} className="fd-card">
      <span className={`fd-card-media ${fabric.texture || 'tex-forest'}`}>
        {fabric.image && (
          <CatalogueImage src={fabric.image} />
        )}
      </span>
      <span className="fd-card-copy">
        <strong>{fabric.name}</strong>
        {detail && <small>{detail}</small>}
      </span>
    </Link>
  )
}

export default function FabricDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [magnifier, setMagnifier] = useState(null)
  const location = useLocation()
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
  const { t, tf, language, fabrics, isLoadingFabrics, fabricsError, reloadFabrics, setBookingMessage } = useSite()
  const { d, df } = fabricDetailCopy(language)
  const { isFavorite, toggleFavorite } = useFavorites()
  const isRtl = language === 'ar'

  // The route element is reused between fabrics (previous/next arrows and the
  // cards at the bottom), so clear the previous fabric's colour and view state
  // when the id changes.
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

  // The "couldn't load" note under the photo goes away after 6 seconds.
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
    // The view opens on the fabric's main photo; a colourway is only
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

  const fabric = catalogueFabric || (directFabric?.id === id ? directFabric : null)
  const imageUrls = fabric?.images?.length ? fabric.images : (fabric?.image ? [fabric.image] : [])
  // Opened from a catalogue filtered by colour: start on the photo its card showed.
  const pickedPhoto = cardPhoto(fabric, readListParam(new URLSearchParams(location.search), 'colour'))
  const startImage = pickedPhoto && pickedPhoto !== fabric?.image ? pickedPhoto : imageUrls[0]
  const displayedImage = activeImage || startImage
  const galleryImages = [...new Set([...imageUrls, ...colors.map((color) => color.image).filter(Boolean)])]
  const selectedColor = activeColor || colors.find((color) => color.image === displayedImage) || null
  const bookingText = fabric ? fabricBookingMessage(fabric, { colorName: selectedColor?.color_name || '', language }) : ''
  const bookingHref = bookingText && whatsappLink(bookingText)

  // Lets the header's booking button send this fabric (and colour) too.
  useEffect(() => {
    setBookingMessage(bookingText)
    return () => setBookingMessage('')
  }, [bookingText, setBookingMessage])

  const showImage = (image) => {
    setActiveImage(image)
    setActiveColor(colors.find((color) => color.image === image) || null)
    setMagnifier(null)
  }

  const selectGalleryImage = (direction) => {
    if (galleryImages.length < 2) return
    const index = Math.max(0, galleryImages.indexOf(displayedImage))
    showImage(galleryImages[(index + direction + galleryImages.length) % galleryImages.length])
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
  // if its swatch had been clicked; null means the main swatch and photo.
  const handleViewer3dColor = (color) => {
    setActiveColor(color)
    setActiveImage(color?.image || imageUrls[0] || '')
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

  // "Collections" in the breadcrumb returns to the list as it was left
  // (filters, page), like the old back link.
  const handleCollectionsCrumb = (event) => {
    const savedUrl = sessionStorage.getItem('sa-studio-collections-url')
    if (!savedUrl) return
    event.preventDefault()
    navigate(savedUrl)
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

  // The catalogue couldn't be loaded, so the design may well exist: offer to
  // try again. The 404 page would tell search engines to drop a real page.
  if (!fabric && fabricsError) {
    return (
      <div role="alert" className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="font-serif text-3xl font-light text-charcoal">{t('loadErrorTitle')}</h1>
        <p className="max-w-md text-sm leading-6 text-charcoal-light">{t('loadErrorBody')}</p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
          <button type="button" onClick={reloadFabrics} className="min-h-[44px] bg-forest px-6 text-sm text-white hover:bg-forest-light">{t('tryAgain')}</button>
          <a href={whatsappLink(genericBookingMessage(language))} target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] items-center text-sm text-forest hover:underline">{t('chatWhatsApp')}</a>
        </div>
      </div>
    )
  }

  // A link to a design that doesn't exist (mistyped, or since removed) gets
  // the site's 404 page, which also tells search engines not to index it.
  if (!fabric) {
    return (
      <Suspense fallback={null}>
        <NotFound />
      </Suspense>
    )
  }

  const detailTitle = fabricTitle(fabric, language)
  const detailDescription = fabricDescription(fabric, language)

  const specEntries = Object.entries(fabric.specs || {})
    .map(([key, value]) => [key, ['Composition', 'Material'].includes(key) ? formatComposition(value, language) : cleanSpecValue(key, value)])
    .filter(([, value]) => value && value !== '—' && value !== '-')
  const description = tidyDescription(fabric.description)
  const showroom = SHOWROOMS?.[0]
  const categoryLabel = (category) => (getCategoryTranslationKey(category) ? t(getCategoryTranslationKey(category)) : category)
  const favorite = isFavorite(fabric.id)
  const favoriteLabel = tf(favorite ? 'removeFavoriteNamed' : 'addFavoriteNamed', { name: fabric.name })

  // Designs of the same collection, in catalogue order: they drive the
  // previous/next arrows and "Other designs in this collection".
  const ownCollection = fabric.collection ? collectionKey(fabric.collection) : ''
  const siblings = ownCollection
    ? fabrics.filter((f) => f.collection && collectionKey(f.collection) === ownCollection)
    : []
  const siblingIndex = siblings.findIndex((f) => f.id === fabric.id)
  const previousDesign = siblingIndex > 0 ? siblings[siblingIndex - 1] : null
  const nextDesign = siblingIndex >= 0 && siblingIndex < siblings.length - 1 ? siblings[siblingIndex + 1] : null
  const collectionHref = ownCollection ? `/collections?collection=${encodeURIComponent(ownCollection)}` : '/collections'

  const otherInCollection = siblings.filter((f) => f.id !== fabric.id).slice(0, 4)
  const related = otherInCollection.length
    ? otherInCollection
    : fabrics
      .filter((f) => f.id !== fabric.id && f.categories?.some((c) => fabric.categories?.includes(c)))
      .slice(0, 4)
  const relatedHeading = otherInCollection.length
    ? d('otherDesigns')
    : `${t('moreInCollection')} ${fabric.categories?.map(categoryLabel).join(' / ') || ''}`.trim()

  // The swatches: the fabric's own photos that aren't a colourway (its main
  // colour), then the colourways, so every view can be picked again.
  const colourImages = new Set(colors.map((color) => color.image).filter(Boolean))
  const ownViews = imageUrls.filter((image) => !colourImages.has(image))
  const swatches = [
    ...ownViews.map((image, index) => ({
      key: `view-${image}`,
      image,
      name: fabric.name,
      code: fabric.reference || '',
      active: !selectedColor && image === displayedImage,
      colour: null,
      label: ownViews.length > 1 ? df('showView', { name: fabric.name, n: index + 1 }) : df('showColour', { color: fabric.name }),
    })),
    ...colors.filter((color) => color.image).map((color) => ({
      key: `colour-${color.id}`,
      image: color.image,
      name: color.color_name,
      code: '',
      active: selectedColor?.id === color.id,
      colour: color,
      label: df('showColour', { color: color.color_name }),
    })),
  ]
  const swatchHeading = colors.length || ownViews.length < 2 ? d('allColours') : d('allViews')
  const viewName = selectedColor?.color_name || fabric.name
  const viewDetail = selectedColor ? fabric.name : (fabric.reference || '')
  const basis = quantityBasis(fabric)

  return (
    <div className="fd-page fabric-detail-page">
      <SEO title={detailTitle} description={detailDescription} image={fabric.image || undefined} product={fabric} />

      <nav className="fd-crumbs" aria-label={d('breadcrumb')}>
        <ol>
          <li>
            <Link to="/collections" onClick={handleCollectionsCrumb}>{d('collections')}</Link>
          </li>
          {fabric.collection && (
            <li>
              <Link to={collectionHref}>{fabric.collection}</Link>
            </li>
          )}
          <li aria-current="page">{fabric.name}</li>
        </ol>
      </nav>

      {/* Name, previous/next design and description. Arte's room and mood
          photos would sit around this; they are left out. */}
      <header className="fd-head">
        <div className="fd-title-row">
          <h1>{fabric.name}</h1>
          {siblings.length > 1 && (
            <nav className="fd-steps" aria-label={d('designSteps')}>
              {previousDesign ? (
                <Link to={`/collections/${previousDesign.id}`} aria-label={df('previousDesign', { name: previousDesign.name })} title={previousDesign.name}>
                  <ArrowIcon />
                </Link>
              ) : (
                <span className="is-disabled" role="img" aria-label={d('noPreviousDesign')}><ArrowIcon /></span>
              )}
              {nextDesign ? (
                <Link to={`/collections/${nextDesign.id}`} className="is-next" aria-label={df('nextDesign', { name: nextDesign.name })} title={nextDesign.name}>
                  <ArrowIcon />
                </Link>
              ) : (
                <span className="is-next is-disabled" role="img" aria-label={d('noNextDesign')}><ArrowIcon /></span>
              )}
            </nav>
          )}
        </div>
        {fabric.reference && (
          <p className="fd-ref">{t('refLabel')}: <span dir="ltr">{fabric.reference}</span></p>
        )}
        {description && <p className="fd-desc" dir="auto">{description}</p>}

        <div className="fd-actions">
          <a href={bookingHref} target="_blank" rel="noreferrer" className="fabric-booking-button fd-booking">
            <WhatsAppIcon />
            {t('bookSession')}
          </a>
          {showroom?.mapsLink && (
            <a href={showroom.mapsLink} target="_blank" rel="noreferrer" className="fabric-showroom-button fd-showroom">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
              </svg>
              <span>
                <span>{t('visitShowroomNamed')}</span>
                <small>{t('showroomHoursShort')}</small>
              </span>
            </a>
          )}
          <button
            type="button"
            onClick={() => toggleFavorite(fabric.id)}
            className={`fd-heart ${favorite ? 'is-on' : ''}`}
            aria-pressed={favorite}
            aria-label={favoriteLabel}
            title={favorite ? t('removeFavorite') : t('addFavorite')}
          >
            <HeartIcon filled={favorite} />
          </button>
          <ShareButton key={fabric.id} fabric={fabric} language={language} />
        </div>
        {colors.length > 0 && !selectedColor && (
          <p className="fd-hint">{t('chooseColourHint')}</p>
        )}
      </header>

      {/* Tall view of the chosen colour beside "All available colours" */}
      <section className="fd-colours" aria-labelledby="fd-colours-title">
        <h2 id="fd-colours-title" className="fd-colours-title">{swatchHeading}</h2>

        <figure className="fd-view">
          {displayedImage ? (
            <div
              className="fd-view-frame"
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
                // Swiping towards the reading direction's start shows the next view.
                if (Math.abs(delta) > 40) selectGalleryImage((delta < 0) !== isRtl ? 1 : -1)
                setTouchStart(null)
              }}
              onKeyDown={(event) => {
                const forward = isRtl ? 'ArrowLeft' : 'ArrowRight'
                const back = isRtl ? 'ArrowRight' : 'ArrowLeft'
                if (event.key === forward) { event.preventDefault(); selectGalleryImage(1) }
                if (event.key === back) { event.preventDefault(); selectGalleryImage(-1) }
              }}
              tabIndex={galleryImages.length > 1 ? 0 : undefined}
              role={galleryImages.length > 1 ? 'group' : undefined}
              aria-label={galleryImages.length > 1 ? df('galleryHelp', { name: viewName }) : undefined}
            >
              <picture>
                {getWebpSource(displayedImage) && <source srcSet={getWebpSource(displayedImage)} type="image/webp" />}
                <img src={displayedImage} alt={`${fabric.name}${selectedColor ? `, ${selectedColor.color_name}` : ''} ${fabric.collection || ''} textile detail`.trim()} decoding="async" fetchPriority="high" />
              </picture>
              {magnifier && (
                <div
                  aria-hidden="true"
                  className="fd-lens"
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
            <div className={`fd-view-frame ${fabric.texture || 'tex-forest'}`} />
          )}
          {displayedImage && (
            <button type="button" className="fd-view-open" onClick={() => openLightbox()} aria-label={t('viewGallery')} title={t('viewGallery')}>
              <ExpandIcon />
            </button>
          )}
          {displayedImage && <View3DButton ref={view3dButtonRef} fabric={fabric} onOpen={openViewer3d} />}
          <figcaption className="fd-view-caption">
            <strong>{viewName}</strong>
            {viewDetail && <span>{viewDetail}</span>}
          </figcaption>
          <p role="status" className={viewer3dFailed ? 'fabric-3d-page-note' : 'sr-only'}>
            {viewer3dFailed ? t('view3dError') : ''}
          </p>
        </figure>

        {swatches.length > 0 && (
          <ul className="fd-swatches">
            {swatches.map((swatch) => (
              <li key={swatch.key} className={`fd-swatch ${swatch.active ? 'is-active' : ''}`}>
                <button
                  type="button"
                  className="fd-swatch-pick"
                  onClick={() => {
                    if (swatch.colour) {
                      setActiveColor(swatch.colour)
                      setActiveImage(swatch.image)
                      setMagnifier(null)
                    } else {
                      showImage(swatch.image)
                    }
                  }}
                  aria-pressed={swatch.active}
                  aria-label={swatch.label}
                >
                  <span className="fd-swatch-media">
                    <CatalogueImage src={swatch.image} />
                  </span>
                  <span className="fd-swatch-name" aria-hidden="true">{swatch.name}</span>
                  {swatch.code && <span className="fd-swatch-code" aria-hidden="true" dir="ltr">{swatch.code}</span>}
                </button>
                {swatch.active && (
                  <div className="fd-swatch-tools">
                    <button
                      type="button"
                      onClick={() => toggleFavorite(fabric.id)}
                      className={favorite ? 'is-on' : ''}
                      aria-pressed={favorite}
                      aria-label={favoriteLabel}
                      title={favorite ? t('removeFavorite') : t('addFavorite')}
                    >
                      <HeartIcon filled={favorite} />
                    </button>
                    <a
                      href={bookingHref}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={swatch.colour ? df('bookColour', { color: swatch.name }) : df('bookFabric', { name: fabric.name })}
                      title={t('bookSession')}
                    >
                      <WhatsAppIcon />
                    </a>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Specifications: the same rows as before (empty values hidden,
          composition in words, usage with its icons), in Arte's grey band. */}
      {(specEntries.length > 0 || fabric.categories?.length > 0) && (
        <section className="fd-specs" aria-labelledby="fd-specs-title">
          <h2 id="fd-specs-title" className="fd-specs-tab">{d('specifications')}</h2>
          <dl className="fd-spec-table">
            {specEntries.map(([key, value]) => (
              <div key={key} className="fd-spec-row">
                <dt>{getSpecTranslationKey(key) ? t(getSpecTranslationKey(key)) : key}</dt>
                <dd dir="auto">{value}</dd>
              </div>
            ))}
            {fabric.categories?.length > 0 && (
              <div className="fd-spec-row">
                <dt>{t('usage')}</dt>
                <dd>
                  <ul className="fd-usage">
                    {fabric.categories.map((cat) => (
                      <li key={cat}>
                        <UsageIcon category={cat} />
                        {categoryLabel(cat)}
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
            )}
          </dl>
        </section>
      )}

      {/* Hidden when the specs don't give a usable width. The typed size stays while browsing designs. */}
      {basis && <QuantityCalculator key={basis.use} fabric={fabric} colorName={selectedColor?.color_name} basis={basis} language={language} />}

      {related.length > 0 && (
        <section className="fd-more" aria-labelledby="fd-more-title">
          <h2 id="fd-more-title">{relatedHeading}</h2>
          <div className="fd-more-grid">
            {related.map((f) => (
              <DesignCard
                key={f.id}
                fabric={f}
                detail={f.collection ? df('collectionNamed', { name: f.collection }) : f.categories?.map(categoryLabel).join(' / ')}
              />
            ))}
          </div>
        </section>
      )}

      {/* Phones: favourite + booking stay in reach, just above the bottom nav. */}
      <div className="fabric-action-bar md:hidden">
        <button
          type="button"
          onClick={() => toggleFavorite(fabric.id)}
          className={`fabric-action-bar-heart ${favorite ? 'is-favorite' : ''}`}
          aria-pressed={favorite}
          aria-label={favoriteLabel}
        >
          <HeartIcon filled={favorite} />
        </button>
        <a href={bookingHref} target="_blank" rel="noreferrer" className="fabric-action-bar-booking">
          <WhatsAppIcon />
          {t('bookSession')}
        </a>
      </div>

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
