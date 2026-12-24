// Shared stage for every 3D fabric scene: renderer settings, studio light,
// backdrop and floor, contact shadow, camera rig with OrbitControls. Renders
// on demand only, so the GPU rests while nobody is dragging.
import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import {
  BackSide,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  MathUtils,
  NeutralToneMapping,
  PMREMGenerator,
  SphereGeometry,
  Spherical,
  Vector3,
} from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { DEFAULT_SHADE, backdropTones } from './backdropTones'

// Warm neutrals in both site themes, from light cream to deep grey, picked by
// the visitor (see backdropTones.js): fabric colour is judged against them.
const LIGHT_BACKDROP = backdropTones(DEFAULT_SHADE)
const TWEEN_MS = 350

const toRad = MathUtils.degToRad

// The preset's start view, pulled back on narrow canvases so the object's
// fitWidth stays in frame. The viewing angle stays the preset's.
function startSpherical(preset, fov, size) {
  const rise = preset.eyeHeight - preset.target[1]
  const phi = Math.acos(MathUtils.clamp(rise / preset.distance, -1, 1))
  const aspect = size.width / Math.max(1, size.height)
  const fitDistance = preset.fitWidth ? preset.fitWidth / 2 / (Math.tan(toRad(fov / 2)) * aspect) : 0
  const distance = MathUtils.clamp(Math.max(preset.distance, fitDistance), ...preset.distanceRange)
  return new Spherical(distance, phi, toRad(preset.azimuthDeg))
}

const positionFrom = (spherical, target) => new Vector3().setFromSpherical(spherical).add(target)
const easeOutCubic = (k) => 1 - (1 - k) ** 3

function Backdrop({ sky, haze }) {
  const geometry = useMemo(() => {
    const sphere = new SphereGeometry(25, 32, 16)
    const top = new Color(sky)
    const floor = new Color(haze)
    const mixed = new Color()
    const position = sphere.getAttribute('position')
    const colours = []
    for (let i = 0; i < position.count; i += 1) {
      mixed.copy(floor).lerp(top, MathUtils.smoothstep(position.getY(i), -1, 9))
      colours.push(mixed.r, mixed.g, mixed.b)
    }
    sphere.setAttribute('color', new Float32BufferAttribute(colours, 3))
    return sphere
  }, [sky, haze])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial vertexColors side={BackSide} fog={false} depthWrite={false} />
    </mesh>
  )
}

function Floor({ colour }) {
  return (
    <mesh rotation-x={-Math.PI / 2}>
      <circleGeometry args={[14, 64]} />
      <meshStandardMaterial color={colour} roughness={0.95} metalness={0} />
    </mesh>
  )
}

// A soft dark ellipse under an object, drawn once on a small canvas. Real
// shadow maps cost a lot on phones for little visible gain here.
export function ContactShadow({ width, depth, opacity = 0.55, position = [0, 0.002, 0] }) {
  const texture = useMemo(() => {
    const size = 256
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const context = canvas.getContext('2d')
    const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    gradient.addColorStop(0, 'rgba(40, 30, 20, 0.6)')
    gradient.addColorStop(0.5, 'rgba(40, 30, 20, 0.28)')
    gradient.addColorStop(1, 'rgba(40, 30, 20, 0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, size, size)
    return new CanvasTexture(canvas)
  }, [])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <mesh rotation-x={-Math.PI / 2} position={position} renderOrder={1}>
      <planeGeometry args={[width, depth]} />
      <meshBasicMaterial map={texture} transparent opacity={opacity} depthWrite={false} />
    </mesh>
  )
}

