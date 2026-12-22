// A modern sofa built in code for the upholstery scene: an upholstered base,
// square arms and back panel, two seat and two back cushions on slim walnut
// legs. 2.1 m wide, 0.92 deep (z -0.46 to 0.46), seat 0.47 m high. Every
// piece is a makeCushionGeometry block with UVs in metres, so the swatch
// repeat is exact: on upright faces the pattern's top is at the top, on seats
// it points to the back.

export const MODERN_SOFA = {
  legHeight: 0.12,
  // Leg centres, inset from the corners.
  legs: [[-0.98, -0.4], [0.98, -0.4], [-0.98, 0.4], [0.98, 0.4]],
  // One 45 cm pillow in the same fabric, leaning on the right back cushion.
  pillow: { position: [0.58, 0.67, -0.04], rotation: [-0.26, -0.24, 0.03] },
}

const LEGS = MODERN_SOFA.legHeight
const ARM_WIDTH = 0.18
// The back cushions lean back 12° from upright.
const BACK_LEAN = (12 * Math.PI) / 180

// Each piece: makeCushionGeometry options, its centre, and its turn about x
// (a back cushion is a cushion stood on end, its top face turned forward).
// The fabric viewer's sofa is 2.1 m wide with two seats; the room designer
// asks for its own width and number of seats.
export function modernSofaPieces({ width = 2.1, seats = 2 } = {}) {
  const inner = width - 2 * ARM_WIDTH
  // Cushions meet with a hair's gap and stop just short of the arms.
  const pitch = inner / seats + 0.005
  const cushion = pitch - 0.01
  const pieces = [
    // Back panel, full width, behind everything: y 0.12-0.68, z -0.46 to -0.30.
    { size: { width, thickness: 0.56, length: 0.16, radius: 0.035, swell: 0 }, position: [0, LEGS + 0.28, -0.38] },
    // Upholstered base between the arms: y 0.12-0.32, z -0.30 to 0.46.
    { size: { width: inner, thickness: 0.2, length: 0.76, radius: 0.02, swell: 0 }, position: [0, LEGS + 0.1, 0.08] },
  ]
  for (const side of [-1, 1]) {
    // Arm: 18 cm wide, y 0.12-0.62.
    pieces.push({ size: { width: ARM_WIDTH, thickness: 0.5, length: 0.76, radius: 0.045, swell: 0.008 }, position: [side * (width / 2 - ARM_WIDTH / 2), LEGS + 0.25, 0.08] })
  }
  for (let seat = 0; seat < seats; seat += 1) {
    const x = (seat - (seats - 1) / 2) * pitch
    // Seat cushion: y 0.32-0.47, z -0.25 to 0.45.
    pieces.push({ size: { width: cushion, thickness: 0.15, length: 0.7, radius: 0.05, swell: 0.02 }, position: [x, LEGS + 0.275, 0.1] })
    // Back cushion, 46 cm tall, standing on the seat cushion's back edge.
    const half = 0.23
    pieces.push({
      size: { width: cushion, thickness: 0.2, length: 0.46, radius: 0.06, swell: 0.025 },
      position: [x, 0.47 + half * Math.cos(BACK_LEAN), -0.17 - half * Math.sin(BACK_LEAN)],
      rotationX: Math.PI / 2 - BACK_LEAN,
    })
  }
  return pieces
}
