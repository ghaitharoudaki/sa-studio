import { Link, useLocation } from 'react-router-dom'
import darkLogo from '../assets/logo-dark.png'
import { useSite } from '../context/SiteContext'
import { INSTAGRAM_LINK, SHOWROOMS } from '../data/fabrics'
import { genericBookingMessage, whatsappLink } from '../lib/booking'

const ISOLATE = { unicodeBidi: 'isolate' }

// Site footer: the showroom photo with a burgundy tint, both showrooms, then the
// copyright and page links. All text is solid or near-solid white so it stays
// readable over the brightest part of the photo (white at 85% is 5:1 or more).
// Phones get a short, start-aligned list (one row per showroom, a small Map link);
// from md up it is the centred showroom poster with outlined map buttons.
export default function Footer() {
  const { t, language, bookingMessage } = useSite()
  // The contact page has just shown both showrooms in full.
  const showShowrooms = !/\/contact\/?$/.test(useLocation().pathname)
  return (
    <footer className="site-footer relative overflow-hidden text-white">
      <picture className="absolute inset-0 block h-full w-full">
        <source srcSet="/images/about/about-showroom.webp" type="image/webp" />
        <img
          src="/images/about/about-showroom.jpg"
          alt=""
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
        />
      </picture>
      {/* A heavier tint on phones keeps the busy fabric pattern behind small text calm */}
      <div aria-hidden="true" className="absolute inset-0 opacity-[0.84] md:opacity-[0.72]" style={{ background: 'var(--burgundy)' }} />
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{ background: 'radial-gradient(circle at center, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.5) 100%)' }}
      />

      {showShowrooms && <div className="relative z-10 px-4 py-10 sm:px-8 md:flex md:min-h-[560px] md:items-center md:justify-center md:px-10 md:py-16 md:text-center lg:min-h-[640px] lg:px-14">
        <div className="mx-auto max-w-xl md:flex md:max-w-3xl md:flex-col md:items-center">
          <p className="hidden text-xs font-semibold uppercase tracking-[0.28em] md:block">{t('visitOurShowroom')}</p>

          <h2
            className="text-[1.375rem] leading-tight md:mt-6 md:text-6xl md:leading-none"
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 700,
              letterSpacing: '-0.03em',
              textShadow: '0 2px 18px rgba(0,0,0,0.35)',
            }}
          >
            {t('damascusShowroomHeading')}
          </h2>

          <ul
            role="list"
            className="mt-5 divide-y divide-white/20 border-y border-white/20 md:mt-10 md:flex md:w-full md:flex-col md:items-center md:gap-8 md:divide-y-0 md:border-0"
          >
            {SHOWROOMS.map((showroom) => (
              <li
                key={showroom.id}
                className="flex items-center justify-between gap-4 py-3 md:flex-col md:justify-start md:gap-0 md:py-0"
              >
                <div className="min-w-0">
                  <h3 className="text-[15px] font-bold leading-6 md:text-lg">{t(showroom.nameKey)}</h3>
                  <address className="text-pretty text-sm not-italic leading-6 text-white/90 md:mt-2 md:text-base md:font-medium md:text-white/95">
                    {t(showroom.addressKey)}
                  </address>
                  {showroom.openingSoon ? (
                    <p className="text-sm font-semibold leading-6 md:mt-2">{t('openingSoon')}</p>
                  ) : (
                    <p className="text-sm leading-6 text-white/90 md:mt-2">
                      {t('showroomHours')}
                      {/* The booking button below reaches the same number on phones */}
                      <span className="hidden md:inline"> · <span dir="ltr" style={ISOLATE}>{showroom.whatsapp}</span></span>
                    </p>
                  )}
                </div>
                <a
                  href={showroom.mapsLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 text-sm font-semibold underline decoration-white/60 underline-offset-4 transition-colors duration-200 hover:decoration-white md:mt-3 md:rounded-full md:border-2 md:border-white/70 md:px-5 md:text-xs md:uppercase md:tracking-[0.18em] md:no-underline md:hover:border-white md:hover:bg-white/10"
                >
                  <span className="md:hidden">{t('footerMap')}</span>
                  <span className="hidden md:inline">{t('viewGoogleMaps')}</span>
                  <span className="sr-only">: {t(showroom.nameKey)}</span>
                </a>
              </li>
            ))}
          </ul>

          <a
            href={whatsappLink(bookingMessage || genericBookingMessage(language))}
            target="_blank"
            rel="noreferrer"
            className="footer-message mt-6 flex min-h-[44px] w-full items-center justify-center rounded-full px-6 text-xs font-bold uppercase tracking-[0.18em] transition-transform duration-200 motion-safe:hover:-translate-y-0.5 md:mt-10 md:inline-flex md:min-h-[48px] md:w-auto md:max-w-xs"
          >
            {t('bookSession')}
          </a>
        </div>
      </div>}

      <div className="relative z-10 border-t border-white/20 px-4 py-5 sm:px-8 md:py-12 lg:px-20">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-10">
          <div className="flex flex-col md:items-start md:gap-4">
            <img src={darkLogo} alt="SA Studio" className="hidden h-12 w-auto object-contain md:block" />
            <div className="flex flex-wrap items-center gap-x-4 md:flex-col md:items-start md:gap-1">
              <p className="text-xs tracking-[0.08em] text-white/90 md:text-sm md:tracking-[0.12em]">
                © {new Date().getFullYear()} SA Studio. {t('footerRights')}
              </p>
              <div className="flex items-center gap-2 text-xs tracking-[0.08em] text-white/90 md:text-sm md:tracking-[0.12em]">
                <span>Powered by</span>
                <a
                  href="https://crewlytech.com"
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Crewly"
                  className="inline-flex min-h-[44px] items-center transition-opacity hover:opacity-80"
                >
                  <img src="/images/footer/crewly-icon.png" alt="Crewly" className="h-4 w-auto object-contain md:h-5" />
                </a>
              </div>
            </div>
          </div>

          {/* Links first on phones, beside the copyright from md up */}
          <div className="order-first flex flex-wrap items-center gap-x-5 md:order-none md:justify-end md:gap-x-8 md:gap-y-4">
            {[
              { to: '/',            label: t('home') },
              { to: '/collections', label: t('collections') },
              { to: '/design-your-room', label: t('designRoom') },
              { to: '/about',       label: t('about') },
              { to: '/contact',     label: t('contactUs') },
              { to: '/privacy',     label: t('privacy') },
            ].map(({ to, label }) => (
              <Link
                key={to}
                to={to}
                className="inline-flex min-h-[44px] items-center font-sans text-[13px] uppercase tracking-[0.12em] text-white/90 transition-colors hover:text-white md:text-sm md:tracking-[0.14em]"
              >
                {label}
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
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
              </svg>
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}
