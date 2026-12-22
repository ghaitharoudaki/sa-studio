// Borders: a filled 50 × 50 cm pillow leaning back a little on the floor, with
// the border sewn onto its face at its real width. The visitor can change
// what the pillow itself is covered in.
import { useEffect, useMemo } from 'react'
import { MathUtils } from 'three'
import { uvRepeat } from '../../../lib/swatch'
import { makeBorderPillowGeometry, makePipingGeometry, makeSewnBorderGeometry, restingHeight } from '../borderPillow'
import { PROCEDURAL_UV_METRES_PER_UNIT } from '../models'
import { ContactShadow } from '../SceneStage'
import { disposeAll, useReportReady } from '../sceneUtils'
import { useCushionCloth } from '../useCushionCloth'
import { useFabricSurface } from '../useFabricTexture'

const TILT = MathUtils.degToRad(16)

export default function BorderScene({ scene, swatchUrl, swatchIsPhoto, repeatCm, pillowColour, pillowFinish, pillowCallbacks, tier, onReady, textureCallbacks }) {
  const band = MathUtils.clamp(repeatCm / 100, 0.01, 0.16)
  const border = useFabricSurface({
    url: swatchUrl,
    photo: swatchIsPhoto,
    strip: true,
    scene,
    tier,
    repeatX: uvRepeat(PROCEDURAL_UV_METRES_PER_UNIT, band * 100),
    repeatY: 1,
    callbacks: textureCallbacks,
  })
  const cloth = useCushionCloth({ colour: pillowColour, finish: pillowFinish, tier, callbacks: pillowCallbacks })
  const shape = useMemo(() => {
    const cushion = makeBorderPillowGeometry()
    return { cushion, piping: makePipingGeometry(), lift: restingHeight(cushion, TILT) + 0.004 }
  }, [])
  const borderGeometry = useMemo(() => makeSewnBorderGeometry(band), [band])

  useEffect(() => () => disposeAll(shape.cushion, shape.piping), [shape])
  useEffect(() => () => borderGeometry.dispose(), [borderGeometry])
  useReportReady(border.ready, onReady)

  return (
    <group visible={border.ready}>
      <group position={[0, shape.lift, 0]} rotation-x={-TILT}>
        <mesh geometry={shape.cushion} material={cloth} />
        <mesh geometry={shape.piping} material={cloth} />
        <mesh geometry={borderGeometry} material={border.material} />
      </group>
      <ContactShadow width={0.78} depth={0.42} opacity={0.6} position={[0, 0.002, 0.06]} />
    </group>
  )
}
