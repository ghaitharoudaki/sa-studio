import { Link } from 'react-router-dom'
import darkLogo from '../assets/logo-dark.png'
import { useSite } from '../context/SiteContext'
import { INSTAGRAM_LINK, SHOWROOMS, WHATSAPP_BASE } from '../data/fabrics'

const ISOLATE = { unicodeBidi: 'isolate' }

// Site footer: the showroom photo with a burgundy tint, both showrooms, then the
// logo, copyright and page links. All text is solid or near-solid white so it stays
// readable over the brightest part of the photo (white at 85% is 5:1 or more).
export default function Footer() {
  const { t } = useSite()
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
      <div aria-hidden="true" className="absolute inset-0" style={{ background: 'var(--burgundy)', opacity: 0.72 }} />
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{ background: 'radial-gradient(circle at center, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.5) 100%)' }}
      />

      <div className="relative z-10 flex min-h-[440px] items-center justify-center px-5 py-12 text-center sm:px-10 md:min-h-[560px] md:py-16 lg:min-h-[640px] lg:px-14">
        <div className="mx-auto flex max-w-xl flex-col items-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.28em] md:text-xs">{t('visitOurShowroom')}</p>

          <h2
            className="mt-4 text-[1.75rem] sm:text-5xl md:mt-6 md:text-6xl"
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 700,
              letterSpacing: '-0.03em',
              lineHeight: 1,
              textShadow: '0 2px 18px rgba(0,0,0,0.35)',
            }}
          >
            {t('damascusShowroomHeading')}
          </h2>

          <div className="mt-8 flex w-full flex-col items-center gap-6 text-[15px] font-medium text-white/95 md:mt-10 md:gap-8 md:text-base">
            {SHOWROOMS.map((showroom) => (
              <div key={showroom.id} className="flex flex-col items-center">
                <h3 className="text-base font-bold text-white md:text-lg">{t(showroom.nameKey)}</h3>
                <address className="mt-2 not-italic">{t(showroom.addressKey)}</address>
                {showroom.openingSoon
                  ? <p className="mt-2 text-sm font-semibold text-white">{t('openingSoon')}</p>
                  : <p className="mt-2 text-sm text-white/90">{t('showroomHours')} · <span dir="ltr" style={ISOLATE}>{showroom.whatsapp}</span></p>}
                <a
                  href={showroom.mapsLink}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex min-h-[44px] items-center rounded-full border-2 border-white/70 px-5 text-xs font-semibold uppercase tracking-[0.18em] text-white transition-colors duration-200 hover:border-white hover:bg-white/10"
                >
                  {t('viewGoogleMaps')}
                </a>
              </div>
            ))}
          </div>

          <a
            href={WHATSAPP_BASE}
            target="_blank"
            rel="noreferrer"
            className="footer-message mt-8 inline-flex min-h-[44px] md:mt-10 md:min-h-[48px] w-full max-w-xs items-center justify-center rounded-full px-6 text-xs font-bold uppercase tracking-[0.18em] transition-transform duration-200 motion-safe:hover:-translate-y-0.5 sm:w-auto"
          >
            {t('messageUs')}
          </a>
        </div>
      </div>

      <div className="relative z-10 border-t border-white/20 px-5 py-10 md:px-8 md:py-12 lg:px-20">
        <div className="flex flex-col items-center justify-between gap-8 text-center md:flex-row md:gap-10 md:text-start">
          <div className="flex flex-col items-center gap-4 md:items-start">
            <img src={darkLogo} alt="SA Studio" className="h-10 w-auto object-contain md:h-12" />
            <div className="flex flex-col items-center gap-1 md:items-start">
              <p className="text-sm tracking-[0.12em] text-white/90">
                © {new Date().getFullYear()} SA Studio. {t('footerRights')}
              </p>
              <div className="flex items-center gap-2 text-sm tracking-[0.12em] text-white/90">
                <span>Powered by</span>
                <a
                  href="https://crewlytech.com"
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Crewly"
                  className="inline-flex min-h-[44px] items-center transition-opacity hover:opacity-80"
                >
                  <img src="/images/footer/crewly-icon.png" alt="Crewly" className="h-5 w-auto object-contain" />
                </a>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-4 md:justify-end">
            {[
              { to: '/',            label: t('home') },
              { to: '/collections', label: t('collections') },
              { to: '/about',       label: t('about') },
              { to: '/contact',     label: t('contactUs') },
              { to: '/privacy',     label: t('privacy') },
            ].map(({ to, label }) => (
              <Link
                key={to}
                to={to}
                className="inline-flex min-h-[44px] items-center font-sans text-sm uppercase tracking-[0.14em] text-white/90 transition-colors hover:text-white"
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
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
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
