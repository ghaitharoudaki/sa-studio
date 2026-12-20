// Swatch textures for the 3D viewer. Each swatch image is downloaded once per
// session; every mesh gets its own configured clone (repeat, wrap, colour
// space, anisotropy), and the previous texture stays on screen until the next
// one has loaded. A product photo standing in for a swatch is trimmed and
// cropped to a square first (see lib/photoSwatch.js).
import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import { useThree } from '@react-three/fiber'
import { CanvasTexture, RepeatWrapping, SRGBColorSpace, TextureLoader } from 'three'
import { photoSwatchCanvas } from '../../lib/photoSwatch'
import { makeFabricMaterial, setFabricMap } from './fabricMaterials'

const swatchLoader = new TextureLoader().setCrossOrigin('anonymous')
const swatches = new Map()

function loadSwatch(url, photo) {
  const key = `${photo ? 'photo' : 'swatch'} ${url}`
  if (!swatches.has(key)) {
    const promise = photo
      ? photoSwatchCanvas(url).then((canvas) => new CanvasTexture(canvas))
      : swatchLoader.loadAsync(url)
    promise.catch(() => swatches.delete(key))
    swatches.set(key, promise)
  }
  return swatches.get(key)
}

// All geometry in the viewer uses glTF's UV convention (v runs down the
// image), so swatches are never flipped.
function configuredClone(base, repeatX, repeatY, maxAnisotropy) {
  const texture = base.clone()
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.repeat.set(repeatX, repeatY)
  texture.colorSpace = SRGBColorSpace
  texture.flipY = false
  texture.anisotropy = Math.min(8, maxAnisotropy)
  texture.needsUpdate = true
  return texture
}

export function useFabricTexture(url, photo, repeatX, repeatY = repeatX, { onShown, onError } = {}) {
  const gl = useThree((state) => state.gl)
  const invalidate = useThree((state) => state.invalidate)
  const [current, setCurrent] = useState({ texture: null, url: '', error: null })
  const reportShown = useEffectEvent((shownUrl) => onShown?.(shownUrl))
  const reportError = useEffectEvent((failedUrl, error) => onError?.(failedUrl, error))

  useEffect(() => {
    if (!url) return undefined
    let cancelled = false
    loadSwatch(url, photo).then(
      (base) => {
        if (cancelled) return
        const texture = configuredClone(base, repeatX, repeatY, gl.capabilities.getMaxAnisotropy())
        setCurrent({ texture, url, error: null })
      },
      (error) => {
        if (cancelled) return
        // Keep showing the previous swatch if there is one.
        setCurrent((previous) => (previous.texture ? previous : { texture: null, url, error }))
        reportError(url, error)
      },
    )
    return () => {
      cancelled = true
    }
  }, [url, photo, repeatX, repeatY, gl])

  // Each clone is disposed once it has been replaced, or when the scene closes.
  useEffect(() => {
    const { texture } = current
    if (!texture) return undefined
    reportShown(current.url)
    invalidate()
    return () => texture.dispose()
  }, [current, invalidate])

  return current
}

// A fabric material for one scene, with the swatch on it. Throws (to the
// scene's error boundary) only if the very first swatch fails to load.
export function useFabricSurface({ url, photo = false, scene, tier, repeatX, repeatY = repeatX, callbacks }) {
  const material = useMemo(() => makeFabricMaterial(scene, tier), [scene, tier])
  const { texture, error } = useFabricTexture(url, photo, repeatX, repeatY, callbacks)

  useEffect(() => {
    setFabricMap(material, texture)
  }, [material, texture])

  useEffect(() => () => material.dispose(), [material])

  if (error && !texture) throw error
  return { material, ready: Boolean(texture) }
}
