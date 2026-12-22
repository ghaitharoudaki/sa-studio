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
    objectPosition: 'center 30%',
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
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, rgba(13,12,10,0.72) 0%, rgba(13,12,10,0.38) 55%, rgba(13,12,10,0.2) 100%), linear-gradient(0deg, rgba(13,12,10,0.55) 0%, transparent 35%)',
            }}
          />
        </Motion.div>
      </AnimatePresence>

      {/* Hero Content */}
      <div className="relative z-10 h-full flex flex-col items-start justify-center text-start px-5 sm:px-16 md:px-24 max-w-4xl">
        {/* The page's one H1 names the business; the rotating slogans below are not headings. */}
        <h1 className="hero-readable-soft mb-2 text-[11px] sm:mb-3 sm:text-xs font-medium uppercase tracking-[0.28em] text-white/90">
          {t('heroBrandHeading')}
        </h1>
        <p className="mb-3 text-[11px] sm:mb-4 sm:text-xs font-medium uppercase tracking-[0.28em] text-white/75" aria-hidden="true" dir="ltr">
          {String(index + 1).padStart(2, '0')} / {String(SLIDES.length).padStart(2, '0')}
        </p>
        <div aria-live={isPlaying ? 'off' : 'polite'} className="flex min-h-[3.3em] items-end text-[1.625rem] sm:text-4xl md:text-5xl lg:text-6xl">
          <AnimatePresence mode="wait" initial={false}>
            <Motion.p
              key={slide.id + '-headline'}
              initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: prefersReducedMotion ? 0 : -10 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.5 }}
              className="hero-readable font-serif font-light text-white leading-[1.08] max-w-[18ch]"
            >
              {language === 'ar' ? slide.headlineAr : slide.headline}
            </Motion.p>
          </AnimatePresence>
        </div>

        <div className="mt-6 sm:mt-10 flex flex-wrap gap-3 sm:gap-4 justify-start">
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
    </section>
  );
}
