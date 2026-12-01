// GR Frames · luz de estúdio do motor 3D.
// A mesma luz das molduras de foto da 2.6 (tools/render/render.ts com os valores
// de tools/render/gerar-iphone.mjs): HDRI CC0 studio_small_09 (Poly Haven) como
// mapa de ambiente PMREM, tone mapping ACES Filmic e saída sRGB.
import { ACESFilmicToneMapping, EquirectangularReflectionMapping, SRGBColorSpace } from 'three/webgpu';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

// exposure, envIntensity e envRotate do gerar-iphone.mjs
export const ESTUDIO = { exposicao: 1.1, intensidade: 1.4, giro: 90 };

// o HDRI fica ao lado do motor (assets/estudio.hdr, 1024 × 512); baixa uma vez só
let hdri = null;
export function carregarEstudio() {
  hdri ??= new HDRLoader().loadAsync(new URL('estudio.hdr', import.meta.url).href).then((t) => {
    t.mapping = EquirectangularReflectionMapping;
    return t;
  });
  hdri.catch(() => (hdri = null)); // falhou: a próxima chamada tenta de novo
  return hdri;
}

export function luzDoRenderizador(renderer) {
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = ESTUDIO.exposicao;
}

// o WebGPURenderer gera o PMREM do mapa equirretangular sozinho (por renderizador,
// então uma placa nova refaz o PMREM sem mais nada)
export function luzDaCena(scene, hdr) {
  scene.environment = hdr;
  scene.environmentRotation.set(0, (ESTUDIO.giro * Math.PI) / 180, 0);
  scene.environmentIntensity = ESTUDIO.intensidade;
}
