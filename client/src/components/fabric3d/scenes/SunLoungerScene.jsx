// Outdoor upholstery: a teak sun lounger built in code (see sunLounger.js),
// with the swatch on its seat and back cushions.
import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { MeshStandardMaterial, Quaternion, Vector3 } from 'three'
import { uvRepeat } from '../../../lib/swatch'
import { PROCEDURAL_UV_METRES_PER_UNIT } from '../models'
import { makeCushionGeometry } from '../proceduralGeometry'
import { ContactShadow } from '../SceneStage'
import { disposeAll, useReportReady } from '../sceneUtils'
import { LOUNGER, loungerBars, makeBarGeometry, makeTeakTexture } from '../sunLounger'
import { useFabricSurface } from '../useFabricTexture'

const Z_AXIS = new Vector3(0, 0, 1)

// Geometry, position and rotation for a bar running from `from` to `to`.
function placeBar({ from, to, size }) {
  const start = new Vector3(...from)
  const end = new Vector3(...to)
  const direction = end.clone().sub(start)
  const length = direction.length()
  return {
    geometry: makeBarGeometry(size[0], size[1], length),
    position: start.add(end).multiplyScalar(0.5).toArray(),
    quaternion: new Quaternion().setFromUnitVectors(Z_AXIS, direction.normalize()).toArray(),
  }
}

export default function SunLoungerScene({ scene, swatchUrl, swatchIsPhoto, repeatCm, tier, onReady, textureCallbacks }) {
  const anisotropy = useThree((state) => Math.min(8, state.gl.capabilities.getMaxAnisotropy()))
  const fabric = useFabricSurface({
    url: swatchUrl,
    photo: swatchIsPhoto,
    scene,
    tier,
    repeatX: uvRepeat(PROCEDURAL_UV_METRES_PER_UNIT, repeatCm),
    callbacks: textureCallbacks,
  })
  const { cushion, deckY, hingeZ, backAngle, length, wheelRadius } = LOUNGER
  const parts = useMemo(() => {
    const { frame, back } = loungerBars()
    return {
      frame: frame.map(placeBar),
      back: back.map(placeBar),
      seat: makeCushionGeometry({ width: cushion.width, thickness: cushion.thickness, length: cushion.seatLength }),
      backrest: makeCushionGeometry({ width: cushion.width, thickness: cushion.thickness, length: cushion.backLength }),
    }
  }, [cushion])
  const teak = useMemo(() => new MeshStandardMaterial({ map: makeTeakTexture(anisotropy), roughness: 0.6, metalness: 0 }), [anisotropy])
  const rubber = useMemo(() => new MeshStandardMaterial({ color: '#2F2E2C', roughness: 0.7, metalness: 0 }), [])

  useEffect(() => () => {
    disposeAll(parts.seat, parts.backrest, ...parts.frame.map((bar) => bar.geometry), ...parts.back.map((bar) => bar.geometry))
  }, [parts])
  useEffect(() => () => {
    teak.map?.dispose()
    disposeAll(teak, rubber)
  }, [teak, rubber])
  useReportReady(fabric.ready, onReady)

  const seatStart = hingeZ + 0.02
  const seatCentreZ = (seatStart + length / 2) / 2
  return (
    <group visible={fabric.ready}>
      {parts.frame.map((bar, index) => (
        <mesh key={`frame-${index}`} geometry={bar.geometry} material={teak} position={bar.position} quaternion={bar.quaternion} />
      ))}
      <group position={[0, deckY, hingeZ]} rotation-x={backAngle}>
        {parts.back.map((bar, index) => (
          <mesh key={`back-${index}`} geometry={bar.geometry} material={teak} position={bar.position} quaternion={bar.quaternion} />
        ))}
        <mesh geometry={parts.backrest} material={fabric.material} position={[0, cushion.thickness / 2, -cushion.backLength / 2 - 0.01]} />
      </group>
      <mesh geometry={parts.seat} material={fabric.material} position={[0, deckY + cushion.thickness / 2, seatCentreZ]} />
      {[-1, 1].map((side) => (
        <mesh key={`wheel-${side}`} material={rubber} position={[side * 0.37, wheelRadius, -length / 2 + 0.1]} rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[wheelRadius, wheelRadius, 0.035, 24]} />
        </mesh>
      ))}
      <ContactShadow width={0.95} depth={2.2} opacity={0.5} position={[0, 0.002, 0]} />
    </group>
  )
}
