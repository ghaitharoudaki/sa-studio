// Wallpaper: a 3.0 × 2.7 m papered wall with a 10 cm skirting board. Paper is
// hung from the top, as it is in a room. A product photo standing in for a
// swatch (panelCm > 0: a mural's real height, else the wall's) hangs full
// height and repeats sideways, mirrored, centred on the wall.
import { useEffect, useMemo } from 'react'
import { uvRepeat } from '../../../lib/swatch'
import { makeFixedMaterial } from '../fabricMaterials'
import { PROCEDURAL_UV_METRES_PER_UNIT } from '../models'
import { makeMetreUvPlane } from '../proceduralGeometry'
import { ContactShadow } from '../SceneStage'
import { disposeAll, useReportReady } from '../sceneUtils'
import { useFabricSurface } from '../useFabricTexture'

// Metres. The papered face is at z = 0.
const WALL = { width: 3.0, height: 2.7, depth: 0.12 }
const SKIRTING = { height: 0.1, depth: 0.018 }

export default function WallpaperScene({ scene, swatchUrl, swatchIsPhoto, panelCm = 0, repeatCm, tier, onReady, textureCallbacks }) {
  const paper = useFabricSurface({
    url: swatchUrl,
    photo: swatchIsPhoto,
    scene,
    tier,
    repeatX: uvRepeat(PROCEDURAL_UV_METRES_PER_UNIT, repeatCm),
    panelHeightCm: panelCm,
    panelCentreM: WALL.width / 2,
    callbacks: textureCallbacks,
  })
  const wall = useMemo(() => makeFixedMaterial('wall'), [])
  const paint = useMemo(() => makeFixedMaterial('paint'), [])
  const paperGeometry = useMemo(() => makeMetreUvPlane(WALL.width, WALL.height), [])

  useEffect(() => () => disposeAll(wall, paint, paperGeometry), [wall, paint, paperGeometry])
  useReportReady(paper.ready, onReady)

  return (
    <group visible={paper.ready}>
      <mesh material={wall} position={[0, WALL.height / 2, -WALL.depth / 2 - 0.001]}>
        <boxGeometry args={[WALL.width, WALL.height, WALL.depth]} />
      </mesh>
      <mesh geometry={paperGeometry} material={paper.material} position={[0, WALL.height / 2, 0]} />
      <mesh material={paint} position={[0, SKIRTING.height / 2, SKIRTING.depth / 2]}>
        <boxGeometry args={[WALL.width, SKIRTING.height, SKIRTING.depth]} />
      </mesh>
      <ContactShadow width={WALL.width + 0.2} depth={0.4} opacity={0.3} position={[0, 0.002, 0.08]} />
    </group>
  )
}
