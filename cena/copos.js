/* copos.js: a jarra e os copos do artigo "A semana acabou e nenhuma janela de 5 horas encheu".
   Vidro deixa a luz passar, e o motor comum só conhece peça maciça. Aqui cada copo é achado por conta direta, e do outro lado do líquido
   a luz chega verde ao tampo: quanto mais cheio o copo, mais comprido o rastro. Os níveis vêm de semana.js, que sai do registro por script. */
(() => {
'use strict';
const { sol } = window.Bancada, { prende, mede, suave, vai, bloco, cabe } = window.Cenas.util, S = window.Semana, r = Math.PI/180;
const R0 = .4, R1 = .5, HC = 1.34, FU = .1;              /* copo: raio do pé, raio da boca, altura e fundo grosso */
const HJ = 2.86, FJ = .1, YJ = 2.42;                     /* jarra: altura, fundo e a linha de cheia */
const DIA = Bancada.diaDoAno(2026, S.cem[1], S.cem[0]), HORA = S.cem[2]+S.cem[3]/60;   /* o dia e a hora em que o medidor da semana apareceu em 100% */

/* E0 = quantos copos; E1..E3 = meio da jarra; E4,E5 = inclinação e giro dela; E6 = quanto ela tem; E7 = o tamanho dela, 0 para tirar da mesa; E8..E11 = lugar e raio da gota; E12 = a jarra está no ar e a sombra dela cai longe
   E14 = a luz entra por uma janela; E15,E16 e E17,E18 = de onde até onde ela vai na parede; E19 = onde está a parede; E20,E21 = vidros; E22,E23 = grossura do caixilho; E24,E25 = queda da luz
   E26..E30 = prateleiras: quantas, a primeira, o passo, o começo e o fim; E13,E31 = onde fica a primeira hora marcada nelas e de quanto em quanto; sem prateleira, E13 = até onde a luz se recolhe em volta da jarra
   E17 (só na capa) = qual copo é a lâmpada da noite, contando de 1
   E27,E28 (sem prateleira) = a altura da página em que a luz some e a em que ela já está inteira, para não passar por trás do menu
   N = por copo: x, z, nível de 0 a 1 e quanto ele já está na mesa (acima de 1, ele está na mão) */
/* sobre: na capa os copos pousam na bancada do letreiro. A luz do tampo já foi medida pela outra cena e chega na folha uG */
const passada = (sobre) => `#version 300 es
precision highp float; precision highp int;
uniform vec2 uTam, uCentro; uniform float uEsc;
uniform vec3 uAlvo, uR, uU, uC, uSol; uniform float uAmb; uniform vec4 uLamp; uniform vec3 uLuz; uniform vec4 uVeu[4]; uniform float uE[32]; uniform vec2 uLuar;
layout(location=0) out vec4 o;
${sobre ? 'uniform highp sampler2D uG; float gPerto = 1e9; int gVela = -1;' : ''}
layout(std140) uniform Lista { vec4 uN[36]; };
#define ZERO min(int(uTam.x),0)
const float R0 = ${R0}, R1 = ${R1}, HC = ${HC}, FU = ${FU}, KC = (R1-R0)/HC, HJ = ${HJ}, FJ = ${FJ}, YJ = ${YJ};
float veu(vec2 g){ float k = 1.; for(int i=0;i<4;i++){ if(uVeu[i].z<=0.) continue; k = min(k, smoothstep(0.,1.,length(max(abs(g-uVeu[i].xy)-uVeu[i].zw,0.))/uLuz.z)); } return k; }

/* raio contra o copo, um tronco de cone em pé: x = onde entra, y = onde sai, z = 1 se entrou pela boca */
vec3 cone(vec3 p, vec3 d, float baixo){
  float a0 = R0+KC*p.y, a1 = KC*d.y, A = max(dot(d.xz,d.xz)-a1*a1,1e-5), B = dot(p.xz,d.xz)-a0*a1, C = dot(p.xz,p.xz)-a0*a0, D = B*B-A*C;
  if(D<=0.) return vec3(1e9,-1e9,0.);
  D = sqrt(D); float t1 = (-B-D)/A, t2 = (-B+D)/A, a = (baixo-p.y)/d.y, b = (HC-p.y)/d.y, lo = min(a,b), hi = max(a,b);
  return vec3(max(t1,lo), min(t2,hi), lo>t1 ? 1. : 0.);
}
/* a jarra: corpo de revolução com bico, e a alça */
float perfil(float y){ return .80 + .13*smoothstep(0.,.9,y) - .33*smoothstep(1.05,2.25,y) + .10*smoothstep(2.3,2.86,y); }
float raio(vec3 p){ float b = smoothstep(2.12,2.86,p.y); return perfil(p.y)+b*b*.36*pow(max(p.x/max(length(p.xz),1e-3),0.),4.); }
float corpo(vec3 p){ return max((length(p.xz)-raio(p))*.78, abs(p.y-HJ*.5)-HJ*.5); }
bool boca(vec3 p, float w){ return p.y>HJ-w && length(p.xz)>raio(p)-w; }
float alca(vec3 p){ vec2 w = abs(p.xy-vec2(-.98,1.5))-vec2(.62,.78)+.42; float d = abs(length(max(w,0.))+min(max(w.x,w.y),0.)-.42); return max(length(vec2(d,p.z*.8))-.085, -corpo(p)); }
mat3 giro(){ float a = uE[4], b = uE[5], ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b); return mat3(cb,0.,-sb, 0.,1.,0., sb,0.,cb)*mat3(ca,sa,0., -sa,ca,0., 0.,0.,1.); }
vec3 naJarra(vec3 p){ return giro()*(p-vec3(uE[1],uE[2],uE[3]))/uE[7]+vec3(0.,HJ*.5,0.); }
float cheia(){ return uE[6]>.002 ? FJ+uE[6]*(YJ-FJ) : -1.; }   /* a linha do líquido, com a jarra em pé */
/* onde o raio entra no corpo, onde sai e onde bate na alça: um laço só, primeiro por fora, depois por dentro do vidro */
vec3 jarra(vec3 p, vec3 d, float tmax){
  float z = uE[7], R2 = 4.6*z*z; vec3 c = vec3(uE[1],uE[2],uE[3])-p; float k = dot(c,d), h2 = dot(c,c)-k*k, w = sqrt(max(R2-h2,0.)), t = max(0.,k-w), f = min(tmax,k+w); vec3 s = vec3(1e9,-1e9,1e9);
  if(z>0. && h2<R2 && t<f){ mat3 G = giro(); vec3 a = G*c*(-1./z)+vec3(0.,HJ*.5,0.), b = G*d/z; float fora = 1.;
    for(int i=ZERO;i<88;i++){ vec3 q = a+b*t; float dc = corpo(q)*fora, da = s.z<1e8 || fora<0. ? 1e3 : alca(q);
      if(dc<.0016){ if(fora<0.){ s.y = t; break; } s.x = t; fora = -1.; t += .03*z; }
      else { if(da<.0016) s.z = t; t += max(min(dc,da),.004)*z; if(fora>0. && t>f) break; } }
    if(s.x<1e8 && s.y<0.) s.y = t; }
  return s;
}
/* a luz que chega ao tampo: x = quanta passou, y = 1 se passou pelo líquido, z = a mesma luz sem o risco do vidro, que é o que se vê através de outro copo */
vec3 filtro(vec3 p, vec3 l){
  float T = 1., G = 0., Z = 1., lx = length(l.xz), pt = 1./uEsc; vec2 lh = l.xz/lx; int n = int(uE[0]);
  for(int i=ZERO;i<36;i++){ if(i>=n) break; vec4 c = uN[i]; vec2 e = p.xz-c.xy; float lado = abs(e.x*lh.y-e.y*lh.x);
    if(c.w>0. && lado<R1 && dot(e,lh)<R1){ float y0 = (c.w-1.)*(HC+.05); vec3 q = vec3(e.x, p.y-y0, e.y), h = cone(q, l, max(0.,-y0));
      if(h.x<h.y && h.y>0.${sobre ? ' && h.x<gPerto && i!=gVela' : ''}){ float y1 = q.y+l.y*max(h.x,0.), r = R0+KC*y1; vec2 topo = e+lh*(HC-q.y)*lx/l.y;
        bool dentro = dot(e,e)<R0*R0, pe = !dentro && y1<FU*.5, cheio = y1<FU+c.z*(HC-FU) && c.z>.004, parede = (r-lado)*abs(uC.y)<1.15*pt, aro = abs(length(topo)-R1)*mix(abs(uC.y),1.,smoothstep(.6,1.,abs(dot(normalize(topo),uR.xz))))<.75*pt;   /* no tampo caem a sombra curta do pé, as duas paredes e a boca */
        float risco = dentro ? 1. : ${sobre ? 'uLuar.x>0. && ' : ''}(parede || (aro && !cheio)) ? .04 : 1.;
        if(pe){ T *= .02; Z *= .02; } else if(cheio){ G = 1.; T *= risco; } else { Z *= .9; T *= .9*risco; } } } }
  return vec3(T, G, Z);
}
/* a jarra em pé também joga a luz dela no tampo */
vec3 filtroJarra(vec3 p, vec3 l){
  vec3 j = jarra(p,l,${sobre ? 'min(60.,gPerto)' : '60.'}), a = naJarra(p+l*j.x), b = naJarra(p+l*j.y); float c = (j.y-j.x)/uE[7]; float w = 1.1/(uEsc*uE[7]); bool bate = j.x<1e8, verde = bate && a.y<cheia() && a.y>FJ*.5;
  bool risco = c<2.5*sqrt(1.1/(uEsc*uE[7]*abs(uC.y))) || (!verde && (boca(a,w) || boca(b,w))) || (a.y<.06 && length(a.xz)>.72) || (b.y<.06 && length(b.xz)>.72);
  float cabo = j.z<1e8 ? .04 : 1.; ${sobre ? 'if(uLuar.x<=0.){ cabo = 1.; risco = a.y<.06 && length(a.xz)>.72; }' : ''} return vec3(cabo*(bate ? (risco ? .04 : verde ? 1. : .9) : 1.), verde ? 1. : 0., cabo*(bate ? .9 : 1.));
}
/* a janela da sala: o sol entra por ela e deixa no tampo um retângulo deitado, com a cruz do caixilho */
float janela(vec3 p, vec3 l){
  if(uE[14]<=0.) return 1.; if(uE[26]<=0. && uE[31]!=0. && p.x<uE[31]) return 0.;   /* no cartaz a luz nunca passa por trás do título, nem na chegada */
  float t = (uE[19]-p.x)/l.x; if(t<0.) return 0.; vec2 v = vec2(p.z+l.z*t, p.y+l.y*t), a = vec2(uE[15],uE[17]), b = vec2(uE[16],uE[18]), q = (v-a)/(b-a); if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) return 0.;
  vec2 n = vec2(uE[20],uE[21]), k = floor(q*n+.5), d = abs(q-k/n)*abs(b-a); return (k.x>.5 && k.x<n.x-.5 && d.x<uE[22]) || (k.y>.5 && k.y<n.y-.5 && d.y<uE[23]) ? 0. : 1.; }
void main(){
  vec2 g = vec2(gl_FragCoord.x, uTam.y-gl_FragCoord.y), q = (g-uCentro)/uEsc; q.y = -q.y;
  vec3 ro = uAlvo+uR*q.x+uU*q.y+uC*60., rd = -uC; float tf = -ro.y/rd.y; bool noite = uLuar.x>0.;
  vec3 p = ro+rd*tf, l = uLamp.w>0. ? normalize(uLamp.xyz-p) : uSol;
  ${sobre ? `vec4 B = texelFetch(uG, ivec2(gl_FragCoord.xy), 0); float Lb = B.r/.7; if(B.g*64.>21.5 && B.g*64.<22.5){ o = B; return; }   /* o cursor na mão passa por cima dos copos */
  gVela = int(uE[17])-1; if(uLamp.w>0.) gPerto = length(uLamp.xyz-p);` : ''}
  /* o tampo */
  vec3 F = filtro(p+vec3(0.,.002,0.), l); if(uE[7]>0. && uE[12]<.5 && (uE[26]<=0. || p.x<uE[29]-.2 || p.z<uE[27]-uE[28])){ vec3 K = filtroJarra(p+vec3(0.,.002,0.), l); F = vec3(F.x*K.x, max(F.y,K.y), F.z*K.z); } float J = janela(p, l), v = noite ? veu(g) : 1., cai = noite && uE[24]>0. ? mix(1.,uE[25],clamp((p.x-uE[19])/uE[24],0.,1.)) : 1., L, Lc, cor = 0., id = 0., f = 1., m = 0.;
  if(noite && uE[26]<=0. && uE[28]>0.) v *= smoothstep(uE[27],uE[28],g.y);
  if(uE[13]>0. && uE[26]<=0.){ vec3 c = vec3(uE[1],uE[2],uE[3])-uAlvo; v *= smoothstep(.9, uE[13], length((g-uCentro-uEsc*vec2(dot(c,uR),-dot(c,uU)))/(uEsc*uE[7]*vec2(1.3,1.55)))); }
  ${sobre ? `if(F.y>0. && (noite || (Lb>.5 && veu(g)>.12+.5*fract(sin(floor(g.y*.5)*12.9898)*43758.5453)))){   /* de dia o rastro acaba em fiapos antes de chegar a um texto */ cor = 1.; L = noite ? 1.5*Lb*F.x : mix(.1,1.35,F.x*smoothstep(.5,1.,Lb)); Lc = noite ? 1.5*Lb*F.z : L; }
  else if(noite){ L = Lb*F.x; Lc = Lb*F.z; } else { L = Lc = Lb; if(F.x<F.z*.3 || F.z<.1){ L = Lc = 1.35; m = 1.; } }` : `if(F.y>0. && J>0.){ cor = 1.; L = noite ? F.x*mix(1.,cai,.6) : mix(.1,1.35,F.x); Lc = noite ? F.z*mix(1.,cai,.3) : mix(.1,1.35,F.z); }
  else if(noite){ L = (uAmb+uLuar.y*J*F.x*cai)*v; Lc = (uAmb+uLuar.y*J*F.z*cai)*v; if(uLuar.y<.01 && F.x<F.z*.3 && F.z>.1){ L = Lc; m = 1.; } } else { L = mix(uAmb*.9,1.35,J*F.x); Lc = mix(uAmb*.9,1.35,J*F.z); if(F.x<F.z*.3 || F.z<.1){ L = Lc = 1.35; m = 1.; } }`}
  if(uE[26]>0. && p.x>uE[29] && p.x<uE[30]){ float k = clamp(floor((p.z-uE[27])/uE[28]+.5),0.,uE[26]-1.), z = (p.z-uE[27]-k*uE[28])*uEsc*uC.y; if(abs(z)<.75 || (uE[31]>0. && z<0. && z>-.075*uEsc && p.x>uE[13]-.1 && abs(fract((p.x-uE[13])/uE[31]+.5)-.5)*uE[31]*uEsc<.5)) m = 1.; }   /* a prateleira de cada dia, com as horas riscadas */
  float cc = cor;
  /* o copo mais perto */
  float perto = tf; int qual = -1; vec3 hq; int n = int(uE[0]);
  for(int i=ZERO;i<36;i++){ if(i>=n) break; vec4 c = uN[i]; if(c.w<=0. || abs(dot(ro.xz-c.xy,uR.xz))>R1) continue;
    float y0 = (c.w-1.)*(HC+.05); vec3 h = cone(vec3(ro.x-c.x,ro.y-y0,ro.z-c.y), rd, max(0.,-y0)); if(h.x<h.y && h.x<perto){ perto = h.x; qual = i; hq = h; } }
  ${sobre ? 'if(uLamp.w>0. && qual>=0) l = normalize(uLamp.xyz-vec3(uN[qual].x,.7,uN[qual].y));' : ''}
  float lado = dot(l.xz,uR.xz)>0. ? -1. : 1.;   /* para que lado da tela fica a sombra */
  if(qual>=0){
    vec4 c = uN[qual]; float y0 = (c.w-1.)*(HC+.05), yL = FU+c.z*(HC-FU); vec3 a = vec3(ro.x-c.x,ro.y-y0,ro.z-c.y), p1 = a+rd*hq.x; bool boca = hq.z>.5, tem = c.z>.004;
    float tL = (yL-a.y)/rd.y, r = R0+KC*p1.y, s = dot(p1.xz,uR.xz)/r, ss = s*lado, escuro = smoothstep(.1,1.,ss), P = uEsc; id = 30.+mod(float(qual),30.); cor = 0.; m = 0.;
    if(!boca && p1.y<FU){ f = 6.; L = 0.; }
    else if(!boca && p1.y<=yL && tem){ f = 5.; cor = 1.; L = noite ? mix(1.15,.5,escuro) : mix(1.3,.55,escuro); }
    else if(tL<hq.y){ f = boca ? 3. : 4.; if(tem){ cor = 1.; L = 1.35; } else { cor = cc; L = Lc; } }
    else { cor = cc; f = boca ? 1. : 2.; L = boca ? Lc : Lc*mix(1.,.55,escuro); if(!noite && cc<.5) L = min(1.35,mix(Lc,1.35,.5))*mix(1.,.72,escuro); }
    /* os gomos do copo americano: da base até três quartos da altura, com a ponta redonda */
    if(!boca && P>26.){ float ph = acos(clamp(s,-1.,1.)), N = 14., k = ph*N/6.28318-.5, alto = HC*(.70+.045*sqrt(max(0.,1.-pow(2.*(fract(k)-.5),2.)))), xk = cos((floor(k+.5)+.5)*6.28318/N);
      if((p1.y>FU && p1.y<alto && abs(s-xk)*r*uEsc<.5) || (abs(p1.y-alto)*uEsc*uU.y<.55 && abs(s)<.985)) m = 1.; }
    if(!boca && ss<-.52 && ss>-.66 && p1.y>FU+.06 && p1.y<HC-.1 && P>22.){ L = 1.4; cor = 0.; m = 0.; }   /* o brilho no vidro, do lado da luz */
    ${sobre ? 'if(qual==gVela && noite && cor>.5 && f>2.5 && f<5.5) L = 1.4*min(1.,uLamp.w);' : ''}   /* a janela mais cheia é a lâmpada da noite */
  }
  /* a jarra */
  if(uE[7]>0.){ vec3 j = jarra(ro, rd, perto); float t = min(j.x,j.z);
    if(t<perto){ perto = t; vec3 a = naJarra(ro+rd*t); bool cabo = j.z<j.x; mat3 G = giro(); m = 0.; vec2 e = vec2(.002,0.); vec3 nq;
      if(cabo){ nq = normalize(vec3(alca(a+e.xyy)-alca(a-e.xyy),alca(a+e.yxy)-alca(a-e.yxy),alca(a+e.yyx)-alca(a-e.yyx))); float nl = max(dot(nq,G*l),0.); id = 60.; f = 2.; cor = 0.; L = noite ? .12+.75*nl : .5+.8*nl; }
      else { nq = normalize(vec3(corpo(a+e.xyy)-corpo(a-e.xyy),corpo(a+e.yxy)-corpo(a-e.yxy),corpo(a+e.yyx)-corpo(a-e.yyx))); id = 61.; vec3 d = G*rd; float fim = (j.y-t)/uE[7]; vec3 b = a+d*fim; bool boca = a.y>HJ-.004, fundo = a.y<.004;
        float ss = dot(transpose(G)*nq,uR)*lado, escuro = smoothstep(-.1,1.,ss), yL = cheia(), tL = (yL-a.y)/d.y; cor = cc;
        f = boca ? 1. : fundo ? 6. : b.y>HJ-.02 ? 3. : b.y<FJ ? 4. : 2.; L = noite ? Lc*mix(1.,.5,escuro) : cc>.5 ? Lc : min(1.35,mix(Lc,1.35,.5))*mix(1.,.68,escuro);
        if(yL>0.){ if(!boca && a.y<FJ){ f = 6.; cor = 0.; L = 0.; } else if(!boca && a.y<=yL){ f = 5.; cor = 1.; L = noite ? mix(1.15,.5,escuro) : mix(1.3,.55,escuro); } else if(tL<fim){ f = boca ? 3. : 4.; cor = 1.; L = 1.35; } }
        vec2 hv = normalize((G*normalize(l-rd)).xz), np = normalize(nq.xz); float an = atan(hv.x*np.y-hv.y*np.x, dot(hv,np));   /* o brilho corre o corpo inteiro, em qualquer inclinação */
        if(!boca && !fundo && a.y>.34 && a.y<HJ-.5 && uEsc>14. && (abs(an+.42)<.075 || abs(an+.22)<.028)){ L = 1.4; cor = 0.; }
        float u = nq.z>0. ? nq.x : 9., h = (a.y-FJ)/(YJ-FJ)*10., k = floor(h+.5); if(!boca && !fundo && k>.5 && k<10.5 && uEsc*uE[7]>30. && abs(h-k)*(YJ-FJ)*.1*uEsc*uE[7]*uU.y<.5 && u>.06 && u<(mod(k,5.)<.5 ? .42 : .24)) m = 1.; }   /* a régua no vidro: um risco a cada dez por cento */
    } }
  /* a gota */
  if(uE[11]>0.){ vec3 c = vec3(uE[8],uE[9],uE[10]), a = (ro-c)*vec3(1.,.72,1.), d = rd*vec3(1.,.72,1.); float A = dot(d,d), B = dot(a,d), C = dot(a,a)-uE[11]*uE[11], D = B*B-A*C; if(D>0. && (-B-sqrt(D))/A<perto){ id = 62.; f = 2.; cor = 1.; L = 1.3; m = 0.; } }
  ${sobre ? 'if(id==0. && B.g>.004){ o = B; return; }' : ''}
  o = vec4(clamp(L*.7,0.,1.), id/64., (f+8.*m)/32., cor);
}`;

const base = { nome: 'copos', traco: passada(false), op: { topo: 3, az: 0, el: 34, passo: 4 } };
const novo = (q) => { q.n = q.n || new Float32Array(36*4); q.e.fill(0); q.n.fill(0); return q.e; };
const poe = (q, i, x, z, nivel, mesa = 1) => q.n.set([x, z, nivel, mesa], i*4);
const SEMANA = S.semana.map(([dia, abre, nivel, antes, depois], i) => ({ i, dia, abre, nivel: nivel/100, antes, depois }));

/* ------------------------------------------------------------ o cartaz: os 27 copos daquela semana, a jarra na última gota e a luz das 17h entrando pela janela */
const TOMBO = 1.94, BOCAL = [1.02, 1.43], BICO = 2.34;    /* quanto a jarra está virada, onde fica a ponta do bico nela e a que altura da mesa */
const cartaz = {
  ...base,
  /* a página diz onde estão o menu e o título; a mesa fica com o resto. Os copos vão em fileiras no sentido da luz, para cada rastro aparecer inteiro, na maior escala em que os 27 cabem */
  mesa(q, menu, titulo) {
    const w = q.cssW, h = q.cssH, larga = w >= 1000, se = Math.sin(this.op.el*r), ce = Math.cos(this.op.el*r), L = sol(DIA, HORA), sobe = L[2]/-L[0]*se;
    /* o contorno da jarra virada, em volta do último copo: é ela que diz onde ele fica */
    const c = Math.cos(TOMBO), n = Math.sin(TOMBO), borda = [[-.8,0],[.8,0],[-.93,.9],[.93,.9],[-.74,2.86],[BOCAL[0],2.86],[-1.69,1.05],[-1.69,1.95],[-1.4,2.3]].flatMap(([x, y]) => { const X = x-BOCAL[0], Y = y-2.86, u = X*c+Y*n, v = BICO-X*n+Y*c, f = x < -1 ? .1 : .85; return [[u, v*ce+f*se], [u, v*ce-f*se]]; });
    const je = Math.min(...borda.map((k) => k[0])), jd = Math.max(...borda.map((k) => k[0])), jt = Math.max(...borda.map((k) => k[1])), jb = Math.min(...borda.map((k) => k[1]));
    const tenta = (esc) => {
      const alto = (HC*ce+R1*se)*esc, pe = .34*esc, R = .6*esc, gx = (larga ? titulo.left : 9)-je*esc, gy = menu.bottom+(larga ? 4 : -10)+jt*esc, chao = larga ? h-.55*esc : titulo.top-14;
      const x0 = (larga ? titulo.left-.3*esc : 5)+R, x1 = w-R-(larga ? w*.03 : 4), m = Math.floor((x1-x0)/(1.71*esc)), dx = (x1-x0)/m, dv = .94*esc, vagas = [];
      if (!larga || gy+pe+8 < titulo.top) for (let v = -40; v < 40; v++) for (let u = 0; u <= m; u++) {   /* o último copo cabe inteiro acima do título */ if ((u+v)&1) continue; const x = x0+u*dx, y = chao-pe-v*dv-u*dx*sobe;
        if (y > chao-pe+.5 || y-alto < menu.bottom+(larga ? 22 : 2)) continue; if (larga && x-R < titulo.right+.35*esc && y+pe > titulo.top-.3*esc) continue;
        if (x-R*.9 < gx+jd*esc && y-alto < gy-jb*esc) continue; if (Math.abs(x-gx) < 1.12*esc && Math.abs(y-gy) < 1.62*esc) continue;
        vagas.push([x, y, u, v]); }
      return { vagas, esc, ultimo: [gx, gy] };
    };
    let A; for (let e = 110; e > 14; e -= .5) { A = tenta(e); if (A.vagas.length >= 26) break; }
    const { vagas, esc, ultimo } = A; vagas.sort((a, b) => a[3]-b[3] || a[2]-b[2]); while (vagas.length > 26) vagas.splice(larga ? vagas.length-1 : 0, 1); vagas.push(ultimo);
    let s = 5; const acaso = () => { s = s*16807 % 2147483647; return s/2147483647-.5; };   /* sempre o mesmo acaso: a mesa é uma só */
    this.copos = vagas.map(([x, y], i) => { const k = i < 26 ? 1 : 0; return [x/esc+acaso()*.16*k, y/esc/se+acaso()*.12*k, SEMANA[i].nivel]; }); this.esc = esc; this.larga = larga;
    /* a mancha de luz, medida na página: a beira de cima e a de baixo à esquerda, e onde ela começa */
    const alto = h-(h-titulo.top), linha = (x, y) => { const t = (this.parede-x/esc)/L[0]; return y/esc/se+L[2]*t; };
    this.parede = -4; this.luz = larga ? [linha(w, menu.bottom+8), linha(w, menu.bottom+8)+(h*.60)/esc/se, (titulo.right+.75*esc)/esc, w*1.2/esc] : [linha(0, h*.255), linha(0, alto-10), -3, w/esc+5.4];
    this.menu = !larga && linha(0, h*.255) < linha(w, menu.bottom+8) ? menu.bottom : 0;   /* celular deitado: a beira de cima passaria por trás do menu */
    q.op.enquadra = () => ({ px: 1, esc, cx: 0, cy: 0 });
  },
  /* t = a chegada, de 0 a 1: a tarde passa das 14h30 às 17h, a gota se solta e tudo para. hora = a luz que o ponteiro pede */
  cartaz(q, t = 1, hora = HORA) {
    const e = novo(q), h = t < 1 ? vai(14.5, HORA, suave(mede(t, 0, .8))) : hora, L = sol(DIA, h), [gx, gz] = this.copos[26], c = Math.cos(TOMBO), s = Math.sin(TOMBO); q.op.luz = L;
    this.copos.forEach(([x, z, n], i) => poe(q, i, x, z, n)); e[0] = 27;
    e[4] = TOMBO; e[1] = gx-BOCAL[0]*c-BOCAL[1]*s-.02; e[2] = BICO+BOCAL[0]*s-BOCAL[1]*c; e[3] = gz; e[7] = e[12] = 1;
    if (this.menu) { e[27] = (this.menu+2)/q.p; e[28] = (this.menu+58)/q.p; }
    const solta = mede(t, .72, 1); e[8] = gx-.02; e[9] = BICO-.1-.36*solta*solta; e[10] = gz; e[11] = .1*Math.min(1, solta*2.5+.25);
    /* a janela fica parada na parede: quem anda é o sol */
    const L17 = sol(DIA, HORA), y = (x) => (this.parede-x)/L17[0]*L17[1]; e[14] = 1; e[15] = this.luz[0]; e[16] = this.luz[1]; e[17] = Math.max(-1, y(this.luz[2])); e[18] = y(this.luz[3]); e[19] = this.parede;
    [e[20], e[21], e[22], e[23]] = this.caixilho || (this.larga ? [2, 2, .16, .07] : [2, 2, .15, .06]); e[24] = q.cssW/this.esc-this.parede; e[25] = .38; if (this.larga) e[31] = this.luz[2]-.03; q.sujo = true;
  }
};
/* ------------------------------------------------------------ a semana: uma prateleira por dia, cada copo na hora em que a janela abriu, e a jarra acabando junto */
const NOMES = ['sex', 'sáb', 'dom', 'seg', 'ter', 'qua', 'qui', 'sex'], INTEIROS = ['sexta', 'sábado', 'domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta'], PRIMEIRO = SEMANA[0].dia, NOTURNO = { luar: .001, risco: '#dcd8ca', amb: .02 };
const relogio = (h) => { const m = Math.round(h*6)*10; return `${Math.floor(m/60)%24}h${m%60 ? String(m%60).padStart(2, '0') : ''}`; };
const jarra = (e, x, z, resta, k) => { e[1] = x; e[2] = HJ/2*k; e[3] = z; e[6] = resta; e[7] = k; };   /* em pé na mesa, com o fundo em z */
const semana = {
  ...base, placa: 1, op: { ...base.op, el: 15 }, luar: NOTURNO, dura: 5.6,
  /* em pixels: a página diz a margem e onde acaba o placar; o resto se divide em oito prateleiras. Na tela estreita a alça da jarra começa abaixo do número */
  grade(q) {
    const w = q.cssW, h = q.cssH, larga = w >= 1000, m = q.margem || 20, topo = larga ? 40 : Math.max(q.sob || 160, (q.num || 0)+2.55*Math.min(52, w*.122)), pe = 42, passo = (h-topo-pe)/8, esc = Math.min(passo/1.72, larga ? 54 : w >= 620 ? 52 : w*.122), se = Math.sin(this.op.el*r), k = larga ? 1.5 : 1;
    const x0 = (larga ? w*.36 : m+52)+esc*.5, x1 = w-(larga ? m : 8)-esc*.5, u = (x1-x0)/20.5, X = (hora) => (x0+(hora-2.17)*u)/esc, Z = (n) => (topo+(n+1)*passo-esc*.26)/(esc*se);
    return this.g = { w, esc, se, passo, X, Z, k, esq: (larga ? w*.36-74 : m)/esc, dir: (w-(larga ? m*.55 : 0))/esc, jarra: larga ? [m/esc+1.7*k, Z(7)] : [(w-m)/esc-1.06*k, (topo-esc*.3)/(esc*se)] };
  },
  em(s, q) {
    const g = this.grade(q), e = novo(q), t = s*27.001; let gasto = 0; q.op.luz = sol(DIA, HORA); q.op.enquadra = () => ({ px: 1, esc: g.esc, cx: 0, cy: 0 });
    SEMANA.forEach((c, i) => { const v = suave(prende(t-i)); poe(q, i, g.X(c.abre), g.Z(c.dia-PRIMEIRO), c.nivel*v, q.mira === i ? 1.13 : 1); if (t > i) gasto = vai(i ? SEMANA[i-1].depois : 0, c.depois, v); }); e[0] = 27;
    jarra(e, ...g.jarra, 1-gasto/100, g.k);
    e[26] = 8; e[27] = g.Z(0)+.62; e[28] = g.Z(1)-g.Z(0); e[29] = g.esq; e[30] = g.dir; e[13] = g.X(6); e[31] = g.X(12)-g.X(6);
    for (const l of this.rotulos) { if (l.fila !== undefined) { l.em[0] = g.esq; l.em[2] = g.Z(l.fila)+.62; } if (l.hora) { l.em[0] = g.X(l.hora); l.em[2] = g.Z(7)+.62; } if (l.alta) { l.em[0] = g.X(SEMANA[0].abre)-.6; l.em[1] = FU+SEMANA[0].nivel*(HC-FU); l.em[2] = g.Z(0); } }
    return { visor: Math.round(gasto)+'%', nota: s < 1 ? `da semana, até ${INTEIROS[SEMANA[Math.min(26, Math.floor(t))].dia-PRIMEIRO]}, ${SEMANA[Math.min(26, Math.floor(t))].dia} de dezembro` : 'da semana, às 17h de sexta, 25 de dezembro' };
  },
  acha(q, px, py, folga = 0) {
    const g = this.g; let melhor = null; SEMANA.forEach((c, i) => { const [x, y] = q.onde(g.X(c.abre), .6, g.Z(c.dia-PRIMEIRO)), d = Math.hypot((px-x)/g.esc, (py-y)/g.esc*.8); if (d < .62+folga && (!melhor || d < melhor.d)) melhor = { d, i, c }; }); if (!melhor) return null;
    const { c, i } = melhor; return { i, em: [g.X(c.abre), HC*1.13+.1, g.Z(c.dia-PRIMEIRO)], txt: `${NOMES[c.dia-PRIMEIRO]} ${c.dia}, das ${relogio(c.abre)} às ${relogio(c.abre+5)}: <b>${Math.round(c.nivel*100)}%</b>` };
  },
  rotulos: [
    ...NOMES.map((n, i) => ({ fila: i, em: [0,0,0], lado: 'dia', txt: `${n} <b>${PRIMEIRO+i}</b>` })),
    ...[6, 12, 18].map((h) => ({ hora: h, em: [0,0,0], lado: 'meio', txt: h+'h' })),
    { alta: 1, em: [0,0,0], de: .06, ate: 9, lado: 'fim', txt: 'a mais alta: <b>78%</b>' }
  ]
};

/* ------------------------------------------------------------ a conta: uma janela tira um tanto da semana. Depois, quantas cheias saem da mesma jarra em cada época */
const EPOCAS = S.epocas.map((k, i) => ({ ...k, quando: ['28 ago a 16 set', '31 out a 27 nov', '27 nov a 25 dez'][i] })), GRANDE = 1.2245;   /* deste tamanho, da linha de cheia para baixo, cabem na jarra 10,9 copos: a conta da primeira época */
const virgula = (n) => n.toFixed(1).replace('.', ','), JARRA = [-1.75, -1.5], COPO = [1.62, .95];
const conta = {
  ...base, limpa: 1, op: { ...base.op, el: 30 }, luar: NOTURNO, dura: [.6, 4.4, 6.6, .5],
  /* as três fileiras, medidas em pixels: cada rastro tem o vão dele, e a jarra fica no degrau que sobra */
  pilha(q) {
    const w = q.cssW, h = q.cssH, larga = w >= 1000, a = this.op.el*r, se = Math.sin(a), ce = Math.cos(a), m = q.margem || 20, x0 = larga ? w*.475 : m, x1 = larga ? w-w*.056 : w-8, topo = larga ? 96 : (q.sob || 76)+14, pe = larga ? h-92 : h-58;
    const alto = HC*ce+R1*se, esc = Math.min((x1-x0)/(larga ? 12.7+2.75*GRANDE : 12.5), (pe-topo)/(9.2+alto)), passo = Math.min((pe-topo-alto*esc)/10, 1.6*esc), Z = (y) => y/(esc*se);
    const col = larga ? 4.2*esc : Math.min((x1-x0+.15*esc)/3, 5.6*esc), X = (c) => (x0+.5*esc+c*col)/esc, ultima = pe-7*passo-alto*esc;
    return this.g = { esc, X, Z: (j) => Z(pe-j*passo), pe: Z(pe)+.5, larga, jarra: larga ? [x1/esc-1.06*GRANDE, Z(pe)] : [(w-m)/esc-1.06*GRANDE, Z(ultima-.62*esc)] };
  },
  em(s, q) {
    const e = novo(q), i = Math.min(3, Math.floor(s)), u = s-i, { az, el } = q.op, g = this.pilha(q), se = Math.sin(el*r); let visor = '0%', nota = 'da semana, com o copo vazio'; q.op.luz = sol(DIA, HORA);
    const a = i > 1 ? 1 : i < 1 ? 0 : suave(mede(u, .06, .42)), b = i > 1 ? 1 : i < 1 ? 0 : suave(mede(u, .58, .86)), z = i < 2 ? 0 : i > 2 || !g.larga ? 1 : suave(mede(u, 0, .15));
    /* de perto: a jarra e um copo. A troca para as fileiras é medida na tela: cada peça vai em linha reta de um lugar ao outro */
    const w = q.cssW, h = q.cssH, um = [...bloco([JARRA[0]-1.7*GRANDE, JARRA[0]+1.1*GRANDE], [0, HJ*GRANDE], [JARRA[1]-.9, JARRA[1]+1.1]), ...bloco([COPO[0]-.5, COPO[0]+1.9], [0, HC], [COPO[1]-.5, COPO[1]+.5])];
    const A = cabe(az, el, um, w >= 1000 ? [w*.49, h*.29, w*.42, h*.52] : [w*.06, h*.29, w*.88, h*.6], .5, .6), esc = vai(A.esc, g.esc, z), v3 = z > 0 ? { px: 1, esc, cx: 0, cy: 0 } : A;
    const leva = ([x, y], [X, Y]) => [vai(A.cx+x*A.esc, X*g.esc, z)/esc, vai(A.cy+y*se*A.esc, Y*se*g.esc, z)/(esc*se)]; q.op.enquadra = () => v3;
    if (i < 2) { poe(q, 0, ...COPO, .67*a+.33*b); e[0] = 1; jarra(e, ...JARRA, 1-.09*a-.044*b, GRANDE); }
    if (i === 1 && a > 0) { visor = b > 0 ? virgula(9+4.43*b)+'%' : Math.round(9*a)+'%'; nota = b >= 1 ? 'da semana numa janela cheia' : b > 0 ? 'da semana, enchendo o copo' : `da semana, com ${Math.round(67*a)}% de uma janela`; }
    if (i > 1) {   /* a mesma jarra, cheia de novo a cada época: o copo da conta vira o primeiro da fila e os outros chegam vazios */
      const v = i > 2 ? 1 : mede(u, g.larga ? .15 : .03, .97); let n = 0, resta = 1; nota = 'janelas cheias numa semana'; visor = virgula(0);
      EPOCAS.forEach((k, c) => { const f = mede(v, c/3, (c+.88)/3)*k.cabem, volta = mede(v, (c+.88)/3, (c+1)/3);
        for (let j = 0; j < Math.ceil(k.cabem); j++) { const primeiro = !n && z < 1, alvo = [g.X(c), g.Z(j)]; poe(q, n++, ...(primeiro ? leva(COPO, alvo) : [alvo[0]*g.esc/esc, alvo[1]*g.esc/esc]), primeiro ? 1-mede(z, .6, 1) : prende(f-j, 0, Math.min(1, k.cabem-j)), primeiro ? 1 : z); }
        if (f > 0) { visor = virgula(f); resta = c < 2 && volta > 0 ? suave(volta) : 1-f/k.cabem; } }); e[0] = n;
      jarra(e, ...leva(JARRA, g.jarra), z < 1 ? vai(.866, 1, z) : resta, GRANDE);
    }
    for (const l of this.rotulos) if (l.epoca !== undefined) { l.em[0] = g.X(l.epoca)-.5; l.em[2] = g.pe; }
    return { visor, nota };
  },
  rotulos: [
    { em: [COPO[0], 0, COPO[1]+.5], de: 1.42, ate: 1.6, lado: 'sob', h: 20, txt: 'a janela subiu <b>67</b>' },
    { em: [COPO[0], 0, COPO[1]+.5], de: 1.86, ate: 2.004, lado: 'sob', h: 20, txt: 'uma janela cheia' },
    { em: [JARRA[0], HJ*GRANDE, JARRA[1]-.75*GRANDE], de: 1.42, ate: 1.6, h: 24, txt: 'a semana subiu <b>9</b>' },
    { em: [JARRA[0], HJ*GRANDE, JARRA[1]-.75*GRANDE], de: 1.86, ate: 2.004, h: 24, txt: '9 ÷ 67 = <b>13,4%</b>' },
    ...EPOCAS.flatMap((k, c) => [{ epoca: c, em: [0,0,0], de: 2+(.03+(c+.86)/3*.94), ate: 9, lado: 'soma', txt: virgula(k.cabem) }, { epoca: c, em: [0,0,0], de: 2.001, ate: 9, lado: 'quando', txt: k.quando }])
  ]
};

/* ------------------------------------------------------------ a folga: a luz já entra dividida, uma faixa para cada dia e a última para o que sobra na jarra */
const folga = {
  ...base, placa: 1, dura: 4.4, sala: { luar: 1.08, amb: .02, risco: '#dcd8ca'},
  /* em pixels: cada faixa corre no sentido da luz. c0 é a do primeiro copo, P o vão de uma para a outra; a jarra fica na faixa que vem antes dele */
  mede(q) {
    const w = q.cssW, h = q.cssH, a = this.op.el*r, se = Math.sin(a), L = sol(DIA, HORA), incl = L[2]/-L[0], m = q.margem || 20, topo = (q.sob || 120)+10, k = 1.3;
    const esc = Math.min(w/9, (h-topo)/7.6), dy = Math.min((h-topo-2.1*esc)/6, 1.05*esc), xe = m+.55*esc, dx = Math.min((w-6-3.55*esc-xe)/6, 1.3*esc), pe = h-.72*esc, Z = (y) => y/(esc*se);
    const c0 = Z(pe)+incl*xe/esc, P = dy/(esc*se)-incl*dx/esc, jx = (w-m*.8)/esc-1.06*k, jz = c0+P-incl*jx; return this.g = { L, esc, w, incl, c0, P, k, jx, jz, copos: [...Array(7)].map((_, i) => [(xe+i*dx)/esc, Z(pe-i*dy)]) };
  },
  em(s, q) {
    const e = novo(q), g = this.mede(q), parede = -4; q.op.luz = g.L; q.op.enquadra = () => ({ px: 1, esc: g.esc, cx: 0, cy: 0 });
    g.copos.forEach(([x, z], i) => poe(q, i, x, z, suave(mede(s*7.4, i, i+1.2)))); e[0] = 7;
    jarra(e, g.jx, g.jz, 1-.91*suave(mede(s*7.4, 0, 7.4)), g.k);
    e[14] = 1; e[19] = parede; e[15] = g.c0-6.5*g.P-g.incl*parede; e[16] = g.c0+1.5*g.P-g.incl*parede; e[17] = -1; e[18] = 90; e[20] = 8; e[21] = 1; e[22] = .1; e[24] = g.w/g.esc-parede; e[25] = .4; e[13] = 1.5;   /* em volta da jarra a luz se recolhe, para o vidro se ler no escuro */
    return { visor: Math.round(91*suave(prende(s*1.02)))+'%', nota: 'da semana, com uma janela cheia por dia' };
  },
  rotulos: []
};
/* ------------------------------------------------------------ na lista: a jarra vazia e, na frente dela, as duas janelas mais cheias da semana. Nem elas chegam à borda */
const vazia = {
  ...base, luar: NOTURNO,
  avesso(q) {
    const e = novo(q), k = 1.2, [a, b] = [...SEMANA].sort((x, y) => y.nivel-x.nivel); q.op.el = 26; q.op.luz = sol(DIA, HORA); jarra(e, -1.3, -.9, 0, k); poe(q, 0, .72, .55, a.nivel); poe(q, 1, 2.2, -.2, b.nivel); e[0] = 2;
    return [...bloco([-1.3-1.62*k, -1.3+k], [0, HJ*k], [-1.8, 0]), ...bloco([.22, 1.22], [0, HC], [.05, 1.05]), ...bloco([1.7, 4.5], [0, HC], [-.7, .3])];
  }
};
/* ------------------------------------------------------------ a capa: a jarra vazia e os 27 copos da semana na mesma bancada do letreiro. O sol é o da hora escolhida; à noite a lâmpada é o copo mais cheio */
const C = window.Cenas;
const capa = {
  ...C.capa, nome: 'capa-copos', noturno: { risco: '#c9c8bb' }, glsl: C.letreiro(null), sobre: { nome: 'copos-sobre', traco: passada(true) },
  historia: { capa: [{ em: [0,0,0], quem: 'frente', lado: 'sob', h: 18, txt: '27 janelas, nenhuma cheia' }, { em: [0,0,0], quem: 'vela', h: 16, txt: 'a mais alta: <b>78%</b>' }, { em: [0,0,0], quem: 'jarra', h: 10, txt: 'a semana, vazia' }] },
  arruma(q, marca, [x, y0, w, h0]) {
    const { esc: e0, cx, cy } = this.letras(q, marca), a = C.EL*r, se = Math.sin(a), ce = Math.cos(a), larga = w >= 620, k = larga ? 1.5 : 1.3, y = y0+(larga ? 48 : 42), h = h0-(!larga ? 74 : q.cssW < 760 ? 86 : 62); q.n = q.n || new Float32Array(36*4); q.n.fill(0); q.f.fill(0);
    /* a jarra no fundo, à esquerda; os copos em fileiras desencontradas, na maior escala em que os 27 cabem */
    const tenta = (esc) => {
      const alto = (HC*ce+R1*se)*esc, dx0 = 1.46*esc, dv = 1.1*esc, m = Math.floor((w-esc)/dx0), dx = (w-esc)/m, jx = x+1.62*k*esc, jy = y+(HJ*ce+.8*se)*k*esc, vagas = [];
      for (let v = 0; v < 30; v++) for (let u = 0; u <= m; u++) { const X = x+esc*.5+(u+(v&1)*.5)*dx, Y = y+h-R0*se*esc-v*dv; if (X > x+w-esc*.45 || Y-alto < y) continue;
        if (Math.abs(X-jx) < (1.05*k+.6)*esc && Y-alto < jy+.3*k*esc) continue; if (X < jx && Y-alto < jy-.45*k*esc) continue; vagas.push([X, Y, v]); }
      return { vagas, esc, jx, jy };
    };
    let A; for (let e = 110; e > 10; e -= .5) { A = tenta(e); if (A.vagas.length >= 27) break; }
    const { esc, jx, jy } = A, cheias = A.vagas.filter((c) => c[2] < A.vagas[26][2]), meio = (c) => larga ? 0 : Math.abs(c[0]-x-w*.72), vagas = [...cheias, ...A.vagas.slice(cheias.length).sort((a, b) => a[2]-b[2] || meio(a)-meio(b))].slice(0, 27); this.h = esc/e0;   /* na tela estreita a fileira de cima se junta à direita, para o rótulo dela não encostar no da jarra */
    let s = 11; const acaso = () => { s = s*16807 % 2147483647; return s/2147483647-.5; };
    const longe = (c) => Math.abs(c[0]-x-w*(larga ? .7 : .62))+(c[1]-vagas[26][1])*4, vela = vagas.reduce((b, c, i) => longe(c) < longe(vagas[b]) ? i : b, 0), ordem = vagas.map((_, i) => i).filter((i) => i !== vela);
    this.onde = (X, Y, Z) => [cx+(q.hist[0]+X*this.h)*e0, cy+(q.hist[1]+Z*this.h)*e0*se-Y*this.h*e0*ce]; q.hist.set([(x-cx)/e0, (y-cy)/(e0*se), this.h, 0]);
    const chao = (X, Y) => [(X-x)/esc, (Y-y)/(esc*se)]; vagas.forEach(([X, Y], i) => { const [a, b] = chao(X, Y), j = i === vela ? 0 : ordem.indexOf(i)+1; poe(q, j, a+acaso()*.14, b+acaso()*.14, SEMANA[j].nivel); });
    q.f[0] = 27; jarra(q.f, ...chao(jx, jy), 0, k); q.f[17] = 1; const v0 = [q.n[0], q.n[1]]; this.pronto = [q.hist[0]+v0[0]*this.h, 1.9*this.h, q.hist[1]+v0[1]*this.h];
    const frente = vagas.reduce((b, c, i) => c[1] > vagas[b][1]+1 || (Math.abs(c[1]-vagas[b][1]) < 1 && c[0] < vagas[b][0]) ? i : b, 0), F = chao(vagas[frente][0], vagas[frente][1]), [jX, jZ] = chao(jx, jy);
    for (const l of this.historia.capa) l.em.splice(0, 3, ...(l.quem === 'vela' ? [v0[0], HC, v0[1]-R1] : l.quem === 'jarra' ? [jX, HJ*k, jZ-.8*k] : [F[0], 0, F[1]+R0]));
  }
};
C.capas = { copos: capa };
Object.assign(window.Cenas, { copos: Object.assign(cartaz, { hora: HORA, sala: folga.sala }), semana, conta, folga, vazia });
window.Copos = { R0, R1, HC, FU, HJ, FJ, YJ, DIA, HORA, SEMANA };
})();
