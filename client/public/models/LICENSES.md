# 3D model licences

The fabric page's "View in 3D" viewer uses the models in this folder. Each one
was prepared from the source below with `npm run models`
(`client/scripts/prepare-3d-models.mjs`). The pillow, pillow trim, curtains,
curtain rod, window frame, wall, skirting board and floor are built in code
(`src/components/fabric3d/proceduralGeometry.js`) and are our own work.

## sofa.v1.glb

- **Model:** Glam Velvet Sofa
- **Source:** Khronos glTF Sample Assets,
  https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/GlamVelvetSofa
- **Artist:** Eric Chadwick
- **Copyright:** © 2021 Wayfair, LLC
- **Licence:** Creative Commons Attribution 4.0 International (CC BY 4.0),
  https://creativecommons.org/licenses/by/4.0/legalcode
- **Credit shown in the viewer:** "Glam Velvet Sofa © 2021 Wayfair, CC BY 4.0"
- **Changes:** removed all textures, the five colour variants
  (`KHR_materials_variants`), the sheen and specular materials and the key
  light (`KHR_lights_punctual`). The fabric part gets the site's fabric swatch
  in the viewer, the legs and feet a plain walnut material. A few fabric UV
  islands were turned by 90° so the swatch runs the same way on every panel.
  Geometry quantised with `KHR_mesh_quantization`.

## lounge-chair.v1.glb

- **Model:** Mid Century Lounge Chair
- **Source:** Poly Haven, https://polyhaven.com/a/mid_century_lounge_chair
- **Author:** Kuutti Siitonen
- **Licence:** CC0 1.0 Universal (public domain), https://polyhaven.com/license
- **Changes:** split the cushions from the wooden shells and metal base, and
  gave the cushions a plain material (the viewer puts the fabric swatch on
  them). Turned some cushion UV islands by 90° or 180° so the swatch runs up
  the back. Shell and base textures shrunk from 1K to 512 px and converted to
  WebP (`EXT_texture_webp`). Geometry quantised with `KHR_mesh_quantization`.

## side-table.v1.glb

- **Model:** Classic Nightstand 01
- **Source:** Poly Haven, https://polyhaven.com/a/ClassicNightstand_01
- **Author:** Kirill Sannikov
- **Licence:** CC0 1.0 Universal (public domain), https://polyhaven.com/license
- **Changes:** textures shrunk from 1K to 512 px and converted to WebP
  (`EXT_texture_webp`). Geometry quantised with `KHR_mesh_quantization`.
