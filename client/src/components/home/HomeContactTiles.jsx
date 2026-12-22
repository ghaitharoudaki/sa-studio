import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { INSTAGRAM_LINK, getWebpSource } from '../../data/fabrics'
import { useSite } from '../../context/SiteContext'
import { pickTileImages } from '../../lib/homePicks'
import { whatsappLink } from '../../lib/whatsapp'
import SwipeRail from './SwipeRail'
import { BLOCK_H2, BLOCK_TEXT, BLOCK_Y, CONTAINER, EYEBROW, RAIL_CARD } from './ui'

// Used when the catalogue has fewer than three other pictures, or can't load.
const FALLBACK_IMAGES = ['/images/hero/hero-curtain.jpg', '/images/hero/hero-border.jpg', '/images/hero/hero-outdoor.jpg']

const TILE = 'group relative block aspect-[3/4] overflow-hidden bg-[var(--surface-muted)]'

function Tile({ image, label, loading }) {
  const webp = image ? getWebpSource(image) : ''
  return (
    <>
      {loading ? (
        <span className="skeleton absolute inset-0" aria-hidden="true" />
      ) : (
        <picture>
          {webp && <source srcSet={webp} type="image/webp" />}
          {/* Decorative: the label says where the tile goes. */}
          <img
            src={image}
            alt=""
            width="600"
            height="800"
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-500 motion-safe:group-hover:scale-[1.03]"
          />
        </picture>
      )}
      <span className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/65 to-transparent" aria-hidden="true" />
      <span className="absolute bottom-3 end-3 start-3 text-[15px] font-medium leading-snug text-white md:bottom-4 md:end-4 md:start-4 md:text-lg">{label}</span>
    </>
  )
}

// Block 6 (Arte's three labelled tiles).
export default function HomeContactTiles() {
  const { t, fabrics, isLoadingFabrics } = useSite()
  const images = useMemo(() => {
    const picked = pickTileImages(fabrics)
    return FALLBACK_IMAGES.map((fallback, index) => picked[index] || fallback)
  }, [fabrics])

  const tiles = [
    { key: 'whatsapp', label: t('chatWhatsApp'), href: whatsappLink(t('contactGenericMessage')), external: true },
    { key: 'showrooms', label: t('tileShowrooms'), to: '/contact' },
    { key: 'instagram', label: t('tileInstagram'), href: INSTAGRAM_LINK, external: true },
  ]

  return (
    <section aria-labelledby="home-contact-title" className={`${BLOCK_Y} bg-[var(--surface-muted)]`}>
      <div className={CONTAINER}>
        <div className={BLOCK_TEXT}>
          <p className={EYEBROW}>{t('getInTouch')}</p>
          <h2 id="home-contact-title" className={BLOCK_H2}>{t('speakTeam')}</h2>
        </div>

        <SwipeRail className="mt-8 md:mt-12">
          {tiles.map((tile, index) => {
            const content = <Tile image={images[index]} label={tile.label} loading={isLoadingFabrics} />
            return (
              <li key={tile.key} className={RAIL_CARD}>
                {tile.to ? (
                  <Link to={tile.to} className={TILE}>{content}</Link>
                ) : (
                  <a href={tile.href} target="_blank" rel="noreferrer" className={TILE}>{content}</a>
                )}
              </li>
            )
          })}
        </SwipeRail>
      </div>
    </section>
  )
}
