import { useState, useEffect, useRef, useCallback } from 'react';
import { AnimatePresence, motion as Motion, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useSite } from '../context/SiteContext';

const SLIDES = [
  {
    id: 'tiger',
    jpg: '/images/hero/hero-tiger.jpg',
    webp: '/images/hero/hero-tiger.webp',
    headline: 'Wallpaper & Wallpanels, Crafted for the Senses',
    headlineAr: 'ورق جدران وألواح جدارية، صُممت لتلامس الحواس',
    objectPosition: 'center 88%',
  },
  {
    id: 'sofa',
    jpg: '/images/hero/hero-sofa.jpg',
    webp: '/images/hero/hero-sofa.webp',
    headline: 'Prime, Unbeatable Fabrics for Every Interior',
    headlineAr: 'أقمشة فاخرة لا تُضاهى لكل مساحة داخلية',
    objectPosition: 'center 40%',
  },
  {
    id: 'curtain',
    jpg: '/images/hero/hero-curtain.jpg',
    webp: '/images/hero/hero-curtain.webp',
    headline: 'Curtains That Transform Your Windows into Soft Light & Elegance',
    headlineAr: 'ستائر تحوّل نوافذك إلى ضوء ناعم وأناقة',
    objectPosition: 'center 35%',
  },
  {
    id: 'border',
    jpg: '/images/hero/hero-border.jpg',
    webp: '/images/hero/hero-border.webp',
    headline: 'Borders for your curtains and cushions.',
    headlineAr: 'أطراف وحواشٍ لستائرك ووسائدك.',
    objectPosition: 'center 50%',
  },
  {
    id: 'outdoor',
    jpg: '/images/hero/hero-outdoor.jpg',
    webp: '/images/hero/hero-outdoor.webp',
    headline: 'Outdoor Fabrics Built for Sun, Wind & Effortless Style',
    headlineAr: 'أقمشة خارجية تتحمّل الشمس والرياح بأناقة',
    objectPosition: 'center 45%',
  },
];

const AUTOPLAY_MS = 6000;

