import { Link } from 'react-router-dom'
import { useSite } from '../../context/SiteContext'
import { renderEmphasis } from './emphasis'
import { ArrowIcon } from './Icons'
import { BLOCK_BODY, BLOCK_H2, BLOCK_Y, CONTAINER, EYEBROW, ISOLATE, UNDERLINE_LINK } from './ui'

const EMPHASIS = {
  en: ["the world's most distinguished textiles"],
  ar: ['أرقى المنسوجات'],
}

function Fact({ value, label }) {
  return (
    <span className="whitespace-nowrap">
      {value && <><span dir="ltr" style={ISOLATE} className="tabular-nums">{value}</span>{' '}</>}
      {label}
    </span>
  )
}

// Block 2 (Arte's tinted collection band: tall image + centred text).
// No partner-house count and no "under construction" note.
export default function HomeAtelier() {
  const { t, language } = useSite()
  const separator = <span aria-hidden="true" className="px-2 text-[var(--text-secondary)]">·</span>

  return (
    <section aria-labelledby="home-atelier-title" className={`${BLOCK_Y} bg-[var(--surface-muted)]`}>
      <div className={CONTAINER}>
        <div className="mx-auto grid max-w-[960px] items-start gap-8 md:gap-10 lg:grid-cols-2 lg:gap-12">
          <picture>
            <source srcSet="/images/about/about-showroom-2.webp" type="image/webp" />
            <img
              src="/images/about/about-showroom-2.jpg"
              alt={t('atelierImageAlt')}
              width="960"
              height="1280"
              loading="lazy"
              decoding="async"
              className="aspect-[4/5] w-full object-cover md:aspect-[3/4]"
            />
          </picture>

          <div className="text-center lg:pt-14">
            <p className={EYEBROW}>{t('atelier')}</p>
            <h2 id="home-atelier-title" className={BLOCK_H2}>{t('atelierHeading')}</h2>
            <p className={BLOCK_BODY}>{renderEmphasis(t('homeAtelierDescription'), EMPHASIS[language] || [])}</p>
            <p className="mt-4 md:mt-6 flex flex-wrap justify-center gap-y-1 text-[13px] md:text-sm tracking-wide text-[var(--text-primary)] rtl:tracking-normal">
              <Fact value="20+" label={t('yearsExcellence')} />
              {separator}
              <Fact value="10,000+" label={t('fabricReferences')} />
              {separator}
              <Fact label={t('damascusShowrooms')} />
            </p>
            <Link to="/about" className={UNDERLINE_LINK}>
              {t('learnMore')}
              <ArrowIcon />
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
