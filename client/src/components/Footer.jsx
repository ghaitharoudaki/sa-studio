import { Link, useLocation } from 'react-router-dom'
import darkLogo from '../assets/logo-dark.png'
import { useSite } from '../context/SiteContext'
import { INSTAGRAM_LINK, SHOWROOMS } from '../data/fabrics'
import { genericBookingMessage, whatsappLink } from '../lib/booking'

const LINKS = [
  ['/', 'home'],
  ['/collections', 'collections'],
  ['/design-your-room', 'designRoom'],
  ['/about', 'about'],
  ['/contact', 'contactUs'],
  ['/privacy', 'privacy'],
]

// Site footer, over the showroom photo under a deep burgundy tint: where the
// showrooms are, one booking button, then the page links and the small print.
// All text is solid or near-solid white, so it stays readable over the photo.
export default function Footer() {
  const { t, language, bookingMessage } = useSite()
  // The contact page has just shown both showrooms in full.
  const showShowrooms = !/\/contact\/?$/.test(useLocation().pathname)
  return (
    <footer className="site-footer relative overflow-hidden text-white">
      <picture className="absolute inset-0 block h-full w-full">
        {/* A small, softened copy: the footer tint covers 90% of it anyway. */}
        <source srcSet="/images/about/about-showroom-footer.webp" type="image/webp" />
        <img src="/images/about/about-showroom-footer.jpg" alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
      </picture>
      <div aria-hidden="true" className="site-footer-tint absolute inset-0" />

      <div className="relative z-10 mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-14">
        {showShowrooms && (
          <div className="grid gap-6 border-b border-white/20 py-8 md:py-10 lg:grid-cols-[1fr_auto] lg:items-end lg:gap-14">
            <div>
              <h2 className="font-serif text-xl leading-tight md:text-2xl md:leading-tight">{t('damascusShowroomHeading')}</h2>
              <ul role="list" className="mt-4 grid gap-4 sm:grid-cols-[auto_auto] sm:justify-start sm:gap-12 lg:gap-20">
                {SHOWROOMS.map((showroom) => (
                  <li key={showroom.id} className="flex items-start justify-between gap-4 text-sm leading-6 text-white/90 sm:block">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-white">{t(showroom.nameKey)}</h3>
                      <address className="text-pretty not-italic">{t(showroom.addressKey)}</address>
                      <p>{showroom.openingSoon ? t('openingSoon') : t('showroomHours')}</p>
                    </div>
                    <a
                      href={showroom.mapsLink}
                      target="_blank"
                      rel="noreferrer"
                      className="-mt-2.5 inline-flex min-h-[44px] shrink-0 items-center font-semibold text-white underline decoration-white/50 underline-offset-4 transition-colors duration-200 hover:decoration-white sm:mt-0"
                    >
                      {t('footerMap')}
                      <span className="sr-only">: {t(showroom.nameKey)}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <a
              href={whatsappLink(bookingMessage || genericBookingMessage(language))}
              target="_blank"
              rel="noreferrer"
              className="footer-message inline-flex min-h-[48px] w-full items-center justify-center px-7 text-[15px] font-semibold transition-colors duration-200 sm:w-auto sm:justify-self-start lg:mb-3"
            >
              {t('bookSession')}
            </a>
          </div>
        )}

        <div className="flex flex-col gap-2 py-5 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
          <nav aria-label={t('footerLinks')} className="flex flex-wrap items-center gap-x-6 lg:order-last lg:justify-end">
            {LINKS.map(([to, key]) => (
              <Link key={to} to={to} className="inline-flex min-h-[44px] items-center text-sm text-white/90 transition-colors hover:text-white hover:underline hover:underline-offset-4">
                {t(key)}
              </Link>
            ))}
            <a
              href={INSTAGRAM_LINK}
              target="_blank"
              rel="noreferrer"
              aria-label={t('instagramLabel')}
              title="Instagram"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-white/90 transition-colors hover:text-white"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
              </svg>
            </a>
          </nav>

          <div className="flex flex-wrap items-center gap-x-5 text-[13px] text-white/90">
            <img src={darkLogo} alt="SA Studio" className="hidden h-14 w-auto object-contain lg:block" />
            <p>© {new Date().getFullYear()} SA Studio. {t('footerRights')}</p>
            <p className="flex items-center gap-2">
              {t('poweredBy')}
              <a href="https://crewlytech.com" target="_blank" rel="noreferrer" aria-label="Crewly" className="inline-flex min-h-[44px] items-center transition-opacity hover:opacity-80">
                <img src="/images/footer/crewly-icon.png" alt="Crewly" className="h-4 w-auto object-contain" />
              </a>
            </p>
          </div>
        </div>
      </div>
    </footer>
  )
}
