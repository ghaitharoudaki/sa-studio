// What each piece that stands on the floor or hangs from the ceiling looks
// like, centred on the origin and facing +z. Upholstered pieces are built in
// code, so their size is exact and a fabric's pattern prints at its real
// scale; plants, small tables and lamps are the fabric page's room models.
import { DoubleSide } from 'three'
import { PIECES } from '../../lib/roomPlan'
import { MODERN_SOFA, modernSofaPieces } from '../fabric3d/modernSofa'
import { makeCushionGeometry, makePillowGeometry } from '../fabric3d/proceduralGeometry'
import { PendantLamp, Piece, Plant, Rug } from '../fabric3d/rooms/RoomParts'
import { useFixedMaterial } from '../fabric3d/rooms/roomHooks'
import { ContactShadow } from '../fabric3d/SceneStage'
import Covered from './Covered'

const WALNUT = '#3B2A20'
const OAK = '#B08A5E'
const COTTON = '#F3F0EA'
const SCREEN = '#0E1013'
const METAL = '#2B2A28'
const ORIGIN = [0, 0, 0]

// Geometry that is the same every time is built once and kept.
const built = new Map()
const once = (key, make) => {
  if (!built.has(key)) built.set(key, make())
  return built.get(key)
}
const cushion = (width, thickness, length, radius = 0.03, swell = 0.012) => (
  once(`cushion ${width} ${thickness} ${length} ${radius}`, () => makeCushionGeometry({ width, thickness, length, radius, swell }))
)

export function Box({ size, position, material }) {
  return (
    <mesh material={material} position={position} dispose={null}>
      <boxGeometry args={size} />
    </mesh>
  )
}

function Legs({ x, z, height, radius = 0.018, material }) {
  return [[-x, -z], [x, -z], [-x, z], [x, z]].map(([legX, legZ]) => (
    <mesh key={`${legX}:${legZ}`} material={material} position={[legX, height / 2, legZ]} dispose={null}>
      <cylinderGeometry args={[radius, radius * 0.7, height, 12]} />
    </mesh>
  ))
}

// The pillows of a couch or bed. spots: position and rotation of each, from
// left to right. One with no fabric of its own takes `material`.
function Pillows({ item, spots, geometry, material, tier, lookFor, onPartFail }) {
  return item.pillows.map((cover, index) => {
    const pillow = (fabric) => <mesh geometry={geometry} material={fabric} {...spots[index]} dispose={null} />
    return cover ? (
      <Covered key={index} look={lookFor(cover)} target="pillow" tier={tier} onPartFail={onPartFail}>{pillow}</Covered>
    ) : <group key={index}>{pillow(material)}</group>
  })
}

// One pillow leans in the right-hand corner; more spread out evenly from the
// left, every second one a little further forward so they can overlap.
function couchPillowSpots(width, count) {
  if (count === 1) return [{ position: [width > 1.4 ? width / 2 - 0.47 : 0, 0.66, -0.04], rotation: MODERN_SOFA.pillow.rotation }]
  const reach = width / 2 - 0.18 - 0.22
  return Array.from({ length: count }, (_, index) => {
    const across = (index / (count - 1)) * 2 - 1
    return { position: [across * reach, 0.66, index % 2 ? 0.06 : -0.04], rotation: [-0.26, -0.24 * across, 0.03 * across] }
  })
}

const COUCH_SEATS = { couch1: 1, couch2: 2, couch3: 3 }

function Couch({ item, tier, lookFor, onPartFail }) {
  const walnut = useFixedMaterial(WALNUT, 0.6)
  const { width } = PIECES[item.type]
  const pieces = once(item.type, () => (
    modernSofaPieces({ width, seats: COUCH_SEATS[item.type] }).map((piece) => ({ ...piece, geometry: makeCushionGeometry(piece.size) }))
  ))
  const pillow = once('pillow', () => makePillowGeometry({ width: 0.42, height: 0.42 }))
  return (
    <>
      <Covered look={lookFor(item.cover)} target="couch" tier={tier} onPartFail={onPartFail}>
        {(material) => (
          <>
            {pieces.map((piece, index) => (
              <mesh key={index} geometry={piece.geometry} material={material} position={piece.position} rotation-x={piece.rotationX || 0} dispose={null} />
            ))}
            <Pillows item={item} spots={couchPillowSpots(width, item.pillows.length)} geometry={pillow} material={material} tier={tier} lookFor={lookFor} onPartFail={onPartFail} />
          </>
        )}
      </Covered>
      <Legs x={width / 2 - 0.07} z={0.4} height={MODERN_SOFA.legHeight} material={walnut} />
      <ContactShadow width={width + 0.4} depth={1.25} position={[0, 0.002, 0]} />
    </>
  )
}

