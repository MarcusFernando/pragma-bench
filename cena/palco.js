/* palco.js: liga os desenhos à página. O parágrafo que você lê escolhe a cena, a hora escolhe a luz, e nada se mexe sozinho sem motivo. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const raiz = document.documentElement, Luz = window.Luz, noite = () => raiz.dataset.luz === 'noite';

/* ---- a luz da página: segue a hora de Brasília, até alguém escolher outra ---- */
const ouvintes = [], ouve = (f) => { ouvintes.push(f); f(noite()); };
function hora(min, escolhida) {
  Luz.min = min; try { escolhida ? sessionStorage.setItem('hora', Math.round(min)) : sessionStorage.removeItem('hora'); } catch { /* sem armazenamento, vale só nesta página */ }
  raiz.dataset.luz = Luz.noite(min) ? 'noite' : 'dia'; for (const f of ouvintes) f(noite());
}
for (const b of $$('.luz')) {
  b.hidden = false; ouve((n) => { b.setAttribute('aria-label', n ? 'Clarear a página' : 'Escurecer a página'); b.title = n ? 'Clarear a página' : 'Escurecer a página'; });
  b.addEventListener('click', () => { const quer = !noite(), real = Luz.noite(Luz.agora); hora(quer === real ? Luz.agora : quer ? 1290 : 860, quer !== real); });
}
ouve((n) => { const m = $('meta[name=theme-color]'); if (m) m.content = n ? '#0d1310' : '#e9eae2'; });

/* ---- dentro de um registro, anterior e próximo trocam de registro no mesmo lugar, sem empilhar um no outro ---- */
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('.anda button'), para = b && document.getElementById(b.getAttribute('popovertarget')); if (!para || !para.showPopover) return; ev.preventDefault();
  const lado = b.dataset.vai; b.closest('.registro').hidePopover(); para.style.transition = 'none'; para.showPopover(); para.scrollTop = 0; ($(`.anda [data-vai=${lado}]:not(:disabled)`, para) || $('.anda button:not(:disabled)', para)).focus(); setTimeout(() => { para.style.transition = ''; }, 60);
});

const Bancada = window.Bancada;
if (!Bancada || !Bancada.liga()) { raiz.classList.add('sem-cena'); hora(720, false); for (const b of $$('.luz')) b.hidden = true; for (const c of $$('[data-fixa]')) { const i = new Image(); i.alt = ''; i.src = (innerWidth < 1000 && c.dataset.estreita) || c.dataset.fixa; c.replaceWith(i); } return; }
raiz.classList.add('com-cena');
const { Quadro, DIA, NOITE, LUAR } = Bancada, C = window.Cenas, { prende, suave, vai } = C.util;
const calmo = matchMedia('(prefers-reduced-motion: reduce)'), direto = new URLSearchParams(location.search).has('direto'), seco = () => calmo.matches || direto;   /* sem passagem: vai direto ao estado final */

/* ---- o laço: só anda enquanto há o que desenhar ---- */
const atores = new Set(); let pedido = 0, antes = 0;
const pede = () => { if (!pedido) pedido = requestAnimationFrame(passa); };
function passa(agora) {
  pedido = 0; const dt = Math.min(.05, (agora-antes)/1000 || .016), longe = agora-antes > 200; antes = agora; let vivo = false;
  for (const a of atores) {
    if (!a.q.visivel) continue;
    const mexe = a.anda && a.pronto ? a.anda(dt) : false;   /* nada começa antes de o primeiro desenho estar na tela */
    if (mexe || a.q.sujo) { if (!a.q.desenha()) vivo = true; else { if (!a.pronto) { a.pronto = vivo = true; a.q.c.classList.add('pronto'); } if (a.depois) a.depois(); } }
    if (mexe) { vivo = true; if (!longe) ajusta(a, dt); }
  }
  if (vivo) pede();
}
/* aparelho que não acompanha ganha ponto maior, não animação travada */
function ajusta(a, dt) { a.media = (a.media || .016)*.9 + dt*.1; a.n = (a.n || 0)+1; if (a.n > 24 && a.media > .03 && a.q.fino < 2) { a.q.fino = Math.min(2, a.q.fino*1.4); a.q.mede(); if (a.mudou) a.mudou(); a.n = 0; a.media = .016; } }
const olho = new IntersectionObserver((es) => { for (const e of es) { const a = e.target._ator; a.q.visivel = e.isIntersecting; if (e.isIntersecting && a.chega) a.chega(); } pede(); }, { rootMargin: '12% 0px' });
function entra(a) { atores.add(a); a.q.c._ator = a; olho.observe(a.q.c); return a; }
new ResizeObserver(() => { for (const a of atores) { a.q.mede(); if (a.mudou) a.mudou(); } pede(); }).observe(raiz);
/* avisa uma vez, quando boa parte do desenho está à vista */
function aoVer(el, parte, f) { const o = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { o.disconnect(); f(); pede(); } }, { threshold: parte }); o.observe(el); }
/* de dia o desenho é tinta no papel; à noite, pontos de luz no escuro */
const segueLuz = (q, noturno) => ouve((n) => { Object.assign(q.op, n ? LUAR : DIA, n ? { ...q.cena.luar, ...noturno } : { amb: q.cena.op.amb || DIA.amb, claro: q.cena.op.claro || DIA.claro }); q.sujo = true; pede(); });

