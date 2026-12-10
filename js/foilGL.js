/**
 * Foils por SHADER (WebGL): em vez de pintar por cima, o fragment shader LÊ os texels da carta
 * (relevo a partir da luminância, deslocamento de UV, canais RGB separados, mapa de gradiente…)
 * e devolve a cor nova de cada texel. Roda num único contexto 28×32 compartilhado (NEAREST, sem blur),
 * então segue o Perfect Pixel; cada vista só copia o resultado para o seu <canvas> 2D.
 * `u_tilt` (-1..1) é a inclinação da carta: mouse sobre ela, ou órbita automática.
 */

const W = 28;
const H = 32;
let gl = null;
let canvas = null;
let ok = null;
const progs = new Map();
const texs = new WeakMap();

const VS = "attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }";

const COMMON = `
precision highp float;
uniform sampler2D u_tex; uniform vec2 u_size; uniform float u_t; uniform float u_k;
uniform vec2 u_tilt; uniform float u_scope; uniform float u_stars; uniform float u_levels;
vec4 T(vec2 p){ p = clamp(floor(p), vec2(0.0), u_size - 1.0); return texture2D(u_tex, (p + 0.5) / u_size); }
float L(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
float H(vec2 p){ return L(T(p).rgb); }
vec2 grad(vec2 p){ return vec2(H(p + vec2(1.0, 0.0)) - H(p - vec2(1.0, 0.0)), H(p + vec2(0.0, 1.0)) - H(p - vec2(0.0, 1.0))); }
vec3 hsv2rgb(vec3 c){ vec4 K = vec4(1.0, 2.0/3.0, 1.0/3.0, 3.0); vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www); return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y); }
`;

const MAIN = `
void main(){
  vec2 p = vec2(floor(gl_FragCoord.x), u_size.y - 1.0 - floor(gl_FragCoord.y));
  vec3 c = T(p).rgb;
  bool inside;
  if (u_scope < 0.5) inside = p.x >= 3.0 && p.x <= 24.0 && p.y >= 3.0 && p.y <= 24.0;
  else inside = distance(c, vec3(20.0, 12.0, 6.0) / 255.0) > 0.02 && !(u_stars > 0.5 && p.y >= 25.0 && p.y <= 29.0);
  vec3 o = inside ? fx(p, c) : c;
  o = clamp(o, 0.0, 1.0);
  if (inside && u_levels > 0.5) o = floor(o * u_levels + 0.5) / u_levels;
  gl_FragColor = vec4(o, 1.0);
}
`;

export const GL_FOIL_TYPES = [
  {
    id: "gl-relevo",
    spark: { core: [255, 255, 255], arms: [255, 236, 200] },
    nome: "Relevo metálico · shader",
    desc: "A luminância da arte vira relevo (normal map calculado nos texels vizinhos) e uma luz especular passeia por ele conforme a inclinação. Passe o mouse na carta.",
    frag: `vec3 fx(vec2 p, vec3 c){
      vec2 g = grad(p) * 3.5;
      vec3 n = normalize(vec3(-g, 1.0));
      vec3 l = normalize(vec3(u_tilt * 1.1, 0.75));
      float d = dot(n, l);
      vec3 h = normalize(l + vec3(0.0, 0.0, 1.0));
      float s = pow(max(dot(n, h), 0.0), 28.0);
      vec3 m = mix(vec3(L(c)), c, 0.7) * (0.78 + 0.55 * d * u_k);
      return m + vec3(1.0, 0.93, 0.75) * s * 0.9 * u_k;
    }`,
  },
  {
    id: "gl-cristal",
    spark: { core: [255, 255, 255], arms: [188, 240, 255] },
    nome: "Cristal líquido · shader",
    desc: "Desloca de verdade os texels da arte com ondas (refração em degraus inteiros) e acende cáusticas azuladas. A imagem 'ondula' como vista através de vidro.",
    frag: `vec3 fx(vec2 p, vec3 c){
      float w1 = sin(p.y * 0.65 + u_t * 2.2 + u_tilt.x * 2.0) * 1.4;
      float w2 = cos(p.x * 0.6 + u_t * 1.8 + u_tilt.y * 2.0) * 1.4;
      vec2 d = floor(vec2(w1, w2) * u_k + 0.5);
      vec3 s = T(p + d).rgb;
      float caustic = smoothstep(0.85, 1.0, sin(p.x * 0.9 + w2 * 2.0 + u_t * 2.0) * sin(p.y * 0.8 + w1 * 2.0 - u_t * 1.6) * 0.5 + 0.5);
      return mix(s, s * vec3(0.85, 1.0, 1.1), 0.5) + vec3(0.6, 0.9, 1.0) * caustic * 0.5 * u_k;
    }`,
  },
  {
    id: "gl-chroma",
    spark: { core: [255, 255, 255], rainbow: true },
    nome: "Aberração prismática · shader",
    desc: "Separa os canais R e B em texels diferentes (a imagem 'racha' em vermelho e azul) numa faixa pulsante, com direção girando com a inclinação.",
    frag: `vec3 fx(vec2 p, vec3 c){
      float band = 0.5 + 0.5 * sin((p.x + p.y) * 0.35 - u_t * 1.5);
      float ang = u_t * 0.6 + u_tilt.x * 2.0;
      vec2 o = floor(vec2(cos(ang), sin(ang)) * (0.6 + band * 1.6) * u_k + 0.5);
      vec3 col = vec3(T(p + o).r, c.g, T(p - o).b);
      float edge = length(grad(p));
      return col + vec3(0.5, 0.3, 0.8) * smoothstep(0.3, 0.7, edge) * band * 0.18 * u_k;
    }`,
  },
  {
    id: "gl-gradiente",
    spark: { core: [255, 255, 255], rainbow: true },
    nome: "Mapa de gradiente iridescente · shader",
    desc: "Troca as cores pela luminância num gradiente que muda de matiz em degraus e corre na diagonal (palette mapping, como óleo sobre metal).",
    frag: `vec3 fx(vec2 p, vec3 c){
      float g = L(c);
      float hue = floor(fract(g * 1.2 + (p.x + p.y) * 0.025 + u_t * 0.08 + u_tilt.x * 0.3) * 12.0) / 12.0;
      vec3 ir = hsv2rgb(vec3(hue, 0.7, 0.35 + 0.75 * g));
      return mix(c, ir, 0.62 * u_k);
    }`,
  },
  {
    id: "gl-difracao",
    spark: { core: [255, 255, 255], rainbow: true },
    nome: "Difração holográfica · shader",
    desc: "A cor depende do ângulo do relevo da arte (direção do gradiente) somado à inclinação: só os contornos viram arco-íris, como um holograma gravado.",
    frag: `vec3 fx(vec2 p, vec3 c){
      vec2 g = grad(p);
      float m = length(g);
      float ang = atan(g.y, g.x) / 6.2831853;
      float hue = floor(fract(ang + dot(g, u_tilt) * 2.0 + (p.x - p.y) * 0.02 + u_t * 0.05) * 6.0) / 6.0;
      vec3 rb = hsv2rgb(vec3(hue, 0.9, 1.0));
      float a = smoothstep(0.22, 0.65, m) * 0.7;
      float sheen = 0.5 + 0.5 * sin((p.x + p.y) * 0.5 - u_t * 2.0);
      return mix(c, rb, min(0.85, a * u_k)) + vec3(1.0) * smoothstep(0.9, 1.0, sheen) * 0.12 * u_k;
    }`,
  },
  {
    id: "gl-parallax",
    spark: { core: [255, 255, 255], arms: [255, 232, 196] },
    nome: "Profundidade (parallax) · shader",
    desc: "A luminância vira altura: texels claros 'sobem' e deslizam mais que os escuros quando a carta inclina, com brilho nas bordas. Dá volume 3D à arte. Use o mouse.",
    frag: `vec3 fx(vec2 p, vec3 c){
      float h = H(p);
      vec2 d = floor(u_tilt * (h - 0.45) * 4.0 * u_k + 0.5);
      vec3 s = T(p + d).rgb;
      float edge = length(grad(p));
      float rim = smoothstep(0.08, 0.3, edge);
      vec3 lit = s * (0.85 + 0.3 * H(p + d));
      float facing = max(0.0, dot(normalize(grad(p) + vec2(1e-4)), normalize(u_tilt + vec2(1e-4))));
      return lit + vec3(1.0, 0.9, 0.7) * rim * facing * 0.35 * u_k;
    }`,
  },
];

