// The green outline of the wall or wall piece being edited, centred on the
// origin and facing +z. Groups named room-mark are left out of the picture a
// visitor saves.
import { useFixedMaterial } from '../fabric3d/rooms/roomHooks'

export const MARK_COLOUR = '#1F6B4A'
const MARK_WIDTH = 0.04

export default function FrameMark({ width, height, z = 0.03 }) {
  const material = useFixedMaterial(MARK_COLOUR, 0.6)
  const bars = [
    ['top', width, MARK_WIDTH, 0, (height - MARK_WIDTH) / 2],
    ['bottom', width, MARK_WIDTH, 0, (MARK_WIDTH - height) / 2],
    ['right', MARK_WIDTH, height, (width - MARK_WIDTH) / 2, 0],
    ['left', MARK_WIDTH, height, (MARK_WIDTH - width) / 2, 0],
  ]
  return (
    <group name="room-mark" position-z={z}>
      {bars.map(([side, w, h, x, y]) => (
        <mesh key={side} material={material} position={[x, y, 0]}>
          <planeGeometry args={[w, h]} />
        </mesh>
      ))}
    </group>
  )
}
