// Turns the downloaded source models in models-src/ into the small GLBs the
// 3D fabric viewer loads from public/models/. Run with `npm run models`.
//
// For each model it strips what the viewer replaces (fabric textures, colour
// variants, lights), shrinks kept textures to 512 px WebP, quantises the
// geometry (KHR_mesh_quantization, no decoder needed) and names materials
// `fabric`, `wood` or `frame`. It prints each fabric part's uvMetresPerUnit
// for src/components/fabric3d/models.js and fails if a file is over budget.
// Room pieces (furniture and decor for the optional room view) keep their own
// textures and have no fabric.
//
// `npm run models` prepares every model; `npm run models -- coffee-table`
// prepares only the ones named, leaving the other GLBs untouched.
//
// Bump a model's version whenever its output changes: the service worker and
// Vercel cache /models/ files forever.

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, quantize, textureCompress, weld } from '@gltf-transform/functions';
import sharp from 'sharp';

const CLIENT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(CLIENT_DIR, 'public', 'models');
const DROPPED_EXTENSIONS = ['KHR_materials_variants', 'KHR_lights_punctual'];
const FLOAT = 5126;

// Walnut #3B2A20 in linear RGB, roughness 0.6 (spec section 6.5).
const WALNUT = { color: [0.0437, 0.0232, 0.0144, 1], roughness: 0.6 };

const MODELS = [
  {
    name: 'sofa',
    version: 1,
    source: 'models-src/GlamVelvetSofa.glb',
    budgetKB: 150,
    maxTriangles: 10000,
    keepTextures: false,
    // Mesh name -> material name in the web GLB.
    meshMaterials: {
      GlamVelvetSofa_fabric: 'fabric',
      GlamVelvetSofa_legs: 'wood',
      GlamVelvetSofa_feet: 'wood',
    },
  },
  {
    name: 'lounge-chair',
    version: 1,
    source: 'models-src/mid_century_lounge_chair/mid_century_lounge_chair_1k.gltf',
    budgetKB: 250,
    maxTriangles: 12000,
    keepTextures: true,
    // One mesh with one texture atlas. The leather cushions are separate
    // pieces of geometry, recognised by their average colour (dark brown,
    // less saturated than the orange plywood, darker than the grey metal).
    splitFabric: {
      mesh: 'lounge_chair',
      isFabric: ({ h, s, v }) => h >= 10 && h <= 35 && s < 0.52 && v > 0.18 && v < 0.38,
    },
    // Wood and metal share one texture atlas, so they stay one material.
    meshMaterials: { lounge_chair: 'frame' },
  },
  {
    // Sofa_01 by Kirill Sannikov, Poly Haven, CC0: a classic French sofa.
    name: 'sofa-classic',
    version: 1,
    source: 'models-src/Sofa_01/Sofa_01_1k.gltf',
    budgetKB: 260,
    maxTriangles: 6000,
    keepTextures: true,
    // One mesh, one atlas: the pale upholstery and the dark carved wood are
    // told apart by colour.
    splitFabric: {
      mesh: 'Line1789534131.002',
      isFabric: ({ s, v }) => v > 0.35 && s < 0.35,
    },
    meshMaterials: { 'Line1789534131.002': 'frame' },
    fabricNormalMap: true,
  },
  {
    // sofa_02 by Kirill Sannikov, Poly Haven, CC0: a tufted Chesterfield.
    name: 'sofa-chesterfield',
    version: 1,
    source: 'models-src/sofa_02/sofa_02_1k.gltf',
    budgetKB: 260,
    maxTriangles: 4000,
    keepTextures: true,
    // The seat cushion is its own mesh; the tufted body and the orange-brown
    // wood base are one connected piece, told apart triangle by triangle
    // (the leather is a dark grey, the wood a bright orange-brown).
    splitFabric: {
      mesh: 'Plane.001',
      // Wood is a saturated orange-brown; near-black leather can read as
      // saturated too, so brightness decides it.
      isFabric: ({ s, v }) => !(s > 0.45 && v > 0.15),
      perTriangle: true,
    },
    meshMaterials: { 'Mesh.007': 'fabric', 'Plane.001': 'frame' },
    fabricNormalMap: true,
    evenFabricScale: true,
  },
  // Room pieces: Poly Haven, CC0. Loaded only when a visitor turns the room on.
  roomPiece('coffee-table', 'coffee_table_round_01', { budgetKB: 320, maxTriangles: 5000 }),
  // The soil is a 54,000-triangle scan; the room draws a flat soil disc instead.
  roomPiece('potted-plant', 'potted_plant_02', { budgetKB: 450, maxTriangles: 17000, dropNodes: ['potted_plant_02_dirt'] }),
  roomPiece('ceramic-vase', 'ceramic_vase_01', { budgetKB: 200, maxTriangles: 11000, textureSize: 256 }),
  // Its "glass" reuses the frame's opaque wood texture and hides the picture.
  roomPiece('picture-frame', 'hanging_picture_frame_02', { budgetKB: 320, maxTriangles: 4000, dropMaterials: ['hanging_picture_frame_02_glass'] }),
  // v2: v1 was a different table, removed from the wallpaper scene.
  roomPiece('side-table', 'side_table_01', { version: 2, budgetKB: 260, maxTriangles: 3000 }),
  roomPiece('planter-box', 'planter_box_01', { budgetKB: 320, maxTriangles: 9000 }),
  // Its glass is an opaque JPEG that renders black, so the frame stays open.
  roomPiece('lantern', 'wooden_lantern_01', { budgetKB: 240, maxTriangles: 9000, textureSize: 256, dropMaterials: ['wooden_lantern_01_glass'] }),
  roomPiece('pendant-lamp', 'modern_ceiling_lamp_01', { budgetKB: 200, maxTriangles: 6000, textureSize: 256 }),
];

