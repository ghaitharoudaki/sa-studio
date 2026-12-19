// Bold the exact phrases given, inside a translated sentence, without splitting
// the translation into fragments. A phrase that isn't in the text is skipped,
// so a reworded translation simply shows no bold.
export function renderEmphasis(text, phrases = []) {
  const found = phrases.filter((phrase) => phrase && text.includes(phrase))
  if (found.length === 0) return text

  const escaped = found.map((phrase) => phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const parts = text.split(new RegExp(`(${escaped.join('|')})`, 'g'))
  return parts.map((part, index) => (found.includes(part)
    ? <strong key={index} className="font-medium text-[var(--text-primary)]">{part}</strong>
    : part))
}
