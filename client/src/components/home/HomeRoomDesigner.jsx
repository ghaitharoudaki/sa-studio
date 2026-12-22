import { Link } from 'react-router-dom'
import { useSite } from '../../context/SiteContext'
import { BLOCK_BODY, BLOCK_H2, BLOCK_Y, CONTAINER, EYEBROW, PRIMARY_PILL } from './ui'

// Block 2: the room designer. The picture was made with it and has no
// background, so it sits on either theme.
export default function HomeRoomDesigner() {
  const { t } = useSite()
  return (
    <section aria-labelledby="home-room-title" className={`${BLOCK_Y} bg-[var(--surface-muted)]`}>
      <div className={`${CONTAINER} grid items-center gap-8 md:gap-10 lg:grid-cols-[1.35fr_1fr] lg:gap-16`}>
        <Link to="/design-your-room" tabIndex={-1} aria-hidden="true" className="mx-auto block w-full max-w-[720px]">
          <img
            src="/images/home/room-designer.webp"
            alt=""
            width="1400"
            height="1222"
            loading="lazy"
            decoding="async"
            className="h-auto w-full"
          />
        </Link>
        <div className="mx-auto max-w-[440px] text-center">
          <p className={EYEBROW}>{t('homeRoomEyebrow')}</p>
          <h2 id="home-room-title" className={BLOCK_H2}>{t('homeRoomTitle')}</h2>
          <p className={BLOCK_BODY}>{t('homeRoomBody')}</p>
          <Link to="/design-your-room" className={`${PRIMARY_PILL} mt-6 md:mt-8`}>{t('designRoom')}</Link>
        </div>
      </div>
    </section>
  )
}
