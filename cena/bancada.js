/* bancada.js: o motor de imagem do Pragma Bench.
   Peças em 3D desenhadas com uma tinta só. De dia, a sombra é gravura (linhas de tinta no papel);
   à noite, a luz é retícula (pontos no escuro) e a sombra é o preto que sobra. Sem dependência. Só desenha quando alguma coisa muda. */
(() => {
'use strict';
const VS = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1., 0., 1.); }`;

/* em volta de cada texto a luz e o risco se recolhem, para a leitura não depender de onde a lâmpada está */
const VEU = (raio) => `float veu(vec2 g){ float k = 1.; for(int i=0;i<4;i++){ if(uVeu[i].z<=0.) continue; k = min(k, smoothstep(0.,1.,length(max(abs(g-uVeu[i].xy)-uVeu[i].zw,0.))/${raio})); } return k; }`;

/* 1ª passada: acha a peça em cada ponto e mede a luz */
const TRACO = (cena) => `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec2 uTam, uCentro; uniform float uEsc, uTopo;
uniform vec3 uAlvo, uR, uU, uC, uSol; uniform float uAmb, uMacio;
uniform vec4 uLamp; uniform vec2 uBeira; uniform vec3 uLuz; uniform vec4 uVeu[4]; uniform float uE[32]; uniform vec4 uPoca; uniform vec2 uLuar; uniform float uLiso, uClaro;   /* uPoca, uLuar: à noite o sol vira refletor; centro e raio da poça de luz no chão, e a força dela. uLuz: queda da lâmpada, teto da luz no chão, raio do véu em pontos */ uniform sampler2D uTex; uniform vec4 uTexQ;
layout(location=0) out vec4 o;
/* laço que não começa num número fixo: a placa compila o mapa uma vez só, em vez de copiar para cada volta */
#define ZERO min(int(uTam.x),0)
bool gLamp = false, gSol = false; bool gMuro = false;   /* ao medir a sombra da lâmpada, a própria lâmpada não faz sombra; ao medir a do sol, a peça que ainda espera também não */
float caixa(vec3 p, vec3 b){ vec3 q = abs(p)-b; return length(max(q,0.)) + min(max(q.x,max(q.y,q.z)),0.); }
float ret(vec2 p, vec2 b){ vec2 q = abs(p)-b; return length(max(q,0.)) + min(max(q.x,q.y),0.); }
/* a peça é o cursor em pé: largura em z, altura em y, fundo em x. cheia 0 = moldura, 1 = maciça */
float peca(vec3 p, vec3 b, float e, float cheia){
  float f = caixa(p-vec3(0.,b.y,0.), b); if(cheia>.995) return f;
  vec2 v = (b.zy-e)*(1.-cheia); return max(f, -ret(vec2(p.z,p.y-b.y), v));
}
vec2 une(vec2 a, vec2 b){ return a.x<b.x ? a : b; }
/* um ponto de tinta para o lado e um para cima, medidos no chão; fio() dá a meia-largura de uma linha de k pontos com a normal n */
vec2 aoLado(){ return uR.xz/uEsc; }
vec2 acima(){ return (uU-uC*(uU.y/uC.y)).xz/uEsc; }
float fio(vec2 n, float k){ return .5*k*max(abs(dot(n,aoLado())), abs(dot(n,acima()))); }
${cena}
${/\bganho\(/.test(cena) ? '' : 'float ganho(vec3 p){ return 1.; }'}
vec3 normal(vec3 p){ vec3 n = vec3(0.);
  for(int i=ZERO;i<4;i++){ vec3 e = 2.*vec3(float(((i+3)>>1)&1),float((i>>1)&1),float(i&1))-1.; n += e*mapa(p+e*.0012).x; } return normalize(n); }
float sombra(vec3 ro, vec3 rd, float tmax){
  float r = 1., t = .015, ph = 1e9; bool chega = false;
  for(int i=ZERO;i<56;i++){ vec3 p = ro+rd*t; if(p.y>uTopo || t>tmax){ chega = true; break; }
    float h = min(mapa(p).x, 1.5*ph); if(h<.0012) return 0.;
    float y = h*h/(2.*ph), d = sqrt(max(h*h-y*y,0.)); r = min(r, uMacio*d/max(.0001,t-y)); ph = h; t += clamp(h,.02,.7); }
  return gLamp && !chega ? 0. : smoothstep(0.,1.,r);   /* raio que raspa nas peças e gasta os passos não chegou à lâmpada */
}
float oclusao(vec3 p, vec3 n){ float s = 0., k = 1.;
  for(int i=ZERO;i<4;i++){ float h = .05+.2*float(i); s += (h-mapa(p+n*h).x)*k; k *= .7; } return clamp(1.-.95*s, 0., 1.); }
${VEU('uLuz.z')}
void main(){
  vec2 q = (vec2(gl_FragCoord.x, uTam.y-gl_FragCoord.y)-uCentro)/uEsc; q.y = -q.y;
  vec3 ro = uAlvo + uR*q.x + uU*q.y + uC*60., rd = -uC;
  float t = max(0.,(uTopo-ro.y)/rd.y), tf = -ro.y/rd.y, id = 0.; bool bate = false;
  for(int i=ZERO;i<72;i++){ vec2 m = mapa(ro+rd*t); if(m.x<.0014){ id = m.y; bate = true; break; } t += m.x; if(t>tf) break; }
  vec3 p, n; float cor = 0., face = 1.;
  if(bate){ p = ro+rd*t; n = normal(p); vec3 a = abs(n); face = a.y>a.x&&a.y>a.z ? 1. : (id>11.5&&id<13.5)||id>21.5 ? (a.x>a.z ? (n.x>0.?2.:3.) : (n.z>0.?4.:5.)) : dot(n,uR)>0. ? 2. : 4.; if(id>=20.) cor = 1.; }
  else { p = ro+rd*tf; p.y = 0.; n = vec3(0.,1.,0.); }
  float ao = oclusao(p,n), L, d = 60.05; vec3 l = uSol;
  if(uLamp.w>0.){ l = uLamp.xyz-p; d = length(l); l /= d; gLamp = true; } else { gSol = true; gMuro = bate && id>.5 && id<1.5; }
  float nl = max(dot(n,l),0.), s = nl>0. ? sombra(p+n*.014,l,d-.05) : 0.;
  if(uLamp.w>0.){ L = uLamp.w*s*(face==1.&&bate ? .5+.5*nl : bate ? .12+.9*nl : pow(nl,.7))*ganho(p)/(1.+d*d*uLuz.x);
    L = uAmb*ao + (bate ? L : min(L, uLuz.y));   /* no chão a luz nunca vira mancha chapada: o que é maciço é só a peça */
    if(face==1. && id>11.5 && id<13.5) L = max(L, .54*min(1.,uLamp.w));   /* o nome se lê mesmo longe da lâmpada */
    if(id>=20.) L = (face==1. ? 1.4 : 1.02)*min(1.,uLamp.w);
    if(!bate){ vec2 g = vec2(gl_FragCoord.x,uTam.y-gl_FragCoord.y); L *= veu(g);
      if(uBeira.x>0.){ vec3 f = vec3(uLamp.x,0.,uLamp.z)-uAlvo; vec2 b = uCentro+uEsc*vec2(dot(f,uR),-dot(f,uU)); float y = max(0.,g.y-b.y)/max(1.,uTam.y-b.y), x = (g.x-b.x)/(.5*uTam.x); L *= 1.-smoothstep(uBeira.x,.98,y*(1.+uBeira.y*x*x)); } } }
  else if(uLuar.x>0.){ vec2 g = vec2(gl_FragCoord.x,uTam.y-gl_FragCoord.y), k = (g-uPoca.xy)/uPoca.zw; float r = dot(k,k);
    L = bate ? uAmb*ao + s*(face==1. ? 1.2 : .12+.9*pow(nl,.6)) : uLuar.y*s*exp(-r*r)*mix(.7,1.,ao)*ganho(p)*veu(g)*smoothstep(0.,1.,min(g.y,uTam.y-g.y)/(.06*uTam.y)); }
  else { if(!bate){ vec2 g = vec2(gl_FragCoord.x,uTam.y-gl_FragCoord.y), b = min(g,uTam-g)/(.08*min(uTam.x,uTam.y));
    L = mix(1.3, mix(uAmb*mix(.55,1.,ao), 1.3, s)*mix(.72,1.,smoothstep(.0,.8,ao)), veu(g)*smoothstep(0.,1.,b.y)); }
    else L = uAmb*(.3+.7*ao)*(face==1. ? 1.25 : uClaro) + s*(face==1. ? 1.2 : .25+.95*pow(nl,.6)); }   /* face na sombra é risco fino; preto mesmo, só a sombra no chão */
  if(uLamp.w<=0. && id>=20.) L = .72+.4*L;   /* o trabalho entregue fica inteiro mesmo na sombra */
  if(id>21.5 && face!=1.) L = .84;   /* o cursor do letreiro tem frente riscada, como as letras */
  if(uLiso>0. && id>1.5 && id<18.5 && face!=1.) L = max(L, uLiso);   /* em peça miúda o risco vira ruído: a face fica lisa e quem desenha é o contorno */
  if(id>18.5 && id<19.5) L = uLuar.x>0. ? 1.3 : 0.;   /* a peça escolhida pelo leitor */
  float m = !bate ? marca(p) : 0.;   /* tinta no chão: 1 = tinta, 2 = cor */
  o = vec4(clamp(L*.7,0.,1.), id/64., (face+8.*m)/32., cor);
}`;

/* 2ª passada: transforma luz em traço e risca as arestas */
const TINTA = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D uG; uniform vec2 uTam; uniform vec3 uPapel, uTinta, uCor, uCorS, uRisco; uniform int uTela; uniform float uFundo, uPasso, uRaio, uAlt, uApaga; uniform vec4 uVeu[4];
out vec4 o;
${VEU('uRaio')}
int bay(ivec2 c){ int x=c.x&7, y=c.y&7, xy=x^y; return ((xy>>0)&1)<<5 | ((y>>0)&1)<<4 | ((xy>>1)&1)<<3 | ((y>>1)&1)<<2 | ((xy>>2)&1)<<1 | ((y>>2)&1); }
float quem(vec4 g){ return abs(g.g*64.-28.)<.4 ? 1. : 0.; }
float tem(ivec2 p, ivec2 T){ return floor(floor(texelFetch(uG,clamp(p,ivec2(0),T),0).b*32.+.5)/8.); }
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy), T = ivec2(uTam)-1;
  vec4 a = texelFetch(uG,c,0), b = texelFetch(uG,min(c+ivec2(1,0),T),0), d = texelFetch(uG,max(c-ivec2(0,1),ivec2(0)),0);
  float L = a.r/.7, f = floor(a.b*32.+.5), m = floor(f/8.), fc = mod(f,8.);
  bool chao = a.g<.004, some = uApaga>0. && !(a.g*64.>18.5 && a.g*64.<19.5); if(some) L = mix(1.43, L, .3);   /* o leitor escolheu uma hora: o resto desbota */
  /* contorno da peça com dois pontos de peso, vinco de dentro com um: é o que separa a forma da sombra */
  vec4 e = texelFetch(uG,max(c-ivec2(1,0),ivec2(0)),0), h = texelFetch(uG,min(c+ivec2(0,1),T),0);
  bool borda = max(max(abs(a.g-b.g),abs(a.g-d.g)),max(abs(a.g-e.g),abs(a.g-h.g)))>.004 || abs(fc-mod(floor(b.b*32.+.5),8.))>.5 || abs(fc-mod(floor(d.b*32.+.5),8.))>.5;
  float by = (float(bay(c))+.5)/64., lim; bool espera = max(max(max(quem(a),quem(b)),max(quem(d),quem(e))),quem(h))>.5;
  if(uTela==1){ /* gravura: chão e tampos em linhas deitadas, faces em linhas de pé e em diagonal */
    if(chao){ float k = floor(float(c.y)/uPasso+.5), n = fract(sin(k*12.9898)*43758.5453), x = min(float(c.x),uTam.x-float(c.x))/(.11*min(uTam.x,uTam.y)); L = mix(1.43, L, smoothstep(n*.5,n*.5+.25,x)); }   /* perto da beira do quadro cada linha acaba num ponto, como na mão do gravador */
    float i = a.g*64.; bool letra = (i>11.5&&i<13.5)||i>21.5; float q = fc==1. ? float(c.y) : fc>3.5 ? float(c.x+c.y)*.5 : letra ? float(c.x) : float(c.x-c.y)*.5;
    float t = abs(fract(q/uPasso+.5)-.5)*2.; lim = 1.-clamp(t*.86+(by-.5)*.30+.07, .015, .985); }
  else { /* retícula de ponto a 45 graus */
    vec2 g = vec2(c.x+c.y, c.x-c.y)*.7071/uPasso*3.14159; lim = clamp((.5+.25*(cos(g.x)+cos(g.y)))*.96+.02, .02, .98); }
  bool claro = L>lim*.98+.01 && !(uTela==2 && chao && L<.06);   /* luz quase nenhuma não vira ponto solto */
  vec3 k = claro ? uPapel : uTinta; float al = (claro && chao) ? uFundo : 1.;
  if(a.a>.5){ k = claro ? uCor : uCorS; al = 1.; }
  if(quem(a)>.5) k = uTela==1 ? uPapel : uTinta;
  if(m>2.5){} else if(m>1.5){ k = claro ? uCor : uCorS; al = 1.; } else if(m>.5){ k = a.g*64.>29.5 ? (a.a>.5 || uTela==1 || L>.5 ? uTinta : uRisco) : L>(uTela==1 ? .6 : .5) ? uTinta : uPapel; al = 1.; }   /* na luz a marca é tinta; na sombra, papel. À noite, na meia-luz, ela ganha um filete escuro em volta para se ler em cima da retícula */
  else if(uTela==2 && chao && L<=.5 && max(max(tem(c+ivec2(2,0),T),tem(c-ivec2(2,0),T)),max(tem(c+ivec2(0,2),T),tem(c-ivec2(0,2),T)))>.5){ k = uTinta; al = 1.; }
  vec3 k0 = uTela==1 ? uPapel : uTinta, k1 = k; float al0 = al;
  if(borda && (a.g*64.>5.5 || max(m,max(max(max(tem(c+ivec2(1,0),T),tem(c-ivec2(1,0),T)),max(tem(c+ivec2(0,1),T),tem(c-ivec2(0,1),T))),max(max(tem(c+ivec2(0,3),T),tem(c-ivec2(0,3),T)),max(tem(c+ivec2(3,1),T),tem(c-ivec2(3,1),T)))))<2.5)){   /* marca 3 apaga o pé do muro, nunca o contorno de uma peça */ float v = max(L, max(max(b.r,d.r),max(e.r,h.r))/.7); k = v<(a.g*64.>29.5||b.g*64.>29.5||d.g*64.>29.5 ? .62 : .34) ? (uTela==2 ? mix(uTinta,uRisco,veu(vec2(gl_FragCoord.x,uAlt-gl_FragCoord.y))) : uRisco) : uTinta; if(a.a>.5) k = uTinta; al = 1.; if(some && ((c.x+c.y)&1)==1) k = uPapel;
    if(uTela==2 && a.g*64.>11.5 && a.g*64.<13.5 && fc==1.) k = uPapel;   /* à noite o contorno das letras é aceso */
    if(espera){ bool deitada = abs(a.g-d.g)>.004 || abs(a.g-h.g)>.004 || abs(fc-mod(floor(d.b*32.+.5),8.))>.5; if(fract(float(deitada ? c.x : c.y)/9.)<.58) k = uTela==1 ? uTinta : uPapel; else if(quem(a)>.5) k = k0; else { k = k1; al = al0; } } }
  o = vec4(k*al, al);
}`;

/* o sol de Brasília: direção da luz para um dia do ano e uma hora local (UTC−3) */
function sol(dia, hora, giro = 0) {
  const r = Math.PI/180, B = 2*Math.PI*(dia-81)/364, lat = -15.79*r, lon = -47.88;
  const eq = 9.87*Math.sin(2*B) - 7.53*Math.cos(B) - 1.5*Math.sin(B), dec = -23.44*r*Math.cos(2*Math.PI*(dia+10)/365);
  const H = ((hora + (4*(lon+45)+eq)/60) - 12)*15*r;
  const y = Math.sin(lat)*Math.sin(dec) + Math.cos(lat)*Math.cos(dec)*Math.cos(H);
  const leste = -Math.cos(dec)*Math.sin(H), norte = Math.cos(lat)*Math.sin(dec) - Math.sin(lat)*Math.cos(dec)*Math.cos(H);
  const c = Math.cos(giro*r), s = Math.sin(giro*r), x = leste, z = -norte;
  return [x*c - z*s, y, x*s + z*c];
}
/* gira a luz para o norte ficar para cima da página, qualquer que seja o ângulo da câmera */
const gira = (l, az) => { const a = az*Math.PI/180, c = Math.cos(a), s = Math.sin(a); return [l[0]*c+l[2]*s, l[1], l[2]*c-l[0]*s]; };
/* acha a escala e o centro em que todos os pontos cabem no retângulo [x, y, largura, altura] */
function cabe(az, el, pts, [x, y, w, h], ax = .5, ay = .5) {
  const a = az*Math.PI/180, e = el*Math.PI/180, ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(e), se = Math.sin(e); let l = 1e9, r = -1e9, t = 1e9, b = -1e9;
  for (const [X, Y, Z] of pts) { const u = X*ca-Z*sa, v = X*se*sa-Y*ce+Z*se*ca; l = Math.min(l, u); r = Math.max(r, u); t = Math.min(t, v); b = Math.max(b, v); }
  const esc = Math.min(w/(r-l), h/(b-t)); return { px: 1, esc, cx: x+(w-esc*(r-l))*ax-l*esc, cy: y+(h-esc*(b-t))*ay-t*esc };
}
const diaDoAno = (a, m, d) => Math.round((Date.UTC(a, m-1, d) - Date.UTC(a, 0, 0))/864e5);

/* um contexto WebGL só, dividido por todos os quadros da página */
let gl, tela, vao, fbo, gtex, gW = 0, gH = 0, ptinta, paralelo, segunda = null, bloco = null; const progs = new Map();
function prog(fs) {
  const p = gl.createProgram(), sh = [];
  for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); sh.push(x); }
  gl.linkProgram(p);
  return { p, u: null, ok() {
    if (this.u) return true;
    if (paralelo && !gl.getProgramParameter(p, paralelo.COMPLETION_STATUS_KHR)) return false;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('bancada: ' + (gl.getShaderInfoLog(sh[1]) || gl.getProgramInfoLog(p)));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
    this.u = u; return true;
  } };
}
function liga() {
  if (gl !== undefined) return !!gl;
  tela = document.createElement('canvas');
  gl = tela.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }) || null;
  if (!gl) return false;
  tela.addEventListener('webglcontextlost', (e) => { e.preventDefault(); progs.clear(); segunda = bloco = null; gl = null; });
  paralelo = gl.getExtension('KHR_parallel_shader_compile');
  vao = gl.createVertexArray(); fbo = gl.createFramebuffer(); gtex = gl.createTexture(); ptinta = prog(TINTA); return true;
}
function aquece(cena) { if (liga() && !progs.has(cena.nome)) progs.set(cena.nome, prog(cena.traco || TRACO(cena.glsl))); }
function tamanho(w, h) {
  if (w <= gW && h <= gH) return;
  gW = Math.max(gW, w); gH = Math.max(gH, h); tela.width = gW; tela.height = gH;
  gl.bindTexture(gl.TEXTURE_2D, gtex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gW, gH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, gtex, 0);
}
/* a segunda folha: só existe quando uma cena pousa sobre outra */
function folha2() {
  if (!segunda) segunda = { t: gl.createTexture(), f: gl.createFramebuffer(), w: 0, h: 0 };
  if (segunda.w === gW && segunda.h === gH) return segunda; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, segunda.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gW, gH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, segunda.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, segunda.t, 0); segunda.w = gW; segunda.h = gH; return segunda;
}
/* a lista de peças de uma cena vai num bloco: como uniforme comum, a placa da Intel em OpenGL guarda a primeira lista e ignora as seguintes */
function lista(p, n) {
  const k = gl.getUniformBlockIndex(p, 'Lista'); if (!bloco) bloco = gl.createBuffer(); gl.uniformBlockBinding(p, k, 0); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, bloco); gl.bufferData(gl.UNIFORM_BUFFER, n, gl.DYNAMIC_DRAW);
}
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n>>16)/255, (n>>8&255)/255, (n&255)/255]; };
const DIA = { luar: 0, papel: '#e9eae2', tinta: '#101914', risco: '#e9eae2', cor: '#8ee04a', corS: '#2c6a10', fundo: 0, tela: 1, passo: 4, claro: 2.5, amb: .3, lamp: [0, 0, 0, 0], beira: [0, 0], brilho: [.03, .72, 72] };
/* à noite: quem ilumina é a peça entregue. A luz e o contorno são osso; verde é só a própria peça */
const NOITE = { papel: '#dcd8ca', tinta: '#0d1310', risco: '#8f988c', cor: '#a6f45c', corS: '#0d1310', fundo: 1, tela: 2, passo: 4.2, amb: .02, beira: [.4, 1.2], brilho: [.03, .72, 165] };   /* beira: onde a poça de luz começa a acabar e quanto ela se fecha para os lados */
/* o luar: o mesmo sol do registro, como um refletor numa sala escura. Luz é luz e sombra é sombra também à noite */
const LUAR = { ...NOITE, lamp: [0, 0, 0, 0], amb: .03, luar: .8, poca: (w, h) => [w*.5, h*.56, w*.36, h*.32] };

