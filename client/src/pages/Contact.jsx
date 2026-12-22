import { useRef, useState } from 'react'
import { CONTACT_EMAIL, CONTACT_PHONE_DISPLAY, CONTACT_PHONE_TEL, SHOWROOMS } from '../data/fabrics'
import { CONTACT_FAQ } from '../data/homeContent'
import { useSite } from '../context/SiteContext'
import SEO from '../components/SEO'
import ShowroomStatus from '../components/ShowroomStatus'
import { ChevronIcon, MailIcon, PhoneIcon, WhatsAppIcon } from '../components/home/Icons'
import { BLOCK_BODY, BLOCK_H2, BLOCK_TEXT, BLOCK_Y, BODY, CONTAINER, H2, ISOLATE, PRIMARY_PILL, SECONDARY_PILL, UNDERLINE_LINK } from '../components/home/ui'
import { genericBookingMessage, whatsappLink } from '../lib/booking'
import { countWhatsApp } from '../lib/visits'
import { CONTACT_RATE_LIMIT_KEY, CONTACT_RATE_LIMIT_MS } from '../lib/contactValidation'

const TOPICS = ['topicVisit', 'topicFabric', 'topicProject', 'topicTrade', 'topicOther']
const MESSAGE_MAX = 1000
const MESSAGE_WARN = 900

const DETAIL_LINK = 'inline-flex min-h-[44px] items-center gap-2.5 text-[15px] text-[var(--text-primary)] underline decoration-[var(--border-strong)] decoration-1 underline-offset-4 transition-colors hover:decoration-current md:text-base'
const FIELD = 'mt-2 block w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-3 text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] transition-colors focus:border-[var(--green)]'

// Phone numbers and email addresses keep their left-to-right order inside Arabic text.
function Ltr({ children }) {
  return <span dir="ltr" style={ISOLATE}>{children}</span>
}

// Everything needed to visit or get in touch: the open showroom, one button to
// book a session, and the phone and email for anyone who'd rather use those.
function Visit({ showroom }) {
  const { t, language } = useSite()

  return (
    <section className="py-8 md:py-16 lg:py-20">
      <div className={`${CONTAINER} grid items-center gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-16`}>
        <div className="mx-auto w-full max-w-[480px] text-center">
          <h1 className="font-serif text-[1.75rem] font-light leading-tight text-[var(--text-primary)] md:text-5xl md:leading-tight">
            {t('contactUs')}
          </h1>
          <p className={`${BLOCK_BODY} text-balance`}>{t('contactIntro')}</p>

          <h2 className="mt-8 text-[15px] font-medium text-[var(--text-primary)] md:mt-10 md:text-base">{t('showroom')}</h2>
          <address className={`${BODY} mt-1 text-balance not-italic`}>{t(showroom.addressKey)}</address>
          <p className={BODY}>{t('showroomHours')}</p>
          <ShowroomStatus className="mt-1 justify-center text-[15px] font-medium leading-7 text-[var(--green-text)] lg:text-base" />

          <div className="mt-6 flex flex-wrap justify-center gap-3 md:mt-8">
            <a href={whatsappLink(genericBookingMessage(language))} target="_blank" rel="noreferrer" className={`${PRIMARY_PILL} w-full sm:w-auto`}>
              <WhatsAppIcon className="h-5 w-5" />
              {t('bookSession')}
            </a>
            <a href={showroom.mapsLink} target="_blank" rel="noreferrer" className={`${SECONDARY_PILL} w-full sm:w-auto`}>
              {t('getDirections')}
            </a>
          </div>

          <ul role="list" className="mt-6 flex flex-wrap justify-center gap-x-8 md:mt-8">
            <li>
              <a href={CONTACT_PHONE_TEL} className={DETAIL_LINK}>
                <PhoneIcon className="h-4 w-4 shrink-0" />
                <span className="sr-only">{t('call')} </span>
                <Ltr>{CONTACT_PHONE_DISPLAY}</Ltr>
              </a>
            </li>
            <li>
              <a href={`mailto:${CONTACT_EMAIL}`} className={DETAIL_LINK}>
                <MailIcon className="h-4 w-4 shrink-0" />
                <span className="sr-only">{t('email')} </span>
                <Ltr>{CONTACT_EMAIL}</Ltr>
              </a>
            </li>
          </ul>
        </div>

        <picture>
          <source srcSet="/images/contact-showroom.webp" type="image/webp" />
          <img
            src="/Contact%20Page%20Pic.jpg"
            alt={t('contactImageAlt')}
            width="1200"
            height="1200"
            decoding="async"
            className="aspect-[4/3] h-auto w-full object-cover object-[50%_70%] lg:aspect-square"
          />
        </picture>
      </div>
    </section>
  )
}

