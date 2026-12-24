import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import SEO from '../components/SEO'
import { useSite } from '../context/SiteContext'
import { getCategoryTranslationKey } from '../lib/i18nHelpers'
import { pickCatalogueUsages, pickDigitFabrics } from '../lib/notFoundPicks'
import './NotFound.css'

// Words used only on this page, kept here so the shared dictionary stays as it is.
const COPY = {
  en: {
    seoTitle: 'Page not found | SA Studio',
    seoDescription: 'The page you requested could not be found. Return to SA Studio to explore luxury textiles and wallpaper.',
    breadcrumb: 'Breadcrumb',
    home: 'Home',
    heading: 'This page is no longer here',
    body: 'Every fabric and wallpaper still is. Start again from home or open the catalogue.',
    backHome: 'Back home',
    catalogue: 'Catalogue',
    allCollections: 'All collections',
    inTheNumbers: 'The fabrics in this 404',
  },
  ar: {
    seoTitle: 'الصفحة غير موجودة | SA Studio',
    seoDescription: 'لم نجد الصفحة التي طلبتها. عد إلى SA Studio لتصفح الأقمشة وورق الجدران الفاخر.',
    breadcrumb: 'مسار التنقل',
    home: 'الرئيسية',
    heading: 'هذه الصفحة لم تعد موجودة',
    body: 'لكن كل الأقمشة وورق الجدران ما زالت هنا. عد إلى الرئيسية أو افتح الكتالوج.',
    backHome: 'العودة إلى الرئيسية',
    catalogue: 'الكتالوج',
    allCollections: 'كل المجموعات',
    inTheNumbers: 'الأقمشة في رقم 404',
  },
}

const DIGITS = ['4', '0', '4']

// One digit: a solid base that is always there, and the fabric layer on top
// that fades in once its image has loaded. If the image fails, the base stays.
function Digit({ char, image, state }) {
  return (
    <span className="nf-digit">
      <span className={`nf-digit-base nf-digit-base--${state}`}>{char}</span>
      {image && (
        <span
          className={`nf-digit-fill${state === 'ready' ? ' is-ready' : ''}`}
          style={{ backgroundImage: `url("${image.replace(/"/g, '%22')}")` }}
        >
          {char}
        </span>
      )}
    </span>
  )
}

export default function NotFound() {
  const { t, language, fabrics, isLoadingFabrics } = useSite()
  const words = COPY[language] || COPY.en
  // Once per visit, so each visit can show other designs without reshuffling on re-render.
  const [seed] = useState(() => Math.random())
  const picks = useMemo(() => pickDigitFabrics(fabrics, seed), [fabrics, seed])
  const usages = useMemo(() => pickCatalogueUsages(fabrics), [fabrics])
  const imagesKey = picks.map((fabric) => fabric.image).join('|')
  const [loaded, setLoaded] = useState({ key: '', ok: false })

  // Show the fabric only when all three images are in, so the digits fill together.
  useEffect(() => {
    if (!imagesKey) return undefined
    let cancelled = false
    Promise.all(imagesKey.split('|').map((src) => new Promise((resolve, reject) => {
      const img = new Image()
      img.decoding = 'async'
      img.onload = resolve
      img.onerror = reject
      img.src = src
    })))
      .then(() => { if (!cancelled) setLoaded({ key: imagesKey, ok: true }) })
      .catch(() => { if (!cancelled) setLoaded({ key: imagesKey, ok: false }) })
    return () => { cancelled = true }
  }, [imagesKey])

  const settled = loaded.key === imagesKey && imagesKey !== ''
  const showFabric = settled && loaded.ok
  // waiting: soft placeholder colour while the catalogue or images load.
  // solid: no images to use (empty catalogue, error), so the digits stay readable.
  let state = 'solid'
  if (showFabric) state = 'ready'
  else if (isLoadingFabrics || (imagesKey && !settled)) state = 'waiting'

  const usageLabel = (usage) => {
    const key = getCategoryTranslationKey(usage)
    return key ? t(key) : usage
  }

  return (
    <section className="nf-page">
      <SEO title={words.seoTitle} description={words.seoDescription} noindex />

      <nav aria-label={words.breadcrumb} className="nf-breadcrumb">
        <ol>
          <li><Link to="/">{words.home}</Link></li>
          <li aria-hidden="true" className="nf-breadcrumb-sep">›</li>
          <li><span aria-current="page">404</span></li>
        </ol>
      </nav>

      <div className="nf-body">
        {/* The number is decoration; the breadcrumb and heading say it in words. */}
        <p className="nf-number" dir="ltr" aria-hidden="true">
          {DIGITS.map((char, index) => (
            <Digit key={index} char={char} image={picks[index]?.image} state={state} />
          ))}
        </p>

        <h1 className="nf-heading">{words.heading}</h1>
        <p className="nf-text">{words.body}</p>

        <Link to="/" className="primary-cta nf-cta">{words.backHome}</Link>

        <div className="nf-catalogue">
          <h2 className="nf-label">{words.catalogue}</h2>
          <ul className="nf-links">
            {usages.map((usage) => (
              <li key={usage}>
                <Link to={`/collections?category=${encodeURIComponent(usage)}`}>{usageLabel(usage)}</Link>
              </li>
            ))}
            <li><Link to="/collections">{words.allCollections}</Link></li>
          </ul>
        </div>

        {showFabric && (
          <div className="nf-credits">
            <h2 className="nf-label">{words.inTheNumbers}</h2>
            <ul className="nf-links nf-links--quiet">
              {picks.map((fabric) => (
                <li key={fabric.id}>
                  <Link to={`/collections/${encodeURIComponent(fabric.id)}`}>{fabric.name}</Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}
