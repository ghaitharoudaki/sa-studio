// Windows (with their curtains), doors, a television and pictures: pieces that
// hang on a wall. They disappear with their wall when it stands between the
// camera and the room, and can be dragged along it or onto another wall.
import { Suspense, useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CanvasTexture, MeshBasicMaterial, Plane, SRGBColorSpace, Vector3 } from 'three'
import { PIECES, WALLS, fitOnWall, wallFrame } from '../../lib/roomPlan'
import { makeCurtainPanelGeometry } from '../fabric3d/proceduralGeometry'
import { Piece } from '../fabric3d/rooms/RoomParts'
import { useFixedMaterial } from '../fabric3d/rooms/roomHooks'
import Covered from './Covered'
import FrameMark from './FrameMark'
import PartBoundary from './PartBoundary'
import { Box, Television } from './pieceShapes'
import { usePieceDrag } from './usePieceDrag'

const FRAME = 0.06
const ROD = { z: 0.1, radius: 0.013, ...PIECES.window.curtains }

// A soft view of sky over distant greenery.
function useDaylight() {
  const material = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 4
    canvas.height = 128
    const context = canvas.getContext('2d')
    const sky = context.createLinearGradient(0, 0, 0, 128)
    for (const [stop, colour] of [[0, '#CFE3F0'], [0.62, '#F4F7F5'], [0.7, '#D5DFCF'], [1, '#B4C4A8']]) sky.addColorStop(stop, colour)
    context.fillStyle = sky
    context.fillRect(0, 0, 4, 128)
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    return new MeshBasicMaterial({ map, toneMapped: false, fog: false })
  }, [])
  useEffect(() => () => {
    material.map.dispose()
    material.dispose()
  }, [material])
  return material
}

// One curtain from x = from to x = to, hanging from `top` to `bottom`.
function CurtainPanel({ from, to, top, bottom, fullness, z, material }) {
  const width = to - from
  const height = top - bottom
  const geometry = useMemo(() => {
    const flatWidth = width * fullness
    const folds = Math.max(3, Math.round(flatWidth / 0.2))
    return makeCurtainPanelGeometry({ flatWidth, gatheredWidth: width, height, folds, depth: 0.028, flare: 0.25, widthSegments: folds * 12, heightSegments: 12 })
  }, [width, height, fullness])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <mesh geometry={geometry} material={material} position={[(from + to) / 2, bottom, z]} dispose={null} />
}

// Floor-length curtains on a rod, a little wider than the window but never
// past the ends of the wall.
function Curtains({ item, size, tier, lookFor, onPartFail }) {
  const metal = useFixedMaterial('#4A4038', 0.45)
  const wallEnd = wallFrame(size, item.wall).length / 2 - 0.03
  const left = Math.max(-item.width / 2 - ROD.beyond, -wallEnd - item.along)
  const right = Math.min(item.width / 2 + ROD.beyond, wallEnd - item.along)
  const rodY = Math.min(item.height + ROD.above, size.height - item.up - 0.03)
  const { closed } = item.curtains
  const middle = (left + right) / 2
  const open = Math.min(0.24 + item.width * 0.14, (right - left) / 2)
  const hang = { top: rodY - 0.01, bottom: 0.015 - item.up, fullness: closed ? 1.6 : 2.2 }
  return (
    <>
      <mesh material={metal} position={[middle, rodY, ROD.z]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[ROD.radius, ROD.radius, right - left, 12]} />
      </mesh>
      {[left, right].map((x) => (
        <mesh key={x} material={metal} position={[x, rodY, ROD.z]}><sphereGeometry args={[0.024, 16, 12]} /></mesh>
      ))}
      <Covered look={lookFor(item.curtains.cover)} target="curtains" tier={tier} onPartFail={onPartFail}>
        {(material) => (
          <>
            <CurtainPanel {...hang} from={left} to={closed ? middle : left + open} z={ROD.z} material={material} />
            <CurtainPanel {...hang} from={closed ? middle : right - open} to={right} z={ROD.z + 0.012} material={material} />
          </>
        )}
      </Covered>
    </>
  )
}

function WindowShape({ item, ...curtainProps }) {
  const { width, height, up, curtains } = item
  const paint = useFixedMaterial('#F7F5F0', 0.5)
  const daylight = useDaylight()
  const panes = Math.max(1, Math.round(width / 0.8))
  return (
    <>
      <mesh material={daylight} position={[0, height / 2, 0.012]}>
        <planeGeometry args={[width, height]} />
      </mesh>
      {[FRAME / 2, height - FRAME / 2].map((y) => <Box key={y} size={[width, FRAME, 0.05]} position={[0, y, 0.025]} material={paint} />)}
      {[-1, 1].map((side) => <Box key={side} size={[FRAME, height, 0.05]} position={[(side * (width - FRAME)) / 2, height / 2, 0.025]} material={paint} />)}
      {Array.from({ length: panes - 1 }, (_, index) => (
        <Box key={index} size={[FRAME * 0.8, height, 0.044]} position={[((index + 1) / panes - 0.5) * width, height / 2, 0.022]} material={paint} />
      ))}
      {up > 0.15 && <Box size={[width + 0.08, 0.03, 0.06]} position={[0, -0.015, 0.03]} material={paint} />}
      {curtains && <Curtains item={item} {...curtainProps} />}
    </>
  )
}

