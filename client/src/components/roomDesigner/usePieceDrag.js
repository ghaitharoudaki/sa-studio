// Pressing a piece in the 3D view. A short press selects it. With a mouse, a
// longer one moves it. A finger moves only the piece that is already selected,
// so turning the view never shifts furniture that happens to be under it. The
// room is updated once, on release.
import { useEffect, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import { Raycaster, Vector2 } from 'three'

// A press that travels further than this many pixels is a drag, not a tap.
// Fingers are less steady than a mouse.
export const TAP_PIXELS = 6
const FINGER_TAP_PIXELS = 10

// begin(event): called as the piece is picked up. Returns { follow(ray), drop(),
// cancel() }: follow shows the piece where the pointer now is, drop keeps it
// there and cancel puts it back. locked: pieces can be selected but not moved.
// Returns the handler for onPointerDown.
export function usePieceDrag({ controlsRef, selected, locked, onSelect, begin }) {
  const stopRef = useRef(null)
  const camera = useThree((state) => state.camera)
  const canvas = useThree((state) => state.gl.domElement)
  const invalidate = useThree((state) => state.invalidate)

  useEffect(() => () => stopRef.current?.(), [])

  return (event) => {
    const { pointerId, pointerType, isPrimary, clientX, clientY } = event.nativeEvent
    // A second finger is always for the view.
    if (event.button !== 0 || !isPrimary || stopRef.current) return
    event.stopPropagation()
    const mouse = pointerType === 'mouse'
    const slack = mouse ? TAP_PIXELS : FINGER_TAP_PIXELS
    const drag = !locked && (mouse || selected) ? begin(event) : null
    const raycaster = new Raycaster()
    const pointer = new Vector2()
    let moved = false
    if (drag) controlsRef.current?.setEnabled(false)

    const move = (moveEvent) => {
      if (moveEvent.pointerId !== pointerId) return
      if (!moved && Math.hypot(moveEvent.clientX - clientX, moveEvent.clientY - clientY) <= slack) return
      if (!drag) {
        stop()
        return
      }
      if (!moved) onSelect()
      moved = true
      const box = canvas.getBoundingClientRect()
      pointer.set(((moveEvent.clientX - box.left) / box.width) * 2 - 1, 1 - ((moveEvent.clientY - box.top) / box.height) * 2)
      raycaster.setFromCamera(pointer, camera)
      drag.follow(raycaster.ray)
      invalidate()
    }
    const cancel = () => {
      stop()
      if (!moved) return
      drag.cancel()
      invalidate()
    }
    const stop = () => {
      window.removeEventListener('pointerdown', cancel, true)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      controlsRef.current?.setEnabled(true)
      stopRef.current = null
    }
    const end = (endEvent) => {
      if (endEvent.pointerId !== pointerId) return
      if (endEvent.type === 'pointercancel') {
        cancel()
        return
      }
      stop()
      if (moved) drag.drop()
      else onSelect()
    }
    stopRef.current = stop
    // A second finger turns the drag into a pinch. Caught on its way down, so
    // the camera controls are back on before they see it.
    window.addEventListener('pointerdown', cancel, true)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }
}
