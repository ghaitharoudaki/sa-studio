// The optional room around each object, after the interiors in Arte's
// project and story photos: warm painted walls with moulded panels, a light
// oak floor, a wool rug, a big leafy plant and a few pieces of furniture.
// Outdoor upholstery sits on a paved terrace by a low garden wall instead.
// The visitor turns it on and off; the plain studio is the default. Walls
// take the backdrop shade slider's paint colour. All sizes in metres; each
// scene's object stands at the origin facing +z.
import { Suspense } from 'react'
import { usePaint, preloadRoomModels } from './roomHooks'
import { GardenWall, PaintedWall, PendantLamp, Piece, Plant, ReadingChair, RoomFloor, Rug, Skirting } from './RoomParts'

// Sofas: each stands with its back near z = -0.62 (see SOFA_STYLES); the
// curved one is 2.19 wide, 1.02 deep and 0.79 tall.
function LivingRoom({ paint, sofaHalfWidth = 1.1 }) {
  const back = -0.72
  const height = 2.9
  return (
    <>
      <RoomFloor />
      <Rug width={3.0} depth={2.1} z={0.65} />
      <PaintedWall
        width={6.4}
        height={height}
        position={[0, 0, back]}
        paint={paint}
        panels={[
          { left: -3.0, right: -1.55, bottom: 0.32, top: 2.5 },
          { left: -1.3, right: 1.3, bottom: 0.32, top: 2.5 },
          { left: 1.55, right: 3.0, bottom: 0.32, top: 2.5 },
        ]}
      />
      <PaintedWall width={4.4} height={height} position={[-3.2, 0, back + 2.2]} rotationY={Math.PI / 2} paint={paint} skirting="flat" />
      <PaintedWall width={4.4} height={height} position={[3.2, 0, back + 2.2]} rotationY={-Math.PI / 2} paint={paint} skirting="flat" />
      <Suspense fallback={null}>
        <LivingRoomFurniture back={back} ceiling={height} sofaHalfWidth={sofaHalfWidth} />
      </Suspense>
    </>
  )
}

// The side table and plant stand either side of whichever sofa is shown.
function LivingRoomFurniture({ back, ceiling, sofaHalfWidth }) {
  const tableX = sofaHalfWidth + 0.4
  const plantX = -(sofaHalfWidth + 0.58)
  preloadRoomModels(['pictureFrame', 'sideTable', 'ceramicVase', 'pottedPlant', 'coffeeTable', 'pendantLamp'])
  return (
    <>
      <Piece model="pictureFrame" position={[0, 1.62, back + 0.001]} />
      <Piece model="sideTable" position={[tableX, 0, back + 0.34]} shadow={[0.7, 0.6]} />
      <Piece model="ceramicVase" position={[tableX, 0.55, back + 0.34]} />
      <Plant position={[plantX, 0, back + 0.36]} scale={1.3} />
      <Piece model="coffeeTable" position={[-0.75, 0, 1.2]} scale={0.6} shadow={[1.5, 1.5]} />
      <Piece model="ceramicVase" position={[-0.82, 0.294, 1.16]} scale={0.55} />
      <PendantLamp x={-0.75} z={1.2} ceiling={ceiling} />
    </>
  )
}

// Sun lounger: 0.78 wide with its wheels, z -0.98 to 0.98, backrest 0.86 tall.
function Terrace({ paint }) {
  const wallFront = -1.35
  return (
    <>
      <RoomFloor kind="paving" />
      <GardenWall width={7} height={1.0} z={wallFront} paint={paint} />
      <Suspense fallback={null}>
        <TerraceFurniture wallFront={wallFront} />
      </Suspense>
    </>
  )
}

