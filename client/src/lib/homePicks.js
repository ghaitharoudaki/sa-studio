// Which catalogue items the home page shows. Only existing catalogue images are used.
import { canShowFabric3D, getScenesForFabric, mainTexture } from './swatch.js'

const FEATURED_COUNT = 3
const TILE_COUNT = 3

// Block 1: the featured designs, or the first ones if none are marked featured.
export function pickFeatured(fabrics = []) {
  const featured = fabrics.filter((fabric) => fabric.featured)
  return (featured.length > 0 ? featured : fabrics).slice(0, FEATURED_COUNT)
}

// Block 6: the newest designs with a picture that block 1 doesn't already show.
export function pickTileImages(fabrics = []) {
  const shown = new Set(pickFeatured(fabrics).map((fabric) => fabric.id))
  return [...fabrics]
    .filter((fabric) => fabric.image && !shown.has(fabric.id))
    .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
    .slice(0, TILE_COUNT)
    .map((fabric) => fabric.image)
}

// The 3D block: fabrics that can be shown in 3D, a different object (couch,
// curtain, wall…) each time while there is one. A proper 3D swatch looks better
// than a photo, so those come first, then the featured designs.
export function pickFor3D(fabrics = [], count = 4) {
  const rank = (fabric) => (mainTexture(fabric).photo ? 2 : 0) + (fabric.featured ? 0 : 1)
  const able = fabrics.filter(canShowFabric3D).sort((a, b) => rank(a) - rank(b))
  const seen = new Set()
  const fresh = able.filter((fabric) => {
    const [{ scene }] = getScenesForFabric(fabric)
    return !seen.has(scene) && seen.add(scene)
  })
  return [...fresh, ...able.filter((fabric) => !fresh.includes(fabric))].slice(0, count)
}
