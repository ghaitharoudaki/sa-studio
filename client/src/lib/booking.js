import { fabricPageUrl } from './fabricUrl'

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

// WhatsApp messages asking to book a session at the showroom.
//
// "Hello, I'd like to book a session at your showroom to see VALARTA in Noir
// (Linefolia collection). <link>"
//
// pillow: { fabric, colorName } for a border shown on a pillow in that fabric.
export const fabricBookingMessage = (fabric, { colorName = '', language = 'en', pillow = null } = {}) => {
  const url = [fabric, pillow?.fabric].filter(Boolean).map((entry) => fabricPageUrl(entry, language)).join('\n')
  const cushion = pillow ? describeFabric(pillow.fabric, pillow.colorName, language) : ''
  if (language === 'ar') {
    return `مرحباً، أرغب بحجز جلسة في صالة العرض لرؤية ${describeFabric(fabric, colorName, language)}${cushion && ` على وسادة من ${cushion}`}.\n${url}`
  }
  return `Hello, I'd like to book a session at your showroom to see ${describeFabric(fabric, colorName, language)}${cushion && `, on a pillow in ${cushion}`}.\n${url}`
}

// One message for a saved list: each fabric's name, collection and link.
export const favoritesBookingMessage = (fabrics = [], language = 'en') => {
  const lines = fabrics.map((fabric, index) => `${index + 1}. ${describeFabric(fabric, '', language)}\n${fabricPageUrl(fabric, language)}`)
  const single = fabrics.length === 1
  const intro = language === 'ar'
    ? (single ? 'مرحباً، أرغب بحجز جلسة في صالة العرض لرؤية هذا القماش:' : `مرحباً، أرغب بحجز جلسة في صالة العرض لرؤية هذه الأقمشة (${fabrics.length}):`)
    : (single ? "Hello, I'd like to book a session at your showroom to see this fabric:" : `Hello, I'd like to book a session at your showroom to see these ${fabrics.length} fabrics:`)
  return `${intro}\n\n${lines.join('\n\n')}`
}

// Sizes typed into "How much do I need?", asking the studio for the real quantity.
export const quantityMessage = (fabric, { sizes, estimate = '', colorName = '', language = 'en' }) => {
  const lines = language === 'ar'
    ? [`مرحباً، أرغب بمعرفة الكمية التي أحتاجها من ${describeFabric(fabric, colorName, language)}.`, sizes, estimate && `${estimate} (تقدير من الموقع)`, 'هل يمكنكم تأكيد الكمية الفعلية؟']
    : [`Hello, I'd like to know how much I need of ${describeFabric(fabric, colorName, language)}.`, sizes, estimate && `${estimate} (website estimate)`, 'Could you confirm the real quantity?']
  return [...lines, fabricPageUrl(fabric, language)].filter(Boolean).join('\n')
}

export const genericBookingMessage = (language = 'en') => (language === 'ar'
  ? 'مرحباً، أرغب بحجز جلسة في صالة عرض SA Studio.'
  : "Hello, I'd like to book a session at the SA Studio showroom.")

export { fabricPageUrl }
export { whatsappLink } from './whatsapp'
