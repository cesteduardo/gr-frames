const W=`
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
`,I=14,c=new Float32Array(14),f=new Float32Array(14),d=new Float32Array(16);let i,q,k,G,P,u,p,S,v,g=!1,h=!1,b=0,A=!0,z=0,B=0,y=1,l,w;const L=a=>document.querySelector(a);function x(){const a=l.querySelector(".compare"),n=a?a.querySelectorAll(".dev"):w?w.querySelectorAll(".dev.unit"):[],t=l.getBoundingClientRect();f[0]=document.body.classList.contains("dark")?1:0;for(let r=0;r<2;r++){const e=n[r],o=1+r*4;if(!e||e.closest(".old-dev")){f[9+r]=0;continue}const s=e.getBoundingClientRect();if(f[o]=s.left+s.width/2,f[o+1]=s.top+s.height/2,f[o+2]=s.width,f[o+3]=s.height,f[9+r]=s.width>0&&s.right>t.left?1:0,c[o+2]===0)for(let m=0;m<4;m++)c[o+m]=f[o+m]}D()}let U=!1;function M(){U||(U=!0,requestAnimationFrame(()=>{U=!1,x()}))}function D(){A=!0,h||(h=!0,b=0,requestAnimationFrame(R))}function C(){y=Math.min(2,devicePixelRatio||1),z=innerWidth,B=innerHeight;const a=Math.round(z*y),n=Math.round(B*y);(u.width!==a||u.height!==n)&&(u.width=a,u.height=n),x()}function R(a){const n=b?Math.min(.5,(a-b)/1e3):.016666666666666666;b=a;const t=1-Math.exp(-n/.1);let r=!1;for(let e=0;e<11;e++){const o=f[e];c[e]+=(o-c[e])*t;const s=e===0||e>=9?.003:.3;Math.abs(o-c[e])>s?r=!0:c[e]=o}(r||A)&&F(),A=!1,r||window.grfMeasureGpu?requestAnimationFrame(R):h=!1}function F(){d[0]=z,d[1]=B,d[2]=y,d[3]=c[0];for(let r=0;r<8;r++)d[4+r]=c[1+r];d[12]=c[9],d[13]=c[10],i.queue.writeBuffer(P,0,d);const a=i.createCommandEncoder();E.view=q.getCurrentTexture().createView(),O.timestampWrites=p&&window.grfMeasureGpu?T:void 0;const n=a.beginRenderPass(O);n.setPipeline(k),n.setBindGroup(0,G),n.draw(3),n.end();const t=p&&window.grfMeasureGpu&&!g;t&&(a.resolveQuerySet(p,0,2,S,0),a.copyBufferToBuffer(S,0,v,0,16)),i.queue.submit([a.finish()]),t&&(g=!0,v.mapAsync(GPUMapMode.READ).then(()=>{const r=new BigUint64Array(v.getMappedRange());window.grfGpuTime=Number(r[1]-r[0])/1e6,v.unmap(),g=!1},()=>g=!1))}const E={view:null,loadOp:"clear",storeOp:"store",clearValue:{r:0,g:0,b:0,a:1}},O={colorAttachments:[E],timestampWrites:void 0};let T,_=null;function Q(a){return _||=N(a)}async function N({force:a=!1}={}){if(!navigator.gpu)return!1;try{const t=await navigator.gpu.requestAdapter({powerPreference:"high-performance"});if(!t||(t.isFallbackAdapter||t.info?.isFallbackAdapter||/swiftshader/i.test(t.info?.vendor+t.info?.architecture+t.info?.description))&&!a)return!1;const e=t.features.has("timestamp-query");i=await t.requestDevice({requiredFeatures:e?["timestamp-query"]:[]}),u=document.createElement("canvas"),u.id="palco",u.setAttribute("aria-hidden","true"),q=u.getContext("webgpu");const o=navigator.gpu.getPreferredCanvasFormat();q.configure({device:i,format:o,alphaMode:"opaque"});const s=i.createShaderModule({code:W});k=await i.createRenderPipelineAsync({layout:"auto",vertex:{module:s,entryPoint:"vs"},fragment:{module:s,entryPoint:"fs",targets:[{format:o}]},primitive:{topology:"triangle-list"}}),P=i.createBuffer({size:d.byteLength,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),G=i.createBindGroup({layout:k.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:P}}]}),e&&(p=i.createQuerySet({type:"timestamp",count:2}),S=i.createBuffer({size:16,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC}),v=i.createBuffer({size:16,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),T={querySet:p,beginningOfPassWriteIndex:0,endOfPassWriteIndex:1}),i.lost.then(()=>Y())}catch(t){return console.warn("palco WebGPU indispon\xEDvel",t),!1}l=L("#stage"),w=L("#device"),document.body.prepend(u),c[0]=f[0]=document.body.classList.contains("dark")?1:0,C(),F(),await i.queue.onSubmittedWorkDone(),document.documentElement.classList.add("gpu-stage"),addEventListener("resize",C),l.addEventListener("scroll",M,{passive:!0});const n=new MutationObserver(t=>{for(const r of t){const e=r.target;if(e===document.body||e===w||e===l||e.id==="holder"||e.classList?.contains("dev")||e.classList?.contains("compare")||e.classList?.contains("cmp-in"))return M()}});return n.observe(document.body,{attributes:!0,attributeFilter:["class"]}),n.observe(l,{attributes:!0,childList:!0,subtree:!0,attributeFilter:["class","style","hidden"]}),document.addEventListener("transitionend",t=>t.target.classList?.contains("dev")&&M(),!0),x(),window.grfPalco={redraw:x},!0}function Y(){document.documentElement.classList.remove("gpu-stage"),u?.remove(),h=!1}export{Q as start};
