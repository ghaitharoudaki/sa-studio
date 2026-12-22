// The room itself: an oak floor and four walls, each painted or papered. Walls
// are drawn from the inside only, so whichever ones stand between the camera
// and the room disappear, and taps go through them to what's inside.
import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { MeshStandardMaterial } from 'three'
import { uvRepeat } from '../../lib/swatch'
import { makeMetreUvPlane } from '../fabric3d/proceduralGeometry'
import { PROCEDURAL_UV_METRES_PER_UNIT } from '../fabric3d/models'
import { Skirting } from '../fabric3d/rooms/RoomParts'
import { useFixedMaterial, usePaint } from '../fabric3d/rooms/roomHooks'
import { OAK_TILE_METRES, makeOakTexture } from '../fabric3d/rooms/roomTextures'
import { useFabricSurface } from '../fabric3d/useFabricTexture'
import { finishFor } from './fabricFinish'
import PartBoundary from './PartBoundary'
import { DEFAULT_PAINT, WALLS } from '../../lib/roomPlan'

const MARK_COLOUR = '#1F6B4A'
const MARK_WIDTH = 0.04
// A press that travels further than this many pixels was a drag, not a tap.
export const TAP_PIXELS = 6

function Floor({ size, onTap }) {
  const anisotropy = useThree((state) => Math.min(8, state.gl.capabilities.getMaxAnisotropy()))
  const material = useMemo(() => new MeshStandardMaterial({ map: makeOakTexture(anisotropy), roughness: 0.6, metalness: 0 }), [anisotropy])
  const geometry = useMemo(() => {
    const plane = makeMetreUvPlane(size.width, size.length)
    const uv = plane.getAttribute('uv')
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) / OAK_TILE_METRES, uv.getY(i) / OAK_TILE_METRES)
    return plane
  }, [size.width, size.length])
  useEffect(() => () => {
    material.map?.dispose()
    material.dispose()
  }, [material])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh
      rotation-x={-Math.PI / 2}
      geometry={geometry}
      material={material}
      onClick={(event) => {
        event.stopPropagation()
        if (event.delta <= TAP_PIXELS) onTap()
      }}
    />
  )
}

function PaintedFace({ width, height, colour }) {
  const paint = usePaint(colour)
  return (
    <mesh material={paint}>
      <planeGeometry args={[width, height]} />
    </mesh>
  )
}

// Shows the plain wall until the paper has loaded.
function PaperedFace({ width, height, finish, tier }) {
  const paper = useFabricSurface({
    url: finish.url,
    photo: finish.photo,
    scene: 'wall',
    tier,
    repeatX: uvRepeat(PROCEDURAL_UV_METRES_PER_UNIT, finish.repeatCm),
    panelHeightCm: finish.panelCm,
    panelCentreM: width / 2,
  })
  const geometry = useMemo(() => makeMetreUvPlane(width, height), [width, height])
  useEffect(() => () => geometry.dispose(), [geometry])
  if (!paper.ready) return <PaintedFace width={width} height={height} colour={DEFAULT_PAINT} />
  return <mesh geometry={geometry} material={paper.material} />
}

// The outline of the wall being edited. Left out of the downloaded picture.
function WallMark({ width, height }) {
  const material = useFixedMaterial(MARK_COLOUR, 0.6)
  const bars = [
    [width, MARK_WIDTH, 0, (height - MARK_WIDTH) / 2],
    [width, MARK_WIDTH, 0, (MARK_WIDTH - height) / 2],
    [MARK_WIDTH, height, (width - MARK_WIDTH) / 2, 0],
    [MARK_WIDTH, height, (MARK_WIDTH - width) / 2, 0],
  ]
  return (
    <group name="room-mark" position-z={0.03}>
      {bars.map(([w, h, x, y]) => (
        <mesh key={`${x}:${y}`} material={material} position={[x, y, 0]}>
          <planeGeometry args={[w, h]} />
        </mesh>
      ))}
    </group>
  )
}

function Wall({ width, height, position, rotationY, wall, fabric, selected, tier, onTap, onPartFail }) {
  const finish = wall.kind === 'wallpaper' ? finishFor(fabric, 'wall', height) : null
  const plain = <PaintedFace width={width} height={height} colour={wall.kind === 'paint' ? wall.colour : DEFAULT_PAINT} />
  return (
    <group position={position} rotation-y={rotationY}>
      <group
        position-y={height / 2}
        onClick={(event) => {
          event.stopPropagation()
          if (event.delta <= TAP_PIXELS) onTap()
        }}
      >
        {finish ? (
          <PartBoundary key={finish.url} fallback={plain} onFail={onPartFail}>
            <PaperedFace width={width} height={height} finish={finish} tier={tier} />
          </PartBoundary>
        ) : plain}
        {selected && <WallMark width={width} height={height} />}
      </group>
      <Skirting width={width} solid={false} />
    </group>
  )
}

export default function RoomShell({ size, walls, fabricsById, selectedWall, tier, onTapWall, onTapFloor, onPartFail }) {
  const { width, length, height } = size
  const places = {
    back: { width, position: [0, 0, -length / 2], rotationY: 0 },
    right: { width: length, position: [width / 2, 0, 0], rotationY: -Math.PI / 2 },
    front: { width, position: [0, 0, length / 2], rotationY: Math.PI },
    left: { width: length, position: [-width / 2, 0, 0], rotationY: Math.PI / 2 },
  }
  return (
    <>
      <Floor size={size} onTap={onTapFloor} />
      {WALLS.map((name) => (
        <Wall
          key={name}
          {...places[name]}
          height={height}
          wall={walls[name]}
          fabric={fabricsById.get(walls[name].fabricId)}
          selected={selectedWall === name}
          tier={tier}
          onTap={() => onTapWall(name)}
          onPartFail={onPartFail}
        />
      ))}
    </>
  )
}
