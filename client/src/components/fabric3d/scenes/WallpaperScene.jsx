// Wallpaper: a 3.0 × 2.7 m papered wall with a 10 cm skirting board and a
// side table against it. The paper is hung from the top, as it is in a room.
import { useEffect, useMemo } from 'react'
import { uvRepeat } from '../../../lib/swatch'
import { makeFixedMaterial } from '../fabricMaterials'
import { useModel } from '../loadModel'
import { MODELS, PROCEDURAL_UV_METRES_PER_UNIT } from '../models'
import { makeMetreUvPlane } from '../proceduralGeometry'
import { ContactShadow } from '../SceneStage'
import { cloneModel, disposeAll, useReportReady } from '../sceneUtils'
import { useFabricSurface } from '../useFabricTexture'

// Metres. The papered face is at z = 0.
const WALL = { width: 3.0, height: 2.7, depth: 0.12 }
const SKIRTING = { height: 0.1, depth: 0.018 }
// The side table is 0.57 × 0.42 m and 0.70 m tall.
const TABLE_POSITION = [0.95, 0, 0.235]

export default function WallpaperScene({ scene, swatchUrl, swatchIsPhoto, repeatCm, tier, onReady, textureCallbacks }) {
  const gltf = useModel(MODELS.sideTable.url)
  const paper = useFabricSurface({
    url: swatchUrl,
    photo: swatchIsPhoto,
    scene,
    tier,
    repeatX: uvRepeat(PROCEDURAL_UV_METRES_PER_UNIT, repeatCm),
    callbacks: textureCallbacks,
  })
  const wall = useMemo(() => makeFixedMaterial('wall'), [])
  const paint = useMemo(() => makeFixedMaterial('paint'), [])
  const paperGeometry = useMemo(() => makeMetreUvPlane(WALL.width, WALL.height), [])
  const table = useMemo(() => cloneModel(gltf.scene), [gltf])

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
      <primitive object={table} position={TABLE_POSITION} />
      <ContactShadow width={WALL.width + 0.2} depth={0.4} opacity={0.3} position={[0, 0.002, 0.08]} />
      <ContactShadow width={0.85} depth={0.65} opacity={0.5} position={[TABLE_POSITION[0], 0.003, TABLE_POSITION[2]]} />
    </group>
  )
}
