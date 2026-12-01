// GR Frames · leva um GLB baixado a app/assets/modelos/<id>.glb dentro do limite de peso.
//   node tools/modelos/preparar.mjs <entrada.glb> <id> [--tela NOME]
// Passos (gltf-transform): dedup, prune, texturas até 2048 px e meshopt.
//   --tela NOME: tira as texturas do material da tela (o motor 3D troca esse
//   material pelo dele, então elas nunca aparecem).
// Também saem as texturas que não mudam nada: a de especular de um material com
// specularFactor 0 (o three multiplica uma pela outra).
// As texturas ficam em KTX2 se o arquivo couber em 4 MB. O gltf-transform não lê
// KTX2 (não redimensiona nem recomprime), então, se não couber, elas são
// decodificadas com o transcodificador Basis (tools/render/basis) e regravadas em
// WebP (EXT_texture_webp), primeiro até 2048 px, depois 1024, 512..., até caber.
// Sai com código 1 se o arquivo passar de 4 MB.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP, KHRTextureBasisu } from '@gltf-transform/extensions';
import { dedup, prune, meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const LIMITE = 4 * 1024 * 1024;
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const iTela = args.indexOf('--tela');
const tela = iTela >= 0 ? args[iTela + 1] : null;
const [entrada, id] = args.filter((a, i) => !a.startsWith('--') && !(iTela >= 0 && i === iTela + 1));
if (!entrada || !id) {
  console.error('uso: node tools/modelos/preparar.mjs <entrada.glb> <id> [--tela NOME]');
  process.exit(1);
}
const saida = path.join(raiz, 'app/assets/modelos', id + '.glb');
const kb = (n) => (n / 1024).toFixed(0) + ' KB';

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

async function ler() {
  const doc = await io.read(entrada);
  for (const m of doc.getRoot().listMaterials()) {
    if (tela && m.getName() === tela) {
      m.setBaseColorTexture(null).setEmissiveTexture(null).setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null);
    }
    const sp = m.getExtension('KHR_materials_specular');
    if (sp && sp.getSpecularFactor() === 0) sp.setSpecularTexture(null);
  }
  await doc.transform(dedup(), prune());
  return doc;
}

async function gravar(doc) {
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  return io.writeBinary(doc);
}

// transcodificador Basis (o mesmo do app) rodando no Node: KTX2 → RGBA
async function basis() {
  const arq = path.join(raiz, 'tools/render/basis/basis_transcoder.js');
  const m = { exports: {} };
  new Function('module', 'exports', '__filename', '__dirname', 'require', fs.readFileSync(arq, 'utf8'))(m, m.exports, arq, path.dirname(arq), createRequire(import.meta.url));
  const B = await m.exports({ wasmBinary: fs.readFileSync(arq.replace(/\.js$/, '.wasm')) });
  B.initializeBasis();
  return B;
}
function decodificar(B, dados) {
  const k = new B.KTX2File(new Uint8Array(dados));
  try {
    if (!k.isValid() || !k.startTranscoding()) throw new Error('KTX2 inválido');
    const w = k.getWidth(), h = k.getHeight(), RGBA32 = 13;
    const px = new Uint8Array(k.getImageTranscodedSizeInBytes(0, 0, 0, RGBA32));
    if (!k.transcodeImage(px, 0, 0, 0, RGBA32, 0, -1, -1)) throw new Error('KTX2 não decodificou');
    return { px, w, h };
  } finally {
    k.close();
    k.delete();
  }
}

let doc = await ler();
let glb = await gravar(doc);
console.log(`${path.basename(entrada)}: ${kb(fs.statSync(entrada).size)} → KTX2 ${kb(glb.byteLength)}`);

if (glb.byteLength > LIMITE) {
  const B = await basis();
  for (let max = 2048; max >= 256 && glb.byteLength > LIMITE; max /= 2) {
    doc = await ler();
    for (const t of doc.getRoot().listTextures()) {
      if (t.getMimeType() !== 'image/ktx2') continue;
      const { px, w, h } = decodificar(B, t.getImage());
      let img = sharp(Buffer.from(px.buffer, px.byteOffset, px.byteLength), { raw: { width: w, height: h, channels: 4 } });
      if (Math.max(w, h) > max) img = img.resize({ width: w >= h ? max : null, height: h > w ? max : null });
      t.setImage(new Uint8Array(await img.webp({ quality: 90, alphaQuality: 90, effort: 4 }).toBuffer())).setMimeType('image/webp').setURI('');
    }
    doc.getRoot().listExtensionsUsed().find((e) => e.extensionName === KHRTextureBasisu.EXTENSION_NAME)?.dispose();
    doc.createExtension(EXTTextureWebP).setRequired(true);
    glb = await gravar(doc);
    console.log(`  WebP até ${max} px: ${kb(glb.byteLength)}`);
  }
}

for (const t of doc.getRoot().listTextures()) console.log(`  ${t.getMimeType()} ${t.getSize()?.join(' × ')} ${kb(t.getImage().byteLength)} · ${t.listParents().filter((p) => p.propertyType !== 'Root').map((p) => p.getName?.() || p.propertyType).join(', ')}`);
if (glb.byteLength > LIMITE) {
  console.error(`passou de 4 MB (${kb(glb.byteLength)}); nada gravado`);
  process.exit(1);
}
fs.mkdirSync(path.dirname(saida), { recursive: true });
fs.writeFileSync(saida, glb);
console.log(`${path.relative(raiz, saida)}: ${kb(glb.byteLength)}`);