function roomPiece(name, id, { version = 1, budgetKB, maxTriangles, textureSize, dropNodes, dropMaterials } = {}) {
  return {
    name,
    version,
    source: `models-src/${id}/${id}_1k.gltf`,
    budgetKB,
    maxTriangles,
    keepTextures: true,
    textureSize,
    dropNodes,
    dropMaterials,
    hasFabric: false,
    meshMaterials: {},
  };
}

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

function rgbToHsv([r, g, b]) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max ? d / max : 0, v: max };
}

function assertFloatAttributes(prim, label) {
  for (const semantic of prim.listSemantics()) {
    if (prim.getAttribute(semantic).getComponentType() !== FLOAT) {
      throw new Error(`${label}: ${semantic} is not float; split before quantising.`);
    }
  }
}

// Copies the given triangles of `prim` into a new primitive with its own
// compact vertex arrays.
function subPrimitive(doc, prim, triangles) {
  const indices = prim.getIndices();
  const buffer = doc.getRoot().listBuffers()[0];
  const remap = new Map();
  const order = [];
  const outIndex = [];
  for (const t of triangles) {
    for (let j = 0; j < 3; j += 1) {
      const i = indices.getScalar(t * 3 + j);
      if (!remap.has(i)) {
        remap.set(i, order.length);
        order.push(i);
      }
      outIndex.push(remap.get(i));
    }
  }
  const out = doc.createPrimitive().setMode(prim.getMode());
  for (const semantic of prim.listSemantics()) {
    const src = prim.getAttribute(semantic);
    const size = src.getElementSize();
    const array = new Float32Array(order.length * size);
    const element = [];
    order.forEach((i, k) => array.set(src.getElement(i, element), k * size));
    out.setAttribute(semantic, doc.createAccessor().setType(src.getType()).setArray(array).setBuffer(buffer));
  }
  const IndexArray = order.length > 65535 ? Uint32Array : Uint16Array;
  out.setIndices(doc.createAccessor().setType('SCALAR').setArray(new IndexArray(outIndex)).setBuffer(buffer));
  return out;
}

