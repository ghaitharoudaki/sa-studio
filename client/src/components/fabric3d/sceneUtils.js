// Small helpers shared by the viewer's scenes.
import { useEffect, useEffectEvent } from 'react'

// Clones a cached GLB scene for one mount. Parts whose material is named
// "fabric" get `fabric`; the rest get `other` when given, or keep their own.
// Geometry stays shared with the cache and is never disposed here.
export function cloneModel(scene, { fabric, other } = {}) {
  const clone = scene.clone(true)
  clone.traverse((object) => {
    if (!object.isMesh) return
    if (object.material?.name === 'fabric') {
      if (fabric) object.material = fabric
    } else if (other) {
      object.material = other
    }
  })
  return clone
}

// Calls onReady once `ready` turns true (models and swatches loaded).
export function useReportReady(ready, onReady) {
  const report = useEffectEvent(() => onReady?.())
  useEffect(() => {
    if (ready) report()
  }, [ready])
}

export function disposeAll(...items) {
  for (const item of items) item?.dispose?.()
}
