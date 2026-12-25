/**
 * Loads the Blender models and draws many copies of each at once. Movement is worked out beforehand and
 * kept as a picture of numbers, so a hundred marching soldiers cost about as much as one.
 */
import {
  AnimationMixer,
  type BufferGeometry,
  Color,
  DataTexture,
  DoubleSide,
  DynamicDrawUsage,
  FloatType,
  FrontSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Matrix4,
  Mesh,
  MeshDepthMaterial,
  MeshStandardMaterial,
  RGBADepthPacking,
  type SkinnedMesh,
  type Texture,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HEXES, LENS, MEMORY, SKY, WORLD } from './glsl.ts';
import type { Land } from './land.ts';

/** Every model file in this folder is found by itself. Adding a file is all it takes to use it. */
const FILES = import.meta.glob<string>('./models/**/*.glb', {
  query: '?url',
  import: 'default',
  eager: true,
});
export const hasModel = (name: string): boolean => `./models/${name}.glb` in FILES;
export const modelNames = (): string[] => Object.keys(FILES).map((f) => f.slice(9, -4));

const FPS = 30;
/**
 * Graphics memory the models may take up, in bytes. Late in a match a player can scroll past more than a hundred
 * kinds, about 1.7 GB in all, and a phone closes an app that keeps them. Whatever is on screen always stays.
 */
const ROOM = 500e6;
/** A model that was drawn this recently, in milliseconds, is probably needed again at once. */
const FRESH = 1500;
/** How often a model that did not load is tried again. */
const TRIES = 4;
export interface Clip {
  first: number;
  frames: number;
}
/** Facts written into the file by art/blender. */
export interface ModelInfo {
  /** Figures in one unit. */
  count?: number;
  /** Space between them, in metres. */
  space?: number;
  /** How far into the attack the blow lands, from 0 to 1. */
  hit?: number;
  /** Follow the ground under every corner, for wide flat things such as fields. */
  drape?: 1;
  /** How high above the ground it flies. */
  lift?: number;
}
export interface Model {
  geometry: BufferGeometry;
  map: Texture | null;
  data: Texture | null;
  normal: Texture | null;
  bones: DataTexture | null;
  clips: Record<string, Clip>;
  info: ModelInfo;
}

const loader = new GLTFLoader();
async function load(name: string): Promise<Model> {
  const gltf = await loader.loadAsync(FILES[`./models/${name}.glb`]!);
  let mesh: Mesh | null = null;
  let info: ModelInfo = {};
  gltf.scene.traverse((o) => {
    if ((o as Mesh).isMesh) mesh = o as Mesh;
    info = { ...info, ...(o.userData as ModelInfo) };
  });
  const m = mesh! as Mesh<BufferGeometry, MeshStandardMaterial>;
  const out: Model = {
    geometry: m.geometry,
    map: m.material.map,
    data: m.material.roughnessMap,
    normal: m.material.normalMap,
    bones: null,
    clips: {},
    info,
  };
  if (!(m as unknown as SkinnedMesh).isSkinnedMesh) {
    m.updateWorldMatrix(true, false);
    m.geometry.applyMatrix4(m.matrixWorld);
    return out;
  }
  const { skeleton, bindMatrix } = m as unknown as SkinnedMesh;
  const width = skeleton.bones.length * 3;
  const rows: number[] = [];
  const mixer = new AnimationMixer(gltf.scene);
  const at = new Matrix4();
  for (const clip of gltf.animations) {
    const frames = Math.max(1, Math.round(clip.duration * FPS));
    out.clips[clip.name] = { first: rows.length / width / 4, frames };
    mixer.stopAllAction();
    mixer.clipAction(clip).play();
    for (let f = 0; f <= frames; f++) {
      mixer.setTime(Math.min(f / FPS, clip.duration - 1e-4));
      gltf.scene.updateMatrixWorld(true);
      skeleton.bones.forEach((bone, i) => {
        at.multiplyMatrices(bone.matrixWorld, skeleton.boneInverses[i]!).multiply(bindMatrix);
        const e = at.elements;
        // Three rows of each matrix. The fourth is always the same.
        for (let r = 0; r < 3; r++) rows.push(e[r]!, e[r + 4]!, e[r + 8]!, e[r + 12]!);
      });
    }
  }
  out.bones = new DataTexture(new Float32Array(rows), width, rows.length / width / 4, undefined, FloatType);
  out.bones.needsUpdate = true;
  return out;
}

