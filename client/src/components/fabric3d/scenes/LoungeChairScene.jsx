// Outdoor upholstery: the lounge chair, with the swatch on its seat and back
// cushions. The frame keeps the model's own wood and metal.
import { useMemo } from 'react'
import { uvRepeat } from '../../../lib/swatch'
import { useModel } from '../loadModel'
import { MODELS } from '../models'
import { ContactShadow } from '../SceneStage'
import { cloneModel, useReportReady } from '../sceneUtils'
import { useFabricSurface } from '../useFabricTexture'

export default function LoungeChairScene({ scene, swatchUrl, swatchIsPhoto, repeatCm, tier, onReady, textureCallbacks }) {
  const gltf = useModel(MODELS.loungeChair.url)
  const fabric = useFabricSurface({
    url: swatchUrl,
    photo: swatchIsPhoto,
    scene,
    tier,
    repeatX: uvRepeat(MODELS.loungeChair.uvMetresPerUnit, repeatCm),
    callbacks: textureCallbacks,
  })
  const chair = useMemo(() => cloneModel(gltf.scene, { fabric: fabric.material }), [gltf, fabric.material])
  useReportReady(fabric.ready, onReady)

  // The chair is about 1.0 × 1.2 m, centred a little behind the origin.
  return (
    <group visible={fabric.ready}>
      <primitive object={chair} />
      <ContactShadow width={1.35} depth={1.55} position={[0, 0.002, -0.07]} />
    </group>
  )
}
