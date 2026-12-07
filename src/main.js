import Lenis from 'lenis';
import { Worlds, Carousel, clamp, mix, smooth } from './gl.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const desk = matchMedia('(min-width: 980px)');
let VH = innerHeight, VW = root.clientWidth;

/* ---------- texto: caracteres e linhas ---------- */
$$('[data-chars]').forEach(el => {
  let i = 0; const label = el.innerText.replace(/\s+/g, ' ');
  const out = document.createElement('span'); out.setAttribute('aria-hidden', 'true');
  el.childNodes.forEach(n => {
    if (n.nodeName === 'BR') return out.append(document.createElement('br'));
    const words = n.textContent.trim().split(/\s+/).filter(Boolean);
    // na fonte cursiva as letras se ligam: revela a palavra inteira
    const joined = el.classList.contains('script');
    words.forEach((w, k) => {
      const s = document.createElement('span'); s.className = 'wd';
      (joined ? [w] : [...w]).forEach(c => { const b = document.createElement('span'); b.className = 'ch'; b.style.setProperty('--i', i++); b.textContent = c; s.append(b); });
      out.append(s); if (k < words.length - 1) out.append(' ');
    });
  });
  const sr = document.createElement('span'); sr.textContent = label; sr.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)';
  el.replaceChildren(sr, out);
});
$$('[data-lines]').forEach(el => {
  const lines = el.innerHTML.split(/<br\s*\/?>/i);
  el.innerHTML = lines.map((l, i) => `<span class="ln"><span style="--i:${i}">${l.trim()}</span></span>`).join(' ');
});
const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in-view'); seen.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });

/* ---------- esquema da foz: mar a leste, montanha a oeste, rio no meio ---------- */
{
  const line = (d, c, w = 1) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
  const north = 'M690 -500C700 -200 640 0 625 160S640 380 668 452', south = 'M664 486C640 560 650 650 690 720S800 800 862 742 950 700 990 760 960 900 900 1000 900 1300 900 1500';
  const river = 'M-600 640C-300 560 -140 640 40 570S260 600 380 520 560 500 690 468';
  let g = `<rect x="-600" y="-500" width="2800" height="2000" fill="#24262a"/>
    <path d="${north}L664 486${south.slice(south.indexOf('C'))}L-600 1500L-600 -500Z" fill="#050505"/>`;
  // curvas de nível da serra
  for (let k = 0; k < 9; k++) { const x = 150 - k * 42; g += line(`M${x + 40} -500C${x - 60} -300 ${x + 70} -120 ${x} 60S${x + 60} 320 ${x - 20} 470`, '#2f2d2a') + line(`M${x - 30} 700C${x + 50} 820 ${x - 60} 960 ${x + 10} 1100S${x} 1400 ${x} 1500`, '#2f2d2a'); }
  // malha de ruas da Meia Praia, paralela à praia
  for (let k = 0; k < 5; k++) { const x = 590 - k * 46; g += line(`M${x + 60} -500C${x + 70} -200 ${x + 12} 0 ${x} 160S${x + 6} 350 ${x + 14} ${470 + k * 8}`, '#35332f'); }
  for (let k = 0; k < 16; k++) { const y = 430 - k * 52; g += line(`M390 ${y + 22}L${632 + Math.max(0, k - 6) * 5} ${y - 4}`, '#2a2825'); }
  g += line(river, '#24262a', 30) + line(north, '#5b574f') + line(south, '#5b574f') + '<path d="M1010 560c22-26 62-20 66 8s-24 44-48 38-36-28-18-46Z" fill="#050505" stroke="#5b574f"/>';
  $('#coast').innerHTML = g;
  const L = [['Ocean Hill', 575, 452, -1], ['Píer Oporto', 700, 440, 1], ['Caixa d\'Aço', 925, 745, 1], ['Ilha de Porto Belo', 1040, 585, 1], ['Perequê', 560, 560, 0]];
  $('.loc__labels').innerHTML = L.map(([t, x, y, d]) => `<circle cx="${x}" cy="${y}" r="2.5" fill="#fff"/><text x="${x + (d < 0 ? -42 : 12)}" y="${y + 4}" ${d < 0 ? 'text-anchor="end"' : ''}>${t}</text>`).join('')
    + '<text class="big" x="470" y="200">MEIA PRAIA</text><text class="big" x="60" y="330">MATA ATLÂNTICA</text><text class="big" x="800" y="260">ATLÂNTICO</text><text x="180" y="540">Rio Perequê</text><text class="big" x="480" y="760">PORTO BELO</text>';
  const S = [['O endereço', 'Itapema, SC', 'A foz', 'O Ocean Hill fica na margem do Rio Perequê, na Meia Praia, divisa entre Itapema e Porto Belo. Um endereço que se explica pela geografia.'],
    ['O vizinho', 'Itapema, SC', 'Píer Oporto', 'O píer, com o Hard Rock Café, é uma parceria entre a Prefeitura de Itapema e empresas privadas. O Píer Oporto também anunciou uma passarela de 65 m sobre o rio.'],
    ['O passeio', 'Porto Belo, SC', 'Caixa d\'Aço', 'Saindo pelo rio, a enseada do Caixa d\'Aço fica a poucos minutos de jet ski.'],
    ['A outra margem', 'Porto Belo, SC', 'Perequê', 'Em Porto Belo, a Prefeitura e a ACIP conduzem por etapas o Masterplan do Perequê, com orla, molhes, marina e avenidas.']];
  $('.loc__slides').innerHTML = S.map(([a, c, b, p]) => `<article><header class="small"><span>${a}</span><span>${c}</span></header><h3 class="h2">${b}</h3><p>${p}</p></article>`).join('');
}
const PINS = [[575, 452], [700, 440], [925, 745], [560, 560]];
const CAMS = [[1.35, -30, 20], [1.6, -90, 30], [1.15, -120, -90], [1.45, -10, -60]];