/* ---- textos presos às peças ---- */
function rotulos(caixa, lista) {
  return lista.map((r) => { const d = document.createElement('p'); d.className = 'rotulo' + (r.lado ? ' '+r.lado : ''); d.innerHTML = `<span>${r.txt}</span>`; caixa.append(d); return { ...r, d, on: null }; });
}
function poe(rs, q, s) {
  const larga = q.larga ?? q.cssW >= 760;
  for (const r of rs) {
    if (r.h && r.larga !== larga) { r.larga = larga; r.d.style.setProperty('--h', (larga ? r.h : Math.min(r.h, 30))+'px'); }
    const on = (r.de === undefined || (s >= r.de && s < r.ate)) && (!r.so || (r.so === 'larga') === larga); if (on !== r.on) { r.d.classList.toggle('on', on); r.on = on; }
    if (!on) continue;
    const o = q.preso || q, [x, y] = o.onde(...r.em); if (r.sobe) { const h = Math.round(y-o.onde(r.em[0], r.em[1]+r.sobe, r.em[2])[1]); if (h !== r.px) r.d.style.setProperty('--h', (r.px = h)+'px'); }   /* sobe: a etiqueta sobe junto com o tamanho do desenho */
    const l = r.l || (r.l = r.d.firstChild.offsetWidth), m = q.margem || 10;
    const dx = r.lado && r.lado !== 'sob' && r.lado !== 'sem' ? 0 : Math.max(m+l/2-x, Math.min(0, q.cssW-m-l/2-x)); r.d.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; r.d.firstChild.style.setProperty('--dx', dx.toFixed(1)+'px');
  }
}
const esquece = (rs) => { for (const r of rs) r.l = 0; };
if (document.fonts) document.fonts.ready.then(() => { for (const a of atores) { a.q.mede(); if (a.mudou) a.mudou(); } pede(); });

