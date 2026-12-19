import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { getWebpSource } from '../../data/fabrics'
import { useSite } from '../../context/SiteContext'
import { getCategoryTranslationKey } from '../../lib/i18nHelpers'
import { ArrowIcon } from './Icons'
import { CONTAINER, EYEBROW, H2, H3, SECONDARY_PILL, SECTION_Y, TEXT_LINK } from './ui'

const SHOWN = 8
const MINIMUM = 4
const DIMENSION_SPECS = ['width', 'height']

// Phone: a swipe rail that starts at the start edge (right in Arabic). Desktop: a 4-column grid.
const RAIL = '-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 scroll-px-5 sm:-mx-8 sm:px-8 sm:scroll-px-8 lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-6 lg:overflow-visible lg:px-0 lg:pb-0'
const CARD = 'w-[64%] shrink-0 snap-start sm:w-[40%] lg:w-auto'

const firstDimension = (specs = {}) => {
  for (const name of DIMENSION_SPECS) {
    const entry = Object.entries(specs).find(([key]) => key.trim().toLowerCase() === name)
    const value = String(entry?.[1] ?? '').trim()
    if (value && value !== '—' && value !== '-') return value
  }
  return ''
}

function ArrivalSkeleton({ desktopOnly }) {
  return (
    <li className={`${CARD} ${desktopOnly ? 'hidden lg:block' : ''}`} aria-hidden="true">
      <div className="skeleton aspect-square w-full" />
      <div className="skeleton mt-4 h-3 w-1/3" />
      <div className="skeleton mt-3 h-5 w-2/3" />
      <div className="skeleton mt-3 h-3 w-1/2" />
    </li>
  )
}

export default function HomeNewArrivals() {
  const { t, fabrics, isLoadingFabrics, fabricsError, reloadFabrics } = useSite()

  const items = useMemo(
    () => [...fabrics]
      .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
      .slice(0, SHOWN),
    [fabrics],
  )

  // Too few designs to fill a row: leave the section out rather than show gaps.
  if (!isLoadingFabrics && !fabricsError && items.length < MINIMUM) return null

  const categoryLabel = (fabric) => {
    const category = fabric.categories?.[0]
    if (!category) return ''
    const key = getCategoryTranslationKey(category)
    return key ? t(key) : category
  }

  return (
    <section aria-labelledby="home-new-title" className={`${SECTION_Y} border-t border-[var(--border)]`}>
      <div className={CONTAINER}>
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div>
            <p className={EYEBROW}>{t('homeNewEyebrow')}</p>
            <h2 id="home-new-title" className={`${H2} mt-4`}>{t('homeNewTitle')}</h2>
          </div>
          {!fabricsError && (
            <Link to="/collections?sort=newest" className={TEXT_LINK}>
              {t('homeNewAll')}
              <ArrowIcon />
            </Link>
          )}
        </div>

        {fabricsError ? (
          <div className="mt-10 flex flex-col items-start gap-4 border-t border-[var(--border)] pt-8 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[15px] leading-7 text-[var(--text-primary)] lg:text-base">{t('homeNewError')}</p>
            <button type="button" onClick={reloadFabrics} className={SECONDARY_PILL}>{t('tryAgain')}</button>
          </div>
        ) : (
          <ul role="list" className={`${RAIL} mt-10`} aria-busy={isLoadingFabrics || undefined}>
            {isLoadingFabrics
              ? Array.from({ length: SHOWN }, (_, index) => <ArrivalSkeleton key={index} desktopOnly={index >= MINIMUM} />)
              : items.map((fabric) => {
                const label = categoryLabel(fabric)
                const meta = [label, firstDimension(fabric.specs)].filter(Boolean).join(' · ')
                const webp = getWebpSource(fabric.image)
                return (
                  <li key={fabric.id} className={CARD}>
                    <Link to={`/collections/${fabric.id}`} className="group block">
                      <div className="aspect-square overflow-hidden bg-[var(--surface-muted)]">
                        {fabric.image ? (
                          <picture>
                            {webp && <source srcSet={webp} type="image/webp" />}
                            <img
                              src={fabric.image}
                              alt={label ? `${fabric.name}, ${label}` : fabric.name}
                              width="600"
                              height="600"
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-cover transition-transform duration-700 motion-safe:group-hover:scale-[1.03]"
                            />
                          </picture>
                        ) : (
                          <div className={`flex h-full w-full items-center justify-center p-6 text-center ${fabric.texture}`}>
                            <span className="font-serif text-2xl text-[var(--text-primary)]">{fabric.name}</span>
                          </div>
                        )}
                      </div>
                      <div className="pt-4">
                        {fabric.collection && <p className={EYEBROW}>{fabric.collection}</p>}
                        <h3 className={`${H3} mt-1 transition-colors group-hover:text-[var(--green-text)]`}>{fabric.name}</h3>
                        {meta && <p className="mt-1 text-sm leading-6 text-[var(--text-secondary)]">{meta}</p>}
                      </div>
                    </Link>
                  </li>
                )
              })}
          </ul>
        )}
      </div>
    </section>
  )
}
