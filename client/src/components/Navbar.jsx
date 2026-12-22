import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
// Cropped to the visible mark, so CSS sets the size you see (no transparent padding)
import logo from '../assets/logo-nav.png'
import darkLogo from '../assets/logo-nav-dark.png'
import { useSite } from '../context/SiteContext'
import { fabricQuoteMessage, genericQuoteMessage, whatsappLink } from '../lib/quote'
import { useFavorites } from '../hooks/useFavorites'

function ThemeIcon({ theme }) {
  if (theme === 'light') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="theme-icon">
        <circle cx="12" cy="12" r="4" fill="currentColor" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="theme-icon">
      <path d="M20.5 14.7A8.5 8.5 0 0 1 9.3 3.5 8.5 8.5 0 1 0 20.5 14.7Z" fill="currentColor" />
    </svg>
  )
}

function HeartIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78Z" />
    </svg>
  )
}

// EN / AR in the header, like Arte's language picker: both codes show, the current one
// is marked, and one press switches to the other. Its name is the language it opens.
function LanguageSwitch({ language, onSwitch, label }) {
  // The name starts with the code it opens (AR or EN), so voice control can say what it sees
  const target = language === 'ar' ? 'EN' : 'AR'
  return (
    <button type="button" onClick={onSwitch} className="site-nav-lang-switch" aria-label={`${target} ${label}`}>
      <span lang="en" className={language === 'en' ? 'is-current' : ''} aria-hidden="true">EN</span>
      <span className="site-nav-lang-divider" aria-hidden="true" />
      <span lang="en" className={language === 'ar' ? 'is-current' : ''} aria-hidden="true">AR</span>
    </button>
  )
}

