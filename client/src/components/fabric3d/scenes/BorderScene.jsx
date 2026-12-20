// Borders: a 50 × 50 cm linen pillow standing on the floor, tilted about 20°
// towards the camera, with the trim as a band around its seam. The band is as
// tall as the trim's repeat, so one swatch spans the band from seam to edge.
import { useEffect, useMemo } from 'react'
import { MathUtils } from 'three'
import { uvRepeat } from '../../../lib/swatch'
import { makeFixedMaterial } from '../fabricMaterials'
import { PROCEDURAL_UV_METRES_PER_UNIT } from '../models'
import { makePillowGeometry, makeTrimGeometry } from '../proceduralGeometry'
import { ContactShadow } from '../SceneStage'
import { disposeAll, useReportReady } from '../sceneUtils'
import { useFabricSurface } from '../useFabricTexture'

const PILLOW_SIZE = 0.5
const TILT = MathUtils.degToRad(20)

export default function BorderScene({ scene, swatchUrl, swatchIsPhoto, repeatCm, tier, onReady, textureCallbacks }) {
  const band = MathUtils.clamp(repeatCm / 100, 0.01, 0.2)
  const trim = useFabricSurface({
    url: swatchUrl,
    photo: swatchIsPhoto,
    scene,
    tier,
    repeatX: uvRepeat(PROCEDURAL_UV_METRES_PER_UNIT, repeatCm),
    repeatY: 1,
    callbacks: textureCallbacks,
  })
  const linen = useMemo(() => makeFixedMaterial('linen'), [])
  const pillowGeometry = useMemo(() => makePillowGeometry({ width: PILLOW_SIZE, height: PILLOW_SIZE }), [])
  const trimGeometry = useMemo(() => makeTrimGeometry({ width: PILLOW_SIZE, height: PILLOW_SIZE, band }), [band])

  useEffect(() => () => disposeAll(linen, pillowGeometry), [linen, pillowGeometry])
  useEffect(() => () => trimGeometry.dispose(), [trimGeometry])
  useReportReady(trim.ready, onReady)

  // Rest the bottom of the band on the floor.
  const lift = (PILLOW_SIZE / 2 + band) * Math.cos(TILT) + 0.004

  return (
    <group visible={trim.ready}>
      <group position={[0, lift, 0]} rotation-x={-TILT}>
        <mesh geometry={pillowGeometry} material={linen} />
        <mesh geometry={trimGeometry} material={trim.material} />
      </group>
      <ContactShadow width={0.85} depth={0.5} opacity={0.45} position={[0, 0.002, 0.04]} />
    </group>
  )
}