export default function HeroCarousel() {
  const { t, tf, language } = useSite();
  const prefersReducedMotion = useReducedMotion();
  const [index, setIndex] = useState(0);
  // Users who prefer reduced motion never get autoplay. Once a visitor picks a
  // slide (dot, swipe or arrow key) the slideshow stops, so it never moves
  // away from the slide they chose; hovering or focusing it also pauses it.
  const [isPlaying, setIsPlaying] = useState(!prefersReducedMotion);
  const [isHovered, setIsHovered] = useState(false);
  const touchStartX = useRef(null);

  const advance = useCallback(() => setIndex((i) => (i + 1) % SLIDES.length), []);

  const goTo = useCallback((i) => {
    setIsPlaying(false);
    setIndex((i + SLIDES.length) % SLIDES.length);
  }, []);
  const next = useCallback(() => { setIsPlaying(false); advance(); }, [advance]);
  const prev = useCallback(() => {
    setIsPlaying(false);
    setIndex((i) => (i - 1 + SLIDES.length) % SLIDES.length);
  }, []);

  // Preload all slides so later transitions never fade into an empty frame
  useEffect(() => {
    SLIDES.slice(1).forEach((s) => {
      const img = new Image();
      img.src = s.webp;
    });
  }, []);

  // Autoplay; `index` dependency restarts the timer after any manual navigation
  useEffect(() => {
    if (!isPlaying || isHovered) return undefined;
    const id = window.setTimeout(advance, AUTOPLAY_MS);
    return () => window.clearTimeout(id);
  }, [index, isPlaying, isHovered, advance]);

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    // In Arabic the slides read right to left, so a swipe to the right moves forward.
    const forward = language === 'ar' ? delta > 50 : delta < -50;
    const back = language === 'ar' ? delta < -50 : delta > 50;
    if (forward) next();
    else if (back) prev();
    touchStartX.current = null;
  };

  const handleKeyDown = (e) => {
    const forwardKey = language === 'ar' ? 'ArrowLeft' : 'ArrowRight';
    const backKey = language === 'ar' ? 'ArrowRight' : 'ArrowLeft';
    if (e.key === forwardKey) { e.preventDefault(); next(); }
    if (e.key === backKey) { e.preventDefault(); prev(); }
  };

  const slide = SLIDES[index];
  const fade = prefersReducedMotion ? 0 : 0.9;

  return (
    <section
      className="hero-carousel relative w-full overflow-hidden bg-black"
      aria-roledescription="carousel"
      aria-label={t('featuredCollections')}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsHovered(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setIsHovered(false); }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onKeyDown={handleKeyDown}
    >
      <AnimatePresence mode="sync" initial={false}>
        <Motion.div
          key={slide.id}
          initial={{ opacity: 0, scale: prefersReducedMotion ? 1 : 1.04 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ opacity: { duration: fade, ease: 'easeInOut' }, scale: { duration: prefersReducedMotion ? 0 : 7, ease: 'easeOut' } }}
          className="absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          <picture className="block w-full h-full">
            <source srcSet={slide.webp} type="image/webp" />
            <img
              src={slide.jpg}
              alt=""
              className="w-full h-full object-cover block"
              style={{ objectPosition: slide.objectPosition }}
              fetchPriority={index === 0 ? 'high' : 'auto'}
              decoding="async"
            />
          </picture>
          <div className="hero-shade absolute inset-0" />
        </Motion.div>
      </AnimatePresence>

      {/* Same width and side padding as the header, so both line up. Text sits at the
          bottom: a longer headline grows upwards and nothing under it moves. */}
      <div className="relative z-10 mx-auto flex h-full w-full max-w-screen-xl flex-col items-start justify-end px-5 pb-4 text-start sm:px-6 md:pb-12 lg:px-16">
        <div aria-live={isPlaying ? 'off' : 'polite'} className="text-[1.75rem] sm:text-4xl lg:text-[3.25rem]">
          <AnimatePresence mode="wait" initial={false}>
            <Motion.p
              key={slide.id + '-headline'}
              initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: prefersReducedMotion ? 0 : -10 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.5 }}
              className="hero-readable max-w-[24ch] text-balance font-serif font-light leading-[1.15] text-white rtl:leading-[1.35]"
            >
              {language === 'ar' ? slide.headlineAr : slide.headline}
            </Motion.p>
          </AnimatePresence>
        </div>
        {/* The page's one H1 names the business; the rotating slogans above are not headings. */}
        <h1 className="hero-readable mt-3 text-balance text-sm text-white/90 md:mt-4 md:text-base">
          {t('heroBrandHeading')}
        </h1>

        <div className="mt-5 flex w-full flex-wrap items-center justify-between gap-x-6 gap-y-2 md:mt-8">
          <div className="flex flex-wrap gap-3 sm:gap-4">
            <Link
              to="/collections"
              className="inline-flex min-h-[44px] items-center px-5 sm:min-h-[46px] sm:px-7 rounded-full bg-[var(--green)] text-white text-xs sm:text-[13px] font-medium tracking-[0.14em] uppercase transition-colors hover:bg-[var(--primary-hover)]"
            >
              {t('exploreCollections')}
            </Link>
            <Link
              to="/design-your-room"
              className="inline-flex min-h-[44px] items-center px-5 sm:min-h-[46px] sm:px-7 rounded-full border border-white/60 text-white text-xs sm:text-[13px] font-medium tracking-[0.14em] uppercase transition-colors hover:bg-white hover:text-[#1C1815]"
            >
              {t('designRoom')}
            </Link>
          </div>

          {/* Slide dots: each one is a 44px target, the visible dot sits in its middle */}
          <div className="hero-dots" role="group" aria-label={t('chooseSlide')}>
            {SLIDES.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => goTo(i)}
                aria-label={tf('goToSlide', { n: i + 1, name: language === 'ar' ? s.headlineAr || s.headline : s.headline })}
                aria-current={i === index ? 'true' : undefined}
                className={`hero-dot ${i === index ? 'is-active' : ''}`}
              >
                <span />
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
