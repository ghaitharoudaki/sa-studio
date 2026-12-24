import { lazy, Suspense, useEffect } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import ScrollToTop from './util/ScrollToTop'
import { useSite } from './context/SiteContext'
import { countVisit } from './lib/visits'

const Home = lazy(() => import('./pages/Home'))
const Collections = lazy(() => import('./pages/Collections'))
const FabricDetail = lazy(() => import('./pages/FabricDetail'))
const Favorites = lazy(() => import('./pages/Favorites'))
const DesignRoom = lazy(() => import('./pages/DesignRoom'))
const About = lazy(() => import('./pages/About'))
const Contact = lazy(() => import('./pages/Contact'))
const Privacy = lazy(() => import('./pages/Privacy'))
const AdminRoute = lazy(() => import('./components/AdminRoute'))
const NotFound = lazy(() => import('./pages/NotFound'))

export default function App() {
  const { t } = useSite()
  const { pathname } = useLocation()
  useEffect(countVisit, [pathname])
  return (
    <div className="min-h-screen flex flex-col bg-page text-charcoal">
      <a href="#main-content" className="skip-link">{t('skipToContent')}</a>
      <ScrollToTop />
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <Suspense
          fallback={
            <div className="page-loading" role="status" aria-label={t('loadingPage')}>
              <span />
            </div>
          }
        >
          <Routes>
            <Route path="/"                element={<Home />} />
            <Route path="/collections"     element={<Collections />} />
            <Route path="/collections/:id" element={<FabricDetail />} />
            <Route path="/favorites"        element={<Favorites />} />
            <Route path="/design-your-room" element={<DesignRoom />} />
            <Route path="/about"           element={<About />} />
            <Route path="/contact"         element={<Contact />} />
            <Route path="/privacy"         element={<Privacy />} />
            {/* The admin area needs an admin sign-in; the address itself is not a secret. */}
            <Route path="/admin"           element={<AdminRoute />} />
            <Route path="*"                element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
    </div>
  )
}