// "View in 3D" overlay button on the fabric page's photo, in the top corner
// opposite the expand button. Renders nothing until the fabric has a swatch or
// photo and a 3D object, and the device has passed the capability check.
// No three.js here: it lives in the lazy viewer chunk.
import { useSyncExternalStore } from 'react'
import { useSite } from '../../context/SiteContext'
import { canShowFabric3D } from '../../lib/swatch'
import { peekDevice3DSupport, subscribeDevice3DSupport } from '../../lib/webgl3d'

const noSubscription = () => () => {}
const noSupport = () => null

// Starts downloading the viewer as soon as someone shows interest, unless
// they asked their browser to save data.
function prefetchViewer() {
  if (navigator.connection?.saveData) return
  import('./Fabric3DViewer').catch(() => {
    // Offline or a stale deploy: opening the viewer will report it.
  })
}

function CubeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
      <path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" />
    </svg>
  )
}

export default function View3DButton({ fabric, onOpen, ref }) {
  const { t, tf } = useSite()
  // The capability check creates a WebGL context, so it only runs for fabrics
  // that could show the button at all.
  const eligible = canShowFabric3D(fabric)
  const support = useSyncExternalStore(
    eligible ? subscribeDevice3DSupport : noSubscription,
    eligible ? peekDevice3DSupport : noSupport,
    noSupport,
  )
  if (!eligible || !support?.ok) return null

  return (
    <button
      ref={ref}
      type="button"
      onClick={onOpen}
      onPointerEnter={prefetchViewer}
      onFocus={prefetchViewer}
      onTouchStart={prefetchViewer}
      className="fabric-3d-open"
      title={tf('view3dOpenNamed', { name: fabric.name })}
    >
      <CubeIcon />
      {t('view3d')}
    </button>
  )
}
