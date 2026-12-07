import * as THREE from 'three';

const DPR = Math.min(devicePixelRatio, 1.75);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

function makeRenderer(canvas, alpha = false) {
  const r = new THREE.WebGLRenderer({ canvas, alpha, antialias: true, powerPreference: 'high-performance' });
  r.setPixelRatio(DPR);
  return r;
}
function fit(r, cam, canvas) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return false;
  if (canvas._w !== w || canvas._h !== h) {
    canvas._w = w; canvas._h = h;
    r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  }
  return true;
}

/* ---------- Fita: faixa espessa ao longo de uma curva, com fios paralelos ---------- */

// Estúdio de softboxes: é o reflexo deles que desenha a fita no escuro.
function studio(renderer, light) {
  const s = new THREE.Scene();
  s.background = new THREE.Color(light ? 0xe9e9e9 : 0x000000);
  const box = (x, y, z, w, h, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  if (light) { box(0, 8, 2, 10, 6, 1.6); box(-8, 0, 3, 3, 8, 1.3); box(6, -4, 4, 4, 4, .8); }
  else { box(-7, 2, 5, 3.2, 9, 3.2); box(6, 1, 6, 2.4, 9, 2.4); box(0, 9, 1, 10, 1.6, 6); box(1, -8, 4, 8, 1.2, 2.2); box(9, 2, -5, 2, 9, 3.5); box(-9, 0, -5, 2, 9, 2.5); }
  const p = new THREE.PMREMGenerator(renderer);
  const t = p.fromScene(s, .05).texture; p.dispose();
  return t;
}

function bandGeometry(curve, width, thick, twist, N = 420) {
  // perfil: retângulo de cantos arredondados
  const prof = [], r = thick / 2, hw = width / 2 - r, K = 8;
  for (let i = 0; i <= K; i++) { const a = -Math.PI / 2 + Math.PI * i / K; prof.push([hw + Math.cos(a) * r, Math.sin(a) * r]); }
  for (let i = 0; i <= K; i++) { const a = Math.PI / 2 + Math.PI * i / K; prof.push([-hw + Math.cos(a) * r, Math.sin(a) * r]); }
  const M = prof.length, pos = [], idx = [];
  const p = new THREE.Vector3(), t = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i <= N; i++) {
    const u = i / N; curve.getPoint(u, p); curve.getTangent(u, t);
    b.copy(up).addScaledVector(t, -up.dot(t)).normalize(); n.crossVectors(t, b);
    const a = twist(u); const c = Math.cos(a), s = Math.sin(a);
    for (const [x, y] of prof) {
      const bx = x * c - y * s, ny = x * s + y * c;
      pos.push(p.x + b.x * bx + n.x * ny, p.y + b.y * bx + n.y * ny, p.z + b.z * bx + n.z * ny);
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
    const a = i * M + j, c = i * M + (j + 1) % M, d = a + M, e = c + M; idx.push(a, d, c, c, d, e);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

const POSES = {
  hero: { cam: [0, 0, 7.4], rot: [.18, -.35, .1], live: true },
  menu: { cam: [0, .2, 6.6], rot: [.1, .5, -.12], live: true },
  still: { cam: [-1.5, .6, 7], rot: [.2, 2.4, .25], dim: .45 },
  veil: { cam: [.4, .6, 4.6], rot: [.2, .9, .9], dim: .4 },
  light: { cam: [.6, .2, 5.4], rot: [.25, .4, -.35], light: true },
};

export class Ribbon {
  constructor(canvas) {
    this.canvas = canvas; this.pose = POSES[canvas.dataset.ribbon];
    const L = this.pose.light;
    this.r = makeRenderer(canvas); this.r.toneMapping = L ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(L ? 0xffffff : 0x000000);
    this.scene.environment = studio(this.r, L);
    this.cam = new THREE.PerspectiveCamera(38, 1, .1, 60); this.cam.position.set(...this.pose.cam);
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const a = i / 14 * Math.PI * 3.6 - 1.2, y = mix(4.2, -4.2, i / 14);
      pts.push(new THREE.Vector3(Math.cos(a) * (2.5 + .3 * Math.sin(i * .6)), y, Math.sin(a) * 1.9));
    }
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const mat = new THREE.MeshPhysicalMaterial(L ? { color: 0xffffff, roughness: .7, metalness: 0 } : { color: 0x3a3a3a, roughness: .34, metalness: 1, clearcoat: .5, clearcoatRoughness: .2 });
    const twist = u => Math.sin(u * 5) * .22 + .1;
    this.g = new THREE.Group();
    this.g.add(new THREE.Mesh(bandGeometry(curve, 1.15, .13, twist), mat));
    const wire = new THREE.MeshStandardMaterial({ color: L ? 0xe2e2e2 : 0x8a8a8a, roughness: .3, metalness: L ? 0 : 1 });
    for (const [s, o] of [[1.1, .12], [1.17, -.22]]) {
      const c2 = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p.x * s, p.y + o - .5, p.z * s)), false, 'centripetal');
      this.g.add(new THREE.Mesh(new THREE.TubeGeometry(c2, 400, .006, 6), wire));
    }
    this.g.rotation.set(...this.pose.rot); this.scene.add(this.g);
    if (this.pose.dim) this.scene.environmentIntensity = this.pose.dim;
    if (L) { const d = new THREE.DirectionalLight(0xffffff, 1.1); d.position.set(-3, 5, 4); this.scene.add(d); this.scene.environmentIntensity = .72; this.scene.fog = new THREE.Fog(0xffffff, 3, 9); }
    else this.scene.fog = new THREE.Fog(0x000000, 5.5, 10.5);
  }
  render(t) {
    if (!fit(this.r, this.cam, this.canvas)) return;
    const size = this.canvas._w + 'x' + this.canvas._h;
    if (!this.pose.live && this.drawn === size) return;
    this.drawn = size;
    const tall = this.cam.aspect < 1;
    this.cam.position.z = this.pose.cam[2] * (tall ? .95 : 1);
    if (this.pose.live) {
      this.g.rotation.y = this.pose.rot[1] + t * .07;
      this.g.position.y = Math.sin(t * .12) * .5;
      this.scene.environmentRotation.y = t * .22;
      this.scene.environmentRotation.x = Math.sin(t * .17) * .4;
    }
    this.r.render(this.scene, this.cam);
  }
}