// Splits one textured primitive into fabric and non-fabric primitives by
// connected piece of geometry and the piece's average base-colour texel, or,
// with perTriangle, triangle by triangle (when upholstery and frame are one
// connected piece).
async function splitFabricPieces(doc, { mesh: meshName, isFabric, perTriangle = false }, fabricMaterial, label) {
  const mesh = doc.getRoot().listMeshes().find((m) => m.getName() === meshName);
  if (!mesh || mesh.listPrimitives().length !== 1) throw new Error(`${label}: expected one primitive in mesh "${meshName}".`);
  const prim = mesh.listPrimitives()[0];
  assertFloatAttributes(prim, label);
  const texture = prim.getMaterial()?.getBaseColorTexture();
  if (!texture) throw new Error(`${label}: "${meshName}" has no base colour texture to classify pieces by.`);
  const { data, info } = await sharp(Buffer.from(texture.getImage())).raw().toBuffer({ resolveWithObject: true });
  const sample = (u, v) => {
    const x = Math.min(info.width - 1, Math.floor((((u % 1) + 1) % 1) * info.width));
    const y = Math.min(info.height - 1, Math.floor((((v % 1) + 1) % 1) * info.height));
    const o = (y * info.width + x) * info.channels;
    return [data[o], data[o + 1], data[o + 2]];
  };

  const position = prim.getAttribute('POSITION');
  const uv = prim.getAttribute('TEXCOORD_0');
  const indices = prim.getIndices();
  const triangleCount = indices.getCount() / 3;
  const parent = new Map();
  const find = (a) => {
    let root = a;
    while (parent.get(root) !== root) root = parent.get(root);
    while (parent.get(a) !== root) {
      const next = parent.get(a);
      parent.set(a, root);
      a = next;
    }
    return root;
  };
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };
  // Vertices are joined by position, not index, so UV seams don't split a piece.
  const keyOf = (i) => position.getElement(i, []).map((n) => Math.round(n * 1e4)).join(',');
  const firstKey = [];
  for (let t = 0; t < triangleCount; t += 1) {
    const keys = [0, 1, 2].map((j) => keyOf(indices.getScalar(t * 3 + j)));
    keys.forEach((k) => {
      if (!parent.has(k)) parent.set(k, k);
    });
    union(keys[0], keys[1]);
    union(keys[1], keys[2]);
    firstKey.push(keys[0]);
  }

  const pieces = new Map();
  for (let t = 0; t < triangleCount; t += 1) {
    const root = perTriangle ? t : find(firstKey[t]);
    if (!pieces.has(root)) pieces.set(root, { triangles: [], rgb: [0, 0, 0] });
    const piece = pieces.get(root);
    let cu = 0;
    let cv = 0;
    for (let j = 0; j < 3; j += 1) {
      const [u, v] = uv.getElement(indices.getScalar(t * 3 + j), []);
      cu += u / 3;
      cv += v / 3;
    }
    const texel = sample(cu, cv);
    piece.rgb = piece.rgb.map((n, k) => n + texel[k]);
    piece.triangles.push(t);
  }

  const fabricTriangles = [];
  const otherTriangles = [];
  for (const piece of pieces.values()) {
    const rgb = piece.rgb.map((n) => Math.round(n / piece.triangles.length));
    const hsv = rgbToHsv(rgb);
    const fabric = isFabric(hsv);
    (fabric ? fabricTriangles : otherTriangles).push(...piece.triangles);
    if (!perTriangle) console.log(`  piece ${String(piece.triangles.length).padStart(5)} tris, rgb ${rgb.join(',')} -> ${fabric ? 'fabric' : 'frame'}`);
  }
  if (perTriangle) console.log(`  by triangle: ${fabricTriangles.length} fabric, ${otherTriangles.length} frame`);
  if (!fabricTriangles.length) throw new Error(`${label}: no fabric pieces found.`);

  const otherPrim = subPrimitive(doc, prim, otherTriangles).setMaterial(prim.getMaterial());
  const fabricPrim = subPrimitive(doc, prim, fabricTriangles).setMaterial(fabricMaterial);
  mesh.removePrimitive(prim);
  prim.dispose();
  mesh.addPrimitive(otherPrim);
  mesh.addPrimitive(fabricPrim);
}

function plainMaterial(doc, name) {
  const material = doc.createMaterial(name).setMetallicFactor(0);
  if (name === 'wood') return material.setBaseColorFactor(WALNUT.color).setRoughnessFactor(WALNUT.roughness);
  return material.setBaseColorFactor([1, 1, 1, 1]).setRoughnessFactor(0.9);
}

