// Spots fabrics that are already in the catalogue, whether they came from the
// importer or were typed in by hand before it existed.

export const matchKey = (value) => String(value || '')
  .toLowerCase()
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]/g, '')

const refKey = (value) => {
  const key = matchKey(value)
  return key.length >= 4 ? key : ''
}

// Collections are written differently by hand and by the importer
// ("Collection N° 8" and "Roberto Cavalli … Collection N° 8 - H 1,06"), so one
// name inside the other counts as the same collection. An empty one matches any.
const sameCollection = (a, b) => {
  const x = matchKey(a)
  const y = matchKey(b)
  return !x || !y || x.includes(y) || y.includes(x)
}

export function buildCatalogueIndex(fabrics = []) {
  const byRef = new Map()
  const byName = new Map()
  for (const fabric of fabrics) {
    for (const key of [refKey(fabric.reference), refKey(fabric.external_ref)]) {
      if (key && !byRef.has(key)) byRef.set(key, fabric)
    }
    const name = matchKey(fabric.name)
    if (!name) continue
    if (!byName.has(name)) byName.set(name, [])
    byName.get(name).push(fabric)
  }
  return { byRef, byName }
}

// The catalogue fabric this import would repeat. sure: same code, or same
// name in the same collection. Not sure: same name, another collection.
export function findInCatalogue(index, { name = '', reference = '', collection = '' } = {}) {
  if (!index) return null
  const nameKey = matchKey(name)
  for (const key of [refKey(reference), refKey(name)]) {
    const fabric = key && index.byRef.get(key)
    if (fabric) return { fabric, sure: true }
  }
  const sameName = [...(index.byName.get(nameKey) || []), ...(index.byName.get(refKey(reference)) || [])]
  if (!sameName.length) return null
  const close = sameName.find((fabric) => sameCollection(fabric.collection, collection))
  return close ? { fabric: close, sure: true } : { fabric: sameName[0], sure: false }
}

// Groups of catalogue fabrics that look like the same fabric entered twice:
// the same code, or the same name in the same collection.
export function findRepeats(fabrics = []) {
  const groups = new Map()
  const add = (key, fabric) => {
    if (!groups.has(key)) groups.set(key, [])
    const group = groups.get(key)
    if (!group.includes(fabric)) group.push(fabric)
  }
  for (const fabric of fabrics) {
    const ref = refKey(fabric.reference) || refKey(fabric.external_ref)
    if (ref) add(`ref:${ref}`, fabric)
    const name = matchKey(fabric.name)
    if (name) add(`name:${name}`, fabric)
  }
  const result = []
  const used = new Set()
  for (const [key, group] of groups) {
    let members = group
    // Same name: keep only those whose collections agree with the first.
    if (key.startsWith('name:')) members = group.filter((fabric) => sameCollection(fabric.collection, group[0].collection))
    members = members.filter((fabric) => !used.has(fabric.id))
    if (members.length < 2) continue
    members.forEach((fabric) => used.add(fabric.id))
    result.push(members)
  }
  return result
}
