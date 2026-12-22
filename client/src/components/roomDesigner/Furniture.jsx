// A piece standing in the room (or hanging from its ceiling). It can be
// dragged across the floor and stops at the walls and at other pieces.
import { Suspense, useMemo, useRef } from 'react'
import { MathUtils, Plane, Vector3 } from 'three'
import { PIECES, fitOnFloor } from '../../lib/roomPlan'
import { MARK_COLOUR } from './FrameMark'
import PartBoundary from './PartBoundary'
import PieceShape from './pieceShapes'
import { usePieceDrag } from './usePieceDrag'

const HALF_SQUARE = Math.SQRT1_2

// Rugs lie on the floor and everything else stands a few millimetres above
// it, so shadows fall on the rug and surfaces never flicker.
const LIFT = { rug: 0.003, floor: 0.007, ceiling: 0 }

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

export default function RoomPiece({ item, room, selected, locked, tier, lookFor, controlsRef, onSelect, onMove, onPartFail }) {
  const groupRef = useRef(null)
  const { size } = room
  const { width, depth, height, layer } = PIECES[item.type]
  const hanging = layer === 'ceiling'
  const reach = useMemo(() => {
    // Small pieces get a larger touch target than their own outline.
    const pad = (value) => Math.max(value, 0.5)
    return [pad(width), Math.max(height, 0.03), pad(depth)]
  }, [width, height, depth])

  // The piece follows the pointer on a level plane through the point where it
  // was picked up, so it stays under the finger.
  const startDrag = usePieceDrag({
    controlsRef,
    selected,
    locked,
    onSelect,
    begin: (event) => {
      const plane = new Plane(new Vector3(0, 1, 0), -event.point.y)
      const grab = { x: event.point.x - item.x, z: event.point.z - item.z }
      const hit = new Vector3()
      let spot = null
      const show = ({ x, z }) => groupRef.current?.position.set(x, LIFT[layer], z)
      return {
        follow(ray) {
          if (!ray.intersectPlane(plane, hit)) return
          spot = fitOnFloor(room, item, hit.x - grab.x, hit.z - grab.z, spot || item)
          show(spot)
        },
        drop: () => spot && onMove(spot.x, spot.z),
        cancel: () => show(item),
      }
    },
  })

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
            <PieceShape item={item} ceiling={size.height} tier={tier} lookFor={lookFor} onPartFail={onPartFail} />
          </Suspense>
        </PartBoundary>
        {selected && <PieceMark width={width} depth={depth} />}
      </group>
    </group>
  )
}
