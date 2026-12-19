import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { PARTNER_BRANDS } from '../../data/fabrics'
import { useSite } from '../../context/SiteContext'
import { ArrowIcon } from './Icons'
import { BLOCK_BODY, BLOCK_H2, BLOCK_TEXT, BLOCK_Y, CONTAINER, EYEBROW, UNDERLINE_LINK } from './ui'

// Block 3 (Arte's large image + "Projects" text).
// PARTNER_BRANDS is a selection, so the copy always ends "and many more" and never counts them.
export default function HomeHouses() {
  const { t, language } = useSite()
  const [before, after = ''] = t('housesBody').split('{names}')
  const comma = language === 'ar' ? '، ' : ', '

  return (
    <section aria-labelledby="home-houses-title" className={BLOCK_Y}>
      <div className={CONTAINER}>
        <picture>
          <source srcSet="/images/about/about-showroom-1.webp" type="image/webp" />
          <img
            src="/images/about/about-showroom-1.jpg"
            alt={t('housesImageAlt')}
            width="1280"
            height="960"
            loading="lazy"
            decoding="async"
            className="mx-auto aspect-[4/3] w-full max-w-[960px] object-cover"
          />
        </picture>

        <div className={`${BLOCK_TEXT} mt-10`}>
          <p className={EYEBROW}>{t('partnerHouses')}</p>
          <h2 id="home-houses-title" className={BLOCK_H2}>{t('housesTitle')}</h2>
          <p className={BLOCK_BODY}>
            {before}
            {PARTNER_BRANDS.map((house, index) => (
              <Fragment key={house}>
                {index > 0 && comma}
                <strong className="font-medium text-[var(--text-primary)]"><bdi dir="ltr">{house}</bdi></strong>
              </Fragment>
            ))}
            {after}
          </p>
          <Link to="/collections" className={UNDERLINE_LINK}>
            {t('exploreCollections')}
            <ArrowIcon />
          </Link>
        </div>
      </div>
    </section>
  )
}
