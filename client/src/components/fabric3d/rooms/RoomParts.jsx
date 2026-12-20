// Building blocks for the optional room view: painted walls with moulded
// panels, floors, a rug, a garden wall and the furniture models. All sizes in
// metres. Walls are drawn from the front only, so when the camera swings past
// a side wall it looks through it into the room instead of at its back.
import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { MeshStandardMaterial } from 'three'
import { useModel } from '../loadModel'
import { MODELS, ROOM_MODELS } from '../models'
import { ContactShadow } from '../SceneStage'
import { cloneModel } from '../sceneUtils'
import { useFixedMaterial } from './roomHooks'
import { OAK_TILE_METRES, PAVING_TILE_METRES, makeOakTexture, makePavingTexture, makeRugTexture } from './roomTextures'

const FLOOR_RADIUS = 14
const MOULDING = { width: 0.035, depth: 0.022 }
const SKIRTING = { height: 0.12, depth: 0.018 }
const TRIM_COLOUR = '#F4F1EA'
const SOIL_COLOUR = '#3B2E24'
const LEATHER_COLOUR = '#6F4A33'

function useMaxAnisotropy() {
  return useThree((state) => Math.min(8, state.gl.capabilities.getMaxAnisotropy()))
}

// Oak planks indoors, stone paving outdoors, out to where the fog takes over.
export function RoomFloor({ kind = 'oak' }) {
  const anisotropy = useMaxAnisotropy()
  const material = useMemo(() => {
    const paving = kind === 'paving'
    const map = paving ? makePavingTexture(anisotropy) : makeOakTexture(anisotropy)
    const tiles = (FLOOR_RADIUS * 2) / (paving ? PAVING_TILE_METRES : OAK_TILE_METRES)
    map.repeat.set(tiles, tiles)
    return new MeshStandardMaterial({ map, roughness: paving ? 0.92 : 0.6, metalness: 0 })
  }, [kind, anisotropy])
  useEffect(() => () => {
    material.map?.dispose()
    material.dispose()
  }, [material])
  return (
    <mesh rotation-x={-Math.PI / 2} material={material}>
      <circleGeometry args={[FLOOR_RADIUS, 72]} />
    </mesh>
  )
}

// A flat wool rug. Contact shadows (2 mm up) still fall on it.
export function Rug({ width, depth, x = 0, z = 0, rotationY = 0 }) {
  const material = useMemo(() => new MeshStandardMaterial({ map: makeRugTexture(), roughness: 1, metalness: 0 }), [])
  useEffect(() => () => {
    material.map?.dispose()
    material.dispose()
  }, [material])
  return (
    <mesh material={material} position={[x, 0.001, z]} rotation={[-Math.PI / 2, 0, rotationY]}>
      <planeGeometry args={[width, depth]} />
    </mesh>
  )
}

// A skirting board along the bottom of a wall: solid on walls the camera
// never gets behind, a flat face on side walls.
export function Skirting({ width, solid = true, z = 0 }) {
  const trim = useFixedMaterial(TRIM_COLOUR, 0.55)
  return solid ? (
    <mesh material={trim} position={[0, SKIRTING.height / 2, z + SKIRTING.depth / 2]}>
      <boxGeometry args={[width, SKIRTING.height, SKIRTING.depth]} />
    </mesh>
  ) : (
    <mesh material={trim} position={[0, SKIRTING.height / 2, z + SKIRTING.depth]}>
      <planeGeometry args={[width, SKIRTING.height]} />
    </mesh>
  )
}

// A rectangle of picture-frame moulding in the wall's own paint, as on the
// panelled walls of a classic Parisian flat: { left, right, bottom, top }.
function Moulding({ left, right, bottom, top, paint }) {
  const w = MOULDING.width
  const z = MOULDING.depth / 2
  const width = right - left
  const height = top - bottom
  const bars = [
    [width, w, (left + right) / 2, top - w / 2],
    [width, w, (left + right) / 2, bottom + w / 2],
    [w, height - 2 * w, left + w / 2, (bottom + top) / 2],
    [w, height - 2 * w, right - w / 2, (bottom + top) / 2],
  ]
  return bars.map(([bw, bh, x, y]) => (
    <mesh key={`${x}-${y}`} material={paint} position={[x, y, z]}>
      <boxGeometry args={[bw, bh, MOULDING.depth]} />
    </mesh>
  ))
}

// A painted wall standing on the floor, centred on `position`, facing +z
// before `rotationY` turns it. `panels` are moulding rectangles on its face.
export function PaintedWall({ width, height, position, rotationY = 0, paint, skirting = 'solid', panels = [] }) {
  return (
    <group position={position} rotation-y={rotationY}>
      <mesh material={paint} position={[0, height / 2, 0]}>
        <planeGeometry args={[width, height]} />
      </mesh>
      {skirting && <Skirting width={width} solid={skirting === 'solid'} />}
      {panels.map((panel) => (
        <Moulding key={`${panel.left}-${panel.bottom}`} {...panel} paint={paint} />
      ))}
    </group>
  )
}

// A low rendered garden wall with a stone coping, its front face at `z`.
export function GardenWall({ width, height, thickness = 0.26, z, paint }) {
  const stone = useFixedMaterial('#D4CBBB', 0.9)
  return (
    <group position={[0, 0, z - thickness / 2]}>
      <mesh material={paint} position={[0, height / 2, 0]}>
        <boxGeometry args={[width, height, thickness]} />
      </mesh>
      <mesh material={stone} position={[0, height + 0.025, 0.02]}>
        <boxGeometry args={[width + 0.06, 0.05, thickness + 0.08]} />
      </mesh>
    </group>
  )
}

// One furniture or decor model, placed on the floor. `shadow` is the
// [width, depth] of its contact shadow in the model's own metres.
export function Piece({ model, position, rotationY = 0, scale = 1, shadow, children }) {
  const gltf = useModel(ROOM_MODELS[model])
  const object = useMemo(() => cloneModel(gltf.scene), [gltf])
  return (
    <group position={position} rotation-y={rotationY} scale={scale}>
      <primitive object={object} />
      {shadow && <ContactShadow width={shadow[0]} depth={shadow[1]} opacity={0.4} position={[0, 0.002, 0]} />}
      {children}
    </group>
  )
}

// The leafy plant. Its scanned soil was too heavy for phones, so the pot is
// filled with a flat soil disc instead.
export function Plant({ position, rotationY = 0, scale = 1 }) {
  const soil = useFixedMaterial(SOIL_COLOUR, 1)
  return (
    <Piece model="pottedPlant" position={position} rotationY={rotationY} scale={scale} shadow={[0.6, 0.6]}>
      <mesh material={soil} position={[0, 0.318, 0]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.22, 24]} />
      </mesh>
    </Piece>
  )
}

// The pendant lamp, its ceiling rose at `ceiling` metres.
export function PendantLamp({ x, z, ceiling }) {
  return <Piece model="pendantLamp" position={[x, ceiling - 1.17, z]} />
}

// The site's lounge chair in cognac leather, as a reading chair in rooms
// whose own object is not a chair.
export function ReadingChair({ position, rotationY = 0 }) {
  const gltf = useModel(MODELS.loungeChair.url)
  const leather = useFixedMaterial(LEATHER_COLOUR, 0.55)
  const chair = useMemo(() => cloneModel(gltf.scene, { fabric: leather }), [gltf, leather])
  return (
    <group position={position} rotation-y={rotationY}>
      <primitive object={chair} />
      <ContactShadow width={1.2} depth={1.4} opacity={0.4} position={[0, 0.002, -0.07]} />
    </group>
  )
}