/** Which part of a model this is, for those that can be drawn half built. */
const OWN = /* glsl */ `
#ifdef RISING
  varying vec3 vPart;
  varying float vCut;
#endif
`;
const VERTEX_HEAD = /* glsl */ `
attribute vec4 aPlace;
attribute vec4 aState;
attribute vec3 aMain;
attribute vec3 aTrim;
uniform float uCentre;
uniform float uDrape;
varying vec2 vPlace;
varying float vFade;
${OWN}
${WORLD}
#ifdef MOVING
attribute vec4 skinIndex;
attribute vec4 skinWeight;
uniform highp sampler2D uBones;
mat4 boneAt(float i) {
  int x = int(i + 0.5) * 3;
  int y = int(aState.x + 0.5);
  vec4 a = texelFetch(uBones, ivec2(x, y), 0);
  vec4 b = texelFetch(uBones, ivec2(x + 1, y), 0);
  vec4 c = texelFetch(uBones, ivec2(x + 2, y), 0);
  return mat4(a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0);
}
#endif
vec3 turned(vec3 v) {
  float s = sin(aPlace.z), c = cos(aPlace.z);
  return vec3(v.x * c + v.z * s, v.y, v.z * c - v.x * s);
}
`;
const PLACE_IT = /* glsl */ `
vec3 transformed = position;
#ifdef MOVING
  transformed = (posed * vec4(transformed, 1.0)).xyz;
#endif
transformed = turned(transformed) * aPlace.w;
vec2 standing = aPlace.xy;
standing.x -= uWorld.x * floor((standing.x - uCentre) / uWorld.x + 0.5);
vec2 under = standing + transformed.xz * uDrape;
transformed += vec3(standing.x, max(groundAt(under), 0.0) + aState.y, standing.y);
vPlace = transformed.xz;
vFade = aState.z;
#ifdef RISING
  vPart = position;
  vCut = aState.w;
#endif
`;
const POSE = /* glsl */ `
#ifdef MOVING
  mat4 posed = boneAt(skinIndex.x) * skinWeight.x + boneAt(skinIndex.y) * skinWeight.y;
  posed /= max(skinWeight.x + skinWeight.y, 1e-4);
#endif
`;
const FADE = /* glsl */ `
if (vFade < 0.995) {
  vec2 cell = mod(gl_FragCoord.xy, 4.0);
  float screen = fract(dot(floor(cell), vec2(0.7548, 0.5698)));
  if (screen >= vFade) discard;
}
#ifdef RISING
if (vCut > 0.0) {
  // Everything above the cut is still to be built. It grows in uneven courses of blocks.
  vec2 block = floor((vPart.xz + 0.13) / 0.42);
  float ahead = fract(sin(dot(block, vec2(12.99, 78.23))) * 43758.5);
  if (vPart.y > floor((vCut + ahead * 0.45) / 0.17) * 0.17 - 0.2) discard;
}
#endif
`;