/* ---------- vídeos: tocam só quando visíveis ---------- */
const vio = new IntersectionObserver(es => es.forEach(({ target: v, isIntersecting: on }) => {
  if (calm) return;
  if (on) { if (!v.src) v.src = `${import.meta.env.BASE_URL}media/${v.dataset.video}.mp4`; v.play().catch(() => {}); } else v.pause();
}), { rootMargin: '10%' });
$$('video').forEach(v => vio.observe(v));

/* ---------- cenas ---------- */
const texs = $$('.tex i');
const worlds = new Worlds($('.worlds__stage canvas')), carousel = new Carousel($('.select__stage canvas'));

const lenis = new Lenis({ lerp: calm ? 1 : .075, wheelMultiplier: .9, smoothWheel: !calm });
lenis.stop();
if (import.meta.env.DEV) window.lenis = lenis;

const near = r => r.bottom > -VH * .2 && r.top < VH * 1.2;
// progresso do trecho preso: 0 quando encosta no topo, 1 quando solta
const pin = el => { const r = el.getBoundingClientRect(); return { r, p: clamp(-r.top / Math.max(1, r.height - VH)), on: near(r) }; };
const E = { trio: $('.trio'), worlds: $('.worlds__pin'), tenets: $('.tenets__pin'), rail: $('.rail__pin'), select: $('.select'), loc: $('.loc__pin'), quotes: $('.quotes'), contact: $('.contact__pin'), hero: $('.hero'), under: $('.under') };
const pars = $$('[data-par]').map(f => ({ f, i: $('img', f) })), hpars = $$('[data-hpar]').map(f => ({ f, i: $('img', f) })), slides = $$('[data-slide]');
const track = $('.rail__track'), reel = $('.reel'), names = $$('.worlds__names span'), arts = $$('.loc__slides article'), bars = $$('.loc__bars i'), qs = $$('.quotes__list > div'), homes = $$('.homes article'), wtx = $$('.worlds__txt p');
const themed = $$('main section[data-theme], footer');
const T = (el, s) => { el.style.transform = s; }, O = (el, o) => { el.style.opacity = o; el.style.visibility = o < .005 ? 'hidden' : 'visible'; };

function resize() {
  VH = innerHeight; VW = root.clientWidth;
  E.rail.style.height = desk.matches ? `${track.scrollWidth - VW + VH}px` : '';
}