function applyMaterials(doc, model, fabricMaterial) {
  const plain = new Map([['fabric', fabricMaterial]]);
  for (const mesh of doc.getRoot().listMeshes()) {
    const target = model.meshMaterials[mesh.getName()];
    if (!target) continue;
    for (const prim of mesh.listPrimitives()) {
      if (prim.getMaterial() === fabricMaterial) continue;
      if (target !== 'fabric' && model.keepTextures) {
        prim.getMaterial().setName(target);
      } else {
        if (!plain.has(target)) plain.set(target, plainMaterial(doc, target));
        prim.setMaterial(plain.get(target));
      }
    }
  }
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const length = (a) => Math.hypot(a[0], a[1], a[2]);
const transformPoint = (m, [x, y, z]) => [
  m[0] * x + m[4] * y + m[8] * z + m[12],
  m[1] * x + m[5] * y + m[9] * z + m[13],
  m[2] * x + m[6] * y + m[10] * z + m[14],
];

// World direction in which a triangle's texture "up" points (flipY = false,
// glTF's convention: v = 0 is the top row of the image).
function imageUp(p, q) {
  const e1 = sub(p[1], p[0]);
  const e2 = sub(p[2], p[0]);
  const du1 = q[1][0] - q[0][0];
  const dv1 = q[1][1] - q[0][1];
  const du2 = q[2][0] - q[0][0];
  const dv2 = q[2][1] - q[0][1];
  const det = du1 * dv2 - du2 * dv1;
  if (!det) return null;
  const dPdv = [0, 1, 2].map((k) => (e2[k] * du1 - e1[k] * du2) / det);
  const len = length(dPdv);
  return len ? dPdv.map((n) => -n / len) : null;
}

const rotateUv = ([u, v], [cu, cv], quarterTurns) => {
  let du = u - cu;
  let dv = v - cv;
  for (let k = 0; k < quarterTurns; k += 1) [du, dv] = [-dv, du];
  return [cu + du, cv + dv];
};

// Turns each fabric UV island by 0, 90, 180 or 270 degrees so the swatch's
// "up" (the warp) runs up the back and, on the seat, towards the back. The
// model faces +Z. Rotation keeps UV areas, so uvMetresPerUnit is unchanged.
function orientFabricIslands(doc, label) {
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const matrix = node.getWorldMatrix();
    for (const prim of mesh.listPrimitives()) {
      if (prim.getMaterial()?.getName() !== 'fabric') continue;
      assertFloatAttributes(prim, label);
      const position = prim.getAttribute('POSITION');
      const uv = prim.getAttribute('TEXCOORD_0');
      const indices = prim.getIndices();
      const triangleCount = indices.getCount() / 3;
      const parent = Array.from({ length: position.getCount() }, (_, i) => i);
      const find = (a) => {
        while (parent[a] !== a) {
          parent[a] = parent[parent[a]];
          a = parent[a];
        }
        return a;
      };
      for (let t = 0; t < triangleCount; t += 1) {
        const a = find(indices.getScalar(t * 3));
        const b = find(indices.getScalar(t * 3 + 1));
        const c = find(indices.getScalar(t * 3 + 2));
        parent[b] = a;
        parent[find(c)] = a;
      }
      const islands = new Map();
      for (let t = 0; t < triangleCount; t += 1) {
        const root = find(indices.getScalar(t * 3));
        if (!islands.has(root)) islands.set(root, []);
        islands.get(root).push(t);
      }

      const turned = [0, 0, 0, 0];
      for (const triangles of islands.values()) {
        const vertexIds = new Set();
        triangles.forEach((t) => [0, 1, 2].forEach((j) => vertexIds.add(indices.getScalar(t * 3 + j))));
        let cu = 0;
        let cv = 0;
        vertexIds.forEach((i) => {
          const [u, v] = uv.getElement(i, []);
          cu += u / vertexIds.size;
          cv += v / vertexIds.size;
        });
        const centre = [cu, cv];
        const scores = [0, 0, 0, 0];
        for (const t of triangles) {
          const ids = [0, 1, 2].map((j) => indices.getScalar(t * 3 + j));
          const p = ids.map((i) => transformPoint(matrix, position.getElement(i, [])));
          const n = cross(sub(p[1], p[0]), sub(p[2], p[0]));
          const area = length(n) / 2;
          if (!area) continue;
          const wanted = Math.abs(n[1] / (2 * area)) < 0.5 ? [0, 1, 0] : [0, 0, -1];
          for (let k = 0; k < 4; k += 1) {
            const up = imageUp(p, ids.map((i) => rotateUv(uv.getElement(i, []), centre, k)));
            if (up) scores[k] += area * (up[0] * wanted[0] + up[1] * wanted[1] + up[2] * wanted[2]);
          }
        }
        const best = scores.indexOf(Math.max(...scores));
        turned[best] += 1;
        if (best) vertexIds.forEach((i) => uv.setElement(i, rotateUv(uv.getElement(i, []), centre, best)));
      }
      console.log(`  fabric "${mesh.getName()}": ${islands.size} UV islands, turned 0/90/180/270 deg: ${turned.join('/')}`);
    }
  }
}

