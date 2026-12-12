import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './index.css'
import { SiteProvider } from './context/SiteContext'
import ErrorBoundary from './components/ErrorBoundary'
import { AR_PREFIX, getLocaleFromPath, localizedPath } from './seo/siteMeta'

// The language comes from the address: /ar/... is Arabic, everything else is
// English. Routing under a basename keeps every in-app link in the same language.
const language = getLocaleFromPath(window.location.pathname)

// Visitors who picked Arabic before Arabic pages had their own addresses are
// sent to the Arabic version of the page they opened. Crawlers keep no stored
// preference, so they always get the address they asked for.
const storedLanguage = (() => {
  try {
    return localStorage.getItem('sa-language')
  } catch {
    return null
  }
})()
const redirectToArabic = language === 'en' && storedLanguage === 'ar'
if (redirectToArabic) {
  const { pathname, search, hash } = window.location
  window.location.replace(`${localizedPath(pathname, 'ar')}${search}${hash}`)
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    if (import.meta.env.PROD) {
      navigator.serviceWorker.register('/sw.js').catch((error) => console.error('Service worker registration failed:', error))
      return
    }

    const registrations = await navigator.serviceWorker.getRegistrations()
    await Promise.all(registrations.map((registration) => registration.unregister()))
    const cacheKeys = await caches.keys()
    await Promise.all(cacheKeys.map((key) => caches.delete(key)))
  })
}

if (!redirectToArabic) {
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <ErrorBoundary>
        <BrowserRouter basename={language === 'ar' ? AR_PREFIX : undefined}>
          <SiteProvider language={language}>
            <App />
          </SiteProvider>
        </BrowserRouter>
      </ErrorBoundary>
    </React.StrictMode>
  )
}
