// Upholstery: a sofa in the visitor's chosen style (SOFA_STYLES): the curved
// velvet sofa, a classic French sofa (which keeps its own seams under the
// swatch), or a modern sofa built in code (modernSofa.js). The curved and
// modern sofas carry one 45 × 45 cm pillow in the same fabric.
import { useEffect, useMemo } from 'react'
import { uvRepeat } from '../../../lib/swatch'
import { makeFixedMaterial } from '../fabricMaterials'
import { loadModel, useModel } from '../loadModel'
import { MODELS, PROCEDURAL_UV_METRES_PER_UNIT, SOFA_STYLES } from '../models'
import { MODERN_SOFA, modernSofaPieces } from '../modernSofa'
import { makeCushionGeometry, makePillowGeometry } from '../proceduralGeometry'
import { ContactShadow } from '../SceneStage'
import { cloneModel, disposeAll, useReportReady } from '../sceneUtils'
import { useFabricSurface } from '../useFabricTexture'

// Measured on the curved sofa: seat top about 0.46 m, back cushion front
// about z = -0.42, back top 0.76 m at x = 0.6.
const CURVED_PILLOW = { position: [0.58, 0.66, -0.29], rotation: [-0.31, -0.28, -0.04] }

// The normal map on a model's fabric part, if it has one.
function fabricNormalMap(scene) {
  let normalMap = null
  scene.traverse((object) => {
    if (!normalMap && object.isMesh && object.material?.name === 'fabric') normalMap = object.material.normalMap || null
  })
  return normalMap
}

// Once a sofa is on screen, fetch the downloaded styles so switching is quick.
function usePrefetchSofas(ready) {
  useEffect(() => {
    if (!ready) return
    for (const style of SOFA_STYLES) if (style.model) loadModel(MODELS[style.model].url).catch(() => {})
  }, [ready])
}

function usePillow() {
  const geometry = useMemo(() => makePillowGeometry({ width: 0.45, height: 0.45 }), [])
  useEffect(() => () => geometry.dispose(), [geometry])
  return geometry
}

// A sofa from a GLB model in public/models/.
function ModelSofa({ style, scene, swatchUrl, swatchIsPhoto, repeatCm, tier, onReady, textureCallbacks }) {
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
  const pillowGeometry = usePillow()
  // The curved sofa's legs are plain in the model and get walnut; the classic
  // sofa keeps its own carved wood.
  const sofa = useMemo(
    () => cloneModel(gltf.scene, { fabric: sofaFabric.material, other: style.model === 'sofa' ? walnut : undefined }),
    [gltf, sofaFabric.material, walnut, style.model],
  )
  useEffect(() => () => walnut.dispose(), [walnut])

  const ready = sofaFabric.ready && (!style.pillow || pillowFabric.ready)
  useReportReady(ready, onReady)
  usePrefetchSofas(ready)

  const { shadow } = style
  return (
    <group visible={ready}>
      <group position-z={style.offsetZ}>
        <primitive object={sofa} />
        {style.pillow && (
          <mesh geometry={pillowGeometry} material={pillowFabric.material} position={CURVED_PILLOW.position} rotation={CURVED_PILLOW.rotation} />
        )}
        <ContactShadow width={shadow.width} depth={shadow.depth} position={[0, 0.002, shadow.z]} />
      </group>
    </group>
  )
}

// The modern sofa, built in code: every fabric surface has UVs in metres, so
// one material with one repeat covers the cushions, arms, back and pillow.
function BuiltSofa({ style, scene, swatchUrl, swatchIsPhoto, repeatCm, tier, onReady, textureCallbacks }) {
  const fabric = useFabricSurface({
    url: swatchUrl,
    photo: swatchIsPhoto,
    scene,
    tier,
    repeatX: uvRepeat(PROCEDURAL_UV_METRES_PER_UNIT, repeatCm),
    callbacks: textureCallbacks,
  })
  const walnut = useMemo(() => makeFixedMaterial('walnut'), [])
  const pieces = useMemo(() => modernSofaPieces().map((piece) => ({ ...piece, geometry: makeCushionGeometry(piece.size) })), [])
  const pillowGeometry = usePillow()
  useEffect(() => () => {
    disposeAll(walnut, ...pieces.map((piece) => piece.geometry))
  }, [walnut, pieces])

  useReportReady(fabric.ready, onReady)
  usePrefetchSofas(fabric.ready)

  const { shadow } = style
  const legHeight = MODERN_SOFA.legHeight
  return (
    <group visible={fabric.ready}>
      <group position-z={style.offsetZ}>
        {pieces.map((piece, index) => (
          <mesh key={index} geometry={piece.geometry} material={fabric.material} position={piece.position} rotation-x={piece.rotationX || 0} />
        ))}
        {MODERN_SOFA.legs.map(([x, z]) => (
          <mesh key={`${x}-${z}`} material={walnut} position={[x, legHeight / 2, z]}>
            <cylinderGeometry args={[0.018, 0.012, legHeight, 16]} />
          </mesh>
        ))}
        <mesh geometry={pillowGeometry} material={fabric.material} position={MODERN_SOFA.pillow.position} rotation={MODERN_SOFA.pillow.rotation} />
        <ContactShadow width={shadow.width} depth={shadow.depth} position={[0, 0.002, shadow.z]} />
      </group>
    </group>
  )
}

export default function SofaScene({ sofaStyle, ...props }) {
  const style = SOFA_STYLES.find((entry) => entry.id === sofaStyle) || SOFA_STYLES[0]
  return style.model ? <ModelSofa style={style} {...props} /> : <BuiltSofa style={style} {...props} />
}
