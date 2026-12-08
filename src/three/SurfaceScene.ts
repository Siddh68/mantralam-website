/**
 * SurfaceScene — one procedural architectural bay that is "finished" with real
 * Mantra Lam / Mystic / Rattanex surfaces. Shared by the cinematic hero
 * (scroll-scrubbed) and the Material Studio (interactive).
 *
 * Everything is procedural geometry (no GLB download). The only assets are the
 * small product textures in /public/textures (genuine product photography).
 *
 * Performance contract:
 *  - renders only when something changed (progress, pointer, texture, resize)
 *  - stops completely when paused (offscreen / hidden tab)
 *  - adaptive pixel ratio: drops resolution if frames get slow
 *  - dispose() frees every GPU resource it created
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export type Tier = 'high' | 'mid' | 'low';
export type Zone = 'louver' | 'laminate' | 'feature' | 'cane';

export interface SceneOptions {
  tier: Tier;
  mode: 'hero' | 'studio';
  onFirstFrame?: () => void;
}

const BASE = import.meta.env.BASE_URL;
export const TEX = {
  louver: `${BASE}textures/louver-prive-9118.webp`,
  alabasterUnlit: `${BASE}textures/alabaster-413-unlit.webp`,
  alabasterLit: `${BASE}textures/alabaster-413-lit.webp`,
  laminate: `${BASE}textures/laminate-ml-8356.webp`,
  cane: `${BASE}textures/cane-rtx-star-dark.webp`,
  walnut: `${BASE}textures/laminate-axilam-1360.webp`,
};

// ---------------------------------------------------------------- easing
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const range = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ---------------------------------------------------------------- choreography
// Scroll progress 0..1 is split into chapters. Hero copy (React) uses the same table.
export const CHAPTERS = [
  { id: 'intro', from: 0.0, to: 0.13 },
  { id: 'louver', from: 0.13, to: 0.35 },
  { id: 'laminate', from: 0.35, to: 0.53 },
  { id: 'feature', from: 0.53, to: 0.73 },
  { id: 'cane', from: 0.73, to: 0.87 },
  { id: 'finale', from: 0.87, to: 1.0 },
] as const;

// Camera keyframes: [progress, position, target]. Interpolated with smooth Catmull-Rom.
const CAM_KEYS: Array<[number, THREE.Vector3Tuple, THREE.Vector3Tuple]> = [
  [0.0, [0.2, 1.55, 6.4], [0.0, 1.45, 0.0]],
  [0.12, [-0.6, 1.45, 4.6], [-0.8, 1.45, 0.0]],
  [0.24, [-2.9, 1.3, 3.3], [-1.75, 1.5, 0.0]],
  [0.34, [-2.1, 1.15, 3.4], [-1.3, 1.15, 0.0]],
  [0.44, [-0.1, 1.25, 3.2], [-0.2, 0.55, 0.2]],
  [0.53, [0.3, 1.3, 3.5], [0.35, 1.0, 0.0]],
  [0.64, [1.0, 1.5, 3.3], [0.95, 1.4, 0.0]],
  [0.74, [1.5, 1.45, 3.4], [2.0, 1.3, 0.2]],
  [0.84, [1.8, 1.35, 3.0], [2.45, 1.25, 0.3]],
  [1.0, [0.0, 1.6, 7.2], [0.0, 1.3, 0.0]],
];

export class SurfaceScene {
  readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private opts: SceneOptions;

  private sun!: THREE.DirectionalLight;
  private hemi!: THREE.HemisphereLight;
  private glow!: THREE.PointLight;
  private cove!: THREE.Mesh;
  private fins!: THREE.InstancedMesh;
  private finCount = 22;
  private sheet!: THREE.Mesh;
  private sheetTarget = new THREE.Vector3();
  private featureMat!: THREE.MeshStandardMaterial;
  private feature!: THREE.Mesh;
  private frame!: THREE.Mesh;
  private laminateMat!: THREE.MeshStandardMaterial;
  private louverMat!: THREE.MeshStandardMaterial;
  private caneMat!: THREE.MeshStandardMaterial;
  private canePanels: THREE.Mesh[] = [];
  private loader = new THREE.TextureLoader();
  private disposables: Array<{ dispose: () => void }> = [];
  private camPos: THREE.CatmullRomCurve3;
  private camTgt: THREE.CatmullRomCurve3;
  private camKeyT: number[];

  private target = 0; // requested progress
  private progress = -1; // displayed (damped) progress
  private pointer = new THREE.Vector2();
  private pointerDamped = new THREE.Vector2();
  private raf = 0;
  private running = false;
  private dirty = true;
  private firstFrameDone = false;
  private frameTimes: number[] = [];
  private dpr: number;
  private lastT = 0;

  // studio controls
  private assembled = 1;
  private evening = 0;
  private studioView: THREE.Vector3Tuple[] = [
    [0.3, 1.5, 5.6],
    [0.0, 1.25, 0.0],
  ];

  constructor(canvas: HTMLCanvasElement, opts: SceneOptions) {
    this.canvas = canvas;
    this.opts = opts;
    this.dpr = Math.min(window.devicePixelRatio || 1, opts.tier === 'high' ? 1.75 : 1.25);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: opts.tier === 'high',
      alpha: false,
      powerPreference: opts.tier === 'high' ? 'high-performance' : 'default',
      stencil: false,
    });
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Khronos PBR Neutral keeps product colours as close to the photographed albedo as possible.
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.camera = new THREE.PerspectiveCamera(36, 1, 0.05, 60);

    const keys = CAM_KEYS;
    this.camKeyT = keys.map((k) => k[0]);
    this.camPos = new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...k[1])), false, 'centripetal');
    this.camTgt = new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...k[2])), false, 'centripetal');

    this.build();
    this.resize();
  }

  // ---------------------------------------------------------------- textures
  private tex(url: string, repeat?: [number, number]) {
    const t = this.loader.load(url, () => this.invalidate());
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    if (repeat) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeat[0], repeat[1]);
    }
    this.disposables.push(t);
    return t;
  }

  private mat(params: THREE.MeshStandardMaterialParameters) {
    const m = new THREE.MeshStandardMaterial(params);
    this.disposables.push(m);
    return m;
  }

  private geo<T extends THREE.BufferGeometry>(g: T) {
    this.disposables.push(g);
    return g;
  }

  // ---------------------------------------------------------------- scene graph
  private build() {
    const { scene } = this;
    const high = this.opts.tier === 'high';

    // environment for soft reflections (generated once, tiny)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    scene.environment = env;
    scene.environmentIntensity = 0.22;
    this.disposables.push(env);
    scene.background = new THREE.Color('#efebe4');

    // lights
    this.hemi = new THREE.HemisphereLight('#f4efe7', '#8d857a', 0.32);
    scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight('#fff1dc', 2.4);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(high ? 2048 : 1024, high ? 2048 : 1024);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    const sc = this.sun.shadow.camera;
    sc.left = -4.2;
    sc.right = 4.2;
    sc.top = 3.6;
    sc.bottom = -0.6;
    sc.near = 0.5;
    sc.far = 18;
    scene.add(this.sun, this.sun.target);

    this.glow = new THREE.PointLight('#ffd9a8', 0, 4.5, 1.6);
    this.glow.position.set(0.85, 1.35, 0.6);
    scene.add(this.glow);

    // room shell
    const plaster = this.mat({ color: '#ddd6cb', roughness: 0.96, metalness: 0 });
    const wall = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(9, 3.2)), plaster);
    wall.position.set(0, 1.6, 0);
    wall.receiveShadow = true;
    scene.add(wall);

    const side = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(6, 3.2)), plaster);
    side.position.set(3.4, 1.6, 3);
    side.rotation.y = -Math.PI / 2;
    side.receiveShadow = true;
    scene.add(side);

    const floorMat = this.mat({ color: '#b9b2a7', roughness: 0.55, metalness: 0, envMapIntensity: 0.6 });
    const floor = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(14, 12)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 4);
    floor.receiveShadow = true;
    scene.add(floor);

    // skirting shadow gap
    const gapMat = this.mat({ color: '#2b2824', roughness: 0.9 });
    const gap = new THREE.Mesh(this.geo(new THREE.BoxGeometry(9, 0.012, 0.01)), gapMat);
    gap.position.set(0, 0.006, 0.005);
    scene.add(gap);

    // ceiling cove line (emissive, lights up at dusk)
    const coveMat = this.mat({ color: '#111', emissive: new THREE.Color('#ffd7a3'), emissiveIntensity: 0 });
    this.cove = new THREE.Mesh(this.geo(new THREE.BoxGeometry(9, 0.02, 0.02)), coveMat);
    this.cove.position.set(0, 3.12, 0.04);
    scene.add(this.cove);

    // ---- 1. LOUVERS: fins on a dark backing, left of centre
    this.louverMat = this.mat({ map: this.tex(TEX.louver), roughness: 0.62, metalness: 0 });
    const finGeo = this.geo(new THREE.BoxGeometry(0.07, 1, 0.045));
    finGeo.translate(0, 0.5, 0); // pivot at floor so scaling "rises" from the floor
    this.fins = new THREE.InstancedMesh(finGeo, this.louverMat, this.finCount);
    this.fins.castShadow = true;
    this.fins.receiveShadow = true;
    scene.add(this.fins);

    // ---- 2. LAMINATE: a low media unit; a laminate sheet slides onto its front
    const carcass = this.mat({ color: '#2c2723', roughness: 0.75 });
    const unit = new THREE.Mesh(this.geo(new THREE.BoxGeometry(2.6, 0.5, 0.46)), carcass);
    unit.position.set(-0.55, 0.32, 0.24);
    unit.castShadow = unit.receiveShadow = true;
    scene.add(unit);
    const plinth = new THREE.Mesh(this.geo(new THREE.BoxGeometry(2.5, 0.07, 0.4)), gapMat);
    plinth.position.set(-0.55, 0.035, 0.22);
    scene.add(plinth);
    const top = new THREE.Mesh(this.geo(new THREE.BoxGeometry(2.64, 0.03, 0.48)), this.mat({ map: this.tex(TEX.walnut, [3, 0.6]), roughness: 0.5 }));
    top.position.set(-0.55, 0.585, 0.24);
    top.castShadow = top.receiveShadow = true;
    scene.add(top);
    this.laminateMat = this.mat({ map: this.tex(TEX.laminate, [5.2, 1]), roughness: 0.72, metalness: 0 });
    this.sheet = new THREE.Mesh(this.geo(new THREE.BoxGeometry(2.6, 0.5, 0.008)), this.laminateMat);
    this.sheetTarget.set(-0.55, 0.32, 0.474);
    this.sheet.castShadow = true;
    this.sheet.receiveShadow = true;
    scene.add(this.sheet);
    // shadow-gap handle line
    const handle = new THREE.Mesh(this.geo(new THREE.BoxGeometry(2.6, 0.01, 0.01)), gapMat);
    handle.position.set(-0.55, 0.555, 0.472);
    scene.add(handle);

    // ---- 3. FEATURE (alabaster): framed, backlit panel right of centre
    const frameMat = this.mat({ color: '#1f1b18', roughness: 0.45, metalness: 0.3 });
    const frame = new THREE.Mesh(this.geo(new THREE.BoxGeometry(1.08, 2.18, 0.05)), frameMat);
    frame.position.set(0.95, 1.55, 0.025);
    frame.castShadow = true;
    scene.add(frame);
    this.frame = frame;
    this.featureMat = this.mat({
      map: this.tex(TEX.alabasterUnlit),
      emissiveMap: this.tex(TEX.alabasterLit),
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0,
      roughness: 0.28,
      metalness: 0,
    });
    const feature = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(1.0, 2.0)), this.featureMat);
    feature.position.set(0.95, 1.55, 0.052);
    feature.receiveShadow = true;
    scene.add(feature);
    this.feature = feature;

    // ---- 4. CANE: tall wardrobe with two cane-inset doors
    const woodMat = this.mat({ map: this.tex(TEX.walnut, [1, 2]), roughness: 0.55 });
    const body = new THREE.Mesh(this.geo(new THREE.BoxGeometry(1.2, 2.5, 0.55)), carcass);
    body.position.set(2.45, 1.25, 0.3);
    body.castShadow = body.receiveShadow = true;
    scene.add(body);
    this.caneMat = this.mat({ map: this.tex(TEX.cane, [3, 6]), roughness: 0.8, color: '#ffffff' });
    for (let i = 0; i < 2; i++) {
      const x = 2.155 + i * 0.59;
      const door = new THREE.Mesh(this.geo(new THREE.BoxGeometry(0.57, 2.42, 0.025)), woodMat);
      door.position.set(x, 1.25, 0.587);
      door.castShadow = door.receiveShadow = true;
      scene.add(door);
      const inner = new THREE.Mesh(this.geo(new THREE.BoxGeometry(0.43, 2.1, 0.004)), gapMat);
      inner.position.set(x, 1.27, 0.6);
      scene.add(inner);
      const caneGeo = this.geo(new THREE.PlaneGeometry(0.43, 2.1));
      caneGeo.translate(0, -1.05, 0); // pivot at top: the roll "unrolls" downward
      const cane = new THREE.Mesh(caneGeo, this.caneMat);
      cane.position.set(x, 1.27 + 1.05, 0.603);
      cane.receiveShadow = true;
      scene.add(cane);
      this.canePanels.push(cane);
    }

    // a quiet object for scale: low bench + vase silhouette
    const bench = new THREE.Mesh(this.geo(new THREE.BoxGeometry(0.9, 0.38, 0.38)), this.mat({ color: '#d9d1c5', roughness: 0.9 }));
    bench.position.set(1.0, 0.19, 1.35);
    bench.castShadow = bench.receiveShadow = true;
    scene.add(bench);
    const vase = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.07, 0.1, 0.42, high ? 32 : 18)), this.mat({ color: '#6b5a49', roughness: 0.65 }));
    vase.position.set(1.22, 0.59, 1.35);
    vase.castShadow = true;
    scene.add(vase);
  }

  // ---------------------------------------------------------------- choreography
  private applyState(p: number) {
    const studio = this.opts.mode === 'studio';
    const a = studio ? this.assembled : 1;

    // 1. louvers rise, staggered left -> right
    const louverT = studio ? a : range(p, 0.13, 0.3);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const pos = new THREE.Vector3();
    for (let i = 0; i < this.finCount; i++) {
      const local = easeOut(clamp01(louverT * 1.6 - (i / this.finCount) * 0.6));
      pos.set(-2.95 + i * 0.117, 0, 0.035);
      s.set(1, Math.max(0.0001, local * 2.9), 1);
      m.compose(pos, q, s);
      this.fins.setMatrixAt(i, m);
    }
    this.fins.instanceMatrix.needsUpdate = true;

    // 2. laminate sheet slides in from the right and presses on
    const lamT = easeInOut(studio ? a : range(p, 0.36, 0.49));
    this.sheet.position.set(lerp(this.sheetTarget.x + 3.2, this.sheetTarget.x, lamT), this.sheetTarget.y + (1 - lamT) * 0.05, this.sheetTarget.z + (1 - lamT) * 0.55);
    this.sheet.rotation.y = (1 - lamT) * -0.55;
    this.sheet.visible = lamT > 0.001;

    // 3. dusk: sun fades, alabaster glows through
    const dusk = studio ? this.evening : range(p, 0.55, 0.66) * (1 - range(p, 0.86, 0.97) * 0.55);
    const featureOn = studio ? a : range(p, 0.53, 0.6);
    this.featureMat.emissiveIntensity = dusk * 1.15 * featureOn;
    // the panel is installed (revealed from the centre seam), never recoloured
    this.feature.scale.x = Math.max(0.0001, easeInOut(featureOn));
    this.feature.visible = featureOn > 0.001;
    const frameT = easeOut(clamp01(featureOn * 1.6));
    this.frame.scale.set(1, Math.max(0.0001, frameT), 1);
    this.frame.visible = frameT > 0.001;
    this.glow.intensity = dusk * 2.2 * featureOn;
    (this.cove.material as THREE.MeshStandardMaterial).emissiveIntensity = dusk * 3;
    this.sun.intensity = lerp(2.4, 0.12, dusk);
    this.hemi.intensity = lerp(0.32, 0.09, dusk);
    this.renderer.toneMappingExposure = lerp(1.0, 0.92, dusk);
    (this.scene.background as THREE.Color).setRGB(lerp(0.937, 0.1, dusk), lerp(0.922, 0.09, dusk), lerp(0.894, 0.08, dusk), THREE.SRGBColorSpace);

    // sun sweeps: grazing from the left at dawn, more frontal later (louver shadows stretch)
    const sweep = studio ? 0.5 : range(p, 0, 0.5);
    this.sun.position.set(lerp(-7.5, -4.5, sweep), lerp(3.4, 4.6, sweep), lerp(1.6, 4.2, sweep));
    this.sun.target.position.set(-0.5, 1.2, 0);

    // 4. cane unrolls from the top of each door frame
    const caneT = studio ? a : range(p, 0.74, 0.84);
    this.canePanels.forEach((c, i) => {
      const t = easeInOut(clamp01(caneT * 1.25 - i * 0.25));
      c.scale.y = Math.max(0.0001, t);
      c.visible = t > 0.001;
    });
    if (this.caneMat.map) {
      // keep the weave at true scale while unrolling (no stretching)
      this.caneMat.map.repeat.y = 6 * Math.max(0.0001, easeInOut(clamp01(caneT * 1.25)));
    }

    // camera
    if (studio) {
      const [cp, ct] = this.studioView;
      this.camera.position.set(cp[0], cp[1], cp[2]);
      this.camera.lookAt(ct[0], ct[1], ct[2]);
    } else {
      const u = this.keyToCurve(p);
      const cp = this.camPos.getPoint(u);
      const ct = this.camTgt.getPoint(u);
      this.camera.position.copy(cp);
      this.camera.lookAt(ct);
    }
    // subtle pointer parallax (few centimetres; never disorienting)
    this.camera.position.x += this.pointerDamped.x * 0.06;
    this.camera.position.y += this.pointerDamped.y * 0.03;
  }

  // map scroll progress -> curve parameter so each keyframe is hit exactly at its progress
  private keyToCurve(p: number) {
    const k = this.camKeyT;
    const n = k.length - 1;
    for (let i = 0; i < n; i++) {
      if (p <= k[i + 1]) {
        const t = (p - k[i]) / (k[i + 1] - k[i]);
        return (i + easeInOut(clamp01(t))) / n;
      }
    }
    return 1;
  }

  // ---------------------------------------------------------------- public API
  setProgress(p: number) {
    this.target = clamp01(p);
    this.wake();
  }

  /** jump without damping (e.g. reduced motion or first paint) */
  snapTo(p: number) {
    this.target = this.progress = clamp01(p);
    this.dirty = true;
    this.wake();
  }

  setPointer(x: number, y: number) {
    this.pointer.set(x, y);
    this.wake();
  }

  /** studio: 0 = bare shell, 1 = finished */
  setAssembled(v: number) {
    this.assembled = clamp01(v);
    this.dirty = true;
    this.wake();
  }

  /** studio: 0 = daylight, 1 = evening with backlight */
  setEvening(v: number) {
    this.evening = clamp01(v);
    this.dirty = true;
    this.wake();
  }

  setStudioView(view: 'room' | Zone) {
    const views: Record<string, THREE.Vector3Tuple[]> = {
      room: [[0.3, 1.5, 5.6], [0.0, 1.25, 0.0]],
      louver: [[-2.2, 1.3, 2.7], [-1.6, 1.4, 0.0]],
      laminate: [[-0.4, 0.95, 2.3], [-0.45, 0.45, 0.25]],
      feature: [[0.95, 1.5, 2.6], [0.9, 1.45, 0.0]],
      cane: [[1.75, 1.35, 2.5], [2.45, 1.25, 0.3]],
    };
    this.studioView = views[view];
    this.dirty = true;
    this.wake();
  }

  /** swap a zone to another real product texture */
  setZoneTexture(zone: Zone, url: string, opts?: { emissiveUrl?: string; repeat?: [number, number] }) {
    const apply = (m: THREE.MeshStandardMaterial, repeat?: [number, number]) => {
      const next = this.loader.load(
        url,
        (t) => {
          const old = m.map;
          m.map = t;
          m.needsUpdate = true;
          if (old && old !== t) old.dispose();
          this.invalidate();
        },
        undefined,
        () => console.warn('[SurfaceScene] texture failed', url),
      );
      next.colorSpace = THREE.SRGBColorSpace;
      next.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      if (repeat) {
        next.wrapS = next.wrapT = THREE.RepeatWrapping;
        next.repeat.set(repeat[0], repeat[1]);
      }
      return next;
    };
    if (zone === 'louver') apply(this.louverMat);
    if (zone === 'laminate') apply(this.laminateMat, opts?.repeat ?? [5.2, 1]);
    if (zone === 'cane') apply(this.caneMat, opts?.repeat ?? [3, 6]);
    if (zone === 'feature') {
      apply(this.featureMat, opts?.repeat);
      if (opts?.emissiveUrl) {
        const e = this.loader.load(opts.emissiveUrl, () => this.invalidate());
        e.colorSpace = THREE.SRGBColorSpace;
        const old = this.featureMat.emissiveMap;
        this.featureMat.emissiveMap = e;
        if (old) old.dispose();
      } else {
        // no lit photograph available for this product: do not fake a backlight
        this.featureMat.emissiveMap = null;
        this.featureMat.emissive.setScalar(0);
      }
      if (opts?.emissiveUrl) this.featureMat.emissive.setScalar(1);
      this.featureMat.needsUpdate = true;
    }
    this.dirty = true;
    this.wake();
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width));
    const h = Math.max(1, Math.round(r.height));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // keep the composition on tall phones: widen FOV instead of cropping the room
    this.camera.fov = w / h < 0.8 ? 52 : w / h < 1.2 ? 44 : 36;
    // wide screens: the copy owns the left third, so frame each subject right of centre
    if (this.opts.mode === 'hero' && w / h > 1.2) this.camera.setViewOffset(w, h, -Math.round(w * 0.16), 0, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    this.dirty = true;
    this.wake();
  }

  pause() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  resume() {
    if (this.running) return;
    this.running = true;
    this.lastT = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  private wake() {
    if (!this.running) return;
    if (!this.raf) this.raf = requestAnimationFrame(this.tick);
  }

  private invalidate() {
    this.dirty = true;
    this.wake();
  }

  private tick = (now: number) => {
    this.raf = 0;
    if (!this.running) return;
    const dt = Math.min(0.1, (now - this.lastT) / 1000);
    this.lastT = now;

    // critically-damped follow: smooth, never overshoots, frame-rate independent
    const k = 1 - Math.exp(-dt * 7.5);
    const prevP = this.progress;
    if (this.progress < 0) this.progress = this.target;
    else this.progress += (this.target - this.progress) * k;
    if (Math.abs(this.target - this.progress) < 0.00005) this.progress = this.target;
    this.pointerDamped.lerp(this.pointer, 1 - Math.exp(-dt * 4));
    const moving = Math.abs(this.progress - prevP) > 1e-6 || this.pointerDamped.distanceToSquared(this.pointer) > 1e-6;

    if (moving || this.dirty) {
      this.applyState(this.progress);
      const t0 = performance.now();
      this.renderer.render(this.scene, this.camera);
      this.adapt(performance.now() - t0, dt);
      this.dirty = false;
      if (!this.firstFrameDone) {
        this.firstFrameDone = true;
        this.opts.onFirstFrame?.();
      }
    }
    if (moving || this.dirty) this.raf = requestAnimationFrame(this.tick);
  };

  // adaptive resolution: if real frame intervals are slow, step the pixel ratio down
  private adapt(_renderMs: number, dt: number) {
    this.frameTimes.push(dt * 1000);
    if (this.frameTimes.length < 40) return;
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
    this.frameTimes.length = 0;
    if (avg > 26 && this.dpr > 0.85) {
      this.dpr = Math.max(0.85, this.dpr - 0.25);
      this.renderer.setPixelRatio(this.dpr);
      this.resize();
    }
  }

  /** capture current frame (used to generate poster images in development) */
  snapshot(type = 'image/webp', q = 0.85) {
    this.applyState(this.progress < 0 ? this.target : this.progress);
    this.renderer.render(this.scene, this.camera);
    return this.canvas.toDataURL(type, q);
  }

  dispose() {
    this.pause();
    this.disposables.forEach((d) => d.dispose());
    this.fins.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