export default function Navbar() {
  const [navExpanded, setNavExpanded] = useState(true)
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const { theme, toggleTheme, toggleLanguage, t, language, quoteTarget } = useSite()
  const { favoriteIds } = useFavorites()
  // On a fabric page the header button asks about that fabric (and colour).
  const quotationLink = whatsappLink(quoteTarget?.fabric
    ? fabricQuoteMessage(quoteTarget.fabric, { colorName: quoteTarget.colorName, language })
    : genericQuoteMessage(language))
  const themeLabel = theme === 'light' ? t('switchToDark') : t('switchToLight')

  const links = [
    { to: '/', label: t('home') },
    { to: '/about', label: t('about') },
    { to: '/collections', label: t('collections') },
    { to: '/design-your-room', label: t('designRoom') },
    { to: '/contact', label: t('contactUs') },
  ]

  // Treat detail pages (/collections/:id) as part of Collections
  const isActive = (path) => (path === '/' ? location.pathname === '/' : location.pathname.startsWith(path))
  const closeMobileMenu = () => setMobileOpen(false)
  const favoritesLabel = favoriteIds.length > 0 ? `${t('favorites')} (${favoriteIds.length})` : t('favorites')

  // Lock page scroll and support Escape while the drawer is open
  useEffect(() => {
    if (!mobileOpen) return undefined
    document.body.classList.add('is-scroll-locked')
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setMobileOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.classList.remove('is-scroll-locked')
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [mobileOpen])

  return (
    <>
      <nav className="site-nav" aria-label={t('mainNav')}>
        <div className="site-nav-inner mx-auto max-w-screen-xl px-2 sm:px-6 lg:px-16">
          <div className="site-nav-top flex items-center justify-between gap-1 py-1 sm:py-2">
            <Link to="/" className="site-nav-logo-link flex-shrink-0" aria-label={t('homeLink')}>
              <img
                src={theme === 'dark' ? darkLogo : logo}
                alt="SA Studio"
                width="482"
                height="205"
                className="site-logo"
              />
            </Link>

            <div className="site-nav-desktop-tools hidden md:flex items-center gap-3">
              <LanguageSwitch language={language} onSwitch={toggleLanguage} label={t('language')} />
              <button type="button" onClick={toggleTheme} className="theme-toggle" aria-label={themeLabel}>
                <ThemeIcon theme={theme} />
              </button>
              <Link to="/favorites" className="site-nav-favorites" aria-label={favoritesLabel} title={t('favorites')}>
                <HeartIcon />
                {favoriteIds.length > 0 && <b aria-hidden="true">{favoriteIds.length}</b>}
              </Link>
              <a
                href={quotationLink}
                target="_blank"
                rel="noreferrer"
                className="site-nav-quotation whitespace-nowrap overflow-hidden text-ellipsis max-w-[160px] lg:max-w-none text-xs px-4 py-2 flex items-center justify-center shrink-0"
              >
                <span>{t('requestQuotation')}</span>
              </a>
            </div>

            <div className="site-nav-mobile-tools flex md:hidden items-center gap-1 flex-shrink min-w-0">
              <LanguageSwitch language={language} onSwitch={toggleLanguage} label={t('language')} />
              <a
                href={quotationLink}
                target="_blank"
                rel="noreferrer"
                aria-label={t('requestQuotation')}
                className="site-nav-quotation site-nav-quotation--compact min-w-0 shrink"
              >
                {/* The 44px link is the tap target; the smaller pill inside is what you see */}
                <span>{t('requestQuotationShort') || t('requestQuotation')}</span>
              </a>
              <Link to="/favorites" className="site-nav-favorites" aria-label={favoritesLabel} title={t('favorites')}>
                <HeartIcon />
                {favoriteIds.length > 0 && <b aria-hidden="true">{favoriteIds.length}</b>}
              </Link>
              <button
                type="button"
                className={`site-nav-hamburger flex-shrink-0 ${mobileOpen ? 'is-open' : ''}`}
                onClick={() => setMobileOpen((open) => !open)}
                aria-label={mobileOpen ? t('closeMenu') : t('openMenu')}
                aria-expanded={mobileOpen}
                aria-controls="mobile-menu"
              >
                <span />
                <span />
                <span />
              </button>
            </div>
          </div>

          <div className={`site-nav-row ${navExpanded ? 'is-open' : ''}`} aria-hidden={!navExpanded} inert={!navExpanded}>
            <div className="site-nav-links">
              {links.map(({ to, label }) => (
                <Link
                  key={to}
                  to={to}
                  onClick={closeMobileMenu}
                  className={isActive(to) ? 'is-active' : ''}
                  aria-current={isActive(to) ? 'page' : undefined}
                >
                  {label}
                </Link>
              ))}
            </div>
          </div>
        </div>
        <button type="button" className={`site-nav-chevron ${navExpanded ? 'is-open' : ''}`} onClick={() => setNavExpanded((expanded) => !expanded)} aria-label={navExpanded ? t('collapseNav') : t('expandNav')} aria-expanded={navExpanded}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" /></svg>
        </button>
      </nav>

      <div className={`site-nav-backdrop ${mobileOpen ? 'is-open' : ''}`} onClick={closeMobileMenu} aria-hidden="true" />
      <aside
        id="mobile-menu"
        className={`site-nav-mobile-panel ${mobileOpen ? 'is-open' : ''}`}
        aria-label={t('mobileMenu')}
        aria-hidden={!mobileOpen}
        inert={!mobileOpen}
      >
        <div className="site-nav-mobile-links">
          {links.map(({ to, label }) => (
            <Link
              key={to}
              to={to}
              onClick={closeMobileMenu}
              className={isActive(to) ? 'is-active' : ''}
              aria-current={isActive(to) ? 'page' : undefined}
            >
              {label}
            </Link>
          ))}
        </div>
        <div className="site-nav-mobile-settings">
          <Link to="/favorites" onClick={closeMobileMenu} className="site-nav-mobile-favorites">
            <HeartIcon />
            {favoritesLabel}
          </Link>
          <button type="button" onClick={toggleLanguage} lang={language === 'ar' ? 'en' : 'ar'}>{t('language')}</button>
          <button type="button" className="theme-toggle" onClick={toggleTheme} aria-label={themeLabel}><ThemeIcon theme={theme} /></button>
        </div>
      </aside>
    </>
  )
}