/* ---- a capa: o letreiro, a cena do último artigo e a hora, na mesma bancada ---- */
const capa = $('.capa');
if (capa) {
  const L = (C.capas && C.capas[capa.dataset.historia]) || C.capa, canvas = $('canvas', capa), im = new Image(); im.onload = pede; im.src = canvas.dataset.tex; L.tex = im; L.texQ = [960, 384, 56, 0];
  const q = new Quadro(canvas, L), faixa = $('input', capa), saida = $('output', capa), volta = $('.agora', capa), dica = $('.dica', capa), rs = rotulos($('.rotulos', capa), L.historia.capa), e = q.e;
  let alvo = Luz.min, min = seco() ? alvo : alvo-95, sobe = seco() ? 1 : 0, acende = 1, mouse = null, x = 0, z = 0, alto = 0, cena = [0, 0, 0, 0], lamp = [0, 1, 0];
  const ret = (s) => { const r = $(s, capa).getBoundingClientRect(), p = canvas.parentElement.getBoundingClientRect(); return [r.left-p.left, r.top-p.top, r.width, r.height]; };
  const arruma = () => { q.mede(); if (!q.cssW) return; cena = ret('.cena3d'); q.larga = cena[2] >= 620; const marca = ret('.marca3d'); q.margem = marca[0]-6; L.arruma(q, marca, cena); q.preso = L; if (!mouse) { [x, z] = L.lar; lamp = [...L.pronto]; } esquece(rs); pinta(); };
  const pinta = () => {
    q.op.luz = Bancada.sol(Luz.dia, ((min/60)%24+24)%24); const s = suave(sobe); e[6] = .02+.36*suave(prende(s*1.35)); e[7] = .02+.8*suave(prende(s*1.5-.5)); e[4] = x; e[5] = z; e[8] = alto;
    if (noite()) { const f = acende < .16 ? 0 : acende < .3 ? .8 : acende < .42 ? .12 : acende < .5 ? .75 : .75+.25*acende; q.op.lamp = [...lamp, 2.6*f]; q.f[16] = 1.6*prende(1-Math.hypot(lamp[0]-L.pronto[0], lamp[2]-L.pronto[2])/1.2); } else q.op.lamp = [0, 0, 0, 0];
    q.sujo = true;
  };
  const diz = () => { const m = Math.round(alvo)%1440; saida.textContent = `${Math.floor(m/60)}h${String(m%60).padStart(2, '0')}`; faixa.value = m; faixa.setAttribute('aria-valuetext', `${Math.floor(m/60)} horas e ${m%60} minutos`); volta.hidden = Math.abs(alvo-Luz.agora) < 1; dica.hidden = !volta.hidden; };
  const faixaDe = (s) => (p) => { const r = $(s).getBoundingClientRect(); return { left: p.left-40, top: r.top, width: p.width+80, height: r.height }; };   /* o texto fica numa faixa limpa de ponta a ponta, sem recorte em volta dele */
  const chamada = $('.manchete', capa), aoLado = () => chamada.getBoundingClientRect().bottom > $('.cena3d', capa).getBoundingClientRect().top+40;   /* na tela larga o título divide a linha com a cena; na estreita a faixa é dele */
  q.textos = [faixaDe('.capa h1'), faixaDe('.capa .hora'), faixaDe('.topo nav'), (p) => aoLado() ? Bancada.letras(chamada) : faixaDe('.capa .manchete')(p)]; diz();
  let era = null; ouve((n) => { alvo = Luz.min; if (seco()) min = alvo; if (n !== era) { era = n; Object.assign(q.op, n ? NOITE : DIA, { amb: n ? .02 : .28, ...(n && L.noturno) }); acende = n && !seco() ? 0 : 1; } diz(); if (q.cssW) pinta(); pede(); });
  entra({ q, anda(dt) {
    let m = false; if (sobe < 1) { sobe = Math.min(1, sobe+dt/1.5); m = true; } if (acende < 1) { acende = Math.min(1, acende+dt/1.1); m = true; }
    if (Math.abs(alvo-min) > .4) { min += (alvo-min)*(1-Math.exp(-dt*7)); m = true; } else if (min !== alvo) { min = alvo; m = true; }
    /* o cursor na mão: sai do lugar por cima das letras e do muro, leva a luz junto e volta quando o mouse vai embora */
    const na = mouse && mouse[0] > cena[0] && mouse[1] > cena[1], [ax, az] = mouse ? q.mundo(mouse[0], mouse[1], alto+1.1) : L.lar, longe = Math.hypot(ax-x, az-z), acima = mouse ? (na ? 2.7*L.h : .66) : longe > .5 ? .66 : 0, k = 1-Math.exp(-dt*11);
    if (longe > .004 || Math.abs(acima-alto) > .004) { x += (ax-x)*k; z += (az-z)*k; alto += (acima-alto)*k; m = true; }
    /* à noite quem ilumina é o trabalho entregue; quando alguém pega o cursor, a luz vai até a mão, e as sombras giram no caminho */
    if (noite()) { const L1 = mouse ? [x, alto+e[7]-.1, z] : L.pronto, j = 1-Math.exp(-dt*(mouse ? 5 : 3)); if (Math.hypot(L1[0]-lamp[0], L1[1]-lamp[1], L1[2]-lamp[2]) > .004) { lamp = lamp.map((v, i) => v+(L1[i]-v)*j); m = true; } }
    if (m) pinta(); return m;
  }, depois() { poe(rs, q, 0); }, mudou: arruma });
  arruma();
  const solta = () => { if (mouse) { mouse = null; pede(); } };
  const leva = (ev) => { if (seco() || sobe < 1) return; if (ev.target.closest('.hora,.manchete')) return solta(); const r = canvas.getBoundingClientRect(); mouse = [ev.clientX-r.left, ev.clientY-r.top]; pede(); };
  let larga = 0; const depois = () => { clearTimeout(larga); larga = setTimeout(solta, 1400); };   /* no toque, a peça fica um instante onde o dedo deixou */
  capa.addEventListener('pointermove', leva); capa.addEventListener('pointerdown', (ev) => { clearTimeout(larga); leva(ev); });
  capa.addEventListener('pointerup', (ev) => { if (ev.pointerType !== 'mouse') depois(); }); capa.addEventListener('pointercancel', depois); capa.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') solta(); });
  faixa.addEventListener('input', () => hora(+faixa.value, true)); volta.addEventListener('click', () => { hora(Luz.agora, false); faixa.focus(); });
}

