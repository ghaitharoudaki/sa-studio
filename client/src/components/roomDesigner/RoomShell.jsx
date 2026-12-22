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
import { usePaint } from '../fabric3d/rooms/roomHooks'
import { OAK_TILE_METRES, makeOakTexture } from '../fabric3d/rooms/roomTextures'
import { useFabricSurface } from '../fabric3d/useFabricTexture'
import { finishFor } from './fabricFinish'
import FrameMark from './FrameMark'
import PartBoundary from './PartBoundary'
import { TAP_PIXELS } from './usePieceDrag'
import { DEFAULT_PAINT, WALLS, wallFrame } from '../../lib/roomPlan'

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

function Wall({ width, height, position, rotationY, wall, look, selected, tier, onTap, onPartFail }) {
  const finish = finishFor(look, 'wall', height)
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
        {selected && <FrameMark width={width} height={height} />}
      </group>
      <Skirting width={width} solid={false} />
    </group>
  )
}

export default function RoomShell({ size, walls, lookFor, selectedWall, tier, onTapWall, onTapFloor, onPartFail }) {
  return (
    <>
      <Floor size={size} onTap={onTapFloor} />
      {WALLS.map((name) => {
        const { x, z, angle, length } = wallFrame(size, name)
        return (
          <Wall
            key={name}
            width={length}
            height={size.height}
            position={[x, 0, z]}
            rotationY={angle}
            wall={walls[name]}
            look={walls[name].kind === 'wallpaper' ? lookFor(walls[name]) : null}
            selected={selectedWall === name}
            tier={tier}
            onTap={() => onTapWall(name)}
            onPartFail={onPartFail}
          />
        )
      })}
    </>
  )
}
