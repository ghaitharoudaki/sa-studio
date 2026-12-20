// Curtains: two pleated panels on a rod, gathered at either side of a window
// set in a wall section. A soft bright plane behind the opening reads as
// daylight without any extra lights. The wall takes the paint colour of the
// backdrop shade slider (wallTone), so light curtains can stand out.
import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { uvRepeat } from '../../../lib/swatch'
import { makeFixedMaterial } from '../fabricMaterials'
import { PROCEDURAL_UV_METRES_PER_UNIT } from '../models'
import { makeCurtainPanelGeometry } from '../proceduralGeometry'
import { ContactShadow } from '../SceneStage'
import { disposeAll, useReportReady } from '../sceneUtils'
import { useFabricSurface } from '../useFabricTexture'

// Metres. The wall's front face is at z = 0.
const WALL = { width: 3.6, height: 2.8, depth: 0.14 }
const OPENING = { width: 1.6, height: 1.8, sill: 0.6 }
const FRAME_BAR = 0.06
const ROD = { y: 2.5, z: 0.16, length: 3.0, radius: 0.014 }
// About 1.5 times fullness in a few soft folds, so the pattern reads clearly
// rather than disappearing into deep pleats.
const PANEL = { flatWidth: 1.6, gatheredWidth: 1.05, height: 2.45, x: 0.98, folds: 8, depth: 0.03 }
const DAYLIGHT = '#FBFAF6'

const openingTop = OPENING.sill + OPENING.height
const sideWidth = (WALL.width - OPENING.width) / 2

// The wall around the opening, as four blocks: [width, height, x, y].
const WALL_BLOCKS = [
  [sideWidth, WALL.height, -(OPENING.width + sideWidth) / 2, WALL.height / 2],
  [sideWidth, WALL.height, (OPENING.width + sideWidth) / 2, WALL.height / 2],
  [OPENING.width, OPENING.sill, 0, OPENING.sill / 2],
  [OPENING.width, WALL.height - openingTop, 0, (WALL.height + openingTop) / 2],
]

// Window frame bars inside the opening, plus a centre mullion: [width, height, x, y].
const FRAME_BARS = [
  [OPENING.width, FRAME_BAR, 0, openingTop - FRAME_BAR / 2],
  [OPENING.width, FRAME_BAR, 0, OPENING.sill + FRAME_BAR / 2],
  [FRAME_BAR, OPENING.height, -(OPENING.width - FRAME_BAR) / 2, OPENING.sill + OPENING.height / 2],
  [FRAME_BAR, OPENING.height, (OPENING.width - FRAME_BAR) / 2, OPENING.sill + OPENING.height / 2],
  [FRAME_BAR * 0.7, OPENING.height, 0, OPENING.sill + OPENING.height / 2],
]

export default function CurtainScene({ scene, swatchUrl, swatchIsPhoto, repeatCm, wallTone, tier, onReady, textureCallbacks }) {
  const invalidate = useThree((state) => state.invalidate)
  const fabric = useFabricSurface({
    url: swatchUrl,
    photo: swatchIsPhoto,
    scene,
    tier,
    repeatX: uvRepeat(PROCEDURAL_UV_METRES_PER_UNIT, repeatCm),
    callbacks: textureCallbacks,
  })
  const wall = useMemo(() => makeFixedMaterial('wall'), [])
  const paint = useMemo(() => makeFixedMaterial('paint'), [])
  const panelGeometry = useMemo(
    () => makeCurtainPanelGeometry({ flatWidth: PANEL.flatWidth, gatheredWidth: PANEL.gatheredWidth, height: PANEL.height, folds: PANEL.folds, depth: PANEL.depth }),
    [],
  )

  useEffect(() => () => disposeAll(wall, paint, panelGeometry), [wall, paint, panelGeometry])
  useEffect(() => {
    if (!wallTone) return
    wall.color.set(wallTone)
    invalidate()
  }, [wall, wallTone, invalidate])
  useReportReady(fabric.ready, onReady)

  // Panels hang from just under the rod to just above the floor.
  const panelBottom = ROD.y - 0.02 - PANEL.height

  return (
    <group visible={fabric.ready}>
      {WALL_BLOCKS.map(([width, height, x, y]) => (
        <mesh key={`wall-${x}-${y}`} material={wall} position={[x, y, -WALL.depth / 2]}>
          <boxGeometry args={[width, height, WALL.depth]} />
        </mesh>
      ))}
      {FRAME_BARS.map(([width, height, x, y]) => (
        <mesh key={`frame-${x}-${y}`} material={paint} position={[x, y, -0.05]}>
          <boxGeometry args={[width, height, 0.06]} />
        </mesh>
      ))}
      <mesh material={paint} position={[0, OPENING.sill - 0.015, -0.02]}>
        <boxGeometry args={[OPENING.width + 0.1, 0.03, 0.18]} />
      </mesh>
      <mesh position={[0, 1.5, -0.6]}>
        <planeGeometry args={[3.2, 2.6]} />
        <meshBasicMaterial color={DAYLIGHT} toneMapped={false} fog={false} />
      </mesh>

      <mesh material={paint} position={[0, ROD.y, ROD.z]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[ROD.radius, ROD.radius, ROD.length, 16]} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={`rod-end-${side}`}>
          <mesh material={paint} position={[side * (ROD.length / 2 + 0.02), ROD.y, ROD.z]}>
            <sphereGeometry args={[0.03, 16, 12]} />
          </mesh>
          <mesh material={paint} position={[side * (ROD.length / 2 - 0.15), ROD.y, ROD.z / 2]}>
            <boxGeometry args={[0.02, 0.04, ROD.z]} />
          </mesh>
        </group>
      ))}

      {[-1, 1].map((side) => (
        <mesh
          key={`panel-${side}`}
          geometry={panelGeometry}
          material={fabric.material}
          position={[side * PANEL.x, panelBottom, ROD.z]}
        />
      ))}

      <ContactShadow width={WALL.width + 0.2} depth={0.4} opacity={0.3} position={[0, 0.002, 0.08]} />
      {[-1, 1].map((side) => (
        <ContactShadow key={`hem-${side}`} width={PANEL.gatheredWidth + 0.25} depth={0.35} opacity={0.3} position={[side * PANEL.x, 0.003, ROD.z]} />
      ))}
    </group>
  )
}