function Ottoman({ item, tier, lookFor, onPartFail }) {
  const walnut = useFixedMaterial(WALNUT, 0.6)
  return (
    <>
      <Covered look={lookFor(item.cover)} target="couch" tier={tier} onPartFail={onPartFail}>
        {(material) => <mesh geometry={cushion(0.7, 0.3, 0.55, 0.06, 0.03)} material={material} position-y={0.26} dispose={null} />}
      </Covered>
      <Legs x={0.27} z={0.2} height={0.13} material={walnut} />
      <ContactShadow width={0.95} depth={0.8} position={[0, 0.002, 0]} />
    </>
  )
}

function DiningChair({ item, tier, lookFor, onPartFail }) {
  const walnut = useFixedMaterial(WALNUT, 0.6)
  return (
    <>
      <Covered look={lookFor(item.cover)} target="couch" tier={tier} onPartFail={onPartFail}>
        {(material) => (
          <>
            <mesh geometry={cushion(0.48, 0.08, 0.48)} material={material} position={[0, 0.44, 0.04]} dispose={null} />
            <mesh geometry={cushion(0.46, 0.36, 0.06, 0.028, 0)} material={material} position={[0, 0.7, -0.22]} rotation-x={-0.1} dispose={null} />
          </>
        )}
      </Covered>
      {[-0.19, 0.19].map((x) => <Box key={x} size={[0.03, 0.2, 0.025]} position={[x, 0.46, -0.205]} material={walnut} />)}
      <Legs x={0.2} z={0.2} height={0.41} material={walnut} />
      <ContactShadow width={0.7} depth={0.75} opacity={0.35} position={[0, 0.002, 0]} />
    </>
  )
}

// Back row first, then the row in front of it. A single bed has one in each.
const BED_PILLOW_SPOTS = [[-0.39, 0.7, -0.76], [0.39, 0.7, -0.76], [-0.36, 0.69, -0.52], [0.36, 0.69, -0.52]]
const SINGLE_BED_PILLOW_SPOTS = [[0, 0.7, -0.76], [0, 0.69, -0.52]]
const bedPillowSpots = (type, count) => (
  (type === 'bedSingle' || count === 1 ? SINGLE_BED_PILLOW_SPOTS : BED_PILLOW_SPOTS).map((position) => ({ position, rotation: [-0.75, 0, 0] }))
)

function Bed({ item, tier, lookFor, onPartFail }) {
  const { width } = PIECES[item.type]
  const walnut = useFixedMaterial(WALNUT, 0.6)
  const cotton = useFixedMaterial(COTTON, 0.95)
  const pillow = once('bed pillow', () => makePillowGeometry({ width: 0.66, height: 0.42, bulge: 0.085 }))
  return (
    <>
      <Covered look={lookFor(item.cover)} target="couch" tier={tier} onPartFail={onPartFail}>
        {(material) => (
          <>
            <mesh geometry={cushion(width, 1.02, 0.1, 0.04, 0)} material={material} position={[0, 0.59, -1.01]} dispose={null} />
            <mesh geometry={cushion(width, 0.26, 2.02, 0.03, 0)} material={material} position={[0, 0.21, 0.05]} dispose={null} />
          </>
        )}
      </Covered>
      <mesh geometry={cushion(width - 0.08, 0.2, 1.96, 0.07, 0.02)} material={cotton} position={[0, 0.43, 0.05]} dispose={null} />
      <mesh geometry={cushion(width - 0.01, 0.14, 1.34, 0.06, 0.03)} material={cotton} position={[0, 0.51, 0.39]} dispose={null} />
      <Pillows item={item} spots={bedPillowSpots(item.type, item.pillows.length)} geometry={pillow} material={cotton} tier={tier} lookFor={lookFor} onPartFail={onPartFail} />
      <Legs x={width / 2 - 0.08} z={0.96} height={0.09} material={walnut} />
      <ContactShadow width={width + 0.36} depth={2.5} position={[0, 0.002, 0]} />
    </>
  )
}