/* ---- o cartaz que abre o artigo: sempre noite. O mouse empurra o trabalho aceso atrás do muro, e a luz que passa pela vaga gira junto ---- */
for (const el of $$('.cartaz')) {
  const cena = C[el.dataset.cena];
  if (cena.mesa) {   /* a mesa dos copos: a tarde passa, a luz da janela atravessa a mesa e para na hora do registro. O ponteiro devolve as horas */
    const q = new Quadro($('canvas', el), cena, { ...LUAR, ...cena.sala }), topo = $('.topo'); let t = seco() ? 1 : 0, alvo = cena.hora, hora = alvo;
    const arruma = () => { q.mede(); if (!q.cssW) return; const p = q.c.parentElement.getBoundingClientRect(), rel = (r) => ({ left: r.left-p.left, top: r.top-p.top, right: r.left-p.left+r.width, bottom: r.top-p.top+r.height }), solto = topo.classList.contains('solto');
      cena.mesa(q, rel(solto ? { left: p.left, top: p.top, width: p.width, height: 76 } : topo.getBoundingClientRect()), rel(Bancada.letras($('h1', el)))); cena.cartaz(q, t, hora); };
    arruma();
    entra({ q, anda(dt) { let m = false; if (t < 1) { t = Math.min(1, t+dt/3.4); m = true; } else if (Math.abs(alvo-hora) > .002) { hora += (alvo-hora)*(1-Math.exp(-dt*5)); m = true; } if (m) cena.cartaz(q, t, hora); return m; }, mudou: arruma });
    el.addEventListener('pointermove', (ev) => { if (seco() || ev.pointerType !== 'mouse') return; const r = q.c.getBoundingClientRect(); alvo = vai(14.6, 17.7, prende((ev.clientX-r.left)/r.width)); pede(); });
    el.addEventListener('pointerleave', () => { alvo = cena.hora; pede(); });
    continue;
  }
  const q = new Quadro($('canvas', el), cena, NOITE); let z = -.85, alvo = z, acende = seco() ? 1 : 0;
  const pinta = () => { const f = acende < .16 ? 0 : acende < .3 ? .7 : acende < .42 ? .1 : acende < .5 ? .6 : .6+.8*(acende-.5); cena.cartaz(q, z, f); };
  q.textos = [(p) => { const r = Bancada.letras($('h1', el)); return r && { left: p.left, top: r.top, width: r.left+r.width-p.left, height: r.height }; }, (p) => { const r = $('.topo').getBoundingClientRect(); return { left: p.left-40, top: p.top-40, width: p.width+80, height: r.bottom-p.top+34 }; }];   /* o risco para antes do texto e não volta entre ele e a margem */ q.mede(); pinta();
  entra({ q, anda(dt) { let m = false; if (acende < 1) { acende = Math.min(1, acende+dt/1.3); m = true; } if (Math.abs(alvo-z) > .003) { z += (alvo-z)*(1-Math.exp(-dt*6)); m = true; } if (m) pinta(); return m; }, mudou: pinta });
  el.addEventListener('pointermove', (ev) => { if (seco() || ev.pointerType !== 'mouse') return; const r = q.c.getBoundingClientRect(); alvo = prende(q.mundo(ev.clientX-r.left, q.cssH*.12, 1)[1], -2.4, 1.5); pede(); });
  el.addEventListener('pointerleave', () => { alvo = -.85; pede(); });
}