/* ---------- Planos com imagem ---------- */

const loader = new THREE.TextureLoader();
const tex = src => new Promise((ok, no) => loader.load(src, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; ok(t); }, undefined, no));

const worldsMat = map => new THREE.ShaderMaterial({
  uniforms: { map: { value: map }, uBend: { value: 1 } },
  vertexShader: `uniform float uBend; varying vec2 vUv;
    void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); w.z+=uBend*w.x*w.x*.07; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform sampler2D map; varying vec2 vUv;
    void main(){ gl_FragColor=texture2D(map,vUv);
      #include <colorspace_fragment>
    }`,
});

export class Worlds {
  constructor(canvas) {
    this.canvas = canvas; this.r = makeRenderer(canvas, true);
    this.r.setClearColor(0, 0);
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(40, 1, .1, 50); this.cam.position.z = 5;
    this.ready = Promise.all(['villa1', 'villa2', 'penthouse'].map(n => tex(`${import.meta.env.BASE_URL}media/${n}.webp`))).then(ts => {
      this.m = ts.map((t, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 9 / 16, 48, 1), worldsMat(t)); m.renderOrder = i; m.material.depthTest = false; this.scene.add(m); return m; });
    });
  }
  // p: 0..1 — fila curva que atravessa a tela, depois cada mundo ocupa a metade de cima
  render(p) {
    if (!this.m || !fit(this.r, this.cam, this.canvas)) return;
    const H = 2 * 5 * Math.tan(20 * Math.PI / 180), W = H * this.cam.aspect;
    const grow = smooth(.16, .3, p), slide = smooth(0, .2, p);
    const small = Math.min(W * .51, 4.2), full = Math.max(W, H * .5 * 16 / 9) * 1.02, w = mix(small, full, grow), h = w * 9 / 16;
    const half = this.canvas._h * grow / 2;
    this.r.setScissorTest(false); this.r.clear();
    this.r.setScissor(0, half, this.canvas._w, this.canvas._h - half); this.r.setScissorTest(true);
    const gap = small * 1.2;
    this.m.forEach((m, i) => {
      const u = m.material.uniforms, off = [0, -1, 1][i];
      const x = mix(W * 1.1, 0, slide) + off * gap * (1 + grow * 2.2);
      const yStart = -H * .065, yFull = H / 2 - h / 2;
      const step = i === 0 ? 1 : smooth([0, .5, .74][i], [0, .6, .84][i], p);
      m.scale.set(w, w, 1);
      if (i && grow > .98) { // troca vertical entre mundos
        m.position.set(0, mix(yFull - h, yFull, step), 0); u.uBend.value = 0; m.visible = step > 0;
      } else { m.position.set(x, mix(yStart, yFull, grow), 0); u.uBend.value = 1 - grow; m.visible = true; }
    });
    this.r.render(this.scene, this.cam);
  }
}

export class Carousel {
  constructor(canvas) {
    this.canvas = canvas; this.r = makeRenderer(canvas, true); this.r.setClearColor(0, 0);
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(42, 1, .1, 60);
    this.g = new THREE.Group(); this.tilt = new THREE.Group(); this.tilt.add(this.g); this.scene.add(this.tilt);
    const names = ['bedroom', 'penthouse', 'petals', 'atrium', 'terrace', 'pool', 'top', 'cinema', 'gym'], R = 4;
    this.ready = Promise.all(names.map(n => tex(`${import.meta.env.BASE_URL}media/${n}.webp`))).then(ts => ts.forEach((t, i) => {
      const arc = Math.PI * 2 / names.length * .74, hgt = R * arc * 9 / 16;
      const geo = new THREE.CylinderGeometry(R, R, hgt, 32, 1, true, -arc / 2, arc);
      if (t.image.width / t.image.height < 1.5) { t.repeat.y = .75; t.offset.y = .125; }
      const mk = (side, back) => {
        const tx = back ? t.clone() : t; if (back) { tx.wrapS = THREE.RepeatWrapping; tx.repeat.x = -1; tx.needsUpdate = true; }
        const mat = new THREE.MeshBasicMaterial({ map: tx, side, color: back ? 0x4a4a4a : 0xffffff });
        const m = new THREE.Mesh(geo, mat); m.rotation.y = i / names.length * Math.PI * 2; this.g.add(m);
      };
      mk(THREE.FrontSide, false); mk(THREE.BackSide, true);
    }));
  }
  render(p, t, vel) {
    if (!fit(this.r, this.cam, this.canvas)) return;
    const tall = this.cam.aspect < 1;
    this.cam.position.set(0, 0, tall ? 10.5 : 7.4);
    this.spin = (this.spin || 0) + .0016 + clamp(vel, -60, 60) * .00012;
    this.g.rotation.y = -this.spin - p * 1.4;
    this.tilt.rotation.z = mix(-.3, .2, p); this.tilt.rotation.x = mix(.16, -.1, p);
    this.tilt.position.y = mix(-1.2, 1.3, p) * .6 + .35;
    this.r.render(this.scene, this.cam);
  }
}
export { clamp, mix, smooth };
