// How a catalogue fabric is drawn in the room designer: its texture and real
// scale, by the same rules as the fabric page's 3D preview. No three.js here,
// so the page can use it to list only fabrics that can be shown.
import { getRepeatCm, mainTexture, panelHeightCm, photoTileCm, sceneForCategory, textureForColor } from '../../lib/swatch'

// What each thing may be covered in, by the kind of 3D preview a fabric's
// categories give it. Pillows are made from upholstery or curtain fabrics.
const SCENES = { couch: ['sofa'], pillow: ['sofa', 'curtains'], curtains: ['curtains'], wall: ['wall'] }

const categoryFor = (fabric, target) => SCENES[target]
  .map((scene) => (fabric?.categories || []).find((category) => sceneForCategory(category) === scene))
  .find(Boolean)

export const canCover = (fabric, target) => Boolean(categoryFor(fabric, target) && mainTexture(fabric))

// look: { fabric, colour } (see lib/roomColours.js) or null. Gives
// { url, photo, repeatCm, panelCm }, or null for plain. A wallpaper known only
// from a photo hangs the full height of this room's wall (a mural, at its own
// stated height).
export function finishFor(look, target, wallHeight = 0) {
  if (!look || !canCover(look.fabric, target)) return null
  const { fabric, colour } = look
  const texture = textureForColor(fabric, colour)
  const category = categoryFor(fabric, target)
  return {
    url: texture.url,
    photo: texture.photo,
    repeatCm: texture.photo ? photoTileCm(fabric, category) : getRepeatCm(fabric, category),
    panelCm: texture.photo && target === 'wall' ? panelHeightCm(fabric) || wallHeight * 100 : 0,
  }
}