// OrbitControls plus the camera API used by the view buttons and keyboard:
// orbit (positive turns the object to the left), tilt, zoom and reset.
function CameraRig({ preset, reducedMotion, controlsRef }) {
  const camera = useThree((state) => state.camera)
  const domElement = useThree((state) => state.gl.domElement)
  const invalidate = useThree((state) => state.invalidate)
  const getState = useThree((state) => state.get)
  const rigRef = useRef(null)

  useEffect(() => {
    const target = new Vector3(...preset.target)
    // Read the canvas size now (and again on reset) rather than following it:
    // a phone's address bar resizing the canvas shouldn't move the camera.
    const startView = () => startSpherical(preset, camera.fov, getState().size)
    const start = startView()
    const [minPolar, maxPolar] = preset.polar.map(toRad)
    const [minDistance, maxDistance] = preset.distanceRange
    const azimuth = preset.azimuthRange ? preset.azimuthRange.map(toRad) : null

    const controls = new OrbitControls(camera, domElement)
    controls.enablePan = false
    controls.enableDamping = !reducedMotion
    controls.dampingFactor = 0.08
    controls.minPolarAngle = minPolar
    controls.maxPolarAngle = maxPolar
    controls.minDistance = minDistance
    controls.maxDistance = maxDistance
    if (azimuth) {
      controls.minAzimuthAngle = azimuth[0]
      controls.maxAzimuthAngle = azimuth[1]
    }
    controls.target.copy(target)
    camera.position.copy(positionFrom(start, target))
    camera.lookAt(target)
    controls.update()

    const rig = { controls, target, tween: null }
    rigRef.current = rig
    const onChange = () => invalidate()
    const onStart = () => {
      rig.tween = null
    }
    controls.addEventListener('change', onChange)
    controls.addEventListener('start', onStart)

    const current = () => new Spherical().setFromVector3(camera.position.clone().sub(target))
    const moveTo = (to) => {
      rig.tween = { from: current(), to, startedAt: performance.now(), duration: reducedMotion ? 0 : TWEEN_MS }
      invalidate()
    }
    controlsRef.current = {
      orbit(degrees) {
        const to = current()
        to.theta += toRad(degrees)
        if (azimuth) to.theta = MathUtils.clamp(to.theta, azimuth[0], azimuth[1])
        moveTo(to)
      },
      tilt(degrees) {
        const to = current()
        to.phi = MathUtils.clamp(to.phi + toRad(degrees), minPolar, maxPolar)
        moveTo(to)
      },
      zoom(factor) {
        const to = current()
        to.radius = MathUtils.clamp(to.radius * factor, minDistance, maxDistance)
        moveTo(to)
      },
      reset() {
        moveTo(startView())
      },
      // Turns to look from the given azimuth, the short way round.
      faceTo(degrees) {
        const to = current()
        const turn = toRad(degrees) - to.theta
        to.theta += Math.atan2(Math.sin(turn), Math.cos(turn))
        if (azimuth) to.theta = MathUtils.clamp(to.theta, azimuth[0], azimuth[1])
        moveTo(to)
      },
      // Where the camera looks from, in degrees round the room.
      azimuth: () => MathUtils.radToDeg(current().theta),
      // Off while something in the scene is being dragged.
      setEnabled(enabled) {
        controls.enabled = enabled
      },
    }
    invalidate()

    return () => {
      controls.removeEventListener('change', onChange)
      controls.removeEventListener('start', onStart)
      controls.dispose()
      rigRef.current = null
      controlsRef.current = null
    }
  }, [camera, domElement, invalidate, getState, preset, reducedMotion, controlsRef])

  useFrame((state) => {
    const rig = rigRef.current
    if (!rig) return
    if (rig.tween) {
      const { from, to, startedAt, duration } = rig.tween
      const progress = duration ? Math.min(1, (performance.now() - startedAt) / duration) : 1
      const eased = easeOutCubic(progress)
      const spherical = new Spherical(
        MathUtils.lerp(from.radius, to.radius, eased),
        MathUtils.lerp(from.phi, to.phi, eased),
        MathUtils.lerp(from.theta, to.theta, eased),
      )
      state.camera.position.copy(positionFrom(spherical, rig.target))
      if (progress >= 1) rig.tween = null
      else state.invalidate()
    }
    rig.controls.update()
  })

  return null
}

const STUDIO_FOG = [8, 18]

// Below 1 so fabrics render close to their swatch photos: at 1 the
// environment and key light together washed mid tones out (QA, 24 Dec 2026).
const EXPOSURE = 0.8

// showFloor is off while the room view lays its own floor over the studio's.
// fog is [near, far] in metres; the room designer's camera stands further back.
export default function SceneStage({ tier, reducedMotion, preset, backdrop = LIGHT_BACKDROP, fog = STUDIO_FOG, showFloor = true, controlsRef, onContextLost, children }) {
  const tones = backdrop
  const glOptions = useMemo(
    () => ({ antialias: tier === 'high', powerPreference: 'default', toneMapping: NeutralToneMapping, toneMappingExposure: EXPOSURE }),
    [tier],
  )
  const environmentRef = useRef(null)
  const contextLostRef = useRef(onContextLost)

  useEffect(() => {
    contextLostRef.current = onContextLost
  }, [onContextLost])

  useEffect(() => () => {
    environmentRef.current?.dispose()
    environmentRef.current = null
  }, [])

  // The room light is baked once, in code: no HDR file from a CDN.
  const handleCreated = ({ gl, scene }) => {
    const pmrem = new PMREMGenerator(gl)
    const room = new RoomEnvironment()
    const environment = pmrem.fromScene(room, 0.04)
    room.dispose()
    pmrem.dispose()
    environmentRef.current = environment
    scene.environment = environment.texture
    scene.environmentIntensity = 0.8
    gl.domElement.addEventListener('webglcontextlost', (event) => {
      event.preventDefault()
      contextLostRef.current?.()
    })
  }

  return (
    <Canvas
      frameloop="demand"
      dpr={tier === 'high' ? [1, 1.75] : [1, 1.25]}
      gl={glOptions}
      camera={{ fov: 35, near: 0.05, far: 60 }}
      onCreated={handleCreated}
    >
      <color attach="background" args={[tones.sky]} />
      <fog attach="fog" args={[tones.haze, ...fog]} />
      <Backdrop sky={tones.sky} haze={tones.haze} />
      {showFloor && <Floor colour={tones.floor} />}
      <directionalLight position={[-3, 5, 4]} intensity={1.2} />
      <CameraRig preset={preset} reducedMotion={reducedMotion} controlsRef={controlsRef} />
      {children}
    </Canvas>
  )
}
