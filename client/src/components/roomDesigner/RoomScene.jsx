// The 3D view of the room being designed. Loaded lazily by the page, so
// three.js never reaches the main bundle.
import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { backdropTones } from '../fabric3d/backdropTones'
import SceneStage from '../fabric3d/SceneStage'
import RoomPiece from './Furniture'
import RoomShell from './RoomShell'
import WallPiece from './WallPiece'
import { hangsOnWall } from '../../lib/roomPlan'

// Dark enough that pale walls stand out against it, in either site theme.
const SHADE = { light: 32, dark: 85 }
// Far enough back for the largest room on a narrow phone, and no fog on it there.
const FOG = [44, 60]
const MAX_DISTANCE = 36

// Looks down into the room from a corner, far enough back to see all of it.
function presetFor({ width, length, height }) {
  const across = Math.hypot(width, length)
  const distance = Math.min(MAX_DISTANCE, 1.35 * across + height * 0.9)
  const middle = height * 0.36
  return {
    target: [0, middle, 0],
    azimuthDeg: 30,
    eyeHeight: middle + distance * 0.6,
    distance,
    fitWidth: across * 1.2,
    polar: [5, 88],
    distanceRange: [1.5, MAX_DISTANCE],
    azimuthRange: null,
  }
}

// Gives the page a function that draws the view without its green outlines and
// returns it as a PNG.
function Camera({ captureRef }) {
  const getState = useThree((state) => state.get)
  useEffect(() => {
    captureRef.current = () => new Promise((resolve, reject) => {
      const { gl, scene, camera, invalidate } = getState()
      const marks = []
      scene.traverse((object) => {
        if (object.name === 'room-mark' && object.visible) marks.push(object)
      })
      marks.forEach((mark) => { mark.visible = false })
      gl.render(scene, camera)
      gl.domElement.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/png')
      marks.forEach((mark) => { mark.visible = true })
      invalidate()
    })
    return () => {
      captureRef.current = null
    }
  }, [captureRef, getState])
  return null
}

// lookFor(cover): see lib/roomColours.js. onMovePiece(id, place): place is
// { x, z } on the floor or { wall, along, up } on a wall.
// locked: pieces stay put when dragged, and the view turns instead.
export default function RoomScene({ room, lookFor, selection, locked, tier, dark, reducedMotion, controlsRef, captureRef, onSelect, onMovePiece, onPartFail, onContextLost }) {
  const { width, length, height } = room.size
  const preset = useMemo(() => presetFor({ width, length, height }), [width, length, height])
  const backdrop = useMemo(() => backdropTones(dark ? SHADE.dark : SHADE.light), [dark])
  const clear = () => onSelect(null)

  return (
    <SceneStage
      tier={tier}
      reducedMotion={reducedMotion}
      preset={preset}
      backdrop={backdrop}
      fog={FOG}
      showFloor={false}
      controlsRef={controlsRef}
      onContextLost={onContextLost}
    >
      {/* Softens the shade on the walls the studio light doesn't reach, so a
          paint or paper looks much the same on all four. */}
      <directionalLight position={[4, 2.5, -3.5]} intensity={1.4} />
      <RoomShell
        size={room.size}
        walls={room.walls}
        lookFor={lookFor}
        selectedWall={selection?.kind === 'wall' ? selection.id : null}
        tier={tier}
        onTapWall={(id) => onSelect({ kind: 'wall', id })}
        onTapFloor={clear}
        onPartFail={onPartFail}
      />
      {room.items.map((item) => {
        const shared = {
          item,
          room,
          selected: selection?.kind === 'item' && selection.id === item.id,
          locked,
          tier,
          lookFor,
          controlsRef,
          onSelect: () => onSelect({ kind: 'item', id: item.id }),
          onPartFail,
        }
        return hangsOnWall(item.type)
          ? <WallPiece key={item.id} {...shared} onMove={(place) => onMovePiece(item.id, place)} />
          : <RoomPiece key={item.id} {...shared} onMove={(x, z) => onMovePiece(item.id, { x, z })} />
      })}
      <Camera captureRef={captureRef} />
    </SceneStage>
  )
}
