# 3D model licences

The fabric page's "View in 3D" viewer uses the models in this folder. Each one
was prepared from the source below with `npm run models`
(`client/scripts/prepare-3d-models.mjs`). The pillow, pillow trim, curtains,
curtain rod, window frame, wall, skirting board and floor are built in code
(`src/components/fabric3d/proceduralGeometry.js`) and are our own work, as
is the teak sun lounger for outdoor upholstery, its cushions and its wood
texture (`src/components/fabric3d/sunLounger.js`). So
are the optional room view's walls, wall mouldings, skirting boards, garden
wall, soil and the oak floor, rug and stone paving textures, which are built
and drawn in code (`src/components/fabric3d/rooms/`).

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
  gave the cushions a plain material. Turned some cushion UV islands by 90° or
  180° so the swatch runs up the back. Shell and base textures shrunk from 1K
  to 512 px and converted to WebP (`EXT_texture_webp`). Geometry quantised
  with `KHR_mesh_quantization`. The viewer now uses it as a reading chair in
  the room view, with cognac leather cushions.

## sofa-classic.v1.glb

- **Model:** Sofa 01, https://polyhaven.com/a/Sofa_01
- **Author:** Kirill Sannikov
- **Licence:** CC0 1.0 Universal (public domain), https://polyhaven.com/license
- **Changes:** split the upholstery from the carved wooden frame by colour and
  gave it a plain material (the viewer puts the fabric swatch on it, over the
  model's own normal map, kept on a second UV set). Turned some upholstery UV
  islands so the swatch runs up the back. Textures shrunk from 1K to 512 px
  and converted to WebP (`EXT_texture_webp`). Geometry quantised with
  `KHR_mesh_quantization`.

## sofa-chesterfield.v1.glb

- **Model:** Sofa 02, https://polyhaven.com/a/sofa_02
- **Author:** Kirill Sannikov
- **Licence:** CC0 1.0 Universal (public domain), https://polyhaven.com/license
- **Changes:** split the tufted body from the wooden base triangle by
  triangle by colour, and gave it and the seat cushion a plain material (the
  viewer puts the fabric swatch on them, over the model's own tufting normal
  map, kept on a second UV set). Turned some UV islands so the swatch runs up
  the back, and scaled the seat cushion's swatch UVs to match the body.
  Textures shrunk from 1K to 512 px and converted to WebP
  (`EXT_texture_webp`). Geometry quantised with `KHR_mesh_quantization`.

The room pieces below come from Poly Haven under CC0 1.0 Universal (public
domain), https://polyhaven.com/license. For each one the 1K glTF download was
prepared with `npm run models`: textures shrunk to 512 px (256 px where
noted) and converted to WebP (`EXT_texture_webp`), geometry quantised with
`KHR_mesh_quantization`. Other changes are listed per file. They are loaded
only when a visitor turns the room view on.

## coffee-table.v1.glb

- **Model:** Coffee Table Round 01, https://polyhaven.com/a/coffee_table_round_01
- **Author:** Ulan Cabanilla
- **Licence:** CC0 1.0 Universal
- **Changes:** none beyond the preparation above.

## potted-plant.v1.glb

- **Model:** Potted Plant 02, https://polyhaven.com/a/potted_plant_02
- **Author:** Rico Cilliers
- **Licence:** CC0 1.0 Universal
- **Changes:** removed the scanned soil (about 54,000 triangles); the viewer
  draws a flat soil disc in the pot instead.

## ceramic-vase.v1.glb

- **Model:** Ceramic Vase 01, https://polyhaven.com/a/ceramic_vase_01
- **Author:** James Ray Cock
- **Licence:** CC0 1.0 Universal
- **Changes:** textures at 256 px.

## picture-frame.v1.glb

- **Model:** Hanging Picture Frame 02, https://polyhaven.com/a/hanging_picture_frame_02
- **Author:** James Ray Cock
- **Licence:** CC0 1.0 Universal
- **Changes:** removed the glass pane, whose opaque texture hid the picture.

## side-table.v2.glb

- **Model:** Side Table 01, https://polyhaven.com/a/side_table_01
- **Author:** James Ray Cock
- **Licence:** CC0 1.0 Universal
- **Changes:** none beyond the preparation above. (Version 2: an earlier,
  different side table used this name and was removed.)

## planter-box.v1.glb

- **Model:** Planter Box 01, https://polyhaven.com/a/planter_box_01
- **Author:** James Ray Cock
- **Licence:** CC0 1.0 Universal
- **Changes:** none beyond the preparation above.

## lantern.v1.glb

- **Model:** Wooden Lantern 01, https://polyhaven.com/a/wooden_lantern_01
- **Author:** James Ray Cock
- **Licence:** CC0 1.0 Universal
- **Changes:** textures at 256 px; removed the glass panes, whose opaque
  texture rendered black.

## pendant-lamp.v1.glb

- **Model:** Modern Ceiling Lamp 01, https://polyhaven.com/a/modern_ceiling_lamp_01
- **Author:** James Ray Cock
- **Licence:** CC0 1.0 Universal
- **Changes:** textures at 256 px.
