// How a catalogue fabric is drawn in the room designer: its texture and real
// scale, by the same rules as the fabric page's 3D preview. No three.js here,
// so the page can use it to list only fabrics that can be shown.
import { getRepeatCm, mainTexture, panelHeightCm, photoTileCm, sceneForCategory } from '../../lib/swatch'

const SCENES = { couch: 'sofa', wall: 'wall' }

const categoryFor = (fabric, target) => (fabric?.categories || []).find((category) => sceneForCategory(category) === SCENES[target])

export const canCover = (fabric, target) => Boolean(categoryFor(fabric, target) && mainTexture(fabric))

// { url, photo, repeatCm, panelCm } for 'couch' or 'wall', or null. A wallpaper
// known only from a photo hangs the full height of this room's wall (a mural,
// at its own stated height).
export function finishFor(fabric, target, wallHeight = 0) {
  const texture = canCover(fabric, target) ? mainTexture(fabric) : null
  if (!texture) return null
  const category = categoryFor(fabric, target)
  return {
    url: texture.url,
    photo: texture.photo,
    repeatCm: texture.photo ? photoTileCm(fabric, category) : getRepeatCm(fabric, category),
    panelCm: texture.photo && target === 'wall' ? panelHeightCm(fabric) || wallHeight * 100 : 0,
  }
}
