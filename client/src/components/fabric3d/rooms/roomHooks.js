// Helpers shared by the room view's parts and layouts.
import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { MeshStandardMaterial } from 'three'
import { loadModel } from '../loadModel'
import { MODELS, ROOM_MODELS } from '../models'

// Starts loading a layout's models at once, so they arrive together rather
// than one after another. 'loungeChair' is the site's own chair model.
export function preloadRoomModels(keys) {
  for (const key of keys) loadModel(key === 'loungeChair' ? MODELS.loungeChair.url : ROOM_MODELS[key])
}

// One material for a room's paint, recoloured in place when the backdrop
// shade slider moves.
export function usePaint(colour, roughness = 0.92) {
  const invalidate = useThree((state) => state.invalidate)
  const material = useMemo(() => new MeshStandardMaterial({ roughness, metalness: 0 }), [roughness])
  useEffect(() => {
    material.color.set(colour)
    invalidate()
  }, [material, colour, invalidate])
  useEffect(() => () => material.dispose(), [material])
  return material
}

// A plain material in a fixed colour, disposed with the component.
export function useFixedMaterial(colour, roughness) {
  const material = useMemo(() => new MeshStandardMaterial({ color: colour, roughness, metalness: 0 }), [colour, roughness])
  useEffect(() => () => material.dispose(), [material])
  return material
}
