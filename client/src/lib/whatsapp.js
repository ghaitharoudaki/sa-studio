import { WHATSAPP_BASE } from '../data/fabrics'

// A wa.me link that opens WhatsApp with the message already typed.
// Build the message from translated templates, in the page language.
export const whatsappLink = (message = '') => (
  message ? `${WHATSAPP_BASE}?text=${encodeURIComponent(message)}` : WHATSAPP_BASE
)
