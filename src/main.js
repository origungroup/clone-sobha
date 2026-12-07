import Lenis from 'lenis';
import { Ribbon, Worlds, Carousel, clamp, mix, smooth } from './gl.js';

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

/* ---------- mapa fictício ---------- */
{
  const coast = 'M-300 1000C-120 840 40 900 150 760S330 640 420 560 520 400 600 330 690 170 780 110 900 -60 980 -220';
  const road = d => `<path d="${d}" fill="none" stroke="#4a4a4a" stroke-width="1"/>`;
  let roads = '';
  for (let i = 1; i < 9; i++) roads += road(`M${-160 + i * 130} 1100C${40 + i * 120} ${880 - i * 12} ${330 + i * 95} ${690 - i * 22} ${560 + i * 92} ${400 + i * 8}S${860 + i * 70} ${60 + i * 20} ${1080 + i * 85} -200`);
  for (let i = 0; i < 8; i++) roads += road(`M${130 + i * 105} ${770 - i * 92}C${420 + i * 90} ${830 - i * 60} ${760 + i * 60} ${720 - i * 70} ${1020} ${760 - i * 84}S1500 ${880 - i * 110} 1800 ${760 - i * 90}`);
  $('#coast').innerHTML = `<rect x="-600" y="-500" width="2800" height="2000" fill="#000"/>${roads}
    <path d="${coast}L-600 -300L-600 1000Z" fill="#242323"/><path d="${coast}" fill="none" stroke="#3b3b3b"/>
    <path d="M300 300c30-40 80-30 90 10s-20 70-60 66-56-44-30-76Z" fill="#000"/><path d="M120 560c20-18 50-12 54 10s-18 34-38 30-32-26-16-40Z" fill="#000"/>`;
  const L = [['Farol', 238, 590], ['Ilha do Norte', 345, 338], ['Marina', 486, 520], ['Praia Longa', 640, 338], ['Mirante', 742, 420], ['Jardim Botânico', 560, 690], ['Aeroporto', 420, 850]];
  $('.loc__labels').innerHTML = L.map(([t, x, y]) => `<circle cx="${x}" cy="${y}" r="2.5" fill="#fff"/><text x="${x + 10}" y="${y + 4}">${t}</text>`).join('') + '<text class="big" x="760" y="560">CENTRO</text><text class="big" x="900" y="90">NORTE</text>';
  const S = [['Casas', 'Enseada', 'Entre a areia e a mata, em ruas sem saída. O mar fica a uma caminhada curta, e a manhã começa pelo jardim.'],
    ['Coberturas', 'Marina', 'De frente para os barcos, nos últimos andares. A cidade fica perto o bastante para ser usada e longe o bastante para não ser ouvida.'],
    ['Mansões', 'Mirante', 'No ponto mais alto do percurso, com terreno para recuar a casa e deixar a vista em primeiro plano.'],
    ['Casas', 'Praia Longa', 'Uma faixa de areia aberta e um bairro que vive o ano inteiro, com tudo o que a semana pede a poucos minutos.']];
  $('.loc__slides').innerHTML = S.map(([a, b, p]) => `<article><header class="small"><span>${a}</span><span>${b}</span></header><h3 class="h2">${b}</h3><p>${p}</p></article>`).join('');
}
const PINS = [[455, 560], [486, 520], [742, 420], [640, 338]];
const CAMS = [[1.15, 60, 30], [1.3, 40, 20], [1.45, -190, 60], [1.6, -100, 170]];

/* ---------- vídeos: tocam só quando visíveis ---------- */
const vio = new IntersectionObserver(es => es.forEach(({ target: v, isIntersecting: on }) => {
  if (calm) return;
  if (on) { if (!v.src) v.src = `${import.meta.env.BASE_URL}media/${v.dataset.video}.mp4`; v.play().catch(() => {}); } else v.pause();
}), { rootMargin: '10%' });
$$('video').forEach(v => vio.observe(v));

/* ---------- cenas ---------- */
const ribbons = Object.fromEntries($$('[data-ribbon]').map(c => [c.dataset.ribbon, new Ribbon(c)]));
const worlds = new Worlds($('.worlds__stage canvas')), carousel = new Carousel($('.select__stage canvas'));

const lenis = new Lenis({ lerp: calm ? 1 : .075, wheelMultiplier: .9, smoothWheel: !calm });
lenis.stop();
if (import.meta.env.DEV) window.lenis = lenis;

const near = r => r.bottom > -VH * .2 && r.top < VH * 1.2;
// progresso do trecho preso: 0 quando encosta no topo, 1 quando solta
const pin = el => { const r = el.getBoundingClientRect(); return { r, p: clamp(-r.top / Math.max(1, r.height - VH)), on: near(r) }; };
const E = { trio: $('.trio'), worlds: $('.worlds__pin'), tenets: $('.tenets__pin'), rail: $('.rail__pin'), select: $('.select'), loc: $('.loc__pin'), quotes: $('.quotes'), contact: $('.contact__pin'), hero: $('.hero'), under: $('.under') };
const pars = $$('[data-par]').map(f => ({ f, i: $('img', f) })), hpars = $$('[data-hpar]').map(f => ({ f, i: $('img', f) })), slides = $$('[data-slide]');
const track = $('.rail__track'), reel = $('.reel'), names = $$('.worlds__names span'), arts = $$('.loc__slides article'), bars = $$('.loc__bars i'), qs = $$('.quotes__list p');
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

  if (y < VH * 1.1) { ribbons.hero.render(t); T($('.hero__title'), `translateY(${-y * .08}px)`); }
  if (root.classList.contains('menu-open')) ribbons.menu.render(t);
  for (const k of ['still', 'veil', 'light']) if (near(ribbons[k].canvas.getBoundingClientRect())) ribbons[k].render(0);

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
    [[.3, .5], [.56, .74], [.8, 2]].forEach(([a, z], i) => { const i1 = smooth(a, a + .06, p), o1 = smooth(z, z + .05, p); T(names[i], `translateY(${(1 - i1) * 140 - o1 * 140}%)`); O(names[i], i1 * (1 - o1)); });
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
  { const r = E.select.getBoundingClientRect(); if (near(r)) carousel.render(clamp((VH - r.top) / (r.height + VH)), t, calm ? 0 : lenis.velocity); }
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
