// Gives its children the material for something covered in a catalogue fabric:
// plain linen until the fabric has loaded, or for good if it can't.
import { useEffect, useMemo } from 'react'
import { DoubleSide, MeshStandardMaterial } from 'three'
import { uvRepeat } from '../../lib/swatch'
import { PROCEDURAL_UV_METRES_PER_UNIT } from '../fabric3d/models'
import { useFabricSurface } from '../fabric3d/useFabricTexture'
import { finishFor } from './fabricFinish'
import PartBoundary from './PartBoundary'

const LINEN = '#DDD4C4'

function FabricMaterial({ finish, scene, tier, plain, children }) {
  const fabric = useFabricSurface({
    url: finish.url,
    photo: finish.photo,
    scene,
    tier,
    repeatX: uvRepeat(PROCEDURAL_UV_METRES_PER_UNIT, finish.repeatCm),
  })
  return children(fabric.ready ? fabric.material : plain)
}

export default function Covered({ look, target, tier, plainColour = LINEN, onPartFail, children }) {
  // Curtains are single sheets, so both faces are drawn.
  const plain = useMemo(() => new MeshStandardMaterial({ color: plainColour, roughness: 0.9, metalness: 0, side: DoubleSide }), [plainColour])
  useEffect(() => () => plain.dispose(), [plain])
  const finish = finishFor(look, target)
  if (!finish) return children(plain)
  return (
    <PartBoundary key={finish.url} fallback={children(plain)} onFail={onPartFail}>
      <FabricMaterial finish={finish} scene={target === 'curtains' ? 'curtains' : 'sofa'} tier={tier} plain={plain}>
        {children}
      </FabricMaterial>
    </PartBoundary>
  )
}
