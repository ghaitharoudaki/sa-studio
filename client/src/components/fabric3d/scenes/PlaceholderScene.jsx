// Temporary stand-in used while the real scenes are built: a box covered in
// the swatch, using the same repeat maths (UVs in metres).
import { uvRepeat } from '../../../lib/swatch'
import { PROCEDURAL_UV_METRES_PER_UNIT } from '../models'
import { ContactShadow } from '../SceneStage'
import { useReportReady } from '../sceneUtils'
import { useFabricSurface } from '../useFabricTexture'

export default function PlaceholderScene({ scene, swatchUrl, repeatCm, tier, onReady, textureCallbacks }) {
  const repeat = uvRepeat(PROCEDURAL_UV_METRES_PER_UNIT, repeatCm)
  const { material, ready } = useFabricSurface({ url: swatchUrl, scene, tier, repeatX: repeat, callbacks: textureCallbacks })
  useReportReady(ready, onReady)
  return (
    <group visible={ready}>
      <mesh material={material} position={[0, 0.3, 0]}>
        <boxGeometry args={[1.2, 0.6, 0.6]} />
      </mesh>
      <ContactShadow width={1.7} depth={1.1} />
    </group>
  )
}