function MessageBuilder() {
  const { t, tf } = useSite()
  const [topic, setTopic] = useState(null)
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')
  const [notice, setNotice] = useState(null) // 'sent' | 'limited' | null
  const chipRefs = useRef([])

  const chooseTopic = (index) => {
    const next = (index + TOPICS.length) % TOPICS.length
    setTopic(TOPICS[next])
    chipRefs.current[next]?.focus()
  }

  // Radio group keys: arrows move and select, following the reading direction.
  const onChipKeyDown = (event, index) => {
    const rtl = document.documentElement.dir === 'rtl'
    const steps = { ArrowDown: 1, ArrowUp: -1, ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }
    if (event.key in steps) {
      event.preventDefault()
      chooseTopic(index + steps[event.key])
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault()
      chooseTopic(event.key === 'Home' ? 0 : TOPICS.length - 1)
    }
  }

  // Greeting, then only the lines that have something in them.
  const buildMessage = () => {
    const lines = [t('contactGenericMessage')]
    if (topic) lines.push(tf('builderTopicLine', { topic: t(topic) }))
    if (name.trim()) lines.push(tf('builderNameLine', { name: name.trim() }))
    const text = lines.join('\n')
    return message.trim() ? `${text}\n\n${message.trim()}` : text
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    if (event.currentTarget.elements.website?.value) return // honeypot: bots fill it, people never see it

    let lastSent = 0
    try { lastSent = Number(window.localStorage.getItem(CONTACT_RATE_LIMIT_KEY) || 0) } catch { /* storage off */ }
    if (Date.now() - lastSent < CONTACT_RATE_LIMIT_MS) {
      setNotice('limited')
      return
    }

    window.open(whatsappLink(buildMessage()), '_blank', 'noopener,noreferrer')
    countWhatsApp()
    try { window.localStorage.setItem(CONTACT_RATE_LIMIT_KEY, String(Date.now())) } catch { /* storage off */ }
    // No "sent" screen: we can't know if it was sent. The typed text stays in the fields.
    setNotice('sent')
  }

  const [afterBefore, afterAfter = ''] = t('builderAfter').split('{phone}')
  const nearLimit = message.length > MESSAGE_WARN

  return (
    <section aria-labelledby="builder-title" className={`${BLOCK_Y} bg-[var(--surface-muted)]`}>
      <div className={CONTAINER}>
        <div className={BLOCK_TEXT}>
          <h2 id="builder-title" className={BLOCK_H2}>{t('builderTitle')}</h2>
          <p className={`${BLOCK_BODY} text-balance`}>{t('builderIntro')}</p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mx-auto mt-8 max-w-[560px] md:mt-10">
          <p id="topic-label" className="text-sm font-medium text-[var(--text-primary)]">{t('builderTopic')}</p>
          <div role="radiogroup" aria-labelledby="topic-label" className="mt-3 flex flex-wrap gap-2">
            {TOPICS.map((key, index) => {
              const selected = topic === key
              const focusable = topic ? selected : index === 0
              return (
                <button
                  key={key}
                  ref={(element) => { chipRefs.current[index] = element }}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  tabIndex={focusable ? 0 : -1}
                  onClick={() => setTopic(key)}
                  onKeyDown={(event) => onChipKeyDown(event, index)}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-sm transition-colors duration-200 ${selected
                    ? 'border-transparent bg-[var(--green)] text-white'
                    : 'border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--green)]'}`}
                >
                  {selected && (
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg>
                  )}
                  {t(key)}
                </button>
              )
            })}
          </div>

          <div className="mt-8">
            <label htmlFor="builder-name" className="block text-sm font-medium text-[var(--text-primary)]">{t('contactName')}</label>
            <input
              id="builder-name"
              name="name"
              autoComplete="name"
              placeholder={t('contactNamePlaceholder')}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className={`${FIELD} min-h-[48px]`}
            />
          </div>

          <div className="mt-6">
            <label htmlFor="builder-message" className="block text-sm font-medium text-[var(--text-primary)]">{t('yourMessage')}</label>
            <textarea
              id="builder-message"
              name="message"
              rows="3"
              maxLength={MESSAGE_MAX}
              placeholder={t('yourMessagePlaceholder')}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              aria-describedby="builder-count"
              className={`${FIELD} resize-y leading-7`}
            />
            <p id="builder-count" className="mt-2 text-end text-xs tabular-nums text-[var(--burgundy-text)]">
              {nearLimit && `${message.length} / ${MESSAGE_MAX}`}
            </p>
          </div>

          {/* Honeypot: hidden from people and screen readers. */}
          <label className="contact-honeypot" aria-hidden="true">
            <span>Website</span>
            <input name="website" tabIndex="-1" autoComplete="off" />
          </label>

          {notice === 'limited' && (
            <p role="alert" className="mt-6 text-sm text-[var(--burgundy-text)]">{t('contactRateLimited')}</p>
          )}

          <button type="submit" className={`${PRIMARY_PILL} mt-6 w-full`}>
            <WhatsAppIcon className="h-5 w-5" />
            {t('sendOnWhatsApp')}
          </button>

          <p role="status" className="mt-4 text-center text-sm leading-6 text-[var(--text-secondary)]">
            {notice === 'sent' && (
              <>
                {afterBefore}
                <a href={CONTACT_PHONE_TEL} className="py-2 font-medium text-[var(--green-text)] underline underline-offset-4">
                  <Ltr>{CONTACT_PHONE_DISPLAY}</Ltr>
                </a>
                {afterAfter}
              </>
            )}
          </p>
        </form>
      </div>
    </section>
  )
}

// A showroom that isn't open yet: no hours or phone, so nobody drives there for nothing.
function ComingShowroom({ showroom }) {
  const { t } = useSite()
  return (
    <section className={BLOCK_Y}>
      <div className={`${CONTAINER} text-center`}>
        <p className={BODY}>{t('openingSoon')}</p>
        <h2 className={BLOCK_H2}>{t('secondShowroom')}</h2>
        <address className={`${BLOCK_BODY} not-italic`}>{t(showroom.addressKey)}</address>
        <a href={showroom.mapsLink} target="_blank" rel="noreferrer" className={UNDERLINE_LINK}>{t('seeOnMap')}</a>
      </div>
    </section>
  )
}

function Faq() {
  const { t } = useSite()
  if (CONTACT_FAQ.length === 0) return null

  return (
    <section aria-labelledby="faq-title" className="border-t border-[var(--border)]">
      <div className={`${CONTAINER} py-10 md:py-16`}>
        <h2 id="faq-title" className={H2}>{t('faqTitle')}</h2>
        <div className="mt-6 max-w-3xl border-t border-[var(--border-strong)] md:mt-8">
          {CONTACT_FAQ.map((item) => (
            <details key={item.questionKey} className="group border-b border-[var(--border-strong)]">
              <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-4 py-3 text-[15px] font-medium text-[var(--text-primary)] md:text-base [&::-webkit-details-marker]:hidden">
                {t(item.questionKey)}
                <ChevronIcon className="h-5 w-5 transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <p className={`${BODY} pb-5`}>{t(item.answerKey)}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

export default function Contact() {
  const open = SHOWROOMS.find((showroom) => !showroom.openingSoon)

  return (
    <div className="contact-page bg-[var(--bg)]">
      <SEO route="/contact" />
      <Visit showroom={open} />
      <MessageBuilder />
      {SHOWROOMS.filter((showroom) => showroom.openingSoon).map((showroom) => <ComingShowroom key={showroom.id} showroom={showroom} />)}
      <Faq />
    </div>
  )
}