// uvMetresPerUnit = sqrt(world surface area / UV area). Also reports which
// way the swatch's "up" runs: on upright faces +1 means image-up is world-up
// (with flipY = false, glTF's convention), 0 means turned sideways.
function measureFabric(doc) {
  const results = [];
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const matrix = node.getWorldMatrix();
    for (const prim of mesh.listPrimitives()) {
      if (prim.getMaterial()?.getName() !== 'fabric') continue;
      const position = prim.getAttribute('POSITION');
      const uv = prim.getAttribute('TEXCOORD_0');
      if (!uv) throw new Error(`Fabric primitive in "${mesh.getName()}" has no TEXCOORD_0.`);
      const indices = prim.getIndices();
      let worldArea = 0;
      let uvArea = 0;
      let uprightArea = 0;
      let uprightDot = 0;
      let uprightAbs = 0;
      for (let t = 0; t < indices.getCount() / 3; t += 1) {
        const ids = [0, 1, 2].map((j) => indices.getScalar(t * 3 + j));
        const p = ids.map((i) => transformPoint(matrix, position.getElement(i, [])));
        const q = ids.map((i) => uv.getElement(i, []));
        const e1 = sub(p[1], p[0]);
        const e2 = sub(p[2], p[0]);
        const n = cross(e1, e2);
        const area = length(n) / 2;
        const du1 = q[1][0] - q[0][0];
        const dv1 = q[1][1] - q[0][1];
        const du2 = q[2][0] - q[0][0];
        const dv2 = q[2][1] - q[0][1];
        const det = du1 * dv2 - du2 * dv1;
        worldArea += area;
        uvArea += Math.abs(det) / 2;
        if (!det || !area) continue;
        const normalY = n[1] / (2 * area);
        if (Math.abs(normalY) < 0.5) {
          const r = 1 / det;
          const dPdv = [0, 1, 2].map((k) => (e2[k] * du1 - e1[k] * du2) * r);
          const len = length(dPdv) || 1;
          const imageUpY = -dPdv[1] / len;
          uprightArea += area;
          uprightDot += area * imageUpY;
          uprightAbs += area * Math.abs(imageUpY);
        }
      }
      results.push({
        prim,
        mesh: mesh.getName(),
        uvMetresPerUnit: Math.sqrt(worldArea / uvArea),
        upright: uprightArea ? uprightDot / uprightArea : 0,
        uprightAbs: uprightArea ? uprightAbs / uprightArea : 0,
      });
    }
  }
  return results;
}

// Gives the fabric material the model's own normal map (tufting, seams,
// welts) on a second UV set, TEXCOORD_1: orientFabricIslands then turns
// TEXCOORD_0 for the swatch while the normal map keeps the original layout.
// Runs after dedup, which would otherwise merge the two identical UV sets.
function keepFabricNormalMap(doc, fabricMaterial, label) {
  const source = doc.getRoot().listMaterials().find((m) => m !== fabricMaterial && m.getNormalTexture());
  if (!source) throw new Error(`${label}: no normal map to keep for the fabric.`);
  fabricMaterial.setNormalTexture(source.getNormalTexture());
  fabricMaterial.getNormalTextureInfo().setTexCoord(1);
  const buffer = doc.getRoot().listBuffers()[0];
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      if (prim.getMaterial() !== fabricMaterial) continue;
      const uv = prim.getAttribute('TEXCOORD_0');
      const copy = doc.createAccessor().setType('VEC2').setArray(uv.getArray().slice()).setBuffer(buffer);
      prim.setAttribute('TEXCOORD_1', copy);
    }
  }
}

// Scales each fabric part's swatch UVs (TEXCOORD_0) so one UV unit spans as
// many metres as on the first part: the viewer sets one repeat for all of a
// model's fabric, so the pattern must come out the same size everywhere.
function evenFabricScale(measured) {
  const target = measured[0].uvMetresPerUnit;
  for (const { prim, uvMetresPerUnit } of measured.slice(1)) {
    const scale = uvMetresPerUnit / target;
    if (Math.abs(scale - 1) < 0.01) continue;
    const uv = prim.getAttribute('TEXCOORD_0');
    const element = [];
    for (let i = 0; i < uv.getCount(); i += 1) {
      uv.getElement(i, element);
      uv.setElement(i, [element[0] * scale, element[1] * scale]);
    }
  }
}

