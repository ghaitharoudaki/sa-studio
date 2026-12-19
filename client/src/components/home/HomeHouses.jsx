import { Link } from 'react-router-dom'
import { PARTNER_BRANDS } from '../../data/fabrics'
import { useSite } from '../../context/SiteContext'
import { ArrowIcon } from './Icons'
import { BODY, CONTAINER, EYEBROW, H2, ISOLATE, SECTION_Y, TEXT_LINK } from './ui'

// Type only, no logos. PARTNER_BRANDS is a selection, so the page never says how many.
export default function HomeHouses() {
  const { t } = useSite()

  return (
    <section aria-labelledby="home-houses-title" className={`${SECTION_Y} border-t border-[var(--border)]`}>
      <div className={`${CONTAINER} grid gap-10 lg:grid-cols-12 lg:gap-6`}>
        <div className="lg:col-span-4">
          <p className={EYEBROW}>{t('homeHousesEyebrow')}</p>
          <h2 id="home-houses-title" className={`${H2} mt-4 max-w-md`}>{t('homeHousesTitle')}</h2>
          <p className={`${BODY} mt-5 max-w-sm`}>{t('homeHousesBody')}</p>
        </div>

        <div className="lg:col-span-8">
          <ul role="list" className="grid grid-cols-2 gap-x-6 gap-y-3 font-serif text-xl text-[var(--text-primary)] lg:flex lg:flex-wrap lg:items-baseline lg:gap-0 lg:text-4xl lg:font-light lg:leading-snug">
            {PARTNER_BRANDS.map((house, index) => (
              <li key={house}>
                <span dir="ltr" style={ISOLATE}>{house}</span>
                {index < PARTNER_BRANDS.length - 1 && (
                  <span aria-hidden="true" className="hidden px-3 text-[var(--text-secondary)] lg:inline">·</span>
                )}
              </li>
            ))}
          </ul>
          <p className={`${BODY} mt-6`}>{t('homeHousesMore')}</p>
          <Link to="/about" className={`${TEXT_LINK} mt-4`}>
            {t('homeHousesStory')}
            <ArrowIcon />
          </Link>
        </div>
      </div>
    </section>
  )
}