function TerraceFurniture({ wallFront }) {
  preloadRoomModels(['planterBox', 'pottedPlant', 'sideTable', 'lantern'])
  const planterZ = wallFront + 0.23
  return (
    <>
      {[-1.4, 1.45].map((x) => (
        <group key={x}>
          <Piece model="planterBox" position={[x, 0, planterZ]} shadow={[1.1, 0.6]} />
          <Plant position={[x, 0.1, planterZ]} scale={1.15} />
        </group>
      ))}
      <Plant position={[-2.45, 0, wallFront + 0.5]} scale={1.55} rotationY={0.8} />
      <Piece model="sideTable" position={[1.0, 0, -0.45]} rotationY={-0.2} shadow={[0.7, 0.6]} />
      <Piece model="lantern" position={[1.0, 0.55, -0.45]} />
      <Piece model="lantern" position={[-0.95, 0, -0.4]} scale={1.4} shadow={[0.4, 0.4]} />
    </>
  )
}

// Curtains: the scene's own wall (3.6 wide, 2.8 tall, front at z = 0) with
// the window; the room adds a skirting board, side walls and furniture.
function WindowRoom({ paint }) {
  const height = 2.8
  return (
    <>
      <RoomFloor />
      <Skirting width={3.6} />
      <Rug width={2.4} depth={1.6} z={1.1} />
      <PaintedWall width={3.4} height={height} position={[-1.8, 0, 1.7]} rotationY={Math.PI / 2} paint={paint} skirting="flat" />
      <PaintedWall width={3.4} height={height} position={[1.8, 0, 1.7]} rotationY={-Math.PI / 2} paint={paint} skirting="flat" />
      <Suspense fallback={null}>
        <WindowRoomFurniture />
      </Suspense>
    </>
  )
}

// Kept to the corners, so the curtains stay in full view.
function WindowRoomFurniture() {
  preloadRoomModels(['loungeChair', 'pottedPlant'])
  return (
    <>
      <ReadingChair position={[-1.2, 0, 1.0]} rotationY={0.7} />
      <Plant position={[1.42, 0, 0.55]} scale={1.15} rotationY={2.2} />
    </>
  )
}

// Wallpaper: the scene's papered wall (3.0 wide, 2.7 tall, front at z = 0)
// stands on an oak floor with a rug, and nothing in front of it.
function FeatureWall() {
  return (
    <>
      <RoomFloor />
      <Rug width={2.2} depth={1.5} z={1.05} />
    </>
  )
}

// Borders: a 50 cm pillow standing on the floor, seen from close by.
function Nook({ paint }) {
  const back = -0.75
  const height = 2.6
  return (
    <>
      <RoomFloor />
      <Rug width={1.8} depth={1.25} z={0.05} />
      <PaintedWall
        width={3.2}
        height={height}
        position={[0, 0, back]}
        paint={paint}
        panels={[{ left: -0.9, right: 0.9, bottom: 0.3, top: 2.3 }]}
      />
      <PaintedWall width={2.4} height={height} position={[-1.6, 0, back + 1.2]} rotationY={Math.PI / 2} paint={paint} skirting="flat" />
      <PaintedWall width={2.4} height={height} position={[1.6, 0, back + 1.2]} rotationY={-Math.PI / 2} paint={paint} skirting="flat" />
      <Suspense fallback={null}>
        <NookFurniture back={back} />
      </Suspense>
    </>
  )
}

function NookFurniture({ back }) {
  preloadRoomModels(['pottedPlant', 'sideTable', 'ceramicVase'])
  return (
    <>
      <Plant position={[-0.98, 0, back + 0.36]} />
      <Piece model="sideTable" position={[0.98, 0, back + 0.3]} shadow={[0.7, 0.6]} />
      <Piece model="ceramicVase" position={[0.98, 0.55, back + 0.3]} />
    </>
  )
}

const LAYOUTS = {
  sofa: LivingRoom,
  loungeChair: Terrace,
  curtains: WindowRoom,
  wall: FeatureWall,
  borders: Nook,
}

export default function RoomSet({ scene, wallColour, sofaHalfWidth }) {
  const paint = usePaint(wallColour)
  const Layout = LAYOUTS[scene]
  return Layout ? <Layout paint={paint} sofaHalfWidth={sofaHalfWidth} /> : null
}
