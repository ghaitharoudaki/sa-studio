// Materials for the 3D fabric viewer (spec section 6.5). The swatch texture
// is set on `map` by useFabricSurface; materials are never rebuilt for a
// colour change.
import { Color, DoubleSide, MeshPhysicalMaterial, MeshStandardMaterial } from 'three'

// Per scene: physical material with sheen on high-tier devices, cheaper
// standard material on mid-tier ones. Paper has no sheen on either.
const FABRIC_LOOKS = {
  sofa: {
    // A white sheen of 0.6 washed colours out (QA, 24 Dec 2026): the
    // Céladon sofa read pale mint next to its mid-green swatch.
    high: { roughness: 0.85, sheen: 0.2, sheenRoughness: 0.5 },
    mid: { roughness: 0.9 },
  },
  curtains: {
    high: { roughness: 0.9, sheen: 0.35, sheenRoughness: 0.6, side: DoubleSide },
    mid: { roughness: 0.92, side: DoubleSide },
  },
  wall: {
    standard: { roughness: 0.75 },
  },
  loungeChair: {
    high: { roughness: 0.9, sheen: 0.2, sheenRoughness: 0.7 },
    mid: { roughness: 0.92 },
  },
  // Shaded with the pillow it is sewn onto (see borderPillow.js).
  borders: {
    high: { roughness: 0.75, sheen: 0.12, sheenRoughness: 0.4, vertexColors: true },
    mid: { roughness: 0.8, vertexColors: true },
  },
}

export function makeFabricMaterial(scene, tier) {
  const look = FABRIC_LOOKS[scene] || FABRIC_LOOKS.sofa
  if (look.standard) return new MeshStandardMaterial({ ...look.standard, metalness: 0 })
  if (tier === 'high') {
    return new MeshPhysicalMaterial({ ...look.high, metalness: 0, sheenColor: new Color('#ffffff') })
  }
  return new MeshStandardMaterial({ ...look.mid, metalness: 0 })
}

const FIXED_LOOKS = {
  walnut: { color: '#3B2A20', roughness: 0.6 },
  paint: { color: '#F2EFE8', roughness: 0.55 },
  floor: { color: '#D9D2C5', roughness: 0.95 },
  wall: { color: '#EFEAE1', roughness: 0.9 },
  linen: { color: '#E8E1D3', roughness: 0.9 },
}

export const makeFixedMaterial = (kind) => new MeshStandardMaterial({ ...FIXED_LOOKS[kind], metalness: 0 })

// Puts a swatch texture on a material in place. The shader only needs
// recompiling when the material goes from no map to a map (or back).
// Puts a model's own normal map (tufting, seams) under the swatch, or takes
// it off for a model without one.
export function setFabricNormalMap(material, normalMap) {
  if (material.normalMap === normalMap) return
  material.normalMap = normalMap || null
  material.needsUpdate = true
}

export function setFabricMap(material, texture) {
  if (material.map === texture) return
  const hadMap = Boolean(material.map)
  material.map = texture || null
  if (hadMap !== Boolean(texture)) material.needsUpdate = true
}
