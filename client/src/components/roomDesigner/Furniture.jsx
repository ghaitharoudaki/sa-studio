// The pieces a visitor can place. Couches are built in code from the modern
// sofa, so their size is exact and a fabric's pattern prints at its real
// scale; the rest are the fabric page's room models. A piece can be dragged
// across the floor and stops at the walls.
import { Suspense, useEffect, useMemo, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import { MathUtils, Plane, Raycaster, Vector2, Vector3 } from 'three'
import { uvRepeat } from '../../lib/swatch'
import { PIECES, clampPosition } from '../../lib/roomPlan'
import { PROCEDURAL_UV_METRES_PER_UNIT } from '../fabric3d/models'
import { MODERN_SOFA, modernSofaPieces } from '../fabric3d/modernSofa'
import { makeCushionGeometry, makePillowGeometry } from '../fabric3d/proceduralGeometry'
import { ContactShadow } from '../fabric3d/SceneStage'
import { PendantLamp, Piece, Plant, Rug } from '../fabric3d/rooms/RoomParts'
import { useFixedMaterial } from '../fabric3d/rooms/roomHooks'
import { useFabricSurface } from '../fabric3d/useFabricTexture'
import { finishFor } from './fabricFinish'
import PartBoundary from './PartBoundary'
import { TAP_PIXELS } from './RoomShell'

const LINEN = '#DDD4C4'
const WALNUT = '#3B2A20'
const MARK_COLOUR = '#1F6B4A'
const HALF_SQUARE = Math.SQRT1_2

// Rugs lie on the floor and everything else stands a few millimetres above
// it, so shadows fall on the rug and surfaces never flicker.
const LIFT = { rug: 0.003, floor: 0.007, ceiling: 0 }

// Couch geometry is the same for every couch of a size, so it is built once.
const couchParts = new Map()
function getCouchParts(type) {
  if (!couchParts.has(type)) {
    const { width } = PIECES[type]
    const seats = type === 'couch2' ? 2 : 1
    const legX = width / 2 - 0.07
    couchParts.set(type, {
      pieces: modernSofaPieces({ width, seats }).map((piece) => ({ ...piece, geometry: makeCushionGeometry(piece.size) })),
      pillow: makePillowGeometry({ width: 0.42, height: 0.42 }),
      pillowX: seats === 2 ? width / 2 - 0.47 : 0,
      legs: [[-legX, -0.4], [legX, -0.4], [-legX, 0.4], [legX, 0.4]],
    })
  }
  return couchParts.get(type)
}

function CouchShape({ type, material }) {
  const walnut = useFixedMaterial(WALNUT, 0.6)
  const { pieces, pillow, pillowX, legs } = getCouchParts(type)
  const { legHeight } = MODERN_SOFA
  return (
    <>
      {pieces.map((piece, index) => (
        <mesh key={index} geometry={piece.geometry} material={material} position={piece.position} rotation-x={piece.rotationX || 0} dispose={null} />
      ))}
      <mesh geometry={pillow} material={material} position={[pillowX, 0.66, -0.04]} rotation={MODERN_SOFA.pillow.rotation} dispose={null} />
      {legs.map(([x, z]) => (
        <mesh key={`${x}:${z}`} material={walnut} position={[x, legHeight / 2, z]}>
          <cylinderGeometry args={[0.018, 0.012, legHeight, 12]} />
        </mesh>
      ))}
      <ContactShadow width={PIECES[type].width + 0.4} depth={1.25} position={[0, 0.002, 0]} />
    </>
  )
}

function PlainCouch({ type }) {
  const linen = useFixedMaterial(LINEN, 0.9)
  return <CouchShape type={type} material={linen} />
}

// Shows plain linen until the fabric has loaded.
function FabricCouch({ type, finish, tier }) {
  const fabric = useFabricSurface({
    url: finish.url,
    photo: finish.photo,
    scene: 'sofa',
    tier,
    repeatX: uvRepeat(PROCEDURAL_UV_METRES_PER_UNIT, finish.repeatCm),
  })
  return fabric.ready ? <CouchShape type={type} material={fabric.material} /> : <PlainCouch type={type} />
}

function Couch({ type, fabric, tier, onPartFail }) {
  const finish = finishFor(fabric, 'couch')
  if (!finish) return <PlainCouch type={type} />
  return (
    <PartBoundary key={finish.url} fallback={<PlainCouch type={type} />} onFail={onPartFail}>
      <FabricCouch type={type} finish={finish} tier={tier} />
    </PartBoundary>
  )
}

const ORIGIN = [0, 0, 0]

function PieceShape({ item, fabric, tier, ceiling, onPartFail }) {
  switch (item.type) {
    case 'couch1':
    case 'couch2':
      return <Couch type={item.type} fabric={fabric} tier={tier} onPartFail={onPartFail} />
    case 'plant':
      return <Plant position={ORIGIN} scale={1.15} />
    case 'planter':
      return (
        <>
          <Piece model="planterBox" position={ORIGIN} shadow={[1.1, 0.6]} />
          <Plant position={[-0.18, 0.1, 0]} scale={0.8} />
          <Plant position={[0.18, 0.1, 0]} rotationY={2} scale={0.75} />
        </>
      )
    case 'coffeeTable':
      return <Piece model="coffeeTable" position={ORIGIN} scale={0.8} shadow={[1.5, 1.5]} />
    case 'sideTable':
      return <Piece model="sideTable" position={ORIGIN} shadow={[0.7, 0.6]} />
    case 'rug':
      return <Rug width={PIECES.rug.width} depth={PIECES.rug.depth} />
    case 'lamp':
      return <PendantLamp x={0} z={0} ceiling={ceiling} />
    default:
      return null
  }
}

// A green outline on the floor around the selected piece. Left out of the
// downloaded picture.
function PieceMark({ width, depth }) {
  const w = width + 0.14
  const d = depth + 0.14
  // A four-sided ring is a square frame once turned by 45°.
  return (
    <group name="room-mark" position-y={0.006} scale={[w, 1, d]}>
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 4]} renderOrder={2}>
        <ringGeometry args={[HALF_SQUARE * 0.95, HALF_SQUARE, 4, 1]} />
        <meshBasicMaterial color={MARK_COLOUR} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  )
}

