import { useRef, useState } from 'react'
import { CONTACT_EMAIL, CONTACT_PHONE_DISPLAY, CONTACT_PHONE_TEL, SHOWROOMS } from '../data/fabrics'
import { CONTACT_FAQ } from '../data/homeContent'
import { useSite } from '../context/SiteContext'
import SEO from '../components/SEO'
import ShowroomStatus from '../components/ShowroomStatus'
import { ChevronIcon, MailIcon, PhoneIcon, WhatsAppIcon } from '../components/home/Icons'
import { BODY, CONTAINER, EYEBROW, H2, ISOLATE, PRIMARY_PILL, SECONDARY_PILL } from '../components/home/ui'
import { whatsappLink } from '../lib/whatsapp'
import { CONTACT_RATE_LIMIT_KEY, CONTACT_RATE_LIMIT_MS } from '../lib/contactValidation'

const SECTION = `${CONTAINER} py-10 md:py-16`
const TOPICS = ['topicVisit', 'topicProject', 'topicFabric', 'topicTrade', 'topicOther']
const MESSAGE_MAX = 1000
const MESSAGE_WARN = 900

const QUICK_CARD = 'flex min-h-[64px] items-center gap-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-3 md:min-h-[88px] md:gap-4 md:p-5 transition-colors duration-200 hover:border-[var(--green)]'
const FIELD = 'mt-2 block w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-3 text-base text-[var(--text-primary)] transition-colors focus:border-[var(--green)]'

// Phone numbers and email addresses keep their left-to-right order inside Arabic text.
function Ltr({ children }) {
  return <span dir="ltr" style={ISOLATE}>{children}</span>
}

function QuickContact() {
  const { t } = useSite()
  const cards = [
    { key: 'whatsapp', href: whatsappLink(t('contactGenericMessage')), external: true, icon: WhatsAppIcon, label: t('whatsapp'), detail: CONTACT_PHONE_DISPLAY },
    { key: 'call', href: CONTACT_PHONE_TEL, icon: PhoneIcon, label: t('call'), detail: CONTACT_PHONE_DISPLAY },
    { key: 'email', href: `mailto:${CONTACT_EMAIL}`, icon: MailIcon, label: t('email'), detail: CONTACT_EMAIL },
  ]

  return (
    <ul role="list" className="mt-8 grid gap-3 sm:grid-cols-3 md:mt-10">
      {cards.map((card) => {
        const Icon = card.icon
        return (
          <li key={card.key}>
            <a href={card.href} className={QUICK_CARD} {...(card.external ? { target: '_blank', rel: 'noreferrer' } : {})}>
              <Icon className="h-5 w-5 shrink-0 text-[var(--green-text)] md:h-6 md:w-6" />
              <span className="min-w-0">
                <span className="block text-[15px] font-medium text-[var(--text-primary)] md:text-base">{card.label}</span>
                <span className="block text-[13px] text-[var(--text-secondary)] [overflow-wrap:anywhere] md:text-sm"><Ltr>{card.detail}</Ltr></span>
              </span>
            </a>
          </li>
        )
      })}
    </ul>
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
    try { window.localStorage.setItem(CONTACT_RATE_LIMIT_KEY, String(Date.now())) } catch { /* storage off */ }
    // No "sent" screen: we can't know if it was sent. The typed text stays in the fields.
    setNotice('sent')
  }

  const [afterBefore, afterAfter = ''] = t('builderAfter').split('{phone}')
  const nearLimit = message.length > MESSAGE_WARN

  return (
    <section aria-labelledby="builder-title" className="border-t border-[var(--border)]">
      <div className={`${SECTION} grid gap-8 md:gap-10 lg:grid-cols-2 lg:gap-14`}>
        <div>
          <h2 id="builder-title" className={`${H2} max-w-md`}>{t('builderTitle')}</h2>
          <p className={`${BODY} mt-4 max-w-md`}>{t('builderIntro')}</p>

          <form onSubmit={handleSubmit} noValidate className="mt-6 max-w-2xl md:mt-8">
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
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                aria-describedby="builder-count"
                className={`${FIELD} resize-y leading-7`}
              />
              <p id="builder-count" className={`mt-2 text-end text-xs tabular-nums ${nearLimit ? 'text-[var(--burgundy-text)]' : 'text-[var(--text-secondary)]'}`}>
                {message.length} / {MESSAGE_MAX}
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
  
            <button type="submit" className={`${PRIMARY_PILL} mt-6 w-full sm:w-auto`}>
              <WhatsAppIcon className="h-5 w-5" />
              {t('sendOnWhatsApp')}
            </button>
  
            <p role="status" className="mt-4 text-sm leading-6 text-[var(--text-secondary)]">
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

        {/* After the form on phones, beside it (start side) on desktop */}
        <div className="overflow-hidden rounded-2xl bg-[var(--surface-muted)] lg:order-first">
          <img
            src="/Contact%20Page%20Pic.jpg"
            alt={t('contactImageAlt')}
            loading="lazy"
            decoding="async"
            className="h-[360px] w-full object-cover lg:h-full lg:min-h-[560px]"
          />
        </div>
      </div>
    </section>
  )
}

