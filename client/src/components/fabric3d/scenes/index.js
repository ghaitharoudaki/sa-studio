// Scene id (from CATEGORY_SCENES in src/lib/swatch.js) → scene component.
import CurtainScene from './CurtainScene'
import LoungeChairScene from './LoungeChairScene'
import PlaceholderScene from './PlaceholderScene'
import SofaScene from './SofaScene'
import WallpaperScene from './WallpaperScene'

export const SCENE_COMPONENTS = {
  sofa: SofaScene,
  curtains: CurtainScene,
  wall: WallpaperScene,
  loungeChair: LoungeChairScene,
  borders: PlaceholderScene,
}