function countTriangles(doc) {
  let triangles = 0;
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const indices = prim.getIndices();
      triangles += (indices ? indices.getCount() : prim.getAttribute('POSITION').getCount()) / 3;
    }
  }
  return triangles;
}

async function prepare(model) {
  const label = `${model.name}.v${model.version}`;
  console.log(`\n${label} <- ${model.source}`);
  const doc = await io.read(path.join(CLIENT_DIR, model.source));
  const root = doc.getRoot();

  for (const extension of root.listExtensionsUsed()) {
    if (DROPPED_EXTENSIONS.includes(extension.extensionName)) extension.dispose();
  }

  for (const name of model.dropNodes || []) {
    const node = root.listNodes().find((n) => n.getName() === name);
    if (!node) throw new Error(`${label}: no node "${name}" to drop.`);
    node.getMesh()?.dispose();
    node.dispose();
  }
  for (const mesh of root.listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      if (!model.dropMaterials?.includes(prim.getMaterial()?.getName())) continue;
      mesh.removePrimitive(prim);
      prim.dispose();
    }
  }

  const fabricMaterial = plainMaterial(doc, 'fabric');
  if (model.splitFabric) await splitFabricPieces(doc, model.splitFabric, fabricMaterial, label);
  applyMaterials(doc, model, fabricMaterial);

  if (!model.keepTextures) {
    for (const texture of root.listTextures()) texture.dispose();
  }

  await doc.transform(
    prune({ keepAttributes: true }),
    dedup({ keepUniqueNames: true }),
    weld(),
    prune({ keepAttributes: true }),
  );

  if (model.fabricNormalMap) keepFabricNormalMap(doc, fabricMaterial, label);
  orientFabricIslands(doc, label);
  let measured = measureFabric(doc);
  if (model.evenFabricScale && measured.length > 1) {
    evenFabricScale(measured);
    measured = measureFabric(doc);
  }

  if (model.keepTextures) {
    const size = model.textureSize || 512;
    await doc.transform(
      textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [size, size], quality: 80, slots: /^(?!normalTexture).*$/ }),
      textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [size, size], quality: 88, slots: /^normalTexture$/ }),
    );
  }
  await doc.transform(quantize());

  const triangles = countTriangles(doc);
  const bytes = await io.writeBinary(doc);
  const outFile = path.join(OUT_DIR, `${label}.glb`);
  await mkdir(OUT_DIR, { recursive: true });
  await writeFile(outFile, bytes);

  const sizeKB = bytes.byteLength / 1024;
  const materials = root.listMaterials().map((m) => m.getName()).join(', ');
  console.log(`  materials: ${materials}`);
  for (const m of measured) {
    console.log(
      `  fabric "${m.mesh}": uvMetresPerUnit ${m.uvMetresPerUnit.toFixed(3)}, ` +
      `swatch up on upright faces ${m.upright.toFixed(2)} (|${m.uprightAbs.toFixed(2)}|)`,
    );
  }
  console.log(`  ${triangles} triangles (max ${model.maxTriangles}), ${sizeKB.toFixed(1)} KB (budget ${model.budgetKB} KB)`);

  const problems = [];
  if (sizeKB > model.budgetKB) problems.push(`${label} is ${sizeKB.toFixed(1)} KB, over its ${model.budgetKB} KB budget`);
  if (triangles > model.maxTriangles) problems.push(`${label} has ${triangles} triangles, over ${model.maxTriangles}`);
  if (model.hasFabric !== false && !measured.length) problems.push(`${label} has no fabric primitive`);
  return problems;
}

const only = process.argv.slice(2);
const unknown = only.filter((name) => !MODELS.some((model) => model.name === name));
if (unknown.length) {
  console.error(`Unknown model name(s): ${unknown.join(', ')}`);
  process.exit(1);
}
const problems = [];
for (const model of MODELS) {
  if (only.length && !only.includes(model.name)) continue;
  problems.push(...(await prepare(model)));
}
if (problems.length) {
  console.error(`\n${problems.join('\n')}`);
  process.exit(1);
}
console.log('\nAll models within budget.');
