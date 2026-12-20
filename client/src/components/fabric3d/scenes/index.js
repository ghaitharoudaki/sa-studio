// Scene id (from CATEGORY_SCENES in src/lib/swatch.js) → scene component.
import CurtainScene from './CurtainScene'
import PlaceholderScene from './PlaceholderScene'
import SofaScene from './SofaScene'

export const SCENE_COMPONENTS = {
  sofa: SofaScene,
  curtains: CurtainScene,
  wall: PlaceholderScene,
  loungeChair: PlaceholderScene,
  borders: PlaceholderScene,
}