/** What the seasons and the night do to a model. */
const looksOf = (name: string): Record<string, string> =>
  name.startsWith('units/')
    ? {}
    : {
        STANDING: '',
        ...(/^nature\/(oak|beech)$/.test(name) ? { LEAFY: '' } : {}),
        ...(/^cities\/.*\//.test(name) ? { WINDOWS: '' } : {}),
        ...(name.startsWith('wonders/') ? { FLOODLIT: '' } : {}),
        ...(/^(wonders|film)\//.test(name) ? { RISING: '' } : {}),
      };
const SEASONS = /* glsl */ `
#ifdef STANDING
  vec2 season = seasonAt(vPlace);
  #ifdef LEAFY
    // Every tree turns its own colour, from yellow to red.
    vec3 leaf = mix(vec3(1.9, 1.25, 0.25), vec3(1.9, 0.55, 0.22), vSeed) * dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
    diffuseColor.rgb = mix(diffuseColor.rgb, leaf, season.y * 0.85 * smoothstep(0.0, 0.03, diffuseColor.g - diffuseColor.r * 0.9));
  #endif
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.85, 0.92), season.x * 0.5 * smoothstep(0.35, 0.8, vFacing.y));
#endif
`;
const LAMPS = /* glsl */ `
#ifdef WINDOWS
if (uLamp.r > 0.0) {
  // Some of the windows of each house are lit. From afar they melt into one soft glow.
  vec2 wall = (abs(vFacing.x) > abs(vFacing.z) ? vOwn.zy : vOwn.xy) / vec2(0.46, 0.62);
  vec2 room = floor(wall), pane = abs(fract(wall) - 0.5);
  float blur = max(fwidth(wall.x), fwidth(wall.y));
  float home = step(0.45, fract(sin(dot(room, vec2(12.99, 78.23)) + vSeed * 40.0) * 43758.5));
  float shape = (1.0 - smoothstep(0.17, 0.21 + blur, pane.x)) * (1.0 - smoothstep(0.22, 0.27 + blur, pane.y));
  float lit = mix(home * shape, 0.13, smoothstep(0.5, 1.1, blur));
  gl_FragColor.rgb += uLamp * lit * 0.75 * (1.0 - smoothstep(0.25, 0.5, abs(vFacing.y))) * smoothstep(0.1, 0.2, vOwn.y);
}
#endif
#ifdef FLOODLIT
  gl_FragColor.rgb += diffuseColor.rgb * uLamp * 0.8 * (1.0 - smoothstep(0.0, 8.0, vOwn.y));
#endif
`;

/** One figure or object to draw. x and y are its place in the world. */
export interface Copy {
  x: number;
  y: number;
  turn: number;
  scale: number;
  frame: number;
  lift: number;
  fade: number;
  /** Draws only what is lower than this, in the model's own units. 0 draws all of it. */
  cut: number;
  main: Color;
  trim: Color;
}
const WHITE = new Color(1, 1, 1);
export const copyOf = (c: Partial<Copy> & Pick<Copy, 'x' | 'y'>): Copy => ({
  turn: 0,
  scale: 1,
  frame: 0,
  lift: 0,
  fade: 1,
  cut: 0,
  main: WHITE,
  trim: WHITE,
  ...c,
});

/** Draws any number of copies of one model in a single go. */
export class Crowd {
  /** When it was last asked for. */
  used = 0;
  readonly bytes: number;
  readonly mesh: Mesh<InstancedBufferGeometry, MeshStandardMaterial>;
  private room = 0;
  private place!: InstancedBufferAttribute;
  private state!: InstancedBufferAttribute;
  private main!: InstancedBufferAttribute;
  private trim!: InstancedBufferAttribute;

  constructor(
    readonly model: Model,
    shared: Land['shared'],
    name: string,
  ) {
    this.bytes = this.textures.reduce((sum, t) => sum + sizeOf(t), 0);
    // Once the graphics chip has a picture, the unpacked one is only in the way. It is as big again.
    for (const t of this.textures) t.onUpdate = () => letGo(t);
    const g = new InstancedBufferGeometry();
    g.index = model.geometry.index;
    for (const [k, v] of Object.entries(model.geometry.attributes)) g.setAttribute(k, v);
    const uniforms = {
      uBones: { value: model.bones },
      uDrape: { value: model.info.drape ? 1 : 0 },
    };
    const defines = { ...(model.bones ? { MOVING: '' } : {}), ...looksOf(name) };
    const material = new MeshStandardMaterial({
      map: model.map,
      roughnessMap: model.data,
      metalnessMap: model.data,
      normalMap: model.normal,
      roughness: 1,
      metalness: 1,
    });
    material.defines = { ...material.defines, ...defines };
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, uniforms);
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          `#include <common>\n${VERTEX_HEAD}\nvarying vec3 vMain;\nvarying vec3 vTrim;\nvarying vec3 vFacing;\nvarying vec3 vOwn;\nflat varying float vSeed;`,
        )
        .replace(
          '#include <beginnormal_vertex>',
          `${POSE}
          vec3 objectNormal = normal;
          #ifdef MOVING
            objectNormal = mat3(posed) * objectNormal;
          #endif
          vFacing = objectNormal;
          vOwn = position;
          vSeed = fract(dot(aPlace.xy, vec2(0.731, 0.417)));
          objectNormal = turned(objectNormal);
          vMain = aMain;
          vTrim = aTrim;`,
        )
        .replace('#include <begin_vertex>', PLACE_IT);
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nvarying vec2 vPlace;\nvarying float vFade;\nvarying vec3 vMain;\nvarying vec3 vTrim;\nvarying vec3 vFacing;\nvarying vec3 vOwn;\nflat varying float vSeed;\n${OWN}${WORLD}${MEMORY}${SKY}${HEXES}${LENS}`,
        )
        .replace(
          '#include <map_fragment>',
          `${FADE}
          #include <map_fragment>
          float team = texture2D(roughnessMap, vRoughnessMapUv).r;
          vec3 dyed = mix(vTrim, vMain, smoothstep(0.6, 0.9, team));
          diffuseColor.rgb *= mix(vec3(1.0), dyed, smoothstep(0.2, 0.4, team));
          ${SEASONS}
          #if defined(RISING) && defined(DOUBLE_SIDED)
            // The inside of a wall that is not finished yet.
            if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.30, 0.25, 0.19);
          #endif`,
        )
        .replace(
          '#include <opaque_fragment>',
          `#include <opaque_fragment>\ngl_FragColor.rgb = underSky(gl_FragColor.rgb, diffuseColor.rgb * 0.3, vPlace);\n${LAMPS}\n#ifdef STANDING\ngl_FragColor.rgb = throughLens(gl_FragColor.rgb, vPlace, 0.4);\n#endif\ngl_FragColor.rgb = remembered(gl_FragColor.rgb, vPlace);`,
        );
    };
    const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
    depth.defines = { ...depth.defines, ...defines };
    depth.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, uniforms);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\n${VERTEX_HEAD}`)
        .replace('#include <begin_vertex>', `${POSE}${PLACE_IT}`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying float vFade;\n${OWN}`)
        .replace('#include <map_fragment>', `${FADE}\n#include <map_fragment>`);
    };
    this.mesh = new Mesh(g, material);
    this.mesh.customDepthMaterial = depth;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.grow(16);
  }

  private grow(room: number): void {
    this.room = room;
    const g = this.mesh.geometry;
    const make = (name: string, size: number) => {
      const a = new InstancedBufferAttribute(new Float32Array(room * size), size);
      a.setUsage(DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    };
    // Old buffers belong to the graphics chip, so they have to be handed back.
    g.dispose();
    this.place = make('aPlace', 4);
    this.state = make('aState', 4);
    this.main = make('aMain', 3);
    this.trim = make('aTrim', 3);
  }

  set(copies: readonly Copy[]): void {
    if (copies.length > this.room) this.grow(Math.ceil(copies.length * 1.5));
    copies.forEach((c, i) => {
      this.place.setXYZW(i, c.x, c.y, c.turn, c.scale);
      this.state.setXYZW(i, c.frame, c.lift, c.fade, c.cut);
      this.main.setXYZ(i, c.main.r, c.main.g, c.main.b);
      this.trim.setXYZ(i, c.trim.r, c.trim.g, c.trim.b);
    });
    for (const a of [this.place, this.state, this.main, this.trim]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, copies.length * a.itemSize);
      a.needsUpdate = true;
    }
    this.mesh.geometry.instanceCount = copies.length;
    this.mesh.visible = copies.length > 0;
  }

  /** Shows the inside too, for as long as something is half built. */
  set hollow(on: boolean) {
    const { material } = this.mesh;
    const side = on ? DoubleSide : FrontSide;
    if (material.side === side) return;
    material.side = side;
    material.needsUpdate = true;
  }
  /** How high the model is, in its own units. */
  get tall(): number {
    const { geometry } = this.model;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    return geometry.boundingBox!.max.y;
  }

  /** One picture may serve as two, so each is listed once. */
  private get textures(): Texture[] {
    const { map, data, normal, bones } = this.model;
    return [...new Set([map, data, normal, bones])].filter((t) => t !== null);
  }

  destroy(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.customDepthMaterial?.dispose();
    for (const t of this.textures) {
      t.dispose();
      letGo(t);
    }
  }
}

