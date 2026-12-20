// Upholstery: the sofa, with one 45 × 45 cm pillow in the same fabric resting
// on the left seat corner (the sitter's left, +x, where the back is tallest)
// and leaning on the back cushion.
import { useEffect, useMemo } from 'react'
import { uvRepeat } from '../../../lib/swatch'
import { makeFixedMaterial } from '../fabricMaterials'
import { useModel } from '../loadModel'
import { MODELS, PROCEDURAL_UV_METRES_PER_UNIT } from '../models'
import { makePillowGeometry } from '../proceduralGeometry'
import { ContactShadow } from '../SceneStage'
import { cloneModel, disposeAll, useReportReady } from '../sceneUtils'
import { useFabricSurface } from '../useFabricTexture'

// Measured on the model: seat top about 0.46 m, back cushion front about
// z = -0.42, back top 0.76 m at x = 0.6.
const PILLOW_POSITION = [0.58, 0.66, -0.29]
const PILLOW_ROTATION = [-0.31, -0.28, -0.04]

export default function SofaScene({ scene, swatchUrl, swatchIsPhoto, repeatCm, tier, onReady, textureCallbacks }) {
  const gltf = useModel(MODELS.sofa.url)
  const sofaFabric = useFabricSurface({
    url: swatchUrl,
    photo: swatchIsPhoto,
    scene,
    tier,
    repeatX: uvRepeat(MODELS.sofa.uvMetresPerUnit, repeatCm),
    callbacks: textureCallbacks,
  })
  const pillowFabric = useFabricSurface({
    url: swatchUrl,
    photo: swatchIsPhoto,
    scene,
    tier,
    repeatX: uvRepeat(PROCEDURAL_UV_METRES_PER_UNIT, repeatCm),
    callbacks: textureCallbacks,
  })
  const walnut = useMemo(() => makeFixedMaterial('walnut'), [])
  const pillowGeometry = useMemo(() => makePillowGeometry({ width: 0.45, height: 0.45 }), [])
  const sofa = useMemo(
    () => cloneModel(gltf.scene, { fabric: sofaFabric.material, other: walnut }),
    [gltf, sofaFabric.material, walnut],
  )

  useEffect(() => () => disposeAll(walnut, pillowGeometry), [walnut, pillowGeometry])

  const ready = sofaFabric.ready && pillowFabric.ready
  useReportReady(ready, onReady)

  return (
    <group visible={ready}>
      <primitive object={sofa} />
      <mesh geometry={pillowGeometry} material={pillowFabric.material} position={PILLOW_POSITION} rotation={PILLOW_ROTATION} />
      <ContactShadow width={2.7} depth={1.5} position={[-0.02, 0.002, -0.12]} />
    </group>
  )
}
