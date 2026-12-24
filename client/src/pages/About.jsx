import { useCallback, useEffect, useState } from 'react'
import { WHATSAPP_BASE, SHOWROOMS } from '../data/fabrics'
import { useSite } from '../context/SiteContext'
import SEO from '../components/SEO'

function useReveal(threshold = 0.16) {
  const [element, setElement] = useState(null)
  const [isVisible, setIsVisible] = useState(false)
  const ref = useCallback((node) => setElement(node), [])

  useEffect(() => {
    if (!element) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true)
          observer.disconnect()
        }
      },
      { threshold, rootMargin: '40px' }
    )

    observer.observe(element)
    return () => observer.disconnect()
  }, [element, threshold])

  return { elementRef: ref, isVisible }
}

const pillars = [
  { titleKey: 'curation', textKey: 'curationText' },
  { titleKey: 'precision', textKey: 'precisionText' },
  { titleKey: 'service', textKey: 'serviceText' },
]

// The gaps between the samples are transparent, so they sit on either theme.
function Samples({ image, width, height, label }) {
  return (
    <figure>
      <img
        src={`/images/about/${image}.webp`}
        alt=""
        width={width}
        height={height}
        loading="lazy"
        className="h-auto w-full"
        style={{ filter: 'drop-shadow(0 12px 18px rgba(28, 24, 21, 0.18))' }}
      />
      <figcaption className="mt-6 text-[11px] uppercase tracking-[0.28em] md:text-xs" style={{ color: 'var(--text-secondary)' }}>
        {label}
      </figcaption>
    </figure>
  )
}