function ShowroomCard({ showroom }) {
  const { t } = useSite()
  const soon = Boolean(showroom.openingSoon)

  return (
    <article
      className={`rounded-2xl border border-[var(--border)] p-5 md:p-6 lg:p-8 ${soon
        ? 'bg-[var(--surface-muted)]'
        : 'border-s-4 border-s-[var(--green)] bg-[var(--surface)]'}`}
    >
      <p className={EYEBROW}>{t(showroom.areaKey)}</p>
      <h3 className="mt-2 font-serif text-xl leading-tight text-[var(--text-primary)] md:mt-3 md:text-3xl">{t(showroom.nameKey)}</h3>
      {soon && (
        <p className="mt-4 inline-flex rounded-full border border-[var(--border-strong)] px-3 py-1 text-xs font-medium text-[var(--text-primary)]">
          {t('openingSoon')}
        </p>
      )}
      <address className={`${BODY} mt-4 not-italic`}>{t(showroom.addressKey)}</address>
      {/* No hours or phone until it opens, so nobody drives there for nothing. */}
      {!soon && <p className={BODY}>{t('showroomHours')}</p>}
      {!soon && <ShowroomStatus className="mt-1 text-[15px] font-medium leading-7 text-[var(--green-text)] lg:text-base" />}

      <div className="mt-6 flex flex-wrap gap-3">
        <a href={showroom.mapsLink} target="_blank" rel="noreferrer" className={soon ? SECONDARY_PILL : PRIMARY_PILL}>
          {t('getDirections')}
        </a>
        {!soon && (
          <a href={CONTACT_PHONE_TEL} className={SECONDARY_PILL}>
            <PhoneIcon className="h-4 w-4" />
            {t('call')}
          </a>
        )}
      </div>
    </article>
  )
}

function Faq() {
  const { t } = useSite()
  if (CONTACT_FAQ.length === 0) return null

  return (
    <section aria-labelledby="faq-title" className="border-t border-[var(--border)]">
      <div className={SECTION}>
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
  const { t } = useSite()
  // The open showroom comes first (on phones it is the first card you see).
  const showrooms = [...SHOWROOMS].sort((a, b) => Number(Boolean(a.openingSoon)) - Number(Boolean(b.openingSoon)))

  return (
    <div className="contact-page bg-[var(--bg)]">
      <SEO route="/contact" />

      <section className={SECTION}>
        <p className={EYEBROW}>{t('contactEyebrow')}</p>
        <h1 className="mt-3 font-serif text-[1.75rem] font-normal leading-tight text-[var(--text-primary)] md:mt-4 md:text-6xl">
          {t('contactUs')}
        </h1>
        <p className={`${BODY} mt-4 max-w-xl md:mt-5`}>{t('contactIntro')}</p>
        <QuickContact />
      </section>

      <MessageBuilder />

      <section aria-labelledby="showrooms-title" className="border-t border-[var(--border)]">
        <div className={SECTION}>
          <h2 id="showrooms-title" className={H2}>{t('visitDamascus')}</h2>
          <div className="mt-6 grid gap-4 md:mt-8 md:grid-cols-2 md:gap-6">
            {showrooms.map((showroom) => <ShowroomCard key={showroom.id} showroom={showroom} />)}
          </div>
        </div>
      </section>

      <Faq />
    </div>
  )
}
