import { Suspense, lazy, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSite } from '../../context/SiteContext'
import { useFabricColours } from '../../hooks/useFabricColours'
import { pickFor3D } from '../../lib/homePicks'
import { mainTexture } from '../../lib/swatch'
import { getDevice3DSupport } from '../../lib/webgl3d'
import Viewer3DBoundary, { Viewer3DLoading } from '../fabric3d/Viewer3DBoundary'
import { BLOCK_BODY, BLOCK_H2, BLOCK_Y, CONTAINER, EYEBROW } from './ui'

const loadViewer = () => import('../fabric3d/Fabric3DViewer')
const Fabric3DViewer = lazy(loadViewer)

const PICKS = 4

// Gets the viewer ready as soon as someone shows interest, unless they asked
// their browser to save data.
const prepareViewer = () => {
  if (!navigator.connection?.saveData) loadViewer().catch(() => {})
}

// The 3D view of one fabric, over the page.
function Viewer({ fabric, onClose, onFail }) {
  const [colour, setColour] = useState(null)
  const { coloursById } = useFabricColours([fabric.id])
  return (
    <Viewer3DBoundary onFail={onFail}>
      <Suspense fallback={<Viewer3DLoading fabricName={fabric.name} onClose={onClose} />}>
        <Fabric3DViewer
          fabric={fabric}
          colors={coloursById.get(fabric.id) || []}
          activeColorId={colour?.id ?? null}
          onColorChange={setColour}
          onClose={onClose}
        />
      </Suspense>
    </Viewer3DBoundary>
  )
}

// Block 3: pick a fabric and see it in 3D without leaving the page. A device
// that can't show it goes to the fabric's own page instead.
export default function HomeFabric3D() {
  const { t, tf, fabrics, isLoadingFabrics } = useSite()
  const navigate = useNavigate()
  const picks = useMemo(() => pickFor3D(fabrics, PICKS), [fabrics])
  const [shown, setShown] = useState(null)
  const openerRef = useRef(null)

  if (!isLoadingFabrics && !picks.length) return null

  const open = (event, fabric) => {
    if (!getDevice3DSupport().ok) {
      navigate(`/collections/${fabric.id}`)
      return
    }
    openerRef.current = event.currentTarget
    setShown(fabric)
  }
  const close = () => {
    setShown(null)
    openerRef.current?.focus()
  }

  return (
    <section aria-labelledby="home-3d-title" className={BLOCK_Y}>
      <div className={`${CONTAINER} grid items-center gap-8 md:gap-10 lg:grid-cols-[1fr_1.35fr] lg:gap-16`}>
        <figure className="mx-auto w-full max-w-[720px] lg:order-2">
          <img
            src="/images/home/fabric-3d.webp"
            alt={t('home3dImageAlt')}
            width="1400"
            height="1167"
            loading="lazy"
            decoding="async"
            className="h-auto w-full"
          />
          <figcaption className="mt-2 text-center text-[13px] text-[var(--text-secondary)]">{t('home3dCaption')}</figcaption>
        </figure>
        <div className="mx-auto w-full max-w-[440px] text-center">
          <p className={EYEBROW}>{t('home3dEyebrow')}</p>
          <h2 id="home-3d-title" className={BLOCK_H2}>{t('home3dTitle')}</h2>
          <p className={BLOCK_BODY}>{t('home3dBody')}</p>
          <ul role="list" className="mt-6 grid grid-cols-4 gap-3 md:mt-8" aria-label={t('home3dPick')} aria-busy={isLoadingFabrics}>
            {isLoadingFabrics
              ? Array.from({ length: PICKS }, (_, index) => <li key={index} aria-hidden="true"><div className="skeleton aspect-square w-full" /></li>)
              : picks.map((fabric) => (
                <li key={fabric.id}>
                  <button
                    type="button"
                    className="group block w-full"
                    aria-label={tf('view3dOpenNamed', { name: fabric.name })}
                    onPointerEnter={prepareViewer}
                    onFocus={prepareViewer}
                    onClick={(event) => open(event, fabric)}
                  >
                    <span className="block aspect-square overflow-hidden bg-[var(--surface-muted)] outline outline-1 outline-offset-2 outline-transparent transition-colors group-hover:outline-[var(--text-primary)]">
                      <img src={mainTexture(fabric).url} alt="" width="160" height="160" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                    </span>
                    <span className="mt-2 block truncate text-[13px] text-[var(--text-primary)] underline decoration-1 underline-offset-4">{fabric.name}</span>
                  </button>
                </li>
              ))}
          </ul>
        </div>
      </div>
      {shown && (
        <Viewer
          key={shown.id}
          fabric={shown}
          onClose={close}
          onFail={(error) => {
            console.warn('3D preview: the viewer could not be loaded.', error)
            navigate(`/collections/${shown.id}`)
          }}
        />
      )}
    </section>
  )
}
