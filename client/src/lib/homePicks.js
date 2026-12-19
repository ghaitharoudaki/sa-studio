// Which catalogue items the home page shows. Only existing catalogue images are used.

const FEATURED_COUNT = 3
const TILE_COUNT = 3

// Block 1: the featured designs, or the first ones if none are marked featured.
export function pickFeatured(fabrics = []) {
  const featured = fabrics.filter((fabric) => fabric.featured)
  return (featured.length > 0 ? featured : fabrics).slice(0, FEATURED_COUNT)
}

// Block 4: the newest designs with a picture that block 1 doesn't already show.
export function pickTileImages(fabrics = []) {
  const shown = new Set(pickFeatured(fabrics).map((fabric) => fabric.id))
  return [...fabrics]
    .filter((fabric) => fabric.image && !shown.has(fabric.id))
    .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
    .slice(0, TILE_COUNT)
    .map((fabric) => fabric.image)
}
