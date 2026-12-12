import { SITE_URL, localizedPath } from '../seo/siteMeta'
import { WHATSAPP_BASE } from '../data/fabrics'

// Address of a fabric page in the visitor's language, for the WhatsApp message.
export const fabricPageUrl = (fabric, language = 'en') => (
  `${SITE_URL}${localizedPath(`/collections/${encodeURIComponent(fabric.id)}`, language)}`
)

const describeFabric = (fabric, colorName, language) => {
  const name = fabric.name
  if (language === 'ar') {
    let text = `قماش ${name}`
    if (colorName) text += ` بلون ${colorName}`
    if (fabric.collection) text += ` من مجموعة ${fabric.collection}`
    return text
  }
  let text = name
  if (colorName) text += ` in ${colorName}`
  if (fabric.collection) text += ` (${fabric.collection} collection)`
  return text
}

// "Hello, I'd like a quote for VALARTA in Noir (Linefolia collection). <link>"
export const fabricQuoteMessage = (fabric, { colorName = '', language = 'en' } = {}) => {
  const url = fabricPageUrl(fabric, language)
  if (language === 'ar') {
    return `مرحباً، أرغب بعرض سعر ل${describeFabric(fabric, colorName, language)}.\n${url}`
  }
  return `Hello, I'd like a quote for ${describeFabric(fabric, colorName, language)}.\n${url}`
}

// One message for a saved list: each fabric's name, collection and link.
export const favoritesQuoteMessage = (fabrics = [], language = 'en') => {
  const lines = fabrics.map((fabric, index) => `${index + 1}. ${describeFabric(fabric, '', language)}\n${fabricPageUrl(fabric, language)}`)
  const single = fabrics.length === 1
  const intro = language === 'ar'
    ? (single ? 'مرحباً، أرغب بعرض سعر لهذا القماش المحفوظ:' : `مرحباً، أرغب بعرض سعر لهذه الأقمشة المحفوظة (${fabrics.length}):`)
    : (single ? "Hello, I'd like a quote for this saved fabric:" : `Hello, I'd like a quote for these ${fabrics.length} saved fabrics:`)
  return `${intro}\n\n${lines.join('\n\n')}`
}

export const genericQuoteMessage = (language = 'en') => (language === 'ar'
  ? 'مرحباً، أرغب بطلب عرض سعر من SA Studio.'
  : 'Hello, I would like to request a quotation from SA Studio.')

export const whatsappLink = (message) => `${WHATSAPP_BASE}?text=${encodeURIComponent(message)}`
