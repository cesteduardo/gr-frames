const T=`
struct U {
  size: vec2f,      // tamanho do palco em px (CSS)
  dpr: f32,
  dark: f32,        // 0 claro, 1 escuro (com transi\xE7\xE3o)
  a: vec4f,         // aparelho 1: centro x, centro y, largura, altura (px)
  b: vec4f,         // aparelho 2 (comparar); largura 0 = n\xE3o h\xE1
  lit: vec2f,       // intensidade da luz do aparelho 1 e 2 (entra e sai suave)
  pad: vec2f,
};
@group(0) @binding(0) var<uniform> u: U;

@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let p = array(vec2f(-1, -3), vec2f(-1, 1), vec2f(3, 1));
  return vec4f(p[i], 0, 1);
}

// radial-gradient(Rx% Ry% at Cx% Cy%, cor, transparent 70%) do CSS
fn spot(p: vec2f, c: vec2f, r: vec2f, col: vec4f) -> vec4f {
  let t = length((p - c * u.size) / (r * u.size)) / 0.7;
  let a = col.a * clamp(1.0 - t, 0.0, 1.0);
  return vec4f(col.rgb, a);
}
fn over(dst: vec3f, s: vec4f) -> vec3f { return mix(dst, s.rgb, s.a); }

// ru\xEDdo de meio tom, para o gradiente n\xE3o fazer degrau
fn hash(p: vec2f) -> f32 {
  let q = fract(p * vec2f(0.1031, 0.1030));
  let r = q + dot(q, q.yx + 33.33);
  return fract((r.x + r.y) * r.x);
}

fn studio(p: vec2f, d: vec4f, k: f32, dark: f32) -> vec3f {
  // luz de est\xFAdio: elipse larga e alta, bem acima do centro, muito suave;
  // clareia o fundo sem encostar branco na borda do aparelho
  let c = d.xy - vec2f(0.0, d.w * 0.22);
  let r = vec2f(d.z * 1.35 + 320.0, d.w * 0.95 + 260.0);
  let t = length((p - c) / r);
  let pool = (1.0 - smoothstep(0.0, 1.0, t)) * k;
  // sombra de contato: elipse achatada rente \xE0 base do aparelho
  let f = vec2f(d.x, d.y + d.w * 0.5 + 4.0);
  let fr = vec2f(d.z * 0.46 + 24.0, 12.0 + d.w * 0.03);
  let ft = length((p - f) / fr);
  let floor = (1.0 - smoothstep(0.1, 1.0, ft)) * k;
  // claro: luz branca e sombras cinza; escuro: luz fria bem discreta
  let light = mix(vec3f(1.0) * 0.065, vec3f(0.55, 0.6, 0.75) * 0.06, dark) * pool;
  let shade = mix(0.05, 0.2, dark) * floor;
  return light - vec3f(shade);
}

@fragment fn fs(@builtin(position) fp: vec4f) -> @location(0) vec4f {
  let p = fp.xy / u.dpr;
  let dark = u.dark;
  // cor do palco: --stage
  var c = mix(vec3f(0.9608, 0.9608, 0.9686), vec3f(0.0471, 0.0471, 0.0549), dark);
  // as quatro manchas, na ordem do CSS (a primeira fica por cima)
  c = over(c, spot(p, vec2f(0.30, 1.00), vec2f(0.45, 0.40), mix(vec4f(1.0, 0.745, 0.431, 0.12), vec4f(1.0, 0.588, 0.235, 0.12), dark)));
  c = over(c, spot(p, vec2f(0.92, 1.00), vec2f(0.60, 0.55), mix(vec4f(1.0, 0.471, 0.588, 0.14), vec4f(0.863, 0.235, 0.471, 0.20), dark)));
  c = over(c, spot(p, vec2f(0.96, 0.10), vec2f(0.50, 0.45), mix(vec4f(0.353, 0.824, 0.745, 0.14), vec4f(0.157, 0.745, 0.667, 0.16), dark)));
  c = over(c, spot(p, vec2f(0.08, 0.04), vec2f(0.60, 0.50), mix(vec4f(0.431, 0.588, 1.0, 0.20), vec4f(0.275, 0.431, 1.0, 0.30), dark)));
  // est\xFAdio: luz e sombra de cada aparelho
  if (u.a.z > 0.0) { c += studio(p, u.a, u.lit.x, dark); }
  if (u.b.z > 0.0) { c += studio(p, u.b, u.lit.y, dark); }
  c += (hash(fp.xy) + hash(fp.xy + 17.0) - 1.0) / 255.0;
  return vec4f(clamp(c, vec3f(0.0), vec3f(1.0)), 1.0);
}
`,Y=14,s=new Float32Array(14),c=new Float32Array(14),d=new Float32Array(16);let i,w,x,M,k,f,l,q,p,m=!1,g=!1,h=0,P=!0,S=0,A=0,b=1,z,v;const G=r=>document.querySelector(r);function y(){const r=v?v.querySelectorAll(".dev.unit"):[],o=z.getBoundingClientRect();c[0]=document.body.classList.contains("dark")?1:0;for(let e=0;e<2;e++){const a=r[e],t=1+e*4;if(!a||a.closest(".old-dev")){c[9+e]=0;continue}const n=a.getBoundingClientRect();if(c[t]=n.left+n.width/2,c[t+1]=n.top+n.height/2,c[t+2]=n.width,c[t+3]=n.height,c[9+e]=n.width>0&&n.right>o.left?1:0,s[t+2]===0)for(let u=0;u<4;u++)s[t+u]=c[t+u]}W()}let B=!1;function U(){B||(B=!0,requestAnimationFrame(()=>{B=!1,y()}))}function W(){P=!0,g||(g=!0,h=0,requestAnimationFrame(L))}function C(){b=Math.min(2,devicePixelRatio||1),S=innerWidth,A=innerHeight;const r=Math.round(S*b),o=Math.round(A*b);(f.width!==r||f.height!==o)&&(f.width=r,f.height=o),y()}function L(r){const o=h?Math.min(.5,(r-h)/1e3):.016666666666666666;h=r;const e=1-Math.exp(-o/.1);let a=!1;for(let t=0;t<11;t++){const n=c[t];s[t]+=(n-s[t])*e;const u=t===0||t>=9?.003:.3;Math.abs(n-s[t])>u?a=!0:s[t]=n}(a||P)&&R(),P=!1,a||window.grfMeasureGpu?requestAnimationFrame(L):g=!1}function R(){d[0]=S,d[1]=A,d[2]=b,d[3]=s[0];for(let a=0;a<8;a++)d[4+a]=s[1+a];d[12]=s[9],d[13]=s[10],i.queue.writeBuffer(k,0,d);const r=i.createCommandEncoder();F.view=w.getCurrentTexture().createView(),E.timestampWrites=l&&window.grfMeasureGpu?O:void 0;const o=r.beginRenderPass(E);o.setPipeline(x),o.setBindGroup(0,M),o.draw(3),o.end();const e=l&&window.grfMeasureGpu&&!m;e&&(r.resolveQuerySet(l,0,2,q,0),r.copyBufferToBuffer(q,0,p,0,16)),i.queue.submit([r.finish()]),e&&(m=!0,p.mapAsync(GPUMapMode.READ).then(()=>{const a=new BigUint64Array(p.getMappedRange());window.grfGpuTime=Number(a[1]-a[0])/1e6,p.unmap(),m=!1},()=>m=!1))}const F={view:null,loadOp:"clear",storeOp:"store",clearValue:{r:0,g:0,b:0,a:1}},E={colorAttachments:[F],timestampWrites:void 0};let O,D=null;function I(r){return D||=_(r)}async function _({force:r=!1}={}){if(!navigator.gpu)return!1;try{const e=await navigator.gpu.requestAdapter({powerPreference:"high-performance"});if(!e||(e.isFallbackAdapter||e.info?.isFallbackAdapter||/swiftshader/i.test(e.info?.vendor+e.info?.architecture+e.info?.description))&&!r)return!1;const t=e.features.has("timestamp-query");i=await e.requestDevice({requiredFeatures:t?["timestamp-query"]:[]}),f=document.createElement("canvas"),f.id="palco",f.setAttribute("aria-hidden","true"),w=f.getContext("webgpu");const n=navigator.gpu.getPreferredCanvasFormat();w.configure({device:i,format:n,alphaMode:"opaque"});const u=i.createShaderModule({code:T});x=await i.createRenderPipelineAsync({layout:"auto",vertex:{module:u,entryPoint:"vs"},fragment:{module:u,entryPoint:"fs",targets:[{format:n}]},primitive:{topology:"triangle-list"}}),k=i.createBuffer({size:d.byteLength,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),M=i.createBindGroup({layout:x.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:k}}]}),t&&(l=i.createQuerySet({type:"timestamp",count:2}),q=i.createBuffer({size:16,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC}),p=i.createBuffer({size:16,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),O={querySet:l,beginningOfPassWriteIndex:0,endOfPassWriteIndex:1}),i.lost.then(()=>N())}catch(e){return console.warn("palco WebGPU indispon\xEDvel",e),!1}z=G("#stage"),v=G("#device"),document.body.prepend(f),s[0]=c[0]=document.body.classList.contains("dark")?1:0,C(),R(),await i.queue.onSubmittedWorkDone(),document.documentElement.classList.add("gpu-stage"),addEventListener("resize",C),z.addEventListener("scroll",U,{passive:!0});const o=new MutationObserver(e=>{for(const a of e){const t=a.target;if(t===document.body||t===v||t.classList?.contains("dev")||t.classList?.contains("compare"))return U()}});return o.observe(document.body,{attributes:!0,attributeFilter:["class"]}),o.observe(v,{attributes:!0,childList:!0,subtree:!0,attributeFilter:["class","style"]}),document.addEventListener("transitionend",e=>e.target.classList?.contains("dev")&&U(),!0),y(),window.grfPalco={redraw:y},!0}function N(){document.documentElement.classList.remove("gpu-stage"),f?.remove(),g=!1}export{I as start};
