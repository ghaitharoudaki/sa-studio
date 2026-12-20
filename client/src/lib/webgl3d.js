// Can this device show the 3D fabric preview smoothly? Runs once per session in
// the browser (never during the build) and caches the answer. No three.js here.
//
// { ok: false } → no WebGL, software rendering, small textures, little memory or
// few CPU cores: the "View in 3D" button is simply not shown.
// tier 'high' → WebGL2 with plenty of memory and cores: sheen and antialiasing.
// tier 'mid'  → everything else: cheaper materials and a lower pixel ratio.

let cached = null
let scheduled = false
const listeners = new Set()

const result = (ok, tier, reason) => ({ ok, tier, reason })

const rendererName = (gl) => {
  // Most browsers now report the real renderer here; only fall back to the
  // debug extension when the name is the generic placeholder.
  const plain = String(gl.getParameter(gl.RENDERER) || '')
  if (plain && !/^webkit webgl$/i.test(plain)) return plain
  const debug = gl.getExtension('WEBGL_debug_renderer_info')
  return debug ? String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) || '') : plain
}

function detect() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return result(false, 'mid', 'no-browser')

  let gl = null
  try {
    const canvas = document.createElement('canvas')
    gl = canvas.getContext('webgl2')
    const isWebGL2 = Boolean(gl)
    if (!gl) gl = canvas.getContext('webgl')
    if (!gl) return result(false, 'mid', 'no-webgl')

    if (/swiftshader|llvmpipe|software/i.test(rendererName(gl))) return result(false, 'mid', 'software-rendering')
    if (gl.getParameter(gl.MAX_TEXTURE_SIZE) < 2048) return result(false, 'mid', 'small-textures')

    const memory = navigator.deviceMemory
    const cores = navigator.hardwareConcurrency
    if (memory !== undefined && memory < 2) return result(false, 'mid', 'low-memory')
    if (cores !== undefined && cores < 4) return result(false, 'mid', 'few-cores')

    const high = isWebGL2 && (memory === undefined || memory >= 4) && (cores ?? 0) >= 6
    return result(true, high ? 'high' : 'mid', '')
  } catch {
    return result(false, 'mid', 'error')
  } finally {
    try { gl?.getExtension('WEBGL_lose_context')?.loseContext() } catch { /* already gone */ }
  }
}

export function getDevice3DSupport() {
  if (!cached) cached = detect()
  return cached
}

// For useSyncExternalStore: null until the check has run.
export const peekDevice3DSupport = () => cached

// The check creates a WebGL context, so it waits for an idle moment after the
// page has rendered instead of running during the first paint.
export function subscribeDevice3DSupport(listener) {
  listeners.add(listener)
  if (!cached && !scheduled && typeof window !== 'undefined') {
    scheduled = true
    const run = () => {
      getDevice3DSupport()
      listeners.forEach((notify) => notify())
    }
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(run, { timeout: 1500 })
    else window.setTimeout(run, 200)
  }
  return () => listeners.delete(listener)
}
