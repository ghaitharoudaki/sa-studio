import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSite } from '../../context/SiteContext'
import { formatCount } from '../../lib/i18nHelpers'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { ArrowIcon } from './Icons'
import { CONTAINER, EYEBROW, H2, SECTION_Y } from './ui'

// Same values as CategoryPicker.jsx; Collections reads them from ?category=.
const USES = [
  { value: 'Upholstery', labelKey: 'upholstery' },
  { value: 'Curtains', labelKey: 'curtains' },
  { value: 'Wallpaper', labelKey: 'wallpaper' },
  { value: 'Outdoor Upholstery', labelKey: 'outdoorUpholstery' },
  { value: 'Borders', labelKey: 'borders' },
]

// The image preview follows the mouse on large screens only: never on touch,
// and not at all when the visitor asked for reduced motion.
const PREVIEW_QUERY = '(hover: hover) and (pointer: fine) and (min-width: 1024px) and (prefers-reduced-motion: no-preference)'
const PREVIEW_WIDTH = 240
const PREVIEW_HEIGHT = 300
const PREVIEW_GAP = 32
const VIEWPORT_MARGIN = 16

export default function HomeShopByUse() {
  const { t, language, fabrics, isLoadingFabrics, fabricsError } = useSite()
  const canPreview = useMediaQuery(PREVIEW_QUERY)
  const [previewValue, setPreviewValue] = useState(null)
  const previewRef = useRef(null)

  // Count each fabric once per use, and keep the first catalogue image for the preview.
  const byUse = useMemo(() => {
    const result = new Map(USES.map(({ value }) => [value, { count: 0, image: '' }]))
    for (const fabric of fabrics) {
      for (const category of new Set(fabric.categories || [])) {
        const entry = result.get(category)
        if (!entry) continue
        entry.count += 1
        if (!entry.image && fabric.image) entry.image = fabric.image
      }
    }
    return result
  }, [fabrics])

  const countForms = {
    zero: t('designsZero'), one: t('designsOne'), two: t('designsTwo'),
    few: t('designsFew'), many: t('designsMany'), other: t('designsOther'),
  }
  const showCounts = !isLoadingFabrics && !fabricsError
  // After a successful load, a use with no designs is hidden.
  const rows = USES.filter(({ value }) => !showCounts || byUse.get(value).count > 0)
  const previewImage = previewValue ? byUse.get(previewValue)?.image : ''

  const placePreview = (event) => {
    const element = previewRef.current
    if (!element) return
    const rtl = document.documentElement.dir === 'rtl'
    const after = event.clientX + PREVIEW_GAP
    const before = event.clientX - PREVIEW_GAP - PREVIEW_WIDTH
    let x = rtl ? before : after
    if (x + PREVIEW_WIDTH > window.innerWidth - VIEWPORT_MARGIN) x = before
    if (x < VIEWPORT_MARGIN) x = after
    const y = Math.min(
      Math.max(event.clientY - PREVIEW_HEIGHT / 2, VIEWPORT_MARGIN),
      window.innerHeight - PREVIEW_HEIGHT - VIEWPORT_MARGIN,
    )
    element.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`
  }

  const previewHandlers = (value) => (canPreview ? {
    onPointerEnter: (event) => {
      if (event.pointerType !== 'mouse') return
      placePreview(event)
      setPreviewValue(value)
    },
    onPointerMove: (event) => { if (event.pointerType === 'mouse') placePreview(event) },
  } : {})

  return (
    <section aria-labelledby="home-shop-title" className={SECTION_Y}>
      <div className={`${CONTAINER} grid gap-8 lg:grid-cols-12 lg:gap-6`}>
        <div className="lg:col-span-4">
          <p className={EYEBROW}>{t('homeShopEyebrow')}</p>
          <h2 id="home-shop-title" className={`${H2} mt-4 max-w-md`}>{t('homeShopTitle')}</h2>
        </div>

        <ul
          role="list"
          className="border-t border-[var(--border-strong)] lg:col-span-8"
          onPointerLeave={canPreview ? () => setPreviewValue(null) : undefined}
        >
          {rows.map(({ value, labelKey }) => {
            const count = byUse.get(value).count
            return (
              <li key={value}>
                <Link
                  to={`/collections?category=${encodeURIComponent(value)}`}
                  className="group flex min-h-[72px] items-baseline justify-between gap-4 border-b border-[var(--border-strong)] py-4 lg:min-h-[112px] lg:py-6"
                  {...previewHandlers(value)}
                >
                  <span className="block font-serif text-4xl font-light leading-none text-[var(--text-primary)] transition duration-300 group-hover:text-[var(--green-text)] group-focus-visible:text-[var(--green-text)] motion-safe:group-hover:translate-x-2 motion-safe:rtl:group-hover:-translate-x-2 lg:text-7xl">
                    {t(labelKey)}
                  </span>
                  <span className="flex shrink-0 items-center gap-3 text-sm tabular-nums text-[var(--text-secondary)]">
                    {isLoadingFabrics && <span className="skeleton block h-3 w-16" aria-hidden="true" />}
                    {showCounts && (
                      <span>
                        <span className="sr-only">{language === 'ar' ? '، ' : ', '}</span>
                        {formatCount(count, countForms, language)}
                      </span>
                    )}
                    <ArrowIcon className="h-5 w-5 transition-colors group-hover:text-[var(--green-text)]" />
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      </div>

      {canPreview && (
        <div
          ref={previewRef}
          aria-hidden="true"
          className={`pointer-events-none fixed top-0 z-40 overflow-hidden bg-[var(--surface-muted)] shadow-xl transition-opacity duration-200 ${previewImage ? 'opacity-100' : 'opacity-0'}`}
          // Placed from the viewport's left edge because pointer coordinates (clientX) are physical.
          style={{ width: PREVIEW_WIDTH, height: PREVIEW_HEIGHT, left: 0 }}
        >
          {previewImage && (
            <img src={previewImage} alt="" width={PREVIEW_WIDTH} height={PREVIEW_HEIGHT} decoding="async" className="h-full w-full object-cover" />
          )}
        </div>
      )}
    </section>
  )
}
