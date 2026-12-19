import { SHOWROOMS } from '../../data/fabrics'
import { useSite } from '../../context/SiteContext'
import { whatsappLink } from '../../lib/whatsapp'
import ShowroomStatus from '../ShowroomStatus'
import { CONTAINER, EYEBROW, PILL, SECTION_Y } from './ui'

// Full-width green band. All text is solid: translucent white on green fails contrast.
// Colours (and the dark-theme switch to pure white) live in .home-visit in index.css.
export default function HomeVisit() {
  const { t } = useSite()
  const showroom = SHOWROOMS.find((item) => !item.openingSoon) || SHOWROOMS[0]

  return (
    <section aria-labelledby="home-visit-title" className="home-visit">
      <div className={`${CONTAINER} ${SECTION_Y}`}>
        <div className="grid gap-10 lg:grid-cols-2 lg:items-end">
          <div>
            <p className={`${EYEBROW} !text-current`}>{t('homeVisitEyebrow')}</p>
            <h2 id="home-visit-title" className="mt-4 font-serif text-4xl font-light leading-tight lg:text-6xl">
              {t('homeVisitTitle')}
            </h2>
            <address className="mt-6 text-[15px] not-italic leading-7 lg:text-base">{t(showroom.addressKey)}</address>
            <p className="text-[15px] leading-7 lg:text-base">{t('showroomHours')}</p>
            <ShowroomStatus className="mt-1 text-[15px] font-medium leading-7 lg:text-base" />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap lg:justify-end">
            <a href={showroom.mapsLink} target="_blank" rel="noreferrer" className={`${PILL} home-visit-directions w-full sm:w-auto`}>
              {t('getDirections')}
            </a>
            <a
              href={whatsappLink(t('bookVisitMessage'))}
              target="_blank"
              rel="noreferrer"
              className={`${PILL} home-visit-outline w-full border border-current sm:w-auto`}
            >
              {t('bookVisit')}
            </a>
          </div>
        </div>

        <p className="mt-10 text-sm">{t('somariahSoon')}</p>
      </div>
    </section>
  )
}