function frame(ms) {
  lenis.raf(ms);
  const t = ms / 1000, y = lenis.scroll;
  root.classList.toggle('scrolled', y > 120);

  // cabeçalho acompanha o fundo da seção sob ele
  let th = 'dark';
  for (const s of themed) { const r = s.getBoundingClientRect(); if (r.top <= 36 && r.bottom > 36) th = s.dataset.theme; }
  const hd = $('.header'); if (hd.dataset.theme !== th) hd.dataset.theme = th;

  if (y < VH * 1.1) T($('.hero__title'), `translateY(${-y * .08}px)`);
  // a areia desliza um pouco mais devagar que a página
  for (const i of texs) { const r = i.parentElement.getBoundingClientRect(); if (near(r)) i.style.setProperty('--ty', `${clamp(r.top / (r.height + VH), -1, 1) * 7}%`); }

  for (const { f, i } of pars) { const r = f.getBoundingClientRect(); if (near(r)) T(i, `translateY(${(clamp((r.top + r.height) / (VH + r.height)) - .5) * 12}%) scale(1.14)`); }
  for (const s of slides) { const r = s.parentElement.getBoundingClientRect(); if (near(r)) T(s, `translateY(${(r.top / VH) * -20 * (s.dataset.slide === '-1' ? -1 : 1)}%)`); }

  { // trio: a imagem central cresce ao entrar e afasta as laterais
    const r = E.trio.getBoundingClientRect();
    if (near(r)) {
      const a = 1 - smooth(0, VH * .9, r.top), m = $('.trio__main'), k = mix(1, 1.223, a), out = (k - 1) * m.offsetWidth / 2;
      T(m, `scale(${k})`); T(m.firstElementChild, `scale(${mix(1.12, 1, a)})`);
      T($('.trio__side.l'), `translateX(${-out}px)`); T($('.trio__side.r'), `translateX(${out}px)`);
    }
  }
  { const { p, on } = pin(E.worlds); if (on) {
    worlds.render(p);
    const up = smooth(0, .2, p); T($('.worlds__title'), `translateY(${-up * 36}vh)`); O($('.worlds__title'), 1 - smooth(.17, .25, p));
    const hud = $('.worlds__hud'); O(hud, smooth(.28, .34, p)); hud.style.setProperty('--p', smooth(.3, 1, p));
    const k = p < .55 ? 0 : p < .79 ? 1 : 2, b = $('b', hud); if (b.textContent !== String(k + 1)) b.textContent = k + 1;
    [[.3, .5], [.56, .74], [.8, 2]].forEach(([a, z], i) => { const i1 = smooth(a, a + .06, p), o1 = smooth(z, z + .05, p); T(names[i], `translateY(${(1 - i1) * 140 - o1 * 140}%)`); O(names[i], i1 * (1 - o1)); O(wtx[i], i1 * (1 - o1)); });
  } }
  { const { p, on } = pin(E.tenets); if (on) { // cartão sobe em 1/3 da largura e abre até virar a página
    const g = smooth(.42, .92, p), s = mix(desk.matches ? 1 / 3 : .8, 1, g), c = $('.card');
    T(c, `translateY(${mix(102, mix(34, 0, g), smooth(0, .42, p))}svh) scale(${s})`);
    T($('.tenets__bg'), `scale(${mix(1.12, 1, p)})`);
  } }
  if (desk.matches) { const { r, on } = pin(E.rail); if (on) {
    const x = clamp(-r.top, 0, r.height - VH); T(track, `translate3d(${-x}px,0,0)`);
    for (const { f, i } of hpars) { const q = f.getBoundingClientRect(); if (q.right > -50 && q.left < VW + 50) T(i, `translateX(${(clamp((q.left + q.width) / (VW + q.width)) - .5) * -14}%) scale(1.16)`); }
    const q = reel.getBoundingClientRect(), k = reel.firstElementChild; if (q.right > 0 && q.left < VW) T(k, `translateY(${-(k.offsetHeight - VH) * clamp((VW - q.left) / (VW + q.width))}px)`);
  } }
  { const { p, on } = pin(E.select); if (on) { // cada parada do carrossel é uma casa
    const n = homes.length, q = Math.min(p * n, n - .001), i = Math.floor(q), f = i + smooth(.72, 1, q - i) * (i < n - 1 ? 1 : 0);
    carousel.render(f, p); const k = Math.round(f);
    homes.forEach((h, j) => h.classList.toggle('on', j === k)); const c = $('.select__n'), tx = `${k + 1} / ${n}`; if (c.textContent !== tx) c.textContent = tx;
  } }
  { const { p, on } = pin(E.loc); if (on) {
    O($('.loc__title'), 1 - smooth(.04, .14, p));
    const q = clamp((p - .3) / .7) * 4, i = Math.min(3, Math.floor(q)), f = smooth(0, .35, q - i), a = CAMS[Math.max(0, i - 1)], b = CAMS[i], z0 = smooth(0, .25, p);
    const cam = [0, 1, 2].map(j => mix([1.5, -220, 100][j], mix(a[j], b[j], f), z0));
    const A = PINS[Math.max(0, i - 1)], B = PINS[i], px = mix(A[0], B[0], f), py = mix(A[1], B[1], f);
    // no celular a câmera segue o marcador, na metade livre acima do cartão
    const tx = desk.matches ? cam[1] + (1 - cam[0]) * 560 : 720 - px * cam[0], ty = desk.matches ? cam[2] + (1 - cam[0]) * 450 : 235 - py * cam[0];
    $('.loc__cam').setAttribute('transform', `translate(${tx} ${ty}) scale(${cam[0]})`);
    O($('.loc__labels'), smooth(.14, .24, p)); $('.loc__map').style.opacity = mix(.6, 1, z0);
    const mk = $('.loc__pinmark'); mk.setAttribute('transform', `translate(${px} ${py}) scale(${1 / cam[0]})`); O(mk, smooth(.29, .33, p));
    T($('.loc__card'), `translateY(${(1 - smooth(.14, .3, p)) * 110}%)`);
    arts.forEach((n, k) => n.classList.toggle('on', k === i && p > .28)); bars.forEach((n, k) => n.style.setProperty('--p', clamp(q - k)));
  } }
  { const { p, on } = pin(E.quotes); if (on) { qs.forEach((n, k) => { const c = p * 3 - k, o = (k ? smooth(0, .2, c) : 1) * (k < 2 ? 1 - smooth(.8, 1, c) : 1); O(n, o); T(n, `translateY(${(1 - o) * (c < .5 ? 30 : -30)}px)`); }); $('.cursor').style.setProperty('--p', p); } }
  { const { p, on } = pin(E.contact); if (on) T($('.contact__stage img'), `scale(${mix(1.18, 1, p)})`); }
  requestAnimationFrame(frame);
}