/** Hands back the memory of an unpacked picture. Without this it waits a long time to be cleared away. */
function letGo(t: Texture): void {
  if (typeof ImageBitmap !== 'undefined' && t.image instanceof ImageBitmap) t.image.close();
}

/** Graphics memory a picture takes, in bytes. Its smaller copies for use from afar add a third. */
function sizeOf(t: Texture): number {
  const { width, height } = t.image as { width: number; height: number };
  return width * height * (t.type === FloatType ? 16 : 4) * (t.generateMipmaps ? 4 / 3 : 1);
}

/** Keeps the models a map uses. Each one loads the first time it is needed. */
export class Library {
  private readonly crowds = new Map<string, Crowd | 'loading'>();
  constructor(
    private readonly shared: Land['shared'],
    private readonly add: (mesh: Mesh) => void,
    private readonly arrived: () => void,
  ) {}
  private gone = false;
  private waiting = 0;
  private readonly failures = new Map<string, number>();
  /** Whether every model asked for so far has loaded. */
  get ready(): boolean {
    return this.waiting === 0;
  }

  /** The model if it is there, without loading it or keeping it for longer. */
  peek(name: string): Crowd | null {
    const have = this.crowds.get(name);
    return have && have !== 'loading' ? have : null;
  }

  get(name: string): Crowd | null {
    const have = this.crowds.get(name);
    if (have === 'loading') return null;
    if (have) {
      have.used = performance.now();
      return have;
    }
    if (!hasModel(name)) return null;
    this.crowds.set(name, 'loading');
    this.waiting++;
    load(name)
      .then((model) => {
        if (this.gone) return;
        const crowd = new Crowd(model, this.shared, name);
        crowd.set([]);
        crowd.used = performance.now();
        this.crowds.set(name, crowd);
        this.add(crowd.mesh);
      })
      // A picture that will not load must never stop the game. It stays undrawn, and its flag still shows.
      .catch((error) => {
        console.warn(`Model ${name} did not load`, error);
        const failed = (this.failures.get(name) ?? 0) + 1;
        this.failures.set(name, failed);
        if (failed >= TRIES) return;
        // Often there was only too little memory for a moment.
        setTimeout(() => {
          this.crowds.delete(name);
          if (!this.gone) this.arrived();
        }, 2000 * failed);
      })
      .finally(() => {
        this.waiting--;
        if (!this.gone) this.arrived();
      });
    return null;
  }

