import { ORDER_STEPS } from '../../data/homeContent'
import { useSite } from '../../context/SiteContext'
import { BODY, CONTAINER, EYEBROW, H2, H3, SECTION_Y } from './ui'

// A real sequence, so the steps are numbered. The <ol> gives screen readers the
// numbering; the large numerals are decoration.
export default function HomeHowItWorks() {
  const { t } = useSite()

  return (
    <section aria-labelledby="home-steps-title" className={`${SECTION_Y} border-t border-[var(--border)]`}>
      <div className={CONTAINER}>
        <p className={EYEBROW}>{t('homeStepsEyebrow')}</p>
        <h2 id="home-steps-title" className={`${H2} mt-4 max-w-2xl`}>{t('homeStepsTitle')}</h2>

        <ol role="list" className="mt-10 grid gap-10 lg:mt-14 lg:grid-cols-3 lg:gap-12">
          {ORDER_STEPS.map((step, index) => (
            <li key={step.titleKey}>
              <p aria-hidden="true" className="font-serif text-6xl font-light leading-none text-[var(--green-text)]">
                {index + 1}
              </p>
              <h3 className={`${H3} mt-5`}>{t(step.titleKey)}</h3>
              <p className={`${BODY} mt-3 max-w-sm`}>{t(step.bodyKey)}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
