import { DESIGNER_POINTS } from '../../data/homeContent'
import { useSite } from '../../context/SiteContext'
import { whatsappLink } from '../../lib/whatsapp'
import { WhatsAppIcon } from './Icons'
import { BODY, CONTAINER, EYEBROW, H2, PRIMARY_PILL, SECTION_Y } from './ui'

export default function HomeDesigners() {
  const { t } = useSite()
  const points = DESIGNER_POINTS.slice(0, 3)

  return (
    <section aria-labelledby="home-trade-title" className="bg-[var(--surface-muted)]">
      <div className={`${CONTAINER} ${SECTION_Y}`}>
        <p className={EYEBROW}>{t('homeTradeEyebrow')}</p>
        <h2 id="home-trade-title" className={`${H2} mt-4 max-w-2xl`}>{t('homeTradeTitle')}</h2>

        {points.length > 0 && (
          <ul role="list" className="mt-10 grid gap-6 lg:mt-14 lg:grid-cols-3">
            {points.map((point) => (
              <li key={point.titleKey} className="border-t border-[var(--border-strong)] pt-5">
                <h3 className="font-serif text-lg text-[var(--text-primary)]">{t(point.titleKey)}</h3>
                <p className={`${BODY} mt-2 max-w-sm`}>{t(point.bodyKey)}</p>
              </li>
            ))}
          </ul>
        )}

        <a
          href={whatsappLink(t('homeTradeMessage'))}
          target="_blank"
          rel="noreferrer"
          className={`${PRIMARY_PILL} mt-10 w-full sm:w-auto lg:mt-12`}
        >
          <WhatsAppIcon className="h-5 w-5" />
          {t('homeTradeCta')}
        </a>
      </div>
    </section>
  )
}