function init() {
  if (ok !== null) return ok;
  try {
    canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    gl = canvas.getContext("webgl", { alpha: false, antialias: false, preserveDrawingBuffer: true });
  } catch {
    gl = null;
  }
  if (!gl) return (ok = false);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  return (ok = true);
}

export function glAvailable() {
  return init();
}

function getProg(type) {
  if (progs.has(type.id)) return progs.get(type.id);
  const compile = (kind, src) => {
    const s = gl.createShader(kind);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error(`Shader ${type.id}:`, gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  };
  const vs = compile(gl.VERTEX_SHADER, VS);
  const fs = compile(gl.FRAGMENT_SHADER, `${COMMON}\n${type.frag}\n${MAIN}`);
  let pr = null;
  if (vs && fs) {
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    if (gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const u = {};
      for (const n of ["u_tex", "u_size", "u_t", "u_k", "u_tilt", "u_scope", "u_stars", "u_levels"]) u[n] = gl.getUniformLocation(p, n);
      pr = { p, u, a: gl.getAttribLocation(p, "a") };
    } else console.error(`Link ${type.id}:`, gl.getProgramInfoLog(p));
  }
  progs.set(type.id, pr);
  return pr;
}

/** Renderiza `base` (makeBase) com o shader do tipo e copia o 28×32 para `ctx` (2D). */
export function renderGL(base, type, t, opts, tilt, ctx) {
  if (!init()) return false;
  const pr = getProg(type);
  if (!pr) return false;
  let tex = texs.get(base);
  if (!tex) {
    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(base.data.buffer, base.data.byteOffset, base.data.byteLength));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    texs.set(base, tex);
  }
  gl.useProgram(pr.p);
  gl.enableVertexAttribArray(pr.a);
  gl.vertexAttribPointer(pr.a, 2, gl.FLOAT, false, 0, 0);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.uniform1i(pr.u.u_tex, 0);
  gl.uniform2f(pr.u.u_size, W, H);
  gl.uniform1f(pr.u.u_t, t);
  gl.uniform1f(pr.u.u_k, opts.intensity ?? 1);
  gl.uniform2f(pr.u.u_tilt, tilt[0], tilt[1]);
  gl.uniform1f(pr.u.u_scope, opts.scope === "all" ? 1 : 0);
  gl.uniform1f(pr.u.u_stars, base.stars ? 1 : 0);
  gl.uniform1f(pr.u.u_levels, opts.levels || 0);
  gl.viewport(0, 0, W, H);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(canvas, 0, 0);
  return true;
}
