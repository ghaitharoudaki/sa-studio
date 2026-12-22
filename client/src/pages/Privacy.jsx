import SEO from '../components/SEO'

export default function Privacy() {
  return (
    <article className="mx-auto max-w-3xl px-6 py-16 lg:px-10 lg:py-24">
      <SEO route="/privacy" />
      <p className="eyebrow">SA Studio</p>
      <h1 className="mt-5 font-serif text-5xl font-light text-charcoal">Privacy Policy</h1>
      <p className="mt-6 text-sm leading-8 text-charcoal-light">Last updated: December 22, 2026</p>
      <div className="mt-10 space-y-8 text-sm leading-8 text-charcoal-light">
        <section>
          <h2 className="font-serif text-3xl text-charcoal">Information we collect</h2>
          <p className="mt-3">When you contact us or book a session, we collect the name, email address, subject and message you submit. We may also receive basic technical information needed to deliver the website securely.</p>
        </section>
        <section>
          <h2 className="font-serif text-3xl text-charcoal">How we use it</h2>
          <p className="mt-3">We use inquiry details only to respond to your request, discuss a project, or arrange a showroom session. We do not sell your personal data to third parties.</p>
        </section>
        <section>
          <h2 className="font-serif text-3xl text-charcoal">Visitor numbers</h2>
          <p className="mt-3">We count visits to see which fabrics people like and how they find us. Our hosting provider, Vercel, records the page viewed, the website you came from, your country, and your type of device and browser. We also count presses on our WhatsApp buttons, but not what you write. This uses no cookies and does not tell us who you are.</p>
        </section>
        <section>
          <h2 className="font-serif text-3xl text-charcoal">Retention and contact</h2>
          <p className="mt-3">We keep inquiry details only as long as reasonably needed to respond and maintain business records. To ask about your data or request deletion, email sameraroudaki@gmail.com.</p>
        </section>
      </div>
    </article>
  )
}
