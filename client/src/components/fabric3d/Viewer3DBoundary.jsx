// Error boundary around the lazy 3D viewer, plus the shell shown while its
// chunk downloads. If the chunk can't load (offline, or a new deploy renamed
// it), the page closes the viewer and shows a short note instead of the
// site-wide error screen.
import { Component, useRef } from 'react'
import { useSite } from '../../context/SiteContext'
import { useModalBehavior } from '../../hooks/useModalBehavior'

export default class Viewer3DBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    this.props.onFail?.(error)
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

// Same frame as the viewer, so opening it doesn't flash. It can be closed
// with its button or Escape while the download is slow.
export function Viewer3DLoading({ fabricName, onClose }) {
  const { t } = useSite()
  const closeRef = useRef(null)
  useModalBehavior(onClose, closeRef)
  return (
    <div className="fabric-3d-viewer" role="dialog" aria-modal="true" aria-labelledby="fabric-3d-loading-title">
      <header className="fabric-3d-topbar">
        <h2 id="fabric-3d-loading-title" className="min-w-0 flex-1 truncate font-serif text-lg leading-tight">{fabricName}</h2>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="fabric-3d-close"
          aria-label={t('view3dClose')}
          title={t('view3dClose')}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </header>
      <div className="fabric-3d-stage">
        <div className="fabric-3d-loading">
          <p className="fabric-3d-pill flex items-center justify-center gap-2" role="status">
            <span className="fabric-3d-spinner" aria-hidden="true" />
            {t('view3dLoading')}
          </p>
        </div>
      </div>
    </div>
  )
}