/* ---- as cenas do texto: o parágrafo escolhe o passo, e o passo acontece no tempo dele ---- */
for (const el of $$('.cena')) {
  const cena = C[el.dataset.cena], passos = $$('.passo', el), FIM = .985;
  const monta = (quadro) => { const q = new Quadro($('canvas', quadro), cena), v = $('.visor b', quadro), n = $('.visor span', quadro), rs = rotulos($('.rotulos', quadro), cena.rotulos), placar = () => { const r = v.parentElement.getBoundingClientRect(), l = Math.max(r.width, r.height*2.6), esq = getComputedStyle(v.parentElement).textAlign === 'left'; return { left: esq ? r.left : r.right-l, top: r.top, width: l, height: r.height }; }; segueLuz(q);
    return { q, rs, placar, sob() { const p = v.parentElement; q.sob = p.offsetTop+p.offsetHeight; }, mostra(s) { const f = cena.em(s, q); q.sujo = true; if (v.textContent !== f.visor) v.textContent = f.visor; if (n.textContent !== f.nota) n.textContent = f.nota; } }; };
  /* tela larga: um desenho fixo ao lado do texto */
  { const t = monta($(':scope > .quadro', el)), coluna = $('.passos', el); let s = 0, k = -1;
    t.q.textos = cena.limpa ? [] : [(p) => { const c = coluna.getBoundingClientRect(); return { left: p.left, top: p.top, width: c.right-p.left, height: p.height }; }, t.placar]; const beira = () => { t.q.margem = coluna.getBoundingClientRect().left-el.getBoundingClientRect().left-6; }; t.q.mede(); beira();   /* a sombra para antes da coluna de texto */
    const le = () => { const linha = innerHeight*.56; let n = 0; passos.forEach((p, i) => { if (p.getBoundingClientRect().top <= linha) n = i; }); if (n !== k) { k = n; passos.forEach((p, i) => p.classList.toggle('on', i === k)); pede(); } };
    le(); if (seco()) s = k+FIM; t.mostra(s);
    const a = entra({ q: t.q, anda(dt) { const fim = k+FIM, falta = fim-s; if (Math.abs(falta) < 1e-4) return false;
      if (seco()) s = fim; else if (falta > 0) s = Math.min(fim, s+dt*Math.max(1/cena.dura[Math.floor(s)], falta > 1.2 ? falta/1.1 : 0)); else s = Math.max(fim, s-dt*Math.max(2.4, -falta/.8));
      t.mostra(s); return true; }, depois() { poe(t.rs, t.q, s); }, mudou() { beira(); esquece(t.rs); le(); if (seco()) s = k+FIM; t.mostra(s); }, chega: le });
    addEventListener('scroll', () => { if (a.q.visivel) le(); }, { passive: true }); }
  /* tela estreita: cada passo ilustrado traz o próprio desenho, que acontece uma vez quando chega */
  passos.forEach((p, i) => { const quadro = $('.quadro.solto', p); if (!quadro) return; const t = monta(quadro); t.q.margem = parseFloat(getComputedStyle($('.passos', el)).paddingLeft); t.q.textos = cena.limpa ? [] : [t.placar]; t.q.mede(); t.sob(); let s = seco() ? i+FIM : i+.001, toca = seco(); t.mostra(s); aoVer(quadro, .5, () => { toca = true; });
    entra({ q: t.q, anda(dt) { if (!toca || s >= i+FIM) return false; s = Math.min(i+FIM, s+dt/cena.dura[i]); t.mostra(s); return true; }, depois() { poe(t.rs, t.q, s); }, mudou() { esquece(t.rs); t.sob(); t.mostra(s); } }); });
}