/* o retângulo das letras de um texto, sem a sobra da caixa */
function letras(el) {
  let l = 1e9, r = -1e9, t = 1e9, b = -1e9; const anda = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), f = document.createRange(), soma = (q) => { if (q.width) { l = Math.min(l, q.left); r = Math.max(r, q.right); t = Math.min(t, q.top); b = Math.max(b, q.bottom); } };
  while (anda.nextNode()) { if (anda.currentNode.parentElement.closest('.so-leitor')) continue; f.selectNodeContents(anda.currentNode); soma(f.getBoundingClientRect()); } for (const i of el.querySelectorAll('input,.luz')) soma(i.getBoundingClientRect());
  return r > l ? { left: l, top: t, width: r-l, height: b-t } : null;
}

/* um quadro: canvas + cena + câmera + estado */
class Quadro {
  constructor(canvas, cena, op = {}) {
    this.f = new Float32Array(32); this.hist = new Float32Array(4); this.c = canvas; this.cena = cena; this.op = { ponto: 1, az: -52, el: 34, topo: 3, macio: 13, luz: [0, 1, 0], alvo: [0, 0, 0], ...DIA, ...cena.op, ...op };
    this.e = new Float32Array(32); this.veu = new Float32Array(16); this.textos = []; this.ctx = canvas.getContext('2d'); this.fino = 1; this.sujo = true; this.visivel = false; this.mede();
  }
  /* o ponto de tinta tem sempre um número inteiro de pixels do aparelho: nada de linha borrada */
  mede() {
    const pai = this.c.parentElement.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (!pai.width || !pai.height) return;
    const base = this.op.ponto*(pai.width < 620 ? .72 : 1)*this.fino, k = Math.max(1, Math.round(base*dpr));
    this.cssW = pai.width; this.cssH = pai.height; this.p = k/dpr; this.w = Math.ceil(pai.width*dpr/k); this.h = Math.ceil(pai.height*dpr/k);
    if (this.c.width !== this.w || this.c.height !== this.h) { this.c.width = this.w; this.c.height = this.h; }
    this.c.style.width = this.w*this.p + 'px'; this.c.style.height = this.h*this.p + 'px'; this.v = null; this.sujo = true;
    this.veu.fill(0); this.textos.slice(0, 4).forEach((t, i) => { const r = !t ? null : typeof t === 'function' ? t(pai) : letras(t); if (r) this.veu.set([(r.left+r.width/2-pai.left)/this.p, (r.top+r.height/2-pai.top)/this.p, r.width/2/this.p, r.height/2/this.p], i*4); });
  }
  camera() {
    const o = this.op, a = o.az*Math.PI/180, e = o.el*Math.PI/180, ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(e), se = Math.sin(e);
    const v = o.enquadra ? o.enquadra(this.cssW, this.cssH) : { esc: this.cssW/20, cx: .5, cy: .5 };
    return this.v = { c: [sa*ce, se, ca*ce], r: [ca, 0, -sa], u: [-se*sa, ce, -se*ca], esc: v.esc, cx: v.px ? v.cx : v.cx*this.cssW, cy: v.px ? v.cy : v.cy*this.cssH, alvo: v.alvo || o.alvo };
  }
  /* de ponto no mundo para pixel na página: é o que prende o texto às peças */
  onde(x, y, z) { const v = this.v || this.camera(), d = [x-v.alvo[0], y-v.alvo[1], z-v.alvo[2]], m = (a) => a[0]*d[0]+a[1]*d[1]+a[2]*d[2]; return [v.cx + m(v.r)*v.esc, v.cy - m(v.u)*v.esc]; }
  /* o caminho de volta: de um pixel da página para o ponto do mundo na altura y */
  mundo(px, py, y) { const v = this.v || this.camera(), a = (px-v.cx)/v.esc, b = (v.cy-py)/v.esc, t = (y-v.alvo[1]-v.u[1]*b)/v.c[1]; return [v.alvo[0]+v.r[0]*a+v.u[0]*b+v.c[0]*t, v.alvo[2]+v.r[2]*a+v.u[2]*b+v.c[2]*t]; }
  /* devolve false enquanto a placa de vídeo ainda prepara a cena */
  desenha() {
    if (!this.w || !liga()) return true;
    const S = this.cena.sobre; aquece(this.cena); if (S) aquece(S); const P = progs.get(this.cena.nome), Q = S && progs.get(S.nome); if (!P.ok() || (Q && !Q.ok()) || !ptinta.ok()) return false;
    if (this.cena.tex && !this.cena.tex.complete) return false;
    const o = this.op, v = this.camera(), { w, h } = this, u = P.u, s = 1/this.p; tamanho(w, h);
    gl.bindVertexArray(vao); gl.disable(gl.BLEND); gl.viewport(0, 0, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.useProgram(P.p);
    gl.uniform2f(u.uTam, w, h); gl.uniform2f(u.uCentro, v.cx*s, v.cy*s); gl.uniform1f(u.uEsc, v.esc*s); gl.uniform1f(u.uTopo, o.topo);
    gl.uniform3fv(u.uAlvo, v.alvo); gl.uniform3fv(u.uR, v.r); gl.uniform3fv(u.uU, v.u); gl.uniform3fv(u.uC, v.c);
    /* de noite, lâmpada apagada é escuro, não é dia: em zero a conta cairia na luz do sol e o papel inteiro acenderia */
    /* uma bússola só: em todo desenho o norte fica para cima da página, então a mesma hora joga a sombra para o mesmo lado */
    gl.uniform3fv(u.uSol, o.solto ? o.luz : gira(o.luz, o.az)); gl.uniform1f(u.uAmb, o.amb); gl.uniform1f(u.uMacio, o.macio); if (u.uLiso) gl.uniform1f(u.uLiso, o.liso || 0); gl.uniform1f(u.uClaro, o.claro); gl.uniform4fv(u.uLamp, o.fundo && !o.luar && !(o.lamp[3] > 0) ? [o.lamp[0], o.lamp[1] || 1, o.lamp[2], 1e-4] : o.lamp); gl.uniform2fv(u.uBeira, o.beira); gl.uniform3f(u.uLuz, o.brilho[0], o.brilho[1], o.brilho[2]*s); gl.uniform4fv(u.uVeu, this.veu); if (u.uF) gl.uniform1fv(u.uF, this.f); if (u.uH) gl.uniform4fv(u.uH, this.hist); if (u.uE) gl.uniform1fv(u.uE, this.e); if (u.uN) gl.uniform4fv(u.uN, this.n || this.cena.dados);
    if (u.uLuar) { const c = o.poca ? o.poca(this.cssW, this.cssH) : [0, 0, 1, 1], l = typeof o.luar === 'function' ? o.luar(this.cssW) : o.luar; gl.uniform2f(u.uLuar, l === 0 ? 0 : 1, l || 0); gl.uniform4f(u.uPoca, c[0]*s, c[1]*s, c[2]*s, c[3]*s); }
    if (u.uTex) { gl.activeTexture(gl.TEXTURE1); if (!this.cena.gt) { const t = this.cena.gt = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.cena.tex); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); }
      gl.bindTexture(gl.TEXTURE_2D, this.cena.gt); gl.uniform1i(u.uTex, 1); gl.uniform4fv(u.uTexQ, this.cena.texQ); }
    if (this.n && !Q) lista(P.p, this.n); gl.drawArrays(gl.TRIANGLES, 0, 3);
    /* a cena de cima lê a luz que a de baixo mediu e devolve a mesma folha, já com as peças dela. hist = onde ela está pousada: x, z e tamanho */
    if (Q) {
      const k = Q.u, [X, Z, H] = this.hist, F = folha2(), c = o.lamp; gl.bindFramebuffer(gl.FRAMEBUFFER, F.f); gl.useProgram(Q.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gtex); gl.uniform1i(k.uG, 0);
      gl.uniform2f(k.uTam, w, h); gl.uniform2f(k.uCentro, (v.cx+X*v.esc)*s, (v.cy+Z*v.esc*v.c[1])*s); gl.uniform1f(k.uEsc, v.esc*H*s); gl.uniform3fv(k.uAlvo, [0, 0, 0]); gl.uniform3fv(k.uR, v.r); gl.uniform3fv(k.uU, v.u); gl.uniform3fv(k.uC, v.c); gl.uniform3fv(k.uSol, gira(o.luz, o.az));
      gl.uniform4f(k.uLamp, (c[0]-X)/H, c[1]/H, (c[2]-Z)/H, c[3]); gl.uniform2f(k.uLuar, o.fundo ? 1 : 0, 0); gl.uniform3f(k.uLuz, 0, 0, o.brilho[2]*s); gl.uniform4fv(k.uVeu, this.veu); gl.uniform1fv(k.uE, this.f); lista(Q.p, this.n); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(ptinta.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, Q ? segunda.t : gtex); const t = ptinta.u;
    gl.uniform1i(t.uG, 0); gl.uniform2f(t.uTam, w, h); gl.uniform1i(t.uTela, o.tela); gl.uniform1f(t.uPasso, o.passo); gl.uniform1f(t.uFundo, o.fundo); gl.uniform1f(t.uRaio, o.brilho[2]*s*.5); gl.uniform1f(t.uAlt, h); gl.uniform1f(t.uApaga, o.apaga || 0); gl.uniform4fv(t.uVeu, this.veu);
    gl.uniform3fv(t.uPapel, hex(o.papel)); gl.uniform3fv(t.uTinta, hex(o.tinta)); gl.uniform3fv(t.uCor, hex(o.cor)); gl.uniform3fv(t.uCorS, hex(o.corS)); gl.uniform3fv(t.uRisco, hex(o.risco));
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.ctx.clearRect(0, 0, w, h); this.ctx.drawImage(tela, 0, gH-h, w, h, 0, 0, w, h); this.sujo = false; return true;
  }
}
window.Bancada = { Quadro, letras, sol, gira, cabe, diaDoAno, liga, aquece, DIA, NOITE, LUAR };
})();