  /** Draws exactly these copies and nothing else from this library's group. */
  fill(copies: ReadonlyMap<string, Copy[]>, inGroup: (name: string) => boolean): void {
    for (const [name, crowd] of this.crowds)
      if (crowd !== 'loading' && inGroup(name) && !copies.has(name) && crowd.mesh.visible) crowd.set([]);
    for (const [name, list] of copies) this.get(name)?.set(list);
    this.tidy();
  }

  /** Makes room by letting go of what has been off screen the longest. It loads again when it is needed. */
  private tidy(): void {
    let bytes = 0;
    for (const c of this.crowds.values()) if (c !== 'loading') bytes += c.bytes;
    if (bytes <= ROOM) return;
    const loaded = [...this.crowds].flatMap(([name, c]) => (c === 'loading' ? [] : [{ name, crowd: c }]));
    const old = performance.now() - FRESH;
    for (const { name, crowd } of loaded.sort((a, b) => a.crowd.used - b.crowd.used)) {
      if (bytes <= ROOM) return;
      if (crowd.mesh.visible || crowd.used > old) continue;
      crowd.destroy();
      this.crowds.delete(name);
      bytes -= crowd.bytes;
    }
  }

  /** Loads everything afresh, after the phone threw away the graphics memory. */
  forget(): void {
    for (const [name, c] of this.crowds)
      if (c !== 'loading') {
        c.destroy();
        this.crowds.delete(name);
      }
  }

  destroy(): void {
    this.gone = true;
    this.forget();
  }
}