/* ---- as placas ---- */
for (const el of $$('.placa')) {
  const nome = el.dataset.cena, cena = C[nome], q = new Quadro($('canvas', el), cena), visor = $('.visor b', el), nota = $('.visor span', el);
  if ('avesso' in el.dataset) {   /* na lista, o caso visto pelas costas */
    const pinta = () => { const pts = cena.avesso(q), { az, el } = q.op; q.op.enquadra = (w, h) => C.util.cabe(az, el, pts, [w*.04, h*.07, w*.86, h*.86]); q.sujo = true; };
    q.textos = [(p) => ({ left: p.right, top: p.top, width: 1, height: p.height }), (p) => ({ left: p.left-1, top: p.top, width: 1, height: p.height })]; q.mede();   /* e some antes da beira do quadro */
    segueLuz(q, { poca: (w, h) => [w*.5, h*.5, w*.6, h*.62] }); pinta(); entra({ q, mudou: pinta });
  } else if (nome === 'sombra' || nome === 'recusas') {   /* a conta acontece uma vez, à vista de quem lê; depois o ponteiro pergunta */
    q.textos = [...(nome === 'sombra' ? $$('.dito h2,.dito .frase,.dito .legenda', el.parentElement) : []), () => visor.parentElement.getBoundingClientRect()]; q.mede();
    const rs = rotulos($('.rotulos', el), cena.rotulos), dura = nome === 'sombra' ? 4.6 : 3.4; let s = seco() ? 1 : 0, toca = seco(), mira = null, segura = false;
    const beira = () => { if (nome === 'recusas') { const v = visor.parentElement; q.margem = v.offsetLeft; q.sob = v.offsetTop+v.offsetHeight; } }; beira();   /* as etiquetas respeitam a margem do texto */
    const mostra = () => { const f = cena.em(s, q); q.sujo = true; if (visor.dito !== f.visor) { visor.dito = f.visor; visor.innerHTML = f.visor.replace(/ (h|min)/g, '<small>$1</small>'); } if (nota.textContent !== f.nota) nota.textContent = f.nota; };
    segueLuz(q); mostra(); aoVer(el, .4, () => { toca = true; });
    entra({ q, anda(dt) { if (!toca || segura || s >= 1) return false; s = Math.min(1, s+dt/dura); mostra(); return true; }, depois() { poe(mira && mira.d ? [...rs, mira] : rs, q, s); }, mudou() { esquece(rs); beira(); mostra(); } });
    if (nome === 'recusas') {
      const foco = () => { q.op.liso = noite() && q.e[3] ? .3 : cena.op.liso; q.op.apaga = !noite() && q.e[3] ? 1 : 0; }; ouve(foco);   /* à noite quem não é da hora escolhida escurece; de dia, desbota */
      const [bico] = rotulos($('.rotulos', el), [{ em: [0, 0, 0], h: 46, txt: '' }]); bico.d.classList.add('bico');
      const olha = (ev) => { const r = q.c.getBoundingClientRect(), n = s >= 1 && ev ? cena.acha(q, ev.clientX-r.left, ev.clientY-r.top, ev.pointerType === 'mouse' ? 0 : 1.2) : null; if ((n && n.i) === (mira && mira.i)) return; if (n) { bico.d.firstChild.innerHTML = n.txt; bico.em = n.em; bico.l = 0; bico.i = n.i; mira = bico; q.e[2] = n.de; q.e[3] = n.ate; } else { mira = null; bico.d.classList.remove('on'); bico.on = null; q.e[2] = q.e[3] = 0; } foco(); el.classList.toggle('mira', !!n); q.sujo = true; pede(); };
      el.addEventListener('pointermove', olha); el.addEventListener('pointerdown', olha); el.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') olha(null); });
    } else {   /* passar o ponteiro pela régua devolve a hora: a sombra vai até ele e o contador responde */
      const olha = (ev) => { if (!toca || (s < 1 && !segura)) return; const r = q.c.getBoundingClientRect(), u = ev ? cena.acha(q, ev.clientX-r.left, ev.clientY-r.top) : null; segura = u !== null; el.classList.toggle('mira', segura); s = segura ? u : 1; mostra(); pede(); };
      el.addEventListener('pointermove', olha); el.addEventListener('pointerdown', olha); el.addEventListener('pointerleave', () => olha(null));
    }
  } else if (cena.placa) {   /* a história corre uma vez, à vista de quem lê; depois cada copo responde ao toque */
    const rs = rotulos($('.rotulos', el), cena.rotulos), escura = el.classList.contains('escuro'); let s = seco() ? 1 : 0, toca = seco(), mira = null;
    q.textos = escura ? [() => visor.parentElement.getBoundingClientRect()] : []; const beira = () => { if (visor) { const v = visor.parentElement, a = v.getBoundingClientRect(), b = visor.getBoundingClientRect(); q.margem = v.offsetLeft; q.sob = v.offsetTop+v.offsetHeight; q.num = v.offsetTop+b.bottom-a.top; } };   /* sob = onde acaba o placar; num = onde acaba só o número */
    const mostra = () => { const f = cena.em(s, q); q.sujo = true; if (visor && visor.textContent !== f.visor) visor.textContent = f.visor; if (nota && nota.textContent !== f.nota) nota.textContent = f.nota; };
    if (escura) Object.assign(q.op, LUAR, cena.sala); else segueLuz(q); beira(); q.mede(); mostra(); aoVer(el, .35, () => { toca = true; });
    entra({ q, anda(dt) { if (!toca || s >= 1) return false; s = Math.min(1, s+dt/cena.dura); mostra(); return true; }, depois() { poe(mira ? [...rs, mira] : rs, q, s); }, mudou() { esquece(rs); beira(); mostra(); } });
    if (cena.acha) {
      const [bico] = rotulos($('.rotulos', el), [{ em: [0, 0, 0], h: 22, txt: '' }]); bico.d.classList.add('bico');
      const olha = (ev) => { const r = q.c.getBoundingClientRect(), n = s >= 1 && ev ? cena.acha(q, ev.clientX-r.left, ev.clientY-r.top, ev.pointerType === 'mouse' ? 0 : .35) : null; if ((n && n.i) === (mira && mira.i)) return;
        if (n) { bico.d.firstChild.innerHTML = n.txt; bico.em = n.em; bico.l = 0; bico.i = n.i; mira = bico; q.mira = n.i; } else { mira = null; q.mira = undefined; bico.d.classList.remove('on'); bico.on = null; } el.classList.toggle('mira', !!n); mostra(); pede(); };
      el.addEventListener('pointermove', olha); el.addEventListener('pointerdown', olha); el.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') olha(null); });
    }
  } else if (nome === 'legenda') {
    const vaos = $$('[data-peca]', el), poePecas = () => { const p = q.c.parentElement.getBoundingClientRect(); if (!q.cssW) return; cena.arruma(q, vaos.map((v) => { const r = v.getBoundingClientRect(); return [r.left-p.left+('esq' in v.dataset ? r.height*.205 : r.width*(+v.dataset.x || .5)), r.bottom-p.top-r.height*.13, r.height, +v.dataset.peca]; })); q.sujo = true; };
    let rs = []; const nomes = () => { poePecas(); const h = cena.horas(q); if (h.length !== rs.length) rs = rotulos($('.rotulos', el), h); else h.forEach((n, i) => { rs[i].em = n.em; }); esquece(rs); };
    q.textos = $$(':scope > div > p', el).map((p) => p.parentElement); q.mede(); segueLuz(q); nomes(); entra({ q, depois() { poe(rs, q, 0); }, mudou: nomes });
  } else if (nome === 'encaixe') {   /* a peça endireita enquanto o link está na mira, ou com um toque nela */
    let t = 0, alvo = 0; const pinta = () => { cena.em(t, q); q.sujo = true; }, quer = (v) => { alvo = v; pede(); };
    q.textos = $$('.fala,.prosa', el.parentElement); q.mede(); segueLuz(q); q.op.luz = Bancada.sol(Luz.dia, 15.2); pinta();
    entra({ q, anda(dt) { if (t === alvo) return false; t = seco() ? alvo : alvo > t ? Math.min(alvo, t+dt/.95) : Math.max(alvo, t-dt/.7); pinta(); return true; }, mudou: pinta });
    for (const a of $$('.prosa a', el.parentElement)) for (const [ev, v] of [['pointerenter', 1], ['focus', 1], ['pointerleave', 0], ['blur', 0]]) a.addEventListener(ev, () => quer(v));
    el.addEventListener('click', () => quer(alvo ? 0 : 1));
  }
}
/* ---- o menu some na descida e volta quando quem lê sobe a página ---- */
for (const topo of $$('.topo')) {
  let antes = scrollY, soma = 0, solto = false;
  const solta = (v) => { if (v === solto) return; if (v && getComputedStyle(topo).position === 'relative') topo.parentElement.style.paddingTop = topo.offsetHeight+'px'; if (!v) { topo.parentElement.style.paddingTop = ''; topo.classList.remove('volta'); } solto = v; topo.classList.toggle('solto', v); };
  addEventListener('scroll', () => { if (!topo.getClientRects().length) return; const y = scrollY, d = y-antes; antes = y; soma = Math.sign(d) === Math.sign(soma) ? soma+d : d;
    if (y < 8) return solta(false); if (soma > 16) { topo.classList.remove('volta'); if (y > 160) solta(true); } else if (soma < -16 && solto) topo.classList.add('volta'); }, { passive: true });
}
/* prepara a próxima cena antes de ela chegar, sem segurar a página */
(window.requestIdleCallback || setTimeout)(() => { for (const el of $$('[data-cena]')) Bancada.aquece(C[el.dataset.cena]); });
window.Palco = { atores, pede };
})();
