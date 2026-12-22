import { useCallback, useEffect, useState } from 'react'
import { createRoom, sanitizeRoom } from '../lib/roomPlan'

export const ROOM_KEY = 'sa-studio-room'
const MAX_UNDO = 30
const SAVE_AFTER_MS = 250

function readRoom() {
  try {
    return sanitizeRoom(JSON.parse(window.localStorage.getItem(ROOM_KEY)))
  } catch {
    return null
  }
}

function saveRoom(room) {
  try {
    window.localStorage.setItem(ROOM_KEY, JSON.stringify(room))
  } catch {
    // Private browsing or full storage: the room just isn't remembered.
  }
}

// The visitor's room, kept on the device, with undo. Changes that share a
// `group` in a row (one slider being dragged) count as a single undo step.
export function useRoomPlan() {
  const [{ room, past }, setState] = useState(() => ({ room: readRoom() || createRoom(), past: [], group: null }))

  const change = useCallback((next, group = null) => setState((state) => {
    const updated = next(state.room)
    if (updated === state.room) return state
    const sameStep = group !== null && group === state.group
    return { room: updated, past: sameStep ? state.past : [...state.past, state.room].slice(-MAX_UNDO), group }
  }), [])

  const undo = useCallback(() => setState((state) => (
    state.past.length ? { room: state.past.at(-1), past: state.past.slice(0, -1), group: null } : state
  )), [])

  // Saved shortly after the last change, and at once if the page is left.
  useEffect(() => {
    const save = () => saveRoom(room)
    const timer = window.setTimeout(save, SAVE_AFTER_MS)
    window.addEventListener('pagehide', save)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pagehide', save)
      save()
    }
  }, [room])

  return { room, change, undo, canUndo: past.length > 0 }
}
