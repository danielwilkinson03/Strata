/**
 * The land and sea, painted by the graphics chip. One small picture holds a dot of data for each tile, and
 * the program below turns it into blended ground, relief, coasts, borders and unexplored chart. It only
 * ever receives tiles this player has been sent.
 */
import { type TerrainId, terrainDef, type View, type ViewTile } from '@strata/engine';
import { BufferImageSource, Color, Geometry, Mesh, Shader, UniformGroup } from 'pixi.js';
import { HEX, HEX_W, ROW_H, worldWidth } from './geometry.ts';
import { coloursOf } from './owners.ts';

/** Colours of the ground. Terrain that is missing here borrows one from terrain that behaves like it. */
const GROUND: Partial<Record<string, number>> = {
  ocean: 0x17486b,
  coast: 0x2f86a0,
  grassland: 0x7c9f45,
  plains: 0xbfa856,
  desert: 0xe2c68a,
  tundra: 0x8f9079,
  snow: 0xe6edf1,
  mountain: 0x857a6b,
};
const groundColour = (t: TerrainId): number =>
  GROUND[t] ??
  (terrainDef(t).water ? GROUND.coast! : terrainDef(t).impassable ? GROUND.mountain! : GROUND.plains!);

/** Which sides of a tile have a river, as bits: E, NE, NW, W, SW, SE. The world piece fills this in. */
const riversOf = (t: ViewTile | null): number => (t as { rv?: number } | null)?.rv ?? 0;

const VISIBLE = 1;
const HILL = 2;
const PEAK = 4;
const WATER = 8;
const DEEP = 16;
const KNOWN = 32;
const DUNES = 64;
const WOODED = 128;

/** Most land owners one map can show in different colours. */
const OWNERS = 32;

const NOISE = 256;
/** Smooth random patterns that repeat without a seam. Red and blue: soft. Green: ridges. */
function noise(): Uint8Array {
  let seed = 1234567;
  const random = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const layer = (cells: number): Float32Array => {
    const dots = Float32Array.from({ length: cells * cells }, random);
    const out = new Float32Array(NOISE * NOISE);
    const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
    for (let y = 0; y < NOISE; y++)
      for (let x = 0; x < NOISE; x++) {
        const u = (x / NOISE) * cells;
        const v = (y / NOISE) * cells;
        const x0 = Math.floor(u);
        const y0 = Math.floor(v);
        const fx = ease(u - x0);
        const at = (cx: number, cy: number) => dots[(cy % cells) * cells + (cx % cells)]!;
        const top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx;
        const low = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx;
        out[y * NOISE + x] = top + (low - top) * ease(v - y0);
      }
    return out;
  };
  const channel = (cells: number, ridged: boolean): Float32Array => {
    const out = new Float32Array(NOISE * NOISE);
    let size = 0.5;
    for (let octave = 0; octave < 5; octave++) {
      const l = layer(cells * 2 ** octave);
      for (let i = 0; i < out.length; i++) out[i]! += size * (ridged ? 1 - Math.abs(l[i]! * 2 - 1) : l[i]!);
      size /= 2;
    }
    let low = 1;
    let high = 0;
    for (const v of out) {
      low = Math.min(low, v);
      high = Math.max(high, v);
    }
    return out.map((v) => (v - low) / (high - low));
  };
  const [r, g, b] = [channel(4, false), channel(5, true), channel(6, false)];
  const data = new Uint8Array(NOISE * NOISE * 4).fill(255);
  for (let i = 0; i < r.length; i++) {
    data[i * 4] = r[i]! * 255;
    data[i * 4 + 1] = g[i]! * 255;
    data[i * 4 + 2] = b[i]! * 255;
  }
  return data;
}

const vertex = /* glsl */ `#version 300 es
in vec2 aPosition;
out vec2 vWorld;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
uniform vec4 uWindow;
void main() {
  vWorld = uWindow.xy + aPosition * uWindow.zw;
  mat3 m = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((m * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
}`;

const fragment = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
#define OWNERS ${OWNERS}
in vec2 vWorld;
out vec4 outColour;
uniform sampler2D uTiles;
uniform sampler2D uNoise;
uniform vec2 uGrid;
uniform float uTime;
uniform float uPixel;
uniform float uWorldWidth;
uniform vec3 uPalette[16];
uniform vec3 uOwners[OWNERS];
uniform vec3 uTrims[OWNERS];

