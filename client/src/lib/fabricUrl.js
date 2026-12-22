import { SITE_URL, localizedPath } from '../seo/siteMeta.js'

// Address of a fabric page in the visitor's language, for WhatsApp messages.
export const fabricPageUrl = (fabric, language = 'en') => (
  `${SITE_URL}${localizedPath(`/collections/${encodeURIComponent(fabric.id)}`, language)}`
)