/* ---------- interação ---------- */
const menu = $('#menu'), btn = $('.header__menu');
$$('nav a', menu).forEach((a, i) => a.style.setProperty('--i', i));
function toggle(open) {
  root.classList.toggle('menu-open', open); btn.setAttribute('aria-expanded', open); menu.inert = !open;
  $('span', btn).textContent = open ? 'Fechar' : 'Menu'; open ? lenis.stop() : lenis.start();
}
btn.addEventListener('click', () => toggle(!root.classList.contains('menu-open')));
addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('menu-open')) { toggle(false); btn.focus(); } });
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const to = $(a.getAttribute('href')); if (!to) return; e.preventDefault(); toggle(false);
  lenis.scrollTo(to.id === 'top' ? 0 : to, { duration: 2, immediate: calm, easing: x => 1 - Math.pow(1 - x, 4) });
}));
menu.setAttribute('data-lenis-prevent', '');
$('.footer').addEventListener('pointermove', e => { const r = $('.footer__t').getBoundingClientRect(); $('.footer__t').style.setProperty('--mx', `${e.clientX - r.left}px`); $('.footer__t').style.setProperty('--my', `${e.clientY - r.top}px`); });
$('.quotes__stage').addEventListener('pointermove', e => T($('.cursor'), `translate(${e.clientX}px,${e.clientY}px)`));

/* ---------- carregamento ---------- */
{
  const pre = $('.preloader'), jobs = [document.fonts.ready, worlds.ready, carousel.ready, ...$$('.trio img').map(i => i.decode())];
  let done = 0, shown = 0; jobs.forEach(j => Promise.resolve(j).catch(e => console.error(e)).finally(() => done++));
  const t0 = performance.now();
  const tick = () => {
    const goal = Math.min(done / jobs.length, (performance.now() - t0) / 1600); shown = Math.min(goal, shown + .03);
    pre.style.setProperty('--p', shown); $('.preloader__num').textContent = Math.round(shown * 100);
    if (shown < 1) return setTimeout(tick, 16);
    pre.classList.add('done'); lenis.start(); resize(); lenis.resize();
    $$('[data-chars],[data-lines]').forEach(e => seen.observe(e));
  };
  tick();
}
addEventListener('resize', resize); document.fonts.ready.then(resize); resize();
requestAnimationFrame(frame);
