// Tidies a spec value for the fabric page. Brand sites fill empty fields with
// zeros ("0,00 cm - 0.00 in"), and many give a weight as a bare number.

const UNIT = String.raw`(?:mm|cm|m|in|inch|inches|ft|"|')?`
const ZERO = String.raw`0+(?:[.,]0+)?\s*${UNIT}`
const ZERO_VALUE = new RegExp(String.raw`^[±~\s]*${ZERO}(?:\s*[-/|]\s*${ZERO})*\s*$`, 'i')
const BARE_NUMBER = /^[±~]?\s*\d+(?:[.,]\d+)?$/

// '' when the value says nothing (only zeros), else the value to show.
export function cleanSpecValue(key = '', value = '') {
  const text = String(value ?? '').trim()
  if (!text || text === '—' || text === '-' || ZERO_VALUE.test(text)) return ''
  if (/^weight$/i.test(String(key).trim()) && BARE_NUMBER.test(text)) return `${text} g/m²`
  return text
}