function DoorShape({ item: { width, height } }) {
  const leaf = useFixedMaterial('#B7946B', 0.6)
  const inset = useFixedMaterial('#A98660', 0.65)
  const frame = useFixedMaterial('#F7F5F0', 0.5)
  const metal = useFixedMaterial('#3A3836', 0.35)
  return (
    <>
      <Box size={[width, height, 0.03]} position={[0, height / 2, 0.02]} material={frame} />
      <Box size={[width - 0.14, height - 0.07, 0.03]} position={[0, (height - 0.07) / 2, 0.028]} material={leaf} />
      {[[0.52, 0.42], [1.4, 0.95]].map(([y, tall]) => <Box key={y} size={[width - 0.36, tall, 0.008]} position={[0, y, 0.044]} material={inset} />)}
      <Box size={[0.12, 0.018, 0.018]} position={[width / 2 - 0.17, 1, 0.08]} material={metal} />
      <Box size={[0.02, 0.02, 0.05]} position={[width / 2 - 0.12, 1, 0.06]} material={metal} />
    </>
  )
}

const SHAPES = {
  window: WindowShape,
  door: DoorShape,
  wallTv: () => <group position-z={0.05}><Television /></group>,
  picture: ({ item }) => <Piece model="pictureFrame" position={[0, item.height / 2, 0.015]} />,
}

export default function WallPiece({ item, room, selected, locked, tier, lookFor, controlsRef, onSelect, onMove, onPartFail }) {
  const wallRef = useRef(null)
  const pieceRef = useRef(null)
  const camera = useThree((state) => state.camera)
  const { size } = room
  const wall = wallFrame(size, item.wall)
  const { width, height } = item
  const Shape = SHAPES[item.type]

  // In front of the wall as it stands now, which changes during a drag.
  const inView = () => {
    const group = wallRef.current
    if (!group) return false
    const { x, z } = group.position
    return (camera.position.x - x) * Math.sin(group.rotation.y) + (camera.position.z - z) * Math.cos(group.rotation.y) > 0
  }
  useFrame(() => {
    if (wallRef.current) wallRef.current.visible = inView()
  })

  const startDrag = usePieceDrag({
    controlsRef,
    selected,
    locked,
    onSelect,
    begin: ({ ray: startRay }) => {
      const hit = new Vector3()
      // Where a ray meets a wall that faces the camera: metres along it and up
      // it, and whether that is on the wall or beyond its edges.
      const meet = (ray, name) => {
        const { x, z, facing, length } = wallFrame(size, name)
        const normal = new Vector3(facing.x, 0, facing.z)
        if (ray.direction.dot(normal) >= 0) return null
        if (!ray.intersectPlane(new Plane().setFromNormalAndCoplanarPoint(normal, new Vector3(x, 0, z)), hit)) return null
        const along = (hit.x - x) * facing.z - (hit.z - z) * facing.x
        return { wall: name, along, up: hit.y, onWall: Math.abs(along) <= length / 2 && hit.y >= 0 && hit.y <= size.height }
      }
      const start = meet(startRay, item.wall) || item
      const grab = { along: start.along - item.along, up: start.up - item.up }
      let place = null
      const show = (shown) => {
        const frame = wallFrame(size, shown.wall)
        wallRef.current?.position.set(frame.x, 0, frame.z)
        wallRef.current?.rotation.set(0, frame.angle, 0)
        pieceRef.current?.position.set(shown.along, shown.up, 0)
      }
      return {
        follow(ray) {
          const met = WALLS.map((name) => meet(ray, name)).filter(Boolean)
          const target = met.find(({ onWall }) => onWall) || met.find((spot) => spot.wall === (place?.wall ?? item.wall))
          if (!target) return
          place = fitOnWall(room, item, { wall: target.wall, along: target.along - grab.along, up: target.up - grab.up }, place || item)
          show(place)
        },
        drop: () => place && onMove({ wall: place.wall, along: place.along, up: place.up }),
        cancel: () => show(item),
      }
    },
  })

  return (
    <group ref={wallRef} position={[wall.x, 0, wall.z]} rotation={[0, wall.angle, 0]}>
      <group ref={pieceRef} position={[item.along, item.up, 0]}>
        {/* Takes the taps, unless the wall is hidden: then they go through to the room. */}
        <mesh
          visible={false}
          position={[0, height / 2, 0.05]}
          onPointerDown={(event) => inView() && startDrag(event)}
          onClick={(event) => inView() && event.stopPropagation()}
        >
          <boxGeometry args={[Math.max(width, 0.4), Math.max(height, 0.4), 0.1]} />
        </mesh>
        <PartBoundary onFail={onPartFail}>
          <Suspense fallback={null}>
            <Shape item={item} size={size} tier={tier} lookFor={lookFor} onPartFail={onPartFail} />
          </Suspense>
        </PartBoundary>
        {selected && (
          <group position-y={height / 2}>
            <FrameMark width={width + 0.12} height={height + 0.12} z={item.curtains ? 0.16 : 0.09} />
          </group>
        )}
      </group>
    </group>
  )
}