export default function RoomPiece({ item, size, fabric, selected, tier, controlsRef, onSelect, onMove, onPartFail }) {
  const groupRef = useRef(null)
  const stopDragRef = useRef(null)
  const camera = useThree((state) => state.camera)
  const canvas = useThree((state) => state.gl.domElement)
  const invalidate = useThree((state) => state.invalidate)
  const { width, depth, height, layer } = PIECES[item.type]
  const hanging = layer === 'ceiling'
  const reach = useMemo(() => {
    // Small pieces get a larger touch target than their own outline.
    const pad = (value) => Math.max(value, 0.5)
    return [pad(width), Math.max(height, 0.03), pad(depth)]
  }, [width, height, depth])

  useEffect(() => () => stopDragRef.current?.(), [])

  // The piece follows the pointer on a level plane through the point where it
  // was picked up, so it stays under the finger. The room itself is updated
  // once, on release.
  const startDrag = (event) => {
    if (event.button !== 0 || stopDragRef.current) return
    event.stopPropagation()
    const { pointerId, clientX, clientY } = event.nativeEvent
    const plane = new Plane(new Vector3(0, 1, 0), -event.point.y)
    const grab = { x: event.point.x - item.x, z: event.point.z - item.z }
    const raycaster = new Raycaster()
    const pointer = new Vector2()
    const hit = new Vector3()
    let moved = false
    let spot = null
    controlsRef.current?.setEnabled(false)

    const move = (moveEvent) => {
      if (moveEvent.pointerId !== pointerId) return
      if (!moved && Math.hypot(moveEvent.clientX - clientX, moveEvent.clientY - clientY) <= TAP_PIXELS) return
      if (!moved) onSelect(item.id)
      moved = true
      const box = canvas.getBoundingClientRect()
      pointer.set(((moveEvent.clientX - box.left) / box.width) * 2 - 1, 1 - ((moveEvent.clientY - box.top) / box.height) * 2)
      raycaster.setFromCamera(pointer, camera)
      if (!raycaster.ray.intersectPlane(plane, hit)) return
      spot = clampPosition(size, item, hit.x - grab.x, hit.z - grab.z)
      groupRef.current?.position.set(spot.x, LIFT[layer], spot.z)
      invalidate()
    }
    const stop = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      controlsRef.current?.setEnabled(true)
      stopDragRef.current = null
    }
    const end = (endEvent) => {
      if (endEvent.pointerId !== pointerId) return
      stop()
      if (spot) onMove(item.id, spot.x, spot.z)
      else if (!moved && endEvent.type === 'pointerup') onSelect(item.id)
    }
    stopDragRef.current = stop
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  return (
    <group ref={groupRef} position={[item.x, LIFT[layer], item.z]}>
      <group rotation-y={MathUtils.degToRad(item.rotation)}>
        {/* Invisible, but it takes the taps: quicker to test than the model, and easier to hit. */}
        <mesh
          visible={false}
          position-y={hanging ? size.height - height / 2 : reach[1] / 2}
          onPointerDown={startDrag}
          onClick={(event) => event.stopPropagation()}
        >
          <boxGeometry args={reach} />
        </mesh>
        <PartBoundary onFail={onPartFail}>
          <Suspense fallback={null}>
            <PieceShape item={item} fabric={fabric} tier={tier} ceiling={size.height} onPartFail={onPartFail} />
          </Suspense>
        </PartBoundary>
        {selected && <PieceMark width={width} depth={depth} />}
      </group>
    </group>
  )
}

