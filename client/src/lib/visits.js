// Visitor numbers, shown in the Vercel dashboard under Analytics. No cookies.
//
// Only these addresses are ever reported. The admin area's address is secret and
// falls through to "not found" in the router, so anything not listed is never sent.
const PUBLIC_PAGE = /^(?:\/ar)?(?:\/(?:collections(?:\/[^/]+)?|favorites|design-your-room|about|contact|privacy)?\/?)?$/

export const isPublicPage = (pathname) => PUBLIC_PAGE.test(pathname)

// Keeps campaign tags (?utm_source=instagram) and drops everything else, such as search words.
export function withoutPrivateQuery(address) {
  const url = new URL(address)
  for (const key of [...url.searchParams.keys()]) {
    if (!key.startsWith('utm_')) url.searchParams.delete(key)
  }
  url.hash = ''
  return url.toString()
}

const report = (prefix) => {
  const { pathname } = window.location
  if (isPublicPage(pathname)) window.va?.('pageview', { path: `${prefix}${pathname}` })
}

export const countVisit = () => report('')

// shortcut: a WhatsApp press is recorded as a visit to "/whatsapp/<page>", because
// Vercel only counts button presses on its paid plan. Use va('event') if that changes.
export const countWhatsApp = () => report('/whatsapp')

if (import.meta.env?.PROD) {
  window.va = function va() { (window.vaq = window.vaq || []).push(arguments) }
  window.va('beforeSend', (event) => ({ ...event, url: withoutPrivateQuery(event.url) }))
  const script = document.createElement('script')
  script.src = '/_vercel/insights/script.js'
  script.defer = true
  script.dataset.disableAutoTrack = '1'
  document.head.append(script)
  // Every WhatsApp link on the site, wherever it is.
  document.addEventListener('click', (event) => {
    if (event.target.closest?.('a[href^="https://wa.me/"]')) countWhatsApp()
  }, true)
}
