// Finding a fabric and its colour from a room's covers. A cover holds the
// colour's name, not its id: ids change whenever a fabric is saved in the
// admin area. Pure functions, no React.

// Each colour with the name a room saves for it. A second colour with the same
// name gets a number, so both can be chosen.
export function namedColours(colours = []) {
  const seen = new Map()
  return colours.map((colour) => {
    const name = String(colour.color_name || '').trim() || '?'
    const count = (seen.get(name) || 0) + 1
    seen.set(name, count)
    return { name: count > 1 ? `${name} (${count})` : name, colour }
  })
}

export const findColour = (colours, name) => namedColours(colours).find((entry) => entry.name === name)?.colour || null

// The name of the colour with this photo, or '' (the main one).
export const colourFromPhoto = (colours, photo) => namedColours(colours).find(({ colour }) => colour.image === photo)?.name || ''

// Every cover in a room.
export const coversIn = (room) => [
  ...Object.values(room.walls).filter((wall) => wall.kind === 'wallpaper'),
  ...room.items.flatMap((item) => [item.cover, ...(item.pillows || []), item.curtains?.cover]),
].filter(Boolean)

export const fabricIdsIn = (room) => [...new Set(coversIn(room).map((cover) => cover.fabricId))].sort()

// What a cover looks like: { fabric, colour }, colour null for the main one.
// null means plain: no cover, a fabric that has left the catalogue, or a
// colour whose list hasn't arrived yet (never the wrong colour meanwhile). A
// colour that has been removed falls back to the main one.
// coloursById: Map of fabric id → its colours, for the lists that have loaded.
export function lookOf(cover, fabricsById, coloursById) {
  const fabric = cover && fabricsById.get(cover.fabricId)
  if (!fabric) return null
  if (!cover.colour) return { fabric, colour: null }
  const colours = coloursById.get(cover.fabricId)
  return colours ? { fabric, colour: findColour(colours, cover.colour) } : null
}