export default function About() {
  const { t, tf, theme } = useSite()
  // The studio opened in 2005; the count moves on by itself every January.
  const years = new Date().getFullYear() - 2005
  const { elementRef: heroRef, isVisible: heroVisible } = useReveal(0.2)
  const { elementRef: quoteRef, isVisible: quoteVisible } = useReveal(0.18)
  const { elementRef: storyRef, isVisible: storyVisible } = useReveal(0.18)
  const { elementRef: valuesRef, isVisible: valuesVisible } = useReveal(0.18)
  const [pointer, setPointer] = useState({ x: 0, y: 0 })

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  useEffect(() => {
    const handleMove = (event) => {
      setPointer({ x: event.clientX, y: event.clientY })
    }

    window.addEventListener('mousemove', handleMove)
    return () => window.removeEventListener('mousemove', handleMove)
  }, [])

  const storyLabel = t?.('ourStory') || 'Our Story'

  return (
    <div className="overflow-hidden" style={{ background: 'var(--bg)' }}>
      <SEO route="/about" />
      <section
        ref={heroRef}
        className={`relative px-5 md:px-10 lg:px-16 py-10 md:py-12 lg:py-16 transition-all duration-700 ${heroVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}
      >
        <div
          className="absolute inset-0 opacity-80"
          style={{
            background: 'radial-gradient(circle at 20% 20%, rgba(31, 61, 46, 0.16), transparent 30%), radial-gradient(circle at 80% 30%, rgba(107, 42, 42, 0.12), transparent 35%)',
            transform: `translate(${pointer.x * 0.015}px, ${pointer.y * 0.015}px)`,
            transition: 'transform 220ms ease-out',
          }}
        />

        <div className="relative mx-auto grid max-w-7xl items-center gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="relative z-10">
            <p
              className="mb-4 text-[11px] uppercase tracking-[0.28em] md:mb-6 md:text-xs"
              style={{ color: 'var(--green-text)' }}
            >
              {storyLabel} · <span dir="ltr" style={{ unicodeBidi: 'isolate' }}>Damascus · Est. 2005</span>
            </p>

            {/* SA Studio set in the site sans */}
            <h1
              style={{
                color: 'var(--text-primary)',
                fontFamily: 'var(--font-sans)',
                fontWeight: 700,
                letterSpacing: '0.02em',
                lineHeight: 0.95,
              }}
              className="text-[2.75rem] sm:text-7xl md:text-8xl lg:text-[7.5rem]"
            >
              SA STUDIO
            </h1>

            <div className="mt-3 flex items-center gap-4 md:mt-4 md:gap-5">
              <span className="block h-px w-12 md:w-20" style={{ background: 'var(--burgundy-text)' }} />
              <span
                style={{
                  color: 'var(--burgundy-text)',
                  fontFamily: 'var(--font-display)',
                  fontWeight: 300,
                  fontSize: 'clamp(1.5rem, 4vw, 4rem)',
                  lineHeight: 1,
                }}
              >
                by Samer Aroudaki
              </span>
            </div>

            <p
              className="mt-5 max-w-lg text-[15px] leading-7 md:mt-7 md:text-base md:leading-8"
              style={{ color: 'var(--text-secondary)' }}
            >
              {tf('aboutYears', { years })}
            </p>

            <div className="mt-8 flex flex-wrap gap-3 md:mt-10 md:gap-4">
              <a
                href={SHOWROOMS[0].mapsLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border px-5 md:min-h-[48px] md:px-6 text-xs uppercase tracking-[0.18em] transition-all duration-200 hover:-translate-y-0.5"
                style={{
                  borderColor: 'var(--green)',
                  color: 'var(--green-text)',
                  background: 'transparent',
                }}
              >
                {t('visitShowroom')}
              </a>

              <a
                href={WHATSAPP_BASE}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center rounded-full px-5 md:min-h-[48px] md:px-6 text-xs uppercase tracking-[0.18em] transition-all duration-200 hover:-translate-y-0.5"
                style={{
                  background: 'var(--burgundy)',
                  color: 'var(--text-on-accent)',
                }}
              >
                {t('whatsapp')}
              </a>
            </div>
          </div>

          <div className="relative h-[340px] w-full overflow-hidden rounded-[20px] border md:h-[440px] md:rounded-[28px]" style={{ borderColor: 'var(--border)' }}>
            <picture className="absolute inset-0 block h-full w-full">
              <source srcSet="/images/about/about-showroom-1.webp" type="image/webp" />
              <img
                src="/images/about/about-showroom-1.jpg"
                alt="SA Studio's Damascus atelier, shelves of fabric and wallpaper sample books"
                className="h-full w-full object-cover"
              />
            </picture>
            <div
              className="absolute inset-0"
              style={{
                background: 'linear-gradient(135deg, rgba(28, 24, 21, 0.1), rgba(28, 24, 21, 0.4))',
              }}
            />
          </div>
        </div>
      </section>

      <section
        ref={quoteRef}
        className={`px-5 py-12 md:px-6 md:py-24 transition-all duration-700 ${quoteVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}
        style={{ background: 'var(--bg-elevated)' }}
      >
        <div className="mx-auto max-w-5xl text-center">
          <p
            style={{
              color: 'var(--text-primary)',
              fontFamily: 'var(--font-display)',
              fontWeight: 300,
              letterSpacing: '-0.01em',
              lineHeight: 1.15,
            }}
            className="text-balance text-2xl md:text-6xl"
          >
            {t('aboutQuote')}
          </p>

          <p className="mt-6 text-[11px] uppercase tracking-[0.3em] md:mt-8 md:text-xs" style={{ color: 'var(--text-secondary)' }}>
            {t('aboutFounder')}
          </p>
        </div>

        <div className="mx-auto mt-12 grid max-w-sm items-center gap-10 text-center md:mt-20 md:max-w-6xl md:grid-cols-[614fr_250fr_584fr] md:gap-8 lg:gap-14">
          <Samples image="about-wallpaper" width={614} height={560} label={t('wallpaper')} />
          <img
            src="/images/about/about-logo.webp"
            alt=""
            width={260}
            height={372}
            loading="lazy"
            className="mx-auto h-auto w-24 md:w-full"
            style={{ filter: theme === 'dark' ? 'brightness(0) invert(0.95)' : undefined }}
          />
          <Samples image="about-upholstery" width={584} height={382} label={t('upholstery')} />
        </div>
      </section>

      <section
        ref={storyRef}
        className={`mx-auto grid max-w-7xl gap-8 px-5 py-12 md:px-6 md:py-16 lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:py-24 transition-all duration-700 ${storyVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}
      >
        <div className="relative h-[380px] overflow-hidden rounded-[20px] border md:h-[520px] md:rounded-[30px]" style={{ borderColor: 'var(--border)' }}>
          <picture className="absolute inset-0 block h-full w-full">
            <source srcSet="/images/about/about-showroom-2.webp" type="image/webp" />
            <img
              src="/images/about/about-showroom-2.jpg"
              alt="Fabric swatches, wallpaper books and design references on display at SA Studio"
              className="h-full w-full object-cover"
            />
          </picture>
          <div
            className="absolute inset-0"
            style={{ background: 'linear-gradient(150deg, rgba(28,24,21,0.05), rgba(28,24,21,0.25))' }}
          />
        </div>

        <div>
          <p className="text-xs uppercase tracking-[0.28em]" style={{ color: 'var(--green-text)' }}>
            <span dir="ltr" style={{ unicodeBidi: 'isolate' }}>Est. 2005 · Damascus</span>
          </p>

          <h2
            className="mt-4 text-[1.625rem] md:mt-6 md:text-5xl"
            style={{
              color: 'var(--text-primary)',
              fontFamily: 'var(--font-display)',
              fontWeight: 400,
              lineHeight: 1.1,
              letterSpacing: '-0.02em',
            }}
          >
            {tf('aboutStoryHeading', { years })}
          </h2>

          <div className="mt-6 space-y-4 text-[15px] leading-7 md:mt-8 md:space-y-5 md:text-base md:leading-8" style={{ color: 'var(--text-secondary)' }}>
            <p>
              {t('aboutStoryOne')}
            </p>
            <p>
              {t('aboutStoryTwo')}
            </p>
            <p>
              {t('aboutStoryThree')}
            </p>
          </div>
        </div>
      </section>

      <section
        ref={valuesRef}
        className={`px-5 py-12 md:px-6 md:py-16 lg:px-10 lg:py-24 transition-all duration-700 ${valuesVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}
        style={{ background: 'var(--bg-elevated)' }}
      >
        <div className="mx-auto max-w-7xl">
          <p className="text-xs uppercase tracking-[0.28em]" style={{ color: 'var(--green-text)' }}>
            {t('aboutFoundation')}
          </p>

          <div className="mt-8 grid gap-4 md:mt-10 md:grid-cols-3 md:gap-6">
            {pillars.map((item, index) => (
              <div
                key={item.titleKey}
                className="group rounded-[20px] border p-6 md:rounded-[26px] md:p-8 transition-all duration-300 hover:-translate-y-1"
                style={{
                  background: 'var(--bg)',
                  borderColor: 'var(--border)',
                  boxShadow: index === 1 ? '0 20px 50px rgba(31, 61, 46, 0.08)' : 'none',
                }}
              >
                <div className="mb-4 inline-flex h-10 w-10 items-center md:mb-5 md:h-12 md:w-12 justify-center rounded-full border text-lg" style={{ borderColor: 'var(--border)', color: 'var(--burgundy-text)' }}>
                  {index + 1}
                </div>
                <h3
                  className="text-xl md:text-3xl"
                  style={{
                    color: 'var(--text-primary)',
                    fontFamily: 'var(--font-display)',
                    fontWeight: 400,
                    lineHeight: 1,
                    letterSpacing: '-0.03em',
                  }}
                >
                  {t(item.titleKey)}
                </h3>
                <p className="mt-4 text-[15px] leading-7 md:mt-5 md:text-base md:leading-8" style={{ color: 'var(--text-secondary)' }}>
                  {t(item.textKey)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}