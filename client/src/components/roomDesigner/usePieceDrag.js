// Dragging a piece in the 3D view. A short press selects it; a longer one
// moves it, and the room is updated once, on release.
import { useEffect, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import { Raycaster, Vector2 } from 'three'

// A press that travels further than this many pixels is a drag, not a tap.
export const TAP_PIXELS = 6

// begin(event): called as the piece is picked up. Returns { follow(ray), drop() }:
// follow shows the piece where the pointer now is, drop keeps it there.
// Returns the handler for onPointerDown.
export function usePieceDrag({ controlsRef, onSelect, begin }) {
  const stopRef = useRef(null)
  const camera = useThree((state) => state.camera)
  const canvas = useThree((state) => state.gl.domElement)
  const invalidate = useThree((state) => state.invalidate)

  useEffect(() => () => stopRef.current?.(), [])

  return (event) => {
    if (event.button !== 0 || stopRef.current) return
    event.stopPropagation()
    const { pointerId, clientX, clientY } = event.nativeEvent
    const drag = begin(event)
    const raycaster = new Raycaster()
    const pointer = new Vector2()
    let moved = false
    controlsRef.current?.setEnabled(false)

    const move = (moveEvent) => {
      if (moveEvent.pointerId !== pointerId) return
      if (!moved && Math.hypot(moveEvent.clientX - clientX, moveEvent.clientY - clientY) <= TAP_PIXELS) return
      if (!moved) onSelect()
      moved = true
      const box = canvas.getBoundingClientRect()
      pointer.set(((moveEvent.clientX - box.left) / box.width) * 2 - 1, 1 - ((moveEvent.clientY - box.top) / box.height) * 2)
      raycaster.setFromCamera(pointer, camera)
      drag.follow(raycaster.ray)
      invalidate()
    }
    const stop = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      controlsRef.current?.setEnabled(true)
      stopRef.current = null
    }
    const end = (endEvent) => {
      if (endEvent.pointerId !== pointerId) return
      stop()
      if (moved) drag.drop()
      else if (endEvent.type === 'pointerup') onSelect()
    }
    stopRef.current = stop
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }
}
