// Display form of a collection name. Some brand sites give names in lower
// case ("alaya", "les forets"); those get a capital on each word so they sit
// well next to the rest. Names with any capital letter are left as written.
export function prettyCollection(name = '') {
  const text = String(name ?? '').trim().replace(/\s+/g, ' ')
  if (!text || text !== text.toLocaleLowerCase() || text === text.toLocaleUpperCase()) return text
  return text.replace(/(^|[\s\-(])(\p{L})/gu, (_, before, letter) => before + letter.toLocaleUpperCase())
}
