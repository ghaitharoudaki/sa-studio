// Scene id (from CATEGORY_SCENES in src/lib/swatch.js) → scene component.
import PlaceholderScene from './PlaceholderScene'
import SofaScene from './SofaScene'

export const SCENE_COMPONENTS = {
  sofa: SofaScene,
  curtains: PlaceholderScene,
  wall: PlaceholderScene,
  loungeChair: PlaceholderScene,
  borders: PlaceholderScene,
}