const float W = ${HEX_W.toFixed(5)};
const float R = ${ROW_H.toFixed(5)};
const float APOTHEM = W * 0.5;
const vec2 AROUND[7] = vec2[7](vec2(0.0), vec2(W, 0.0), vec2(W * 0.5, -R), vec2(-W * 0.5, -R),
  vec2(-W, 0.0), vec2(-W * 0.5, R), vec2(W * 0.5, R));

vec2 nearest(vec2 p) {
  vec2 best = vec2(0.0);
  float far = 1e9;
  float near = floor(p.y / R + 0.5);
  for (int i = -1; i <= 1; i++) {
    float row = near + float(i);
    float shift = mod(row, 2.0) * 0.5;
    vec2 c = vec2((floor(p.x / W - shift + 0.5) + shift) * W, row * R);
    float d = dot(p - c, p - c);
    if (d < far) { far = d; best = c; }
  }
  return best;
}
/** Colour number, owner's place in the list (from 1), flags, rivers. All zero where nothing is known. */
ivec4 tileAt(vec2 c) {
  int row = int(floor(c.y / R + 0.5));
  if (row < 0 || row >= int(uGrid.y)) return ivec4(0);
  int col = int(floor(c.x / W - float(row & 1) * 0.5 + 0.5));
  int w = int(uGrid.x);
  col = ((col % w) + w) % w;
  return ivec4(texelFetch(uTiles, ivec2(col, row), 0) * 255.0 + 0.5);
}
bool has(ivec4 t, int flag) { return (t.z & flag) != 0; }
float flag(ivec4 t, int f) { return (t.z & f) != 0 ? 1.0 : 0.0; }

float scale;
vec4 noiseAt(vec2 p, float times) { return texture(uNoise, p * scale * times); }

vec2 centres[7];
ivec4 tiles[7];

/** Height of the ground, only used to light it. */
float relief(vec2 p, out float peak) {
  float total = 0.0, high = 0.0, hilly = 0.0, sandy = 0.0;
  float base = dot(p - centres[0], p - centres[0]);
  float cone = 0.0;
  for (int i = 0; i < 7; i++) {
    vec2 away = p - centres[i];
    float w = exp((base - dot(away, away)) / 700.0) * flag(tiles[i], ${KNOWN});
    total += w;
    high += w * flag(tiles[i], ${PEAK});
    hilly += w * flag(tiles[i], ${HILL});
    sandy += w * flag(tiles[i], ${DUNES});
    if (has(tiles[i], ${PEAK})) cone = max(cone, 1.0 - length(away * vec2(1.0, 1.1)) / 40.0);
  }
  total = max(total, 1e-4);
  high /= total; hilly /= total; sandy /= total;
  vec4 n = noiseAt(p, 2.0);
  vec4 fine = noiseAt(p, 5.0);
  float rise = smoothstep(0.2, 0.75, high);
  peak = rise * (0.25 + 0.55 * cone + 0.55 * (n.g - 0.45) + 0.18 * (fine.g - 0.5));
  float h = peak * 62.0;
  h += smoothstep(0.15, 0.8, hilly) * (15.0 * smoothstep(0.25, 0.8, noiseAt(p, 3.0).b) + 5.0 * fine.r);
  float dune = p.x * 0.18 + p.y * 0.42 + n.r * 14.0;
  h += sandy * (1.0 - hilly) * 1.3 * abs(sin(dune * 0.55));
  return h + 3.0 * fine.b;
}

vec3 chart(vec2 p) {
  vec4 n = noiseAt(p, 1.0);
  vec3 c = mix(vec3(0.062, 0.098, 0.135), vec3(0.092, 0.142, 0.186), n.r);
  c += (noiseAt(p, 7.0).b - 0.5) * 0.018;
  // Meridians and parallels, like a navigator's blank chart.
  vec2 cell = vec2(uWorldWidth / 14.0, R * 4.0);
  vec2 to = abs(fract(p / cell + 0.5) - 0.5) * cell;
  float line = 1.0 - smoothstep(0.5, 0.5 + uPixel * 1.5, min(to.x, to.y));
  c += vec3(0.85, 0.68, 0.36) * line * 0.10;
  float knot = length(to);
  c += vec3(0.85, 0.68, 0.36) * 0.22 * (1.0 - smoothstep(0.8, 0.8 + uPixel, abs(knot - 6.0)));
  return c;
}