function DiningTable() {
  const walnut = useFixedMaterial('#6B4A33', 0.5)
  return (
    <>
      <mesh geometry={cushion(1.6, 0.04, 0.9, 0.012, 0)} material={walnut} position-y={0.73} dispose={null} />
      <Box size={[1.36, 0.06, 0.66]} position={[0, 0.68, 0]} material={walnut} />
      <Legs x={0.7} z={0.36} height={0.71} radius={0.03} material={walnut} />
      <ContactShadow width={1.9} depth={1.2} opacity={0.35} position={[0, 0.002, 0]} />
    </>
  )
}

// A leg on the left, drawers on the right, used from the +z side.
function Desk() {
  const oak = useFixedMaterial(OAK, 0.6)
  const front = useFixedMaterial('#C39C6E', 0.6)
  const metal = useFixedMaterial(METAL, 0.5)
  return (
    <>
      <mesh geometry={cushion(1.2, 0.035, 0.6, 0.01, 0)} material={oak} position-y={0.7325} dispose={null} />
      <Box size={[0.38, 0.62, 0.52]} position={[0.38, 0.4, 0]} material={oak} />
      {[0.195, 0.4, 0.605].map((y) => <Box key={y} size={[0.36, 0.19, 0.012]} position={[0.38, y, 0.264]} material={front} />)}
      {[0.195, 0.4, 0.605].map((y) => <Box key={y} size={[0.12, 0.012, 0.018]} position={[0.38, y + 0.05, 0.276]} material={metal} />)}
      {[[-0.55, -0.24], [-0.55, 0.24]].map(([x, z]) => <Box key={z} size={[0.04, 0.715, 0.04]} position={[x, 0.3575, z]} material={metal} />)}
      {[-0.2, 0.2].map((z) => <Box key={z} size={[0.32, 0.09, 0.04]} position={[0.38, 0.045, z]} material={metal} />)}
      <Box size={[0.74, 0.3, 0.015]} position={[-0.18, 0.56, -0.24]} material={oak} />
      <ContactShadow width={1.5} depth={0.9} opacity={0.35} position={[0, 0.002, 0]} />
    </>
  )
}

function Closet() {
  const oak = useFixedMaterial(OAK, 0.6)
  const front = useFixedMaterial('#C39C6E', 0.6)
  const metal = useFixedMaterial(METAL, 0.45)
  return (
    <>
      <Box size={[1.14, 0.07, 0.5]} position={[0, 0.035, -0.02]} material={metal} />
      <Box size={[1.2, 2.03, 0.575]} position={[0, 1.085, -0.0125]} material={oak} />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box size={[0.578, 1.98, 0.02]} position={[side * 0.293, 1.085, 0.285]} material={front} />
          <Box size={[0.014, 0.32, 0.022]} position={[side * 0.045, 1.05, 0.303]} material={metal} />
        </group>
      ))}
      <ContactShadow width={1.5} depth={0.9} position={[0, 0.002, 0]} />
    </>
  )
}

// A 55 inch screen, facing +z, its lower edge at y = 0.
export function Television() {
  const body = useFixedMaterial(METAL, 0.5)
  const screen = useFixedMaterial(SCREEN, 0.18)
  return (
    <>
      <Box size={[1.24, 0.72, 0.035]} position={[0, 0.36, 0]} material={body} />
      <mesh material={screen} position={[0, 0.363, 0.0185]}>
        <planeGeometry args={[1.22, 0.69]} />
      </mesh>
    </>
  )
}

function TvUnit() {
  const oak = useFixedMaterial(OAK, 0.6)
  const front = useFixedMaterial('#C39C6E', 0.6)
  const metal = useFixedMaterial(METAL, 0.5)
  return (
    <>
      <Box size={[1.6, 0.36, 0.4]} position={[0, 0.3, 0]} material={oak} />
      {[-0.525, 0, 0.525].map((x) => <Box key={x} size={[0.5, 0.31, 0.012]} position={[x, 0.3, 0.202]} material={front} />)}
      <Legs x={0.7} z={0.14} height={0.12} material={metal} />
      <Box size={[0.36, 0.012, 0.2]} position={[0, 0.486, -0.02]} material={metal} />
      <Box size={[0.06, 0.08, 0.03]} position={[0, 0.52, -0.035]} material={metal} />
      <group position={[0, 0.54, -0.02]}><Television /></group>
      <ContactShadow width={1.9} depth={0.7} position={[0, 0.002, 0]} />
    </>
  )
}

