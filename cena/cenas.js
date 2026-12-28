/* cenas.js: o que cada desenho mostra e como ele muda.
   Cada cena tem o mapa das peças (GLSL), os pontos que precisam caber no quadro e a função em(s): s = passo da leitura + quanto dele já passou.
   Os horários e as contagens são os do artigo. */
(() => {
'use strict';
const { sol, gira, cabe } = window.Bancada;
const prende = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mede = (s, a, b) => prende((s-a)/(b-a));            /* quanto de a até b já passou */
const suave = (x) => x*x*(3-2*x);
const vai = (a, b, t) => a+(b-a)*t;
const entre = (A, B, t) => t <= 0 ? A : t >= 1 ? B : { px: 1, esc: vai(A.esc, B.esc, t), cx: vai(A.cx, B.cx, t), cy: vai(A.cy, B.cy, t) };
const seg = (h, m, s) => h*3600+m*60+s;
const relogio = (t) => { t = Math.round(t); return `${Math.floor(t/3600)}:${String(Math.floor(t/60)%60).padStart(2, '0')}:${String(t%60).padStart(2, '0')}`; };
const bloco = ([x0, x1], [y0, y1], [z0, z1]) => [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [z0, z1].map((z) => [x, y, z])));
const B = 'vec3(.24,.95,.5)';                             /* a peça: meio fundo, meia altura, meia largura */

/* ------------------------------------------------------------ caso 1: a vaga, o muro e as doze tentativas */
const PARTIDAS = [[9,41,29],[9,42,31],[9,43,34],[9,44,37],[9,45,40],[9,46,42],[10,3,21],[10,4,23],[10,5,26],[10,6,27],[10,7,28],[10,8,29]].map((h) => seg(...h));
const DURA = [62,63,63,63,62,62,62,63,61,61,61,61];
const ESPERA = [-3.05, .1], CAMINHO = [[-3.05,.1],[-2.1,3.1],[1.9,3.3],[3.6,2.7]];
const trechos = CAMINHO.slice(1).map((b, i) => Math.hypot(b[0]-CAMINHO[i][0], b[1]-CAMINHO[i][1])), VOLTA = trechos.reduce((a, b) => a+b);
function anda(d) { let i = 0; while (i < trechos.length-1 && d > trechos[i]) d -= trechos[i++]; const t = prende(d/trechos[i]), a = CAMINHO[i], b = CAMINHO[i+1]; return [vai(a[0], b[0], t), vai(a[1], b[1], t)]; }
const MURO = bloco([-.32,.32], [0,2.6], [-5.6,1.8]), FILA = bloco([-7.6,-1.5], [0,1.9], [-3.8,-1.2]), CAIDAS = bloco([-9.5,-7.3], [0,.5], [-3.8,-1.2]), FORA = [...bloco([3.36,3.84], [0,1.9], [2.2,3.2]), [-2.1,0,3.3], [1.9,0,3.5]];
const vaga = {
  nome: 'vaga', op: { topo: 2.75, az: -52, el: 34 }, luar: { poca: (w, h) => w >= 1000 ? [w*.705, h*.6, w*.195, h*.29] : [w*.5, h*.58, w*.44, h*.31] },
  /* E0,E1,E2 = o nosso card (x, z, altura do chão); E3 = cheio; E4 = tentativas deixadas; E5,E6,E7 = quem ocupa a vaga (x, altura, z);
     E8,E9,E10 = o terceiro card das 10h03 (x, z, altura); E11 = a sexta de cada lote caída; E12 = tranco; E13 = caminho por fora; E14,E15 = onde o muro começa e acaba */
  glsl: `
  float muro(vec3 p){ float m = (uE[14]+uE[15])*.5, d = caixa(p-vec3(0.,1.3,m), vec3(.32,1.3,uE[15]-m)); return max(d, -ret(vec2(p.z,p.y-1.), vec2(.58,1.03))); }
  vec2 mapa(vec3 p){
    vec2 r = vec2(muro(p), 1.);
    /*[*/if(uE[6]>-1.95) r = une(r, vec2(peca(p-vec3(uE[5],uE[6],uE[7]), ${B}, .17, 1.), 2.));/*]*/
    if(uE[2]>-1.95 && !gLamp && !(gSol && uE[3]<.5)){ vec3 q = p-vec3(uE[0],uE[2],uE[1]); float c = cos(uE[12]), s = sin(uE[12]); q.xy = mat2(c,-s,s,c)*q.xy;
      r = une(r, vec2(peca(q, ${B}, .17, uE[3]), uE[3]>.5 ? 20. : 28.)); }
    /*[*/if(uE[10]>-1.95) r = une(r, vec2(peca(p-vec3(uE[8],uE[10],uE[9]), ${B}, .17, 1.), 4.));/*]*/
    float passo = 1.12, macica = gSol && uLuar.x>0. ? 1. : 0., n = macica>.5 && gMuro ? 0. : uE[4];   /* à noite a moldura faz sombra de peça inteira no chão, porque pelo vão só passavam migalhas de luz, e não suja o muro */
    for(int k=ZERO;k<2;k++){ float m = clamp(n-float(k)*6.,0.,6.); if(m<=0.) continue; vec3 a = p-vec3(-1.75, 0., k==0 ? -1.72 : -3.3);
      /*[*/if(uE[11]>0. && m>5.){ vec3 f = a; f.x += 5.*passo+.24; float g = uE[11]*1.5708, c = cos(g), s = sin(g); f.xy = mat2(c,-s,s,c)*f.xy; f.x -= .24; r = une(r, vec2(peca(f, ${B}, .17, macica), 10.+float(k))); m = 5.; }/*]*/
      float i = clamp(floor(-a.x/passo+.5), 0., ceil(m)-1.); a.x += i*passo; float al = clamp(m-i,0.,1.); a.y += (1.-al)*1.95;
      r = une(r, vec2(peca(a, ${B}, .17, macica), 6.+mod(i,2.)+float(k)*2.)); }
    return r;
  }
  float ganho(vec3 p){ if(uE[17]>0. && p.y<.01 && p.z<0. && p.x<.33) return 0.;   /* no cartaz, esse canto do chão só aparece em migalhas, pelo vão das molduras */
    return p.x>-.3 ? 1. : uE[17]>0. && p.y>.01 ? 0. : 1.+uE[16]; }   /* a luz que passa pela vaga; no cartaz ela fica no chão e as molduras são só contorno */
  float trecho(vec2 p, vec2 a, vec2 b, float ini, inout float mar){ vec2 d = b-a; float L = length(d), t = clamp(dot(p-a,d)/dot(d,d),0.,1.), s = ini+t*L;
    if(length(p-a-d*t)<.05 && s<uE[13] && fract(s/.52)<.6) mar = 1.; return ini+L; }
  float marca(vec3 p){ if(uE[17]>.75 && p.z<-3. && p.x>-.7) return 3.;   /* no cartaz, o pé do muro some atrás do título */
    float mar = 0.; if(uE[13]<=0.) return 0.; vec2 q = p.xz; float s = 0., casa = ret(q-vec2(-3.05,.1), vec2(.3,.56));
    if(abs(casa)<.03) return 1.;   /* o lugar onde o card esperava */
    s = trecho(q, vec2(-3.05,.1), vec2(-2.1,3.1), s, mar); s = trecho(q, vec2(-2.1,3.1), vec2(1.9,3.3), s, mar); s = trecho(q, vec2(1.9,3.3), vec2(3.6,2.7), s, mar); return casa<.06 ? 0. : mar; }`,
  /* segundos que cada passo leva para acontecer depois que o parágrafo dele chega */
  dura: [1.8, 6.5, 1.5, 1, 1.4, 3.4, 4.6, .4],
  em(s, q) {
    const e = q.e, i = Math.min(7, Math.floor(s)), u = s-i; let t = seg(10,9,30), nota = '';
    e[0] = ESPERA[0]; e[1] = ESPERA[1]; e[2] = 0; e[3] = 0; e[4] = 12; e[5] = 0; e[6] = 0; e[7] = 0; e[8] = -3.05; e[9] = 1.75; e[10] = -2; e[11] = 0; e[12] = 0; e[13] = 0; e[14] = -5.6; e[15] = 1.8; e[16] = 0; e[17] = 0;
    const tenta = (k, v) => {
      const ida = v < .42 ? suave(v/.42) : v < .55 ? 1 : 1-suave((v-.55)/.45); e[0] = vai(ESPERA[0], -.98, ida); e[1] = vai(ESPERA[1], 0, ida);
      e[12] = v > .42 && v < .8 ? Math.sin((v-.42)/.38*Math.PI)*.22 : 0; e[4] = k+suave(mede(v,.5,.95)); t = PARTIDAS[k]+DURA[k]*v; nota = `tentativa ${k+1} de 12`;
    };
    if (i === 0) {          /* às 9:38:23 outro card entra na única vaga; o nosso chega às 9:41:29 */
      const a = suave(mede(u,.12,.45)); e[4] = 0; e[5] = vai(-2.9, 0, a); e[7] = vai(1.5, 0, a); e[6] = vai(-2, 0, suave(mede(u,0,.12))); e[2] = vai(-2, 0, suave(mede(u,.6,.85)));
      t = vai(seg(9,36,0), PARTIDAS[0], mede(u,.03,.9)); nota = u < .6 ? 'outro card ocupa a vaga' : 'o nosso chega à fila';
    } else if (i === 1) {   /* dois lotes de seis; às 10:02:21 um sai, às 10:03:21 três partem e um entra */
      const l1 = mede(u,.02,.42), l2 = mede(u,.58,.97), sai = suave(mede(u,.42,.48)), ent = suave(mede(u,.51,.58));
      if (l1 < 1) tenta(Math.min(5, Math.floor(l1*6)), l1*6 % 1);
      else {
        if (sai < 1) { e[5] = vai(0, 2.6, sai); e[6] = vai(0, -2, suave(mede(sai,.6,1))); } else { e[5] = vai(-3.05, 0, ent); e[7] = vai(-1.45, 0, ent); e[6] = vai(-2, 0, suave(mede(u,.47,.51))); }
        e[10] = vai(-2, 0, suave(mede(u,.47,.51)));
        if (l2 <= 0) { e[4] = 6; t = vai(seg(9,47,44), PARTIDAS[6], mede(u,.42,.58)); nota = 'a vaga abre e outro entra'; }
        else { e[10] = vai(0, -2, suave(mede(l2,0,.1))); if (l2 < 1) tenta(6+Math.min(5, Math.floor(l2*6)), l2*6 % 1); else nota = '12 tentativas, nenhum trabalho'; }
      }
    } else if (i === 2) {   /* de volta às 10h03: três cards partem no mesmo segundo para uma vaga */
      const v = suave(mede(u,0,.7)); e[4] = vai(12, 6, v); e[10] = vai(-2, 0, v); t = vai(seg(10,9,30), PARTIDAS[6], v); nota = '3 cards para 1 vaga';
    } else if (i === 3) { const v = suave(mede(u,0,.7)); e[4] = vai(6, 12, v); e[10] = vai(0, -2, v); t = vai(PARTIDAS[6], seg(10,9,30), v); nota = '12 quedas no quadro'; }
    else if (i === 4) { e[11] = suave(mede(u,.2,.8))**2; nota = '10 desistências gravadas'; }
    else {                  /* 10:16:10 a vaga esvazia; 10:16:45 o trabalho sai por fora da fila; 10:19:13 está pronto */
      const n = i > 5 ? 1 : u, sai = suave(mede(n,0,.16)), v = mede(n,.24,.9); e[11] = 1; e[5] = vai(0, 2.6, sai); e[6] = vai(0, -2, suave(mede(sai,.6,1))); e[13] = Math.max(.001, v*VOLTA);
      [e[0], e[1]] = anda(suave(v)*VOLTA); e[3] = v >= 1 ? 1 : 0; t = v > 0 ? vai(seg(10,16,45), seg(10,19,13), v) : vai(seg(10,9,30), seg(10,16,45), mede(n,0,.24)); nota = v >= 1 ? 'pronto em 148 segundos' : v > 0 ? 'por fora da fila' : 'a vaga esvazia';
      if (i > 5) { const h = i > 6 ? 1 : mede(u,.04,.94); t = vai(seg(10,19,15), seg(16,37,27), h); nota = h < 1 ? 'pronto e parado' : 'alguém fecha o card'; }
    }
    q.op.luz = sol(343, t/3600);
    const { az, el } = q.op, perto = [...MURO, ...FILA], longe = [...MURO, ...FILA, ...CAIDAS, ...FORA], z = i < 4 ? 0 : i === 4 ? suave(mede(u,0,.5)) : 1;
    q.op.enquadra = (w, h) => { const r = w >= 1000 ? [w*.465, h*.3, w*.485, h*.62] : [w*.05, h*.22, w*.9, h*.6]; return entre(cabe(az, el, perto, r, .6), cabe(az, el, longe, r, .6), z); };
    return { visor: relogio(t), nota };
  },
  /* presos às peças: de que ponto até que ponto da leitura aparecem */
  rotulos: [
    { em: [-.32,1.96,-.1], de: .3, ate: 1.9, h: 104, txt: 'uma vaga só' },
    { em: [-3.05,1.9,.1], de: .88, ate: 1.02, txt: 'o nosso card' },
    { em: [-3.35,0,.55], de: 1.97, ate: 2, lado: 'sob', h: 22, txt: 'o card ainda espera' },
    { em: [-.32,1.96,-.1], de: 2.6, ate: 3, h: 104, txt: '1 entra' },
    { em: [-3.05,1.9,1.75], de: 2.6, ate: 3, so: 'larga', txt: '2 ficam de fora' },
    { em: [-3.05,0,2.25], de: 2.6, ate: 3, lado: 'sob', h: 22, so: 'estreita', txt: '2 ficam de fora' },
    { em: [-.32,1.96,-.1], de: 3.5, ate: 4, h: 104, txt: 'no log: <b>limite 1/1</b>' },
    { em: [-7.4,0,-1.2], de: 3.5, ate: 4, lado: 'sob', h: 40, txt: 'no quadro: <b>processo não está vivo</b>' },
    { em: [-3.35,0,.55], de: 3.5, ate: 4, lado: 'sob', h: 22, so: 'larga', txt: 'o card ainda espera' },
    { em: [-9.2,0,-1.3], de: 4.8, ate: 5, lado: 'sob', h: 34, txt: 'só estas pararam de verdade' },
    { em: [3.6,1.9,2.7], de: 5.94, ate: 6.1, so: 'larga', txt: '148 segundos' },
    { em: [3.6,1.9,2.7], de: 6.96, ate: 9, h: 40, txt: 'pronto desde 10h19' }
  ],
  /* o retrato final, usado na capa e na abertura do artigo: a vaga livre há horas e o trabalho pronto do lado de fora */
  capa: [
    { em: [-7.4,0,-1.2], lado: 'sob', h: 22, txt: '12 tentativas, nenhuma entrou' },
    { em: [-.32,1.96,0], sobe: 2.8, so: 'larga', txt: 'só cabe uma sessão' }, { em: [-.32,1.96,0], sobe: 2.8, so: 'estreita', txt: 'uma vaga só' }, { em: [3.6,1.9,2.7], h: 24, so: 'larga', txt: 'pronto por outro caminho' }, { em: [3.6,1.9,2.7], h: 9, lado: 'sem', so: 'estreita', txt: 'já pronto' }
  ],
  retrato(q) { this.em(7.5, q); q.e[11] = 0; q.op.luz = sol(343, 14.2); return [...MURO, ...FILA, ...FORA]; },   /* a luz das 14h: a sombra das molduras não chega ao muro */
  /* na lista, o caso visto pelas costas do muro, na luz das 16h37, quando alguém fechou o card: o trabalho pronto está deste lado e a fila ficou do outro */
  avesso(q) { this.em(7.5, q); q.e[11] = 1; Object.assign(q.op, { az: 118, el: 38, luz: sol(343, FECHADO/3600) }); return [...bloco([-9.6,-.3], [0,1.9], [-3.4,1.2]), ...MURO, [3.6,0,2.7], [3.6,1.9,2.7], [4.4,0,3.1]]; },
  /* o cartaz que abre o artigo: o muro quase de frente, o trabalho pronto aceso atrás dele e a luz passando pela única vaga */
  cartaz(q, z = -.85, forca = 1) {
    this.em(7.5, q); const e = q.e; e[0] = 3.6; e[1] = z; e[11] = 0; e[13] = 0; e[14] = -26; e[15] = 26; e[16] = 2.6; e[17] = q.cssW >= 1000 ? 1 : .5;
    Object.assign(q.op, { az: -112, el: 27, lamp: [3.6, 1.9, z, 1.75*forca], brilho: [.03, 1.1, 90], beira: [0, 0], enquadra: (w, h) => w >= 1000 ? { px: 1, esc: Math.min(w*.077, h*.124), cx: w*.64, cy: h*.465 } : { px: 1, esc: Math.min(w*.125, h*.078), cx: w*.6, cy: Math.max(h*.345, 110+3.24*Math.min(w*.125, h*.078)) } });
  }
};

/* ------------------------------------------------------------ a capa: o letreiro e a cena do último artigo na mesma bancada, com a mesma luz e a mesma lâmpada */
/* entre colchetes, o que só existe no meio da história: a capa mostra o fim, e a placa de vídeo não precisa preparar o resto */
const troca = (c) => c.glsl.replace(/\/\*\[\*\/[^]*?\/\*\]\*\//g, '').replace(/\bmapa\(/g, 'mapaH(').replace(/\bmarca\(/g, 'marcaH(').replace(/\bganho\(/g, 'ganhoH(').replace(/\buE\[/g, 'uF[');
const EL = 46, FUNDO = 1/Math.sin(EL*Math.PI/180);       /* as letras são esticadas no chão para ficarem com a proporção certa vistas daqui */
/* H = a história que divide o mesmo mapa com as letras; sem ela, só o letreiro */
const letreiro = (H) => `
  ${H ? 'uniform float uF[32]; uniform vec4 uH;' : ''}
  ${H ? troca(H) : ''}
  float letra(vec2 q, int k){ vec2 px = vec2(60.+q.x*100., 264.+q.y*100./${FUNDO.toFixed(4)}), uv = px/uTexQ.xy, c = clamp(uv,.002,.998);
    float s = textureLod(uTex,c,0.)[k]; return ((s-.5)*2.*uTexQ.z + length((uv-c)*uTexQ.xy))/100.; }
  float ergue(float d, float y, float h){ vec2 w = vec2(d, abs(y-h*.5)-h*.5); return min(max(w.x,w.y),0.)+length(max(w,0.)); }
  vec2 linha(vec2 r, vec3 p, vec2 o, int k, float id){ float b = max(p.y-uE[6], abs(p.z-o.y+${(.52*FUNDO).toFixed(4)})-${(1.05*FUNDO).toFixed(4)});
    return une(r, b>.3 ? vec2(b, 0.) : vec2(ergue(letra(p.xz-o,k), p.y, uE[6]), id)); }
  ${H ? 'vec3 la(vec3 p){ vec3 d = (p-vec3(uH.x,0.,uH.y))/uH.z; float c = cos(uH.w), s = sin(uH.w); return vec3(c*d.x+s*d.z, d.y, c*d.z-s*d.x); }' : ''}
  vec2 mapa(vec3 p){
    vec2 r = linha(vec2(1e3,0.), p, vec2(uE[0],uE[1]), 0, 12.); r = linha(r, p, vec2(uE[2],uE[3]), 1, 13.);
    if(!gLamp) r = une(r, vec2(caixa(p-vec3(uE[4],uE[8]+uE[7]*.5,uE[5]), vec3(.45,uE[7]*.5,${(1.024*FUNDO).toFixed(4)})), 22.));
    r.x *= .92; ${H ? `if(uH.z<=0.) return r;
    vec3 q = la(p); float b = caixa(q-vec3(-1.9,1.3,-1.2), vec3(6.3,1.32,4.7)); vec2 h = b>.5 ? vec2(b, 0.) : mapaH(q); h.x *= uH.z; return une(r, h);` : 'return r;'} }
  ${H ? `float ganho(vec3 p){ return uH.z<=0. ? 1. : ganhoH(la(p)); }
  float marca(vec3 p){ return uH.z<=0. ? 0. : marcaH(la(p)); }` : 'float marca(vec3 p){ return 0.; }'}`;
const capa = {
  nome: 'capa', historia: vaga, lar: [0, 0], pronto: [0, 1, 0], op: { topo: 2.6, az: 0, el: EL, macio: 11, amb: .28, passo: 4 },
  /* E0,E1 = começo de "#pragma"; E2,E3 = começo de "bench"; E4,E5 = centro do cursor; E6 = altura das letras; E7 = altura do cursor; E8 = quanto o cursor está fora do chão
     uH = onde a cena do artigo está pousada: x, z, tamanho, giro */
  glsl: letreiro(vaga),
  /* o letreiro ocupa o retângulo da marca e a cena ocupa o retângulo dela; quem manda no lugar é a página */
  letras(q, marca) {
    const e = q.e, dois = marca[2] < 620, larg = dois ? 8.42 : 15.97, x0 = dois ? -4.2 : -8.3; e[0] = x0; e[1] = 0; e[2] = dois ? x0 : .55; e[3] = dois ? 2.45*FUNDO : 0; this.lar = [e[2]+6.67, e[3]-.55*FUNDO];
    const esc = marca[2]/larg, cx = marca[0]-x0*esc, cy = marca[1]+2.33*esc; q.op.enquadra = () => ({ px: 1, esc, cx, cy }); return { esc, cx, cy };
  },
  arruma(q, marca, cena) {
    const r = Math.PI/180, se = Math.sin(EL*r), ce = Math.cos(EL*r), H = this.historia, { esc, cx, cy } = this.letras(q, marca);
    const f = { e: q.f, op: { ...H.op }, cssW: q.cssW }, v = cabe(H.op.az, EL, H.retrato(f), cena), ca = Math.cos(H.op.az*r), sa = Math.sin(H.op.az*r); this.h = v.esc/esc;
    q.hist.set([(v.cx-cx)/esc, (v.cy-cy)/(esc*se), this.h, H.op.az*r]);
    /* o trabalho entregue, visto da bancada: é a lâmpada da noite */
    this.pronto = [q.hist[0]+this.h*(ca*3.6-sa*2.7), 1.9*this.h, q.hist[1]+this.h*(sa*3.6+ca*2.7)];
    this.onde = (x, y, z) => [v.cx+v.esc*(x*ca-z*sa), v.cy+v.esc*(x*se*sa-y*ce+z*se*ca)];
  }
};

/* ------------------------------------------------------------ 612 partidas recusadas: uma moldura para cada uma, na ordem em que aconteceram, diante do mesmo muro e da mesma vaga. Um bloco por dia, de 14 a 22 de dezembro */
const HORARIO = [[14,15,1],[14,17,20],[14,18,13],[14,19,29],[14,20,30],[14,21,80],[14,22,64],[14,23,29],[15,0,9],[15,7,4],[18,7,21],[19,9,1],[21,7,13],[21,8,6],[21,14,3],[22,7,8],[22,8,58],[22,9,53],[22,11,15],[22,12,89],[22,13,66]].map(([dia, h, n]) => ({ dia, h, n }));
let conta = 0; for (const r of HORARIO) { r.de = conta; conta += r.n; }
const BLOCOS = [...new Set(HORARIO.map((r) => r.dia))].map((dia) => { const h = HORARIO.filter((r) => r.dia === dia); return { dia, de: h[0].de, n: h.reduce((a, r) => a+r.n, 0) }; });
const FX = 1.5, FZ = 1.34;                               /* de uma fileira à outra, e de uma moldura à vizinha */
const recusas = {
  nome: 'recusas', dados: new Float32Array(24), op: { topo: 2.65, az: -112, el: 30, macio: 20, luz: sol(356, 14), liso: 1.3, claro: 1.4 }, luar: { luar: (w) => w >= 760 ? .8 : .34, poca: (w, h) => w >= 760 ? [w*.57, h*.6, w*.35, h*.29] : [w*.5, h*.66, w*.62, h*.4] },
  /* E0 = quantas já caíram; E1 = molduras por fileira; E2,E3 = a hora escolhida, da primeira à última recusa dela */
  glsl: `
  uniform vec4 uN[6];   /* por dia: distância do muro, quantas, o número da primeira e quantas fileiras */
  float muro(vec3 p){ float d = caixa(p-vec3(.3,1.3,0.), vec3(.3,1.3,120.)); return max(d, -ret(vec2(p.z,p.y-1.), vec2(.58,1.03))); }
  vec2 mapa(vec3 p){
    vec2 r = vec2(muro(p), 1.); float W = uE[1];
    for(int k=ZERO;k<6;k++){ vec4 d = uN[k]; float X = -p.x-d.x, L = (d.w-1.)*${FX/2}, larg = min(d.y,W)*${FZ/2};
      float b = caixa(vec3(X-L, p.y-.95, p.z+W*${FZ/2}-larg), vec3(L+.24,.95,larg-.17)); if(b>=r.x) continue; if(b>.4){ r = vec2(b+.02,0.); continue; }
      float a = X/${FX}, c = p.z/${FZ}+W*.5-.5; vec2 g = vec2(floor(a+.5),floor(c+.5)), v = vec2(a>g.x?1.:-1., c>g.y?1.:-1.);
      for(int j=ZERO;j<4;j++){ vec2 q = g+vec2(j&1,j>>1)*v; if(q.x<0.||q.y<0.||q.x>=d.w||q.y>=W) continue; float i = q.x*W+q.y; if(i>=d.y) continue; float n = d.z+i, s = clamp((uE[0]-n)*.1,0.,1.); if(s<=0.) continue;
        r = une(r, vec2(peca(vec3(X-q.x*${FX}, p.y+(1.-s)*1.95, p.z-(q.y+.5-W*.5)*${FZ}), ${B}, .17, 0.), n>=uE[2]&&n<uE[3] ? 19. : 2.+mod(q.x,2.)+2.*mod(q.y,2.))); } }
    return r; }
  float marca(vec3 p){ return 0.; }`,
  /* quantas cabem por fileira depende da tela. O nome do dia tem tamanho fixo em pixels, então o vão entre os dias é contado em pixels: sem isso, na tela pequena o nome corta as molduras do dia de cima */
  forma(q) {
    const w = q.cssW, chave = [w, q.cssH, q.sob, q.margem].join(); if (chave === this.chave) return; this.chave = chave;
    const larga = w >= 760, W = this.W = w >= 1000 ? 34 : w >= 440 ? 30 : 23; let vao = larga ? 4.4 : 8, x0 = larga ? 3.4 : 9;
    for (let volta = 0; volta < 9; volta++) {
      let x = x0; BLOCOS.forEach((b, k) => { b.x = x; b.f = Math.ceil(b.n/W); this.dados.set([x, b.n, b.de, b.f], k*4); x += (b.f-1)*FX+vao; }); this.fundo = x-vao;
      const px = this.lente(q, w, q.cssH).esc, novo = larga ? Math.max(4.4, 23/(.4636*px)) : Math.min(13, (31/px+1.65)/.616), antes = larga ? Math.max(3.4, 34/(.4636*px)) : novo+1; if (Math.abs(novo-vao) < .02 && Math.abs(antes-x0) < .02) break; vao = novo; x0 = antes;
    }
    for (const r of this.rotulos) { const b = BLOCOS.find((c) => c.dia === r.dia); if (b) { r.em[0] = -b.x+(larga ? 0 : .24); r.em[1] = larga ? 0 : 1.9; r.em[2] = -W*FZ/2-(larga ? .5 : -.17); } }
  },
  /* o passo entre as molduras é um número inteiro de pontos: sem isso umas ficam mais grossas que as outras */
  lente(q, w, h) {
    const l = this.W*FZ/2, larga = w >= 760, m = q.margem || 24, sob = q.sob || 190, pts = bloco([-this.fundo-.3,.6], [0,1.9], [-l,l]), y = larga ? .5 : 0, r = w >= 1000 ? [w*.17, h*.25, w*.775, h*.7] : larga ? [w*.16, h*.4, w*.78, h*.55] : [m, sob+64, w-2*m, h-sob-88];
    const p = FZ*Math.abs(Math.sin(q.op.az*Math.PI/180))*cabe(q.op.az, q.op.el, pts, r).esc/q.p, k = Math.max(1, Math.floor(p))/p, v = cabe(q.op.az, q.op.el, pts, [r[0]+r[2]*(1-k)/2, r[1]+r[3]*(1-k)*y, r[2]*k, r[3]*k], .5, y); v.cx = Math.round(v.cx/q.p)*q.p; return v;
  },
  onde(n) { const b = BLOCOS.find((c) => n < c.de+c.n), i = n-b.de; return [-b.x-Math.floor(i/this.W)*FX, 1.9, (i%this.W+.5-this.W/2)*FZ]; },
  em(s, q) {
    const larga = q.cssW >= 760; q.op.az = larga ? -112 : -90; q.op.el = larga ? 30 : 38; q.op.luz = sol(356, 14); this.forma(q);
    q.e[0] = vai(0, 624, suave(mede(s,.05,.95))); q.e[1] = this.W; const n = Math.min(612, Math.round(q.e[0]));
    q.op.enquadra = (w, h) => this.lente(q, w, h);
    return { visor: String(n), nota: 'partidas recusadas de 14 a 22 de dezembro, 555 delas em dois dias' };
  },
  /* a moldura debaixo do ponteiro responde pela hora inteira em que ela caiu */
  acha(q, px, py, folga = 0) {
    const [x, z] = q.mundo(px, py, .95), W = this.W; let melhor = null;
    for (const b of BLOCOS) { const f = prende(Math.round((-x-b.x)/FX), 0, b.f-1), c = prende(Math.round(z/FZ+W/2-.5), 0, Math.min(W, b.n-f*W)-1), dx = Math.abs(-x-b.x-f*FX), dz = Math.abs(z-(c+.5-W/2)*FZ), d = Math.hypot(dx, dz); if (d < .95+folga && (!melhor || d < melhor.d)) melhor = { d, n: b.de+f*W+c }; }
    if (!melhor) return null; const r = HORARIO.find((v) => melhor.n < v.de+v.n);
    return { i: r.de, de: r.de, ate: r.de+r.n, em: this.onde(r.de+Math.floor(r.n/2)), txt: `${r.dia} de dezembro, entre ${r.h}h e ${r.h+1}h: <b>${r.n} ${r.n > 1 ? 'recusas' : 'recusa'}</b>` };
  },
  rotulos: [
    ...BLOCOS.map((b) => ({ dia: b.dia, em: [0,0,0], lado: 'fim', so: 'larga', txt: `dia ${b.dia}${b.dia === 22 ? ', até as 14h' : ''}: <b>${b.n}</b>` })),
    ...BLOCOS.map((b) => ({ dia: b.dia, em: [0,0,0], lado: 'cabeca', so: 'estreita', txt: `dia ${b.dia}${b.dia === 22 ? ', até as 14h' : ''}: <b>${b.n}</b>` })),
    { em: [.3,2.6,0], h: 40, txt: 'a mesma vaga, uma só' }
  ]
};

/* ------------------------------------------------------------ caso 2: oito pacotes, 28 avisos espetados neles, e a altura mínima */
const PAC = [['zod',1],['source-map-js',1],['smol-toml',1],['sharp',1],['astro',3],['vite',6],['devalue',7],['undici',8]], HOJE = ['css-what','css-select','svgo','astro'], PX = 1.62;
const pacotes = {
  nome: 'pacotes', op: { topo: 2.6, az: -34, el: 33 }, luar: { poca: (w, h) => w >= 1000 ? [w*.71, h*.52, w*.2, h*.2] : [w*.48, h*.46, w*.46, h*.24] },
  /* E0..E7 = avisos de cada pacote; E8..E15 = altura de cada pacote fora do chão; E16 = a régua da altura mínima; E17 = altura do Node do servidor; E18 = altura do Node do blog; E19 = quem puxa quem */
  glsl: `
  float alfinete(vec3 p, float h){ return min(length(vec2(length(p.xz), max(abs(p.y-h*.5)-h*.5,0.)))-.028, length(p-vec3(0.,h,0.))-.14); }
  vec2 mapa(vec3 p){
    vec2 r = vec2(1.6,0.); float i0 = clamp(floor(p.x/${PX}+4.), 0., 7.);
    for(int k=ZERO-1;k<=1;k++){ float i = i0+float(k); if(i<0.||i>7.) continue; int n = int(i); if(uE[8+n]<-1.1) continue; vec3 a = p-vec3((i-3.5)*${PX},uE[8+n],0.);
      r = une(r, vec2(caixa(a-vec3(0.,.4,0.), vec3(.6,.4,.6)), 1.+i));
      if(uE[19]>0. && i>=2. && i<5.) r = une(r, vec2(caixa(a-vec3(${PX/2},.4,0.), vec3(.24*uE[19],.055,.055)), 9.));
      float m = uE[n]; if(m<=0.) continue; float b = caixa(a-vec3(0.,1.7,0.), vec3(.56,.95,.56)); if(b>.35){ r = une(r, vec2(b+.05, 0.)); continue; }
      for(int j=ZERO;j<8;j++){ float f = clamp(m-float(j),0.,1.); if(f<=0.) break; float jj = float(j); vec2 g = uE[19]>0. || i<4. ? vec2(0.) : vec2(mod(jj,3.)-1., i<5. ? 0. : floor(jj/3.)-1.)*.4; float h = .86;
        r = une(r, vec2(alfinete(a-vec3(g.x,.8+(1.-f)*(1.-f)*1.3,g.y), h), 10.+mod(jj,3.)+3.*mod(floor(jj/3.),2.))); } }
    if(uE[16]>0.){ vec3 a = p+vec3(0.,(1.-uE[16])*2.5,0.); r = une(r, vec2(caixa(a-vec3(0.,1.12,0.), vec3(.1,1.12,.1)), 16.)); r = une(r, vec2(caixa(a-vec3(0.,2.,0.), vec3(2.1,.07,.13)), 17.)); }
    if(uE[17]>0.) r = une(r, vec2(peca((p-vec3(-1.15,0.,0.)).zyx, vec3(.24,uE[17]*.5,.5), .17, 0.), 18.));
    if(uE[18]>0.) r = une(r, vec2(caixa(p-vec3(1.15,uE[18]*.5,0.), vec3(.5,uE[18]*.5,.24)), 20.));
    return r; }
  float marca(vec3 p){ return 0.; }`,
  retrato(q) { this.em(1.99, q); return bloco([-6.4,6.4], [0,1.9], [-.7,.7]); },
  dura: [1.3, 2.2, 1.4, 2.4, .4, 2.2],
  em(s, q) {
    const e = q.e, i = Math.min(5, Math.floor(s)), u = s-i; let visor = '0', nota = 'avisos à vista', n = 0; e.fill(0, 0, 20);
    if (i === 0) for (let k = 0; k < 8; k++) e[8+k] = vai(-1, 0, suave(mede(u, .05+k*.07, .4+k*.07)));
    if (i === 1) for (let k = 0; k < 8; k++) { e[k] = PAC[k][1]*mede(u, .04+k*.05, .4+k*.07); n += Math.round(e[k]); }
    if (i === 2) for (let k = 0; k < 8; k++) { e[k] = PAC[k][1]*(1-suave(mede(u, .1+(7-k)*.05, .4+(7-k)*.05))); n += Math.round(e[k]); }
    if (i === 1 || i === 2) { visor = String(n); nota = n === 1 ? 'aviso em aberto' : 'avisos em aberto'; }
    if (i === 3 || i === 4) {   /* a altura mínima: o Node do servidor não alcança; o do blog alcança */
      const v = i > 3 ? 1 : u; for (let k = 0; k < 8; k++) e[8+k] = -1.2*suave(mede(v,0,.16)); e[16] = suave(mede(v,.12,.3)); e[17] = 1.56*suave(mede(v,.3,.46)); e[18] = 1.93*suave(mede(v,.66,.9));
      visor = v < .66 ? '22.23.0' : '22.24.0'; nota = v < .66 ? 'o Node do servidor: faltou pouco' : 'o Node do blog: passou';
    }
    if (i === 5) { const v = mede(u,.4,.9); for (let k = 0; k < 8; k++) { const m = k >= 2 && k < 6; e[8+k] = m ? vai(-1, 0, suave(mede(u,.12,.35))) : -1.2; e[k] = m ? prende(v*4-(k-2)) : 0; } e[16] = 1-suave(mede(u,0,.12)); if (e[16] > 0) { e[17] = 1.56*e[16]; e[18] = 1.93*e[16]; }
      e[19] = Math.max(.001, suave(mede(u,.3,.45))); visor = String(Math.min(4, Math.round(v*4))); nota = 'pacotes com aviso, 13 dias depois'; }
    q.op.luz = sol(i < 5 ? 343 : 356, i < 5 ? 15.6 : 14.7);
    const { az, el } = q.op, todos = bloco([-6.3,6.3], [0,2], [-.6,.6]), regua = bloco([-2.1,2.1], [0,2.3], [-.5,.5]), quatro = bloco([-3.1,3.1], [0,2], [-.6,.6]), k = i === 3 ? suave(mede(u,.05,.3)) : i === 4 ? 1 : i === 5 ? 1-suave(mede(u,0,.25)) : 0;
    q.op.enquadra = (w, h) => { const g = w >= 1000, r = g ? [w*.468, h*.34, w*.475, h*.44] : [w*.06, h*.3, w*.84, h*.5], r2 = g ? [w*.5, h*.36, w*.4, h*.4] : [w*.1, h*.32, w*.8, h*.46]; return entre(cabe(az, el, i < 5 ? todos : quatro, i < 5 ? r : r2), cabe(az, el, regua, r2), k); };
    return { visor, nota };
  },
  rotulos: [
    { em: [-3.5*PX-.6,0,.66], de: .4, ate: 1.25, lado: 'pe', txt: 'cada caixa é um pacote' },
    ...PAC.map(([n, k], i) => ({ em: [(i-3.5)*PX-.6,0,.66], de: 1.3+i*.05, ate: 2, lado: 'pe', txt: `${n} <b>${k}</b>` })),
    ...PAC.map(([n], i) => ({ em: [(i-3.5)*PX-.6,0,.66], de: 2.9, ate: 3, lado: 'pe', txt: `${n} <b>0</b>` })),
    { em: [0,2.24,0], de: 3.3, ate: 5, h: 48, txt: 'mínimo do Astro: <b>22.23.4</b>' },
    { em: [-1.65,0,.24], de: 3.46, ate: 5, lado: 'pe', txt: 'servidor: <b>22.23.0</b>' },
    { em: [.65,0,.24], de: 3.88, ate: 5, lado: 'pe', txt: 'blog: <b>22.24.0</b>' },
    ...HOJE.map((n, i) => ({ em: [(i-1.5)*PX-.6,0,.66], de: 5.4+i*.1, ate: 9, lado: 'pe', txt: n }))
  ]
};

/* ------------------------------------------------------------ o relógio de sol: a sombra da peça pronta anda das 10:19:15 às 16:37:27 de 9 de dezembro e mede a espera */
const PRONTO = seg(10,19,15), FECHADO = seg(16,37,27), HORAS = [PRONTO/3600, 11, 12, 13, 14, 15, 16, FECHADO/3600];
const ponta = (h, az) => { let l = sol(343, h); if (az !== undefined) l = gira(l, az); return [-1.9*l[0]/l[1], -1.9*l[2]/l[1]]; };   /* onde cai a sombra do alto da peça */
const sombra = {
  nome: 'sombra', op: { topo: 2, az: -24, el: 36, macio: 26, solto: 1 }, luar: { luar: .95, brilho: [.03, .72, 90], poca: (w, h) => w >= 1000 ? [w*.69, h*.57, w*.27, h*.36] : [w*.5, h*.55, w*.5, h*.36] },
  /* E0..E7 = onde a ponta da sombra passa em cada hora; E8,E9 = onde ela está agora; E0,E10 = onde ela estava na primeira hora */
  glsl: `
  vec2 mapa(vec3 p){ return vec2(peca(p, ${B}, .17, 1.), 20.); }
  float ganho(vec3 p){ return step(p.z, .97); }   /* à noite a luz acaba na régua */
  float rastro(vec2 p, vec2 v){ vec2 b = vec2(.24,.5), u = normalize(v), q = abs(p-v*.5)-b-abs(v)*.5; return max(max(q.x,q.y), abs(p.x*u.y-p.y*u.x)-b.x*abs(u.y)-b.y*abs(u.x)); }
  bool beira(vec2 p, vec2 v){ float d = rastro(p,v); return abs(d)<max(abs(rastro(p+aoLado(),v)-d), abs(rastro(p+acima(),v)-d)); }   /* contorno de dois pontos */
  float marca(vec3 p){ float z = p.z-1.02, x = p.x;
    if(beira(p.xz, vec2(uE[0],uE[10]))) return 1.;   /* o contorno é a sombra da primeira hora */
    if(max(abs(x-uE[0]),abs(p.z-uE[10]))<.045 || max(abs(x-uE[8]),abs(p.z-uE[9]))<.06) return 1.;   /* a ponta de cada sombra */
    if(abs(x-uE[0])<fio(vec2(1.,0.),2.) && p.z>uE[10] && z<0. && fract(p.z/.16)<.5) return 1.;
    if(x>uE[0] && x<uE[7] && abs(z)<fio(vec2(0.,1.),2.)) return 1.;
    if(x>uE[0] && x<uE[8] && abs(z)<.05) return 1.;
    for(int i=0;i<8;i++){ if(abs(x-uE[i])<fio(vec2(1.,0.),2.) && z>0. && z<((i==0||i==7) ? .62 : .2)) return 1.; }
    if(abs(x-uE[8])<fio(vec2(1.,0.),2.) && p.z>uE[9] && z<0. && fract(p.z/.16)<.5) return 1.;
    return 0.; }`,
  em(s, q) {
    const t = vai(PRONTO, FECHADO, mede(s,.3,.86)), p = ponta(t/3600); HORAS.forEach((h, i) => { q.e[i] = ponta(h)[0]; }); q.e[8] = p[0]; q.e[9] = p[1]; q.e[10] = ponta(HORAS[0])[1]; q.op.luz = sol(343, t/3600);
    q.op.enquadra = (w, h) => w >= 1000 ? { esc: Math.min(w*.103, h*.205), cx: .535, cy: .655 } : w >= 760 ? { esc: Math.min(w*.142, h*.23), cx: .33, cy: .62 } : { esc: Math.min(w*.163, h*.23), cx: .262, cy: .62 };
    const d = Math.floor((t-PRONTO)/60+.001); return { visor: `${Math.floor(d/60)} h ${String(d%60).padStart(2, '0')} min`, nota: s < .855 ? `das 10:19:15 às ${relogio(t)}` : '16:37:27 menos 10:19:15' };
  },
  /* que hora da régua está debaixo do ponteiro */
  acha(q, px, py) {
    const [x, z] = q.mundo(px, py, 0); if (z < .1 || z > 2.6 || x < q.e[0]-.15 || x > q.e[7]+.15) return null;
    let a = PRONTO, b = FECHADO; for (let i = 0; i < 24; i++) { const m = (a+b)/2; if (ponta(m/3600)[0] < x) a = m; else b = m; } return .3+.56*(a-PRONTO)/(FECHADO-PRONTO);
  },
  rotulos: [
    { em: [ponta(HORAS[0])[0]-.3,0,ponta(HORAS[0])[1]+.62], lado: 'pd papel', so: 'larga', txt: 'sombra das 10h19' },
    { em: [ponta(HORAS[7])[0]*.62,0,ponta(HORAS[7])[1]*.62], de: .86, ate: 9, lado: 'dentro', so: 'larga', txt: 'sombra das 16h37' },
    { em: [ponta(HORAS[0])[0],0,1.64], lado: 'pe', txt: '<b>10:19:15</b><br>o resultado chega<br>e não acorda ninguém' },
    ...[11,12,13,14,15,16].map((h) => ({ em: [ponta(h)[0],0,1.22], lado: 'meio', txt: h+'h', so: h === 12 || h === 14 ? '' : 'larga' })),
    { em: [ponta(HORAS[7])[0],0,1.64], de: .86, ate: 9, lado: 'pd', txt: '<b>16:37:27</b><br>alguém fecha<br>a tarefa' }
  ]
};

/* ------------------------------------------------------------ a legenda: o que quer dizer cada peça, todas no mesmo chão e na mesma luz das 15h de 9 de dezembro; a última mostra também a sombra das 9h */
const AZL = -40, ELL = 32;
const legenda = {
  nome: 'legenda', op: { topo: 2.1, az: AZL, el: ELL, macio: 20, luz: sol(343, 15) }, luar: { luar: .85, poca: (w, h) => w >= 1000 ? [w*.5, h*.62, w*.62, h*.22] : [w*.5, h*.5, w*.6, h*.7] },
  /* E0..E3 = x e E4..E7 = z de cada peça; E8..E11 = 0 não tem, 1 moldura, 2 cheia, 3 cheia com a sombra das 9h em contorno, 4 tracejada; E12,E13 = para onde vai a sombra das 9h */
  glsl: `vec2 mapa(vec3 p){ vec2 r = vec2(1e3,0.); for(int i=ZERO;i<4;i++){ float k = uE[8+i]; bool espera = k>3.5; if(k<.5 || espera && gSol) continue; r = une(r, vec2(peca(p-vec3(uE[i],0.,uE[4+i]), ${B}, .17, k>1.5 && !espera ? 1. : 0.), espera ? 28. : k>1.5 ? 20. : 3.)); } return r; }
  float rastro(vec2 p, vec2 v){ vec2 b = vec2(.24,.5), u = normalize(v), q = abs(p-v*.5)-b-abs(v)*.5; return max(max(q.x,q.y), abs(p.x*u.y-p.y*u.x)-b.x*abs(u.y)-b.y*abs(u.x)); }
  bool beira(vec2 p, vec2 v){ float d = rastro(p,v); return abs(d)<max(abs(rastro(p+aoLado(),v)-d), abs(rastro(p+acima(),v)-d)); }   /* contorno de dois pontos */
  float marca(vec3 p){ for(int i=0;i<4;i++){ if(abs(uE[8+i]-3.)>.5) continue; if(beira(p.xz-vec2(uE[i],uE[4+i]), vec2(uE[12],uE[13]))) return 1.; } return 0.; }`,
  /* cada peça fica de pé no vão que a página reservou: [x do meio, y do chão, altura do vão, tipo] */
  arruma(q, vaos) {
    const esc = Math.min(...vaos.map((v) => v[2]))*.385; q.op.enquadra = () => ({ px: 1, esc, cx: vaos[0][0], cy: vaos[0][1] }); q.v = null; q.e.fill(0);
    vaos.forEach(([x, y, , tipo], i) => { const [X, Z] = q.mundo(x, y, 0); q.e[i] = X; q.e[4+i] = Z; q.e[8+i] = tipo; });
    q.e.set(ponta(9, AZL), 12);
  },
  /* o nome da hora fica dentro da ponta de cada sombra */
  horas(q) { const i = [0, 1, 2, 3].find((k) => q.e[8+k] === 3); return i === undefined ? [] : [9, 15].map((h) => { const [x, z] = ponta(h, AZL); return { em: [q.e[i]+x, 0, q.e[4+i]+z], lado: 'dentro', txt: h+'h' }; }); }
};

/* ------------------------------------------------------------ contato: uma peça torta diante da moldura. Quando alguém vai avisar do erro, ela endireita e entra no lugar */
const encaixe = {
  nome: 'encaixe', op: { topo: 2.1, az: -57, el: 27, macio: 16 }, luar: { poca: (w, h) => w >= 1000 ? [w*.73, h*.63, w*.215, h*.27] : [w*.52, h*.64, w*.44, h*.26] },
  /* E0 = inclinação; E1 = altura do meio; E2 = quanto está para fora; E3 = desvio para o lado */
  glsl: `
  vec2 mapa(vec3 p){ vec2 r = vec2(peca(p, ${B}, .17, 0.), 3.); vec3 q = p-vec3(-uE[2],uE[1],uE[3]); float c = cos(uE[0]), s = sin(uE[0]); q.yz = mat2(c,-s,s,c)*q.yz;
    return une(r, vec2(caixa(q, vec3(.2,.765,.315)), 20.)); }
  float marca(vec3 p){ return 0.; }`,
  em(t, q) { const a = suave(mede(t,0,.55)), b = suave(mede(t,.45,1)); q.e[0] = .24*(1-a); q.e[1] = vai(.82, .95, a); q.e[2] = .52*(1-b); q.e[3] = .1*(1-a);
    const { az, el } = q.op, pts = [...bloco([-.24,.24], [0,1.9], [-.5,.5]), [-.72,0,.55], [-.72,0,-.4], [1.5,0,-.9]]; q.op.enquadra = (w, h) => cabe(az, el, pts, w >= 1000 ? [w*.55, h*.17, w*.38, h*.66] : [w*.14, h*.07, w*.72, h*.84], .5, .5); }
};
window.Cenas = { capa, letreiro, EL, vaga, recusas, pacotes, sombra, legenda, encaixe, util: { prende, mede, suave, vai, seg, relogio, bloco, cabe, VOLTA } };
})();