void main() {
  vec2 p = vWorld;
  scale = max(1.0, floor(uWorldWidth / 340.0 + 0.5)) / uWorldWidth;
  vec4 broad = noiseAt(p, 1.0);
  vec4 mid = noiseAt(p, 3.0);
  vec4 fine = noiseAt(p, 8.0);
  vec2 q = p + (vec2(mid.r, mid.b) - 0.5) * 24.0 + (vec2(fine.r, fine.b) - 0.5) * 7.0;

  centres[0] = nearest(q);
  float knownAny = 0.0;
  float rough = 0.0;
  for (int i = 0; i < 7; i++) {
    centres[i] = centres[0] + AROUND[i];
    tiles[i] = tileAt(centres[i]);
    knownAny += flag(tiles[i], ${KNOWN});
  }
  if (knownAny == 0.0) { outColour = vec4(chart(p), 1.0); return; }

  float base = dot(q - centres[0], q - centres[0]);
  float all = 0.0, known = 0.0, seen = 0.0, land = 0.0, deep = 0.0, wooded = 0.0;
  float dry = 0.0, sandy = 0.0, peakShare = 0.0;
  vec3 ground = vec3(0.0);
  for (int i = 0; i < 7; i++) {
    vec2 away = q - centres[i];
    float gap = base - dot(away, away);
    float soft = exp(gap / 900.0);
    float firm = exp(gap / 380.0);
    ivec4 t = tiles[i];
    all += soft;
    if (!has(t, ${KNOWN})) continue;
    known += soft;
    seen += soft * flag(t, ${VISIBLE});
    deep += soft * flag(t, ${DEEP});
    if (has(t, ${WATER})) continue;
    land += soft;
    dry += firm;
    ground += firm * uPalette[t.x];
    wooded += firm * flag(t, ${WOODED});
    sandy += firm * flag(t, ${DUNES});
    peakShare += firm * flag(t, ${PEAK});
  }
  float charted = known / all;
  float shore = land / max(known, 1e-4);
  float lit = seen / max(known, 1e-4);
  deep /= max(known, 1e-4);

  // Water: pale over the shallows, dark over the deep, with surf along the shore.
  vec3 sea = mix(uPalette[2], uPalette[1], smoothstep(0.15, 0.85, deep + (broad.r - 0.5) * 0.3));
  sea *= 0.94 + 0.12 * broad.b;
  float swell = noiseAt(p + vec2(uTime * 5.0, uTime * 2.0), 6.0).r * noiseAt(p - vec2(uTime * 3.0, -uTime * 4.0), 5.0).b;
  sea += vec3(0.55, 0.75, 0.8) * smoothstep(0.34, 0.6, swell) * 0.16;
  float shallows = smoothstep(0.08, 0.5, shore);
  sea = mix(sea, vec3(0.36, 0.68, 0.68), shallows * shallows * 0.75);
  float surf = shore + (fine.r - 0.5) * 0.10;
  float roll = 0.33 + 0.03 * sin(uTime * 0.9 + broad.r * 20.0);
  sea = mix(sea, vec3(0.93, 0.97, 0.95), 0.75 * smoothstep(0.425, 0.475, surf));
  sea = mix(sea, vec3(0.85, 0.95, 0.94), 0.35 * (1.0 - smoothstep(0.012, 0.035, abs(surf - roll))));

  vec3 colour = sea;
  if (shore > 0.44) {
    ground /= max(dry, 1e-4); wooded /= max(dry, 1e-4); sandy /= max(dry, 1e-4); peakShare /= max(dry, 1e-4);
    vec3 soil = ground * (0.86 + 0.28 * broad.r) * (0.90 + 0.20 * mid.b);
    // Patches of drier and lusher ground, so no two tiles look stamped from one mould.
    soil = mix(soil, soil * vec3(1.13, 1.03, 0.82), smoothstep(0.5, 0.8, mid.r) * 0.6 * (1.0 - sandy));
    soil = mix(soil, soil * vec3(0.55, 0.66, 0.50), wooded * 0.62);
    float peak, unused;
    float h = relief(q, peak);
    const float STEP = 1.3;
    vec2 slope = vec2(relief(q + vec2(STEP, 0.0), unused), relief(q + vec2(0.0, STEP), unused)) - h;
    vec3 normal = normalize(vec3(-slope / STEP, 1.15));
    float light = dot(normal, normalize(vec3(-0.55, -0.62, 0.72)));
    float flat_ = 0.6547;
    vec3 rock = mix(vec3(0.36, 0.32, 0.29), vec3(0.56, 0.51, 0.45), mid.g);
    soil = mix(soil, rock, smoothstep(0.12, 0.34, peak));
    float snow = smoothstep(0.58, 0.70, peak + (fine.r - 0.5) * 0.16);
    soil = mix(soil, vec3(0.95, 0.97, 1.0), snow);
    float shade = clamp(1.0 + (light - flat_) * 1.25, 0.38, 1.5);
    soil *= mix(vec3(0.80, 0.88, 1.08), vec3(1.0), smoothstep(0.4, 1.0, shade)) * shade;
    soil *= 0.95 + 0.10 * fine.b;
    float beach = (1.0 - smoothstep(0.53, 0.62, shore + (fine.r - 0.5) * 0.08)) * (1.0 - snow);
    soil = mix(soil, vec3(0.90, 0.81, 0.60), beach * 0.8);
    colour = mix(sea, soil, smoothstep(0.485, 0.485 + 0.012 + uPixel * 0.012, surf));
  }

  // Rivers follow the sides of tiles, wandering a little.
  float river = 1e3;
  vec2 bend = p + (vec2(mid.g, mid.r) - 0.5) * 13.0 + (vec2(fine.b, fine.r) - 0.5) * 4.0;
  vec2 rc = nearest(bend);
  for (int i = 0; i < 7; i++) {
    vec2 centre = rc + AROUND[i];
    int sides = tileAt(centre).w;
    if (sides == 0) continue;
    for (int d = 0; d < 6; d++) {
      if ((sides & (1 << d)) == 0) continue;
      vec2 out_ = AROUND[d + 1] / W;
      vec2 along = vec2(-out_.y, out_.x);
      vec2 rel = bend - centre - out_ * APOTHEM;
      float t = clamp(dot(rel, along), -${(HEX / 2).toFixed(1)}, ${(HEX / 2).toFixed(1)});
      river = min(river, length(rel - along * t));
    }
  }
  if (river < 9.0) {
    float wide = 3.1 + 1.2 * mid.b;
    float onLand = smoothstep(0.46, 0.56, shore);
    colour = mix(colour, colour * 0.68, onLand * (1.0 - smoothstep(wide, wide + 3.5, river)));
    vec3 stream = mix(vec3(0.20, 0.50, 0.62), vec3(0.42, 0.72, 0.76), smoothstep(0.35, 0.6, swell) + 0.25 * (1.0 - river / wide));
    colour = mix(colour, stream, onLand * (1.0 - smoothstep(wide - 0.7, wide + uPixel * 0.7, river)));
  }

  // The true hex under this point, for the grid and borders. These stay exact, so rules are easy to read.
  vec2 c = nearest(p);
  ivec4 own = tileAt(c);
  vec2 from = p - c;
  float edge = APOTHEM, border = 1e3;
  for (int i = 1; i < 7; i++) {
    float d = APOTHEM - dot(from, AROUND[i] / W);
    edge = min(edge, d);
    if (own.y > 0 && d < 16.0 && tileAt(c + AROUND[i]).y != own.y) border = min(border, d);
  }
  float grid = 1.0 - smoothstep(0.35, 0.35 + max(uPixel, 0.5), edge);
  colour = mix(colour, colour * 0.62, grid * 0.42 * (1.0 - smoothstep(0.75, 1.3, uPixel)));

  // Country remembered but out of sight fades to a cool, quiet version of itself.
  float grey = dot(colour, vec3(0.3, 0.59, 0.11));
  vec3 faded = mix(vec3(grey), colour, 0.42) * vec3(0.46, 0.52, 0.62) + vec3(0.02, 0.03, 0.05);
  colour = mix(faded, colour, smoothstep(0.3, 0.7, lit));

  if (border < 1e3) {
    int who = own.y - 1;
    float wide = max(2.6, uPixel * 2.2);
    colour = mix(colour, uOwners[who], 0.42 * (1.0 - smoothstep(wide, 15.0, border)));
    float soften = uPixel * 0.8;
    colour = mix(colour, uTrims[who], 0.9 * (1.0 - smoothstep(wide * 1.5, wide * 1.5 + soften, border)));
    colour = mix(colour, uOwners[who], 1.0 - smoothstep(wide, wide + soften, border));
  }

  float drawn = smoothstep(0.42, 0.60, charted + (fine.r - 0.5) * 0.12);
  vec3 blank = chart(p);
  colour = mix(blank, colour, drawn);
  colour = mix(colour, vec3(0.80, 0.65, 0.38), 0.5 * (1.0 - smoothstep(0.0, 0.05, abs(drawn - 0.5) * 0.12)) );
  outColour = vec4(colour, 1.0);
}`;

const rgb = (colour: string | number): [number, number, number] => {
  const [r, g, b] = new Color(colour).toArray();
  return [r!, g!, b!];
};

export class Ground {
  readonly mesh: Mesh<Geometry, Shader>;
  private readonly palette = new Map<TerrainId, number>();
  private readonly noise = new BufferImageSource({
    resource: noise(),
    width: NOISE,
    height: NOISE,
    alphaMode: 'no-premultiply-alpha',
    addressMode: 'repeat',
    scaleMode: 'linear',
    autoGenerateMipmaps: true,
  });
  private tiles: BufferImageSource;
  private readonly uniforms = new UniformGroup({
    uWindow: { value: new Float32Array(4), type: 'vec4<f32>' },
    uGrid: { value: new Float32Array(2), type: 'vec2<f32>' },
    uTime: { value: 0, type: 'f32' },
    uPixel: { value: 1, type: 'f32' },
    uWorldWidth: { value: 1, type: 'f32' },
    uPalette: { value: new Float32Array(48), type: 'vec3<f32>', size: 16 },
    uOwners: { value: new Float32Array(OWNERS * 3), type: 'vec3<f32>', size: OWNERS },
    uTrims: { value: new Float32Array(OWNERS * 3), type: 'vec3<f32>', size: OWNERS },
  });
  private readonly shader: Shader;

  constructor() {
    this.tiles = this.sheet(1, 1);
    this.shader = Shader.from({
      gl: { vertex, fragment },
      resources: { uTiles: this.tiles, uNoise: this.noise, ground: this.uniforms },
    });
    this.mesh = new Mesh({
      geometry: new Geometry({
        attributes: { aPosition: [0, 0, 1, 0, 1, 1, 0, 1] },
        indexBuffer: [0, 1, 2, 0, 2, 3],
      }),
      shader: this.shader,
    });
    // Ocean and coast always hold the first two places, because every shoreline blends towards them.
    this.colourOf('ocean');
    this.colourOf('coast');
  }

  private sheet(width: number, height: number): BufferImageSource {
    return new BufferImageSource({
      resource: new Uint8Array(width * height * 4),
      width,
      height,
      alphaMode: 'no-premultiply-alpha',
      scaleMode: 'nearest',
    });
  }
  private colourOf(t: TerrainId): number {
    let n = this.palette.get(t);
    if (n === undefined) {
      n = Math.min(15, this.palette.size + 1);
      this.palette.set(t, n);
      this.uniforms.uniforms.uPalette.set(rgb(groundColour(t)), n * 3);
    }
    return n;
  }

  /** Takes in the tiles of a new view. */
  paint(view: View): void {
    const { width, height } = view.grid;
    if (this.tiles.width !== width || this.tiles.height !== height) {
      const old = this.tiles;
      this.tiles = this.sheet(width, height);
      this.shader.resources.uTiles = this.tiles;
      old.destroy();
    }
    const data = this.tiles.resource as Uint8Array;
    const u = this.uniforms.uniforms;
    const slots = new Map<number, number>();
    const slot = (owner: number): number => {
      let n = slots.get(owner);
      if (n === undefined) {
        n = Math.min(slots.size, OWNERS - 1);
        slots.set(owner, n);
        const [main, trim] = coloursOf(view, owner);
        u.uOwners.set(rgb(main), n * 3);
        u.uTrims.set(rgb(trim), n * 3);
      }
      return n + 1;
    };
    view.tiles.forEach((t, i) => {
      let flags = 0;
      if (t) {
        const def = terrainDef(t.t);
        flags = KNOWN;
        if (t.v) flags |= VISIBLE;
        if (t.h) flags |= HILL;
        if (def.impassable && !def.water) flags |= PEAK;
        if (def.water) flags |= t.t === 'ocean' ? WATER | DEEP : WATER;
        if (t.t === 'desert') flags |= DUNES;
        if (t.f && t.f !== 'oasis') flags |= WOODED;
      }
      data.set([t ? this.colourOf(t.t) : 0, t?.o === undefined ? 0 : slot(t.o), flags, riversOf(t)], i * 4);
    });
    this.tiles.update();
    u.uGrid.set([width, height]);
    u.uWorldWidth = worldWidth(view.grid);
  }

  /** Points the picture at the part of the world that is on screen. */
  frame(left: number, top: number, width: number, height: number, pixel: number, time: number): void {
    const u = this.uniforms.uniforms;
    u.uWindow.set([left, top, width, height]);
    u.uPixel = pixel;
    u.uTime = time;
  }

  destroy(): void {
    this.mesh.destroy();
    this.shader.destroy();
    this.noise.destroy();
    this.tiles.destroy();
  }
}
