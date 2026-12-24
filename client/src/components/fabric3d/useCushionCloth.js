// The cloth a cushion is covered in: a plain woven colour, or a catalogue
// fabric once its picture has loaded.
import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import { uvRepeat } from '../../lib/swatch'
import { makeFabricMaterial, setFabricMap } from './fabricMaterials'
import { PROCEDURAL_UV_METRES_PER_UNIT } from './models'
import { useFabricTexture } from './useFabricTexture'

const WEAVE_PX = 256
const WEAVE_THREADS = 64
const WEAVE_CM = 9

// A light linen weave that the plain colour shows through.
function makeWeave(anisotropy) {
  const canvas = document.createElement('canvas')
  canvas.width = WEAVE_PX
  canvas.height = WEAVE_PX
  const context = canvas.getContext('2d')
  const image = context.createImageData(WEAVE_PX, WEAVE_PX)
  const thread = WEAVE_PX / WEAVE_THREADS
  // Every thread is a little lighter or darker than the next, always the same way.
  const tone = (k) => ((Math.sin(k * 127.1) * 43758.5453) % 1) * 10
  for (let y = 0; y < WEAVE_PX; y += 1) {
    for (let x = 0; x < WEAVE_PX; x += 1) {
      const column = Math.floor(x / thread)
      const row = Math.floor(y / thread)
      const over = (column + row) % 2 === 0
      const across = over ? (x % thread) / thread : (y % thread) / thread
      const value = 222 + Math.sin(across * Math.PI) * 24 + (over ? tone(column) : tone(row + 91)) - (over ? 0 : 8)
      image.data.set([value, value, value, 255], (y * WEAVE_PX + x) * 4)
    }
  }
  context.putImageData(image, 0, 0)
  const texture = new CanvasTexture(canvas)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.repeat.setScalar(uvRepeat(PROCEDURAL_UV_METRES_PER_UNIT, WEAVE_CM))
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = Math.min(8, anisotropy)
  return texture
}

// finish: { url, photo, repeatCm } or null for plain. The
// geometry it goes on carries vertex colours.
export function useCushionCloth({ colour, finish, tier, callbacks }) {
  const gl = useThree((state) => state.gl)
  const invalidate = useThree((state) => state.invalidate)
  const weave = useMemo(() => makeWeave(gl.capabilities.getMaxAnisotropy()), [gl])
  const material = useMemo(() => {
    const made = makeFabricMaterial('sofa', tier)
    made.vertexColors = true
    // A full sheen turns the darker plain colours milky.
    if (made.sheen) made.sheen *= 0.9
    return made
  }, [tier])
  const { texture } = useFabricTexture(finish?.url || '', {
    photo: Boolean(finish?.photo),
    repeatX: uvRepeat(PROCEDURAL_UV_METRES_PER_UNIT, finish?.repeatCm || WEAVE_CM),
  }, callbacks)
  const shown = finish ? texture : null

  useEffect(() => {
    setFabricMap(material, shown || weave)
    material.color.set(shown ? '#ffffff' : colour)
    invalidate()
  }, [material, shown, weave, colour, invalidate])

  useEffect(() => () => material.dispose(), [material])
  useEffect(() => () => weave.dispose(), [weave])
  return material
}
