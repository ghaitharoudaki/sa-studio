// Scene id (from CATEGORY_SCENES in src/lib/swatch.js) → scene component.
import BorderScene from './BorderScene'
import CurtainScene from './CurtainScene'
import SofaScene from './SofaScene'
import SunLoungerScene from './SunLoungerScene'
import WallpaperScene from './WallpaperScene'

export const SCENE_COMPONENTS = {
  sofa: SofaScene,
  curtains: CurtainScene,
  wall: WallpaperScene,
  // Outdoor upholstery (scene id kept from the earlier lounge chair).
  loungeChair: SunLoungerScene,
  borders: BorderScene,
}
