import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { getWebpSource } from '../../data/fabrics'
import { useSite } from '../../context/SiteContext'
import { pickFeatured } from '../../lib/homePicks'
import SwipeRail from './SwipeRail'
import { BLOCK_BODY, BLOCK_H2, BLOCK_TEXT, BLOCK_Y, CONTAINER, EYEBROW, RAIL_CARD } from './ui'

const SHOWN = 3

function FeaturedCard({ fabric }) {
  const { t } = useSite()
  const webp = getWebpSource(fabric.image)
  const alt = fabric.collection ? `${fabric.name}, ${fabric.collection}` : fabric.name

  return (
    <li className={RAIL_CARD}>
      <Link to={`/collections/${fabric.id}`} className="group block">
        <div className="aspect-[2/3] overflow-hidden bg-[var(--surface-muted)]">
          {fabric.image ? (
            <picture>
              {webp && <source srcSet={webp} type="image/webp" />}
              <img
                src={fabric.image}
                alt={alt}
                width="640"
                height="960"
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
        <div className="mt-3 text-center md:mt-4">
          {fabric.collection && <p className={EYEBROW}>{fabric.collection}</p>}
          <h3 className="mt-1 font-serif text-[15px] font-semibold text-[var(--text-primary)] md:text-lg md:font-normal">{fabric.name}</h3>
          <span className="mt-1 inline-block text-[13px] md:text-sm text-[var(--text-secondary)] underline decoration-1 underline-offset-4 group-hover:text-[var(--text-primary)]">
            {t('exploreFabric')}
          </span>
        </div>
      </Link>
    </li>
  )
}

// Block 1 (Arte's launch intro + three tall images).
export default function HomeMaterialLab() {
  const { t, fabrics, isLoadingFabrics, fabricsError } = useSite()
  const items = useMemo(() => pickFeatured(fabrics), [fabrics])
  const showRow = isLoadingFabrics || (!fabricsError && items.length > 0)

  return (
    <section aria-labelledby="home-material-title" className={BLOCK_Y}>
      <div className={CONTAINER}>
        <div className={BLOCK_TEXT}>
          <p className={EYEBROW}>{t('materialLab')}</p>
          <h2 id="home-material-title" className={BLOCK_H2}>{t('materialTitle')}</h2>
          <p className={BLOCK_BODY}>{t('materialDescription')}</p>
        </div>

        {showRow && (
          <SwipeRail className="mt-8 md:mt-12 lg:mt-14" busy={isLoadingFabrics}>
            {isLoadingFabrics
              ? Array.from({ length: SHOWN }, (_, index) => (
                <li key={index} className={RAIL_CARD} aria-hidden="true">
                  <div className="skeleton aspect-[2/3] w-full" />
                  <div className="skeleton mx-auto mt-4 h-5 w-1/2" />
                </li>
              ))
              : items.map((fabric) => <FeaturedCard key={fabric.id} fabric={fabric} />)}
          </SwipeRail>
        )}
      </div>
    </section>
  )
}
