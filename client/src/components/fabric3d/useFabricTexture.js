// Swatch textures for the 3D viewer. Each swatch image is downloaded once per
// session; every mesh gets its own configured clone (repeat, wrap, colour
// space, anisotropy), and the previous texture stays on screen until the next
// one has loaded. A product photo standing in for a swatch is trimmed and
// cropped to a square first; a mural's photo is used whole and hung full
// height (see lib/photoSwatch.js).
import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import { useThree } from '@react-three/fiber'
import { CanvasTexture, MirroredRepeatWrapping, RepeatWrapping, SRGBColorSpace, TextureLoader } from 'three'
import { photoPanelCanvas, photoSwatchCanvas } from '../../lib/photoSwatch'
import { makeFabricMaterial, setFabricMap, setFabricNormalMap } from './fabricMaterials'

const swatchLoader = new TextureLoader().setCrossOrigin('anonymous')
const swatches = new Map()

// mode: 'swatch' (a real 3D swatch), 'photo' (a photo as a square swatch) or
// 'panel' (a mural's whole photo).
function loadSwatch(url, mode) {
  const key = `${mode} ${url}`
  if (!swatches.has(key)) {
    const promise = mode === 'swatch'
      ? swatchLoader.loadAsync(url)
      : (mode === 'panel' ? photoPanelCanvas(url) : photoSwatchCanvas(url)).then((canvas) => new CanvasTexture(canvas))
    promise.catch(() => swatches.delete(key))
    swatches.set(key, promise)
  }
  return swatches.get(key)
}

// All geometry in the viewer uses glTF's UV convention (v runs down the
// image), so swatches are never flipped. A tiled swatch repeats repeatX ×
// repeatY times per UV unit. A mural or wall panel (panelHeightCm > 0) is that
// many cm tall in real life, keeps its proportions, hangs from the top (v = 0)
// and is centred on u = panelCentreM; it only goes on meshes with UVs in metres.
// A photo standing in for a swatch isn't a clean repeat, so it is mirrored at
// each edge instead: neighbouring copies meet without a hard seam or band.
function configuredClone(base, { repeatX, repeatY, panelHeightCm, panelCentreM, mirrored }, maxAnisotropy) {
  const texture = base.clone()
  const wrap = mirrored ? MirroredRepeatWrapping : RepeatWrapping
  texture.wrapS = wrap
  texture.wrapT = wrap
  if (panelHeightCm > 0) {
    const { width = 1, height = 1 } = base.image || {}
    const perMetreY = 100 / panelHeightCm
    const perMetreX = perMetreY * (height / width)
    texture.repeat.set(perMetreX, perMetreY)
    texture.offset.set(0.5 - panelCentreM * perMetreX, 0)
  } else {
    texture.repeat.set(repeatX, repeatY)
  }
  texture.colorSpace = SRGBColorSpace
  texture.flipY = false
  // Folds and seats are seen at a slant; full anisotropic filtering keeps the
  // pattern sharp there.
  texture.anisotropy = Math.min(16, maxAnisotropy)
  texture.needsUpdate = true
  return texture
}

export function useFabricTexture(url, { photo = false, repeatX = 1, repeatY = repeatX, panelHeightCm = 0, panelCentreM = 0 } = {}, { onShown, onError } = {}) {
  const gl = useThree((state) => state.gl)
  const invalidate = useThree((state) => state.invalidate)
  const [current, setCurrent] = useState({ texture: null, url: '', error: null })
  const reportShown = useEffectEvent((shownUrl) => onShown?.(shownUrl))
  const reportError = useEffectEvent((failedUrl, error) => onError?.(failedUrl, error))

  const mode = !photo ? 'swatch' : panelHeightCm > 0 ? 'panel' : 'photo'

  useEffect(() => {
    if (!url) return undefined
    let cancelled = false
    loadSwatch(url, mode).then(
      (base) => {
        if (cancelled) return
        const layout = { repeatX, repeatY, panelHeightCm: mode === 'panel' ? panelHeightCm : 0, panelCentreM, mirrored: mode !== 'swatch' }
        const texture = configuredClone(base, layout, gl.capabilities.getMaxAnisotropy())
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
  }, [url, mode, repeatX, repeatY, panelHeightCm, panelCentreM, gl])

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
// normalMap is a model's own surface detail (tufting, seams), kept under the
// swatch on its own UV set.
export function useFabricSurface({ url, photo = false, scene, tier, repeatX, repeatY = repeatX, panelHeightCm = 0, panelCentreM = 0, normalMap = null, callbacks }) {
  const material = useMemo(() => makeFabricMaterial(scene, tier), [scene, tier])
  const { texture, error } = useFabricTexture(url, { photo, repeatX, repeatY, panelHeightCm, panelCentreM }, callbacks)

  useEffect(() => {
    setFabricMap(material, texture)
  }, [material, texture])

  useEffect(() => {
    setFabricNormalMap(material, normalMap)
  }, [material, normalMap])

  useEffect(() => () => material.dispose(), [material])

  if (error && !texture) throw error
  return { material, ready: Boolean(texture) }
}