const BOOK_COLOURS = ['#7A3B34', '#2F4A57', '#C9B28A', '#56624A', '#E2DACB', '#43392F']
const SHELF_HEIGHTS = [0.06, 0.43, 0.8, 1.17, 1.54]

// Books along each shelf, sized by a fixed pattern so they never change.
const BOOKS = SHELF_HEIGHTS.flatMap((shelf, row) => {
  const books = []
  let x = -0.41
  for (let i = 0; x < (row % 2 ? 0.1 : 0.32); i += 1) {
    const step = (row * 5 + i * 3) % 7
    const width = 0.028 + step * 0.005
    const height = 0.2 + ((row + i * 2) % 5) * 0.018
    books.push({ colour: (row * 2 + i) % BOOK_COLOURS.length, size: [width, height, 0.17], position: [x + width / 2, shelf + 0.0125 + height / 2, -0.02] })
    x += width + 0.002
  }
  return books
})

function Books({ colour, books }) {
  const material = useFixedMaterial(colour, 0.8)
  return books.map(({ size, position }) => <Box key={position.join()} size={size} position={position} material={material} />)
}

function Bookcase() {
  const oak = useFixedMaterial(OAK, 0.6)
  const back = useFixedMaterial('#93714A', 0.7)
  return (
    <>
      {[-0.435, 0.435].map((x) => <Box key={x} size={[0.03, 1.9, 0.32]} position={[x, 0.95, 0]} material={oak} />)}
      {[...SHELF_HEIGHTS, 1.885].map((y) => <Box key={y} size={[0.84, 0.025, 0.31]} position={[0, y, 0]} material={oak} />)}
      <Box size={[0.86, 1.85, 0.012]} position={[0, 0.97, -0.15]} material={back} />
      {BOOK_COLOURS.map((colour, index) => <Books key={colour} colour={colour} books={BOOKS.filter((book) => book.colour === index)} />)}
      <ContactShadow width={1.15} depth={0.6} position={[0, 0.002, 0]} />
    </>
  )
}

function FloorLamp() {
  const metal = useFixedMaterial(METAL, 0.45)
  return (
    <>
      <mesh material={metal} position-y={0.012}><cylinderGeometry args={[0.14, 0.15, 0.024, 32]} /></mesh>
      <mesh material={metal} position-y={0.75}><cylinderGeometry args={[0.011, 0.011, 1.5, 12]} /></mesh>
      <mesh position-y={1.45}>
        <cylinderGeometry args={[0.15, 0.21, 0.3, 36, 1, true]} />
        <meshStandardMaterial color="#F1E6D2" emissive="#F6D9A6" emissiveIntensity={0.35} roughness={0.9} side={DoubleSide} />
      </mesh>
      <ContactShadow width={0.5} depth={0.5} opacity={0.35} position={[0, 0.002, 0]} />
    </>
  )
}

function Planter() {
  return (
    <>
      <Piece model="planterBox" position={ORIGIN} shadow={[1.1, 0.6]} />
      <Plant position={[-0.18, 0.1, 0]} scale={0.8} />
      <Plant position={[0.18, 0.1, 0]} rotationY={2} scale={0.75} />
    </>
  )
}

const SHAPES = {
  couch1: Couch,
  couch2: Couch,
  couch3: Couch,
  ottoman: Ottoman,
  diningChair: DiningChair,
  bedSingle: Bed,
  bed: Bed,
  diningTable: DiningTable,
  tvUnit: TvUnit,
  bookcase: Bookcase,
  closet: Closet,
  desk: Desk,
  floorLamp: FloorLamp,
  planter: Planter,
  plant: () => <Plant position={ORIGIN} scale={1.15} />,
  coffeeTable: () => <Piece model="coffeeTable" position={ORIGIN} scale={0.8} shadow={[1.5, 1.5]} />,
  sideTable: () => <Piece model="sideTable" position={ORIGIN} shadow={[0.7, 0.6]} />,
  rug: () => <Rug width={PIECES.rug.width} depth={PIECES.rug.depth} />,
  lamp: ({ ceiling }) => <PendantLamp x={0} z={0} ceiling={ceiling} />,
}

// lookFor(cover): the fabric and colour a cover stands for, or null for plain.
export default function PieceShape(props) {
  const Shape = SHAPES[props.item.type]
  return Shape ? <Shape {...props} /> : null
}
