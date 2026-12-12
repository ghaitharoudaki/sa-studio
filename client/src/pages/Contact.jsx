import { useState } from 'react'
import { SHOWROOMS, WHATSAPP_BASE } from '../data/fabrics'
import { useSite } from '../context/SiteContext'
import SEO from '../components/SEO'
import { CONTACT_RATE_LIMIT_KEY, CONTACT_RATE_LIMIT_MS } from '../lib/contactValidation'
import { genericQuoteMessage, whatsappLink } from '../lib/quote'

const waNumberLink = (display = '') => `https://wa.me/${display.replace(/[^\d]/g, '')}`

export default function Contact() {
  const { t, language } = useSite()
  const [submitted, setSubmitted] = useState(false)
  const [errors, setErrors] = useState({})

  function handleSubmit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const values = Object.fromEntries(new FormData(form).entries())
    const nextErrors = {}
    
    if (values.website) return
    // Two fields only: the visitor's own mail app sends it, so their address comes with it.
    if (!values.name?.trim()) nextErrors.name = t('nameRequired')
    if (!values.message?.trim()) nextErrors.message = t('messageRequired')
    const lastSubmission = Number(window.localStorage.getItem(CONTACT_RATE_LIMIT_KEY) || 0)
    if (Date.now() - lastSubmission < CONTACT_RATE_LIMIT_MS) {
      nextErrors.form = t('contactRateLimited')
    }
    
    setErrors(nextErrors)

    // Move keyboard/screen-reader focus to the first field that needs fixing
    const firstInvalid = Object.keys(nextErrors)[0]
    if (firstInvalid) form.elements[firstInvalid]?.focus()

    if (Object.keys(nextErrors).length === 0) {
      // Construct mailto link
      const recipient = 'sameraroudaki@gmail.com'
      const subjectLine = encodeURIComponent(`[SA Studio Inquiry] ${values.name.trim()}`)
      const bodyContent = encodeURIComponent(
        `Name: ${values.name.trim()}\n\n` +
        `Message:\n${values.message}`
      )

      // Open a new tab with the email client / mailto intent
      const mailtoUrl = `mailto:${recipient}?subject=${subjectLine}&body=${bodyContent}`
      window.open(mailtoUrl, '_blank', 'noopener,noreferrer')
      window.localStorage.setItem(CONTACT_RATE_LIMIT_KEY, String(Date.now()))

      // Mark as submitted to show the thank you view on your site
      setSubmitted(true)
    }
  }

  return (
    <div className="contact-page" style={{ background: 'var(--bg)' }}>
      <SEO route="/contact" />
      <section className="mx-auto max-w-6xl px-6 py-14 md:px-10 md:py-20 lg:px-16">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">{t('getInTouch')}</p>
          <h1 className="mt-5 text-6xl md:text-7xl" style={{ color: 'var(--text-primary)', fontFamily: 'var(--font-display)', fontWeight: 400 }}>
            {t('contactUs')}
          </h1>
          <p className="mx-auto mt-5 max-w-lg text-base leading-8" style={{ color: 'var(--text-secondary)' }}>{t('contactIntro')}</p>
        </div>

        <div className="contact-layout mt-12 grid gap-12 md:mt-16 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
          <div className="contact-image-wrap overflow-hidden">
            <img
              src="/Contact Page Pic.jpg"
              alt="Close-up of a richly textured SA Studio upholstery fabric"
              className="contact-image h-full w-full object-cover"
            />
          </div>

          <div className="flex flex-col justify-center">
            {submitted ? (
              <div className="border-t pt-8" style={{ borderColor: 'var(--border)' }}>
                <p className="eyebrow">{t('requestSent')}</p>
                <h2 className="mt-4 text-4xl" style={{ color: 'var(--text-primary)', fontFamily: 'var(--font-display)' }}>
                  {t('thankYouContact')}
                </h2>
                <p className="mt-4 text-sm leading-7" style={{ color: 'var(--text-secondary)' }}>
                  {t('contactFollowUp')}
                </p>
              </div>
            ) : (
              <>
              <div className="contact-primary">
                <a href={whatsappLink(genericQuoteMessage(language))} target="_blank" rel="noreferrer" className="contact-whatsapp-button primary-cta">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91A9.85 9.85 0 0 0 12.04 2Zm5.8 14.06c-.25.69-1.43 1.32-1.99 1.4-.5.08-1.14.11-1.84-.12-.42-.13-.97-.31-1.67-.61-2.94-1.27-4.86-4.23-5.01-4.42-.15-.2-1.2-1.6-1.2-3.05 0-1.45.76-2.16 1.03-2.46.27-.3.59-.37.79-.37h.57c.18 0 .43-.07.67.51.25.59.84 2.04.91 2.19.07.15.12.32.02.52-.1.2-.15.32-.3.49-.15.17-.31.39-.45.52-.15.15-.3.31-.13.6.17.3.77 1.27 1.65 2.06 1.13 1.01 2.09 1.32 2.39 1.47.3.15.47.12.64-.07.18-.2.74-.86.94-1.16.2-.3.39-.25.67-.15.27.1 1.73.82 2.03.97.3.15.49.22.57.34.07.13.07.72-.18 1.41Z" /></svg>
                  {t('chatWhatsApp')}
                </a>
                <p>{t('contactWhatsAppNote')}</p>
              </div>
              <form onSubmit={handleSubmit} className="contact-form" noValidate aria-labelledby="contact-email-heading">
                <h2 id="contact-email-heading" className="contact-form-heading">{t('orEmailUs')}</h2>
                {errors.form && <p className="form-error" role="alert">{errors.form}</p>}
                <label>
                  <span>{t('contactName')}</span>
                  <input name="name" autoComplete="name" aria-describedby={errors.name ? 'name-error' : undefined} required aria-invalid={Boolean(errors.name)} />
                  {errors.name && <small id="name-error" className="form-error" role="alert">{errors.name}</small>}
                </label>
                <label>
                  <span>{t('yourMessage')}</span>
                  <textarea name="message" autoComplete="off" aria-describedby={errors.message ? 'message-error' : undefined} required rows="4" aria-invalid={Boolean(errors.message)} />
                  {errors.message && <small id="message-error" className="form-error" role="alert">{errors.message}</small>}
                </label>
                <label className="contact-honeypot" aria-hidden="true">
                  <span>Website</span>
                  <input name="website" tabIndex="-1" autoComplete="off" />
                </label>
                <p className="contact-microcopy">{t('contactMicrocopy')}</p>
                <button type="submit" className="contact-submit secondary-cta">
                  {t('sendRequest')}
                </button>
              </form>
              </>
            )}

            <div className="contact-details mt-10 border-t pt-7" style={{ borderColor: 'var(--border)' }}>
              <a href="mailto:sameraroudaki@gmail.com" dir="ltr" style={{ unicodeBidi: 'isolate' }}>sameraroudaki@gmail.com</a>
              <a href={WHATSAPP_BASE} target="_blank" rel="noreferrer">WhatsApp +963 944 231 337</a>
            </div>
          </div>
        </div>

        <section className="mt-20 border-t pt-12" style={{ borderColor: 'var(--border)' }}>
          <p className="eyebrow">{t('visitDamascus')}</p>
          <div className="mt-8 grid gap-8 md:grid-cols-2">
            {SHOWROOMS.map((showroom) => (
              <article key={showroom.id} className="contact-showroom">
                <h2 dir="ltr" style={{ unicodeBidi: 'isolate' }}>{showroom.name}</h2>
                {showroom.openingSoon && <p className="contact-opening-soon">{t('openingSoon')}</p>}
                <p className="mt-3" dir="ltr" style={{ unicodeBidi: 'isolate' }}>{showroom.address}</p>
                {/* No hours until the showroom opens, so nobody drives there for nothing. */}
                {!showroom.openingSoon && <p className="mt-3 text-sm">{t('showroomHours')}</p>}
                {!showroom.openingSoon && (
                  <p className="text-sm">
                    {t('whatsapp')}{' '}
                    <a href={waNumberLink(showroom.whatsapp)} target="_blank" rel="noreferrer" className="contact-inline-link" dir="ltr" style={{ unicodeBidi: 'isolate' }}>{showroom.whatsapp}</a>
                  </p>
                )}
                <a href={showroom.mapsLink} target="_blank" rel="noreferrer" className="mt-5 inline-flex min-h-[44px] items-center border px-5 text-xs font-semibold uppercase tracking-[0.14em]" style={{ borderColor: 'var(--border-strong)', color: 'var(--green-text)' }}>
                  {t('viewGoogleMaps')}
                </a>
              </article>
            ))}
          </div>
        </section>
      </section>
    </div>
  )
}