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
    this.ready = Promise.all(['mar', 'rio', 'montanha'].map(n => tex(`${import.meta.env.BASE_URL}media/${n}.webp`))).then(ts => {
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
    const names = ['cozinha', 'dining', 'gourmet', 'bedroom', 'living', 'penthouse', 'petals'], R = 4; this.n = names.length;
    this.ready = Promise.all(names.map(n => tex(`${import.meta.env.BASE_URL}media/${n}.webp`))).then(ts => ts.forEach((t, i) => {
      const arc = Math.PI * 2 / names.length * .74, hgt = R * arc * 9 / 16;
      const geo = new THREE.CylinderGeometry(R, R, hgt, 32, 1, true, -arc / 2, arc);
      // recorta qualquer proporção para 16:9, sem deformar
      const a = t.image.width / t.image.height; if (a < 16 / 9) { t.repeat.y = a * 9 / 16; t.offset.y = (1 - t.repeat.y) * .4; }
      const mk = (side, back) => {
        const tx = back ? t.clone() : t; if (back) { tx.wrapS = THREE.RepeatWrapping; tx.repeat.x = -1; tx.needsUpdate = true; }
        const mat = new THREE.MeshBasicMaterial({ map: tx, side, color: back ? 0x4a4a4a : 0xffffff });
        const m = new THREE.Mesh(geo, mat); m.rotation.y = i / names.length * Math.PI * 2; this.g.add(m);
      };
      mk(THREE.FrontSide, false); mk(THREE.BackSide, true);
    }));
  }
  // step: posição contínua na fila de casas (0 = primeira de frente)
  render(step, p) {
    if (!fit(this.r, this.cam, this.canvas)) return;
    const tall = this.cam.aspect < 1;
    this.cam.position.set(0, 0, tall ? 11 : 8.2);
    this.g.rotation.y = -step / this.n * Math.PI * 2;
    this.tilt.rotation.z = mix(-.14, .12, p); this.tilt.rotation.x = .09; this.tilt.position.y = tall ? .9 : .95;
    this.r.render(this.scene, this.cam);
  }
}
export { clamp, mix, smooth };
