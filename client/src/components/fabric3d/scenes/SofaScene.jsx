// Upholstery: a sofa in the visitor's chosen style (SOFA_STYLES): the curved
// velvet sofa with one 45 × 45 cm pillow in the same fabric resting on its
// left seat corner, a classic French sofa, or a tufted Chesterfield. The two
// last keep their own seams and tufting under the swatch.
import { useEffect, useMemo } from 'react'
import { uvRepeat } from '../../../lib/swatch'
import { makeFixedMaterial } from '../fabricMaterials'
import { loadModel, useModel } from '../loadModel'
import { MODELS, PROCEDURAL_UV_METRES_PER_UNIT, SOFA_STYLES } from '../models'
import { makePillowGeometry } from '../proceduralGeometry'
import { ContactShadow } from '../SceneStage'
import { cloneModel, disposeAll, useReportReady } from '../sceneUtils'
import { useFabricSurface } from '../useFabricTexture'

// Measured on the curved sofa: seat top about 0.46 m, back cushion front
// about z = -0.42, back top 0.76 m at x = 0.6.
const PILLOW_POSITION = [0.58, 0.66, -0.29]
const PILLOW_ROTATION = [-0.31, -0.28, -0.04]

// The normal map on a model's fabric part, if it has one.
function fabricNormalMap(scene) {
  let normalMap = null
  scene.traverse((object) => {
    if (!normalMap && object.isMesh && object.material?.name === 'fabric') normalMap = object.material.normalMap || null
  })
  return normalMap
}

export default function SofaScene({ scene, swatchUrl, swatchIsPhoto, repeatCm, sofaStyle, tier, onReady, textureCallbacks }) {
  const style = SOFA_STYLES.find((entry) => entry.id === sofaStyle) || SOFA_STYLES[0]
  const model = MODELS[style.model]
  const gltf = useModel(model.url)
  const normalMap = useMemo(() => fabricNormalMap(gltf.scene), [gltf])
  const sofaFabric = useFabricSurface({
    url: swatchUrl,
    photo: swatchIsPhoto,
    scene,
    tier,
    repeatX: uvRepeat(model.uvMetresPerUnit, repeatCm),
    normalMap,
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
  // The curved sofa's legs are plain in the model and get walnut; the other
  // two keep their own carved and turned wood.
  const sofa = useMemo(
    () => cloneModel(gltf.scene, { fabric: sofaFabric.material, other: style.model === 'sofa' ? walnut : undefined }),
    [gltf, sofaFabric.material, walnut, style.model],
  )

  useEffect(() => () => disposeAll(walnut, pillowGeometry), [walnut, pillowGeometry])

  const ready = sofaFabric.ready && (!style.pillow || pillowFabric.ready)
  useReportReady(ready, onReady)

  // Once this sofa is on screen, fetch the other styles so switching is quick.
  useEffect(() => {
    if (!ready) return
    for (const entry of SOFA_STYLES) loadModel(MODELS[entry.model].url).catch(() => {})
  }, [ready])

  const { shadow } = style
  return (
    <group visible={ready}>
      <group position-z={style.offsetZ}>
        <primitive object={sofa} />
        {style.pillow && (
          <mesh geometry={pillowGeometry} material={pillowFabric.material} position={PILLOW_POSITION} rotation={PILLOW_ROTATION} />
        )}
        <ContactShadow width={shadow.width} depth={shadow.depth} position={[0, 0.002, shadow.z]} />
      </group>
    </group>
  )
}
