/**
 * The land and sea. One small picture holds a dot of data for each tile this player has been sent. From it
 * the graphics chip works out the shape of the whole world once, whenever the tiles change, and keeps it as
 * pictures: height, what grows where, and what is in sight. Drawing a frame then only has to look things up.
 */
import { terrainDef, type View, type ViewTile } from '@strata/engine';
import {
  BufferAttribute,
  BufferGeometry,
  ClampToEdgeWrapping,
  Color,
  DataArrayTexture,
  DataTexture,
  Float32BufferAttribute,
  GLSL3,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshDepthMaterial,
  MeshStandardMaterial,
  NearestFilter,
  OrthographicCamera,
  PlaneGeometry,
  RepeatWrapping,
  RGBADepthPacking,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  type Texture,
  UniformsLib,
  UniformsUtils,
  Vector2,
  Vector3,
  Vector4,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { ROW_H, worldWidth } from './geometry.ts';
import { CHART, HEXES, MEMORY, ROADS, SKY, WORLD } from './glsl.ts';
import { type Lens, SHADE_IDS, SHADES } from './lenses.ts';
import colourPicture from './models/ground/colour.webp?url';
import shapePicture from './models/ground/shape.webp?url';
import { aftermath } from './nature.ts';
import { coloursOf } from './owners.ts';
import { roadsAcross } from './roads.ts';

/** Kinds of ground the land program knows. New terrain borrows the kind it behaves most like. */
const KIND: Partial<Record<string, number>> = {
  ocean: 1,
  coast: 2,
  grassland: 3,
  plains: 4,
  desert: 5,
  tundra: 6,
  snow: 7,
  mountain: 8,
};
const kindOf = (t: ViewTile): number => {
  const def = terrainDef(t.t);
  return KIND[t.t] ?? (def.water ? 2 : def.impassable ? 8 : 4);
};
const VISIBLE = 1;
const HILL = 2;
const WOODED = 4;
const MARSH = 8;
const FLAT = 16;
const FARMED = 32;
const FALLOUT = 64;
const LIT = 128;

const OWNERS = 32;
const NOISE = 256;

/** Smooth random patterns that repeat without a seam. Red, blue and alpha: soft. Green: ridges. */
function noisePicture(): DataTexture {
  let seed = 1234567;
  const random = () => {
    seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const layer = (cells: number): Float32Array => {
    const dots = Float32Array.from({ length: cells * cells }, random);
    const out = new Float32Array(NOISE * NOISE);
    for (let y = 0; y < NOISE; y++)
      for (let x = 0; x < NOISE; x++) {
        const u = (x / NOISE) * cells;
        const v = (y / NOISE) * cells;
        const x0 = Math.floor(u);
        const y0 = Math.floor(v);
        const at = (cx: number, cy: number) => dots[(cy % cells) * cells + (cx % cells)]!;
        const fx = ease(u - x0);
        const top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx;
        const low = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx;
        out[y * NOISE + x] = top + (low - top) * ease(v - y0);
      }
    return out;
  };
  const data = new Uint8Array(NOISE * NOISE * 4);
  [4, 5, 6, 8].forEach((cells, channel) => {
    const sum = new Float32Array(NOISE * NOISE);
    for (let octave = 0, size = 0.5; octave < 5; octave++, size /= 2) {
      const l = layer(cells * 2 ** octave);
      for (let i = 0; i < sum.length; i++)
        sum[i]! += size * (channel === 1 ? 1 - Math.abs(l[i]! * 2 - 1) : l[i]!);
    }
    let low = 1;
    let high = 0;
    for (const v of sum) {
      low = Math.min(low, v);
      high = Math.max(high, v);
    }
    for (let i = 0; i < sum.length; i++) data[i * 4 + channel] = ((sum[i]! - low) / (high - low)) * 255;
  });
  const t = new DataTexture(data, NOISE, NOISE);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const flatVertex = /* glsl */ `
out vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Shared by the pictures of the world: where a dot is, and the tiles round it. */
const PLACE = /* glsl */ `
precision highp float;
precision highp int;
in vec2 vUv;
uniform vec2 uWorld;
uniform sampler2D uNoise;
${HEXES}
vec4 noiseAt(vec2 p, float times) { return texture(uNoise, p / uWorld.x * times); }
vec2 placeOf() { return vec2(vUv.x * uWorld.x, vUv.y * uWorld.y - R); }
vec2 wander(vec2 p) {
  vec4 a = noiseAt(p, 11.0), b = noiseAt(p, 29.0);
  return p + (a.rb - 0.5) * 7.0 + (b.rb - 0.5) * 2.4;
}
float smoothKnown(ivec4 t) { return t.x > 0 ? 1.0 : 0.0; }
`;

const shapeFragment = /* glsl */ `
${PLACE}
layout(location = 0) out vec4 outShape;
/** Random slopes on a grid that repeats round the globe. x: value, yz: slope. */
vec3 bumps(vec2 p, float across) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  float v[4];
  for (int k = 0; k < 4; k++) {
    vec2 c = i + vec2(float(k & 1), float(k >> 1));
    c.x = mod(c.x, across);
    vec3 q = fract(vec3(c.xyx) * vec3(0.1031, 0.1030, 0.0973));
    q += dot(q, q.yzx + 33.33);
    v[k] = fract((q.x + q.y) * q.z) * 2.0 - 1.0;
  }
  float a = v[0], b = v[1] - v[0], c = v[2] - v[0], d = v[0] - v[1] - v[2] + v[3];
  return vec3(a + b * u.x + c * u.y + d * u.x * u.y, du * (vec2(b, c) + d * u.yx));
}
/** Peaks worn by water: detail fades on steep slopes, which leaves ridges and valleys. */
float worn(vec2 p) {
  float across = floor(uWorld.x / 9.0);
  vec2 q = p * across / uWorld.x;
  float sum = 0.0, size = 0.55;
  vec2 slope = vec2(0.0);
  for (int i = 0; i < 7; i++) {
    vec3 n = bumps(q, across);
    float ridge = 1.0 - abs(n.x);
    slope += -sign(n.x) * n.yz * size;
    sum += size * ridge * ridge / (1.0 + 0.55 * dot(slope, slope));
    q = q * 2.0 + vec2(0.0, 17.0);
    across *= 2.0;
    size *= 0.5;
  }
  return sum;
}
void main() {
  vec2 p = placeOf();
  vec2 q = wander(p);
  vec2 c0 = nearest(q);
  float base = dot(q - c0, q - c0);
  float all = 0.0, land = 0.0, deep = 0.0, hills = 0.0, peaks = 0.0, sand = 0.0, flat_ = 0.0, known = 0.0;
  float cone = 0.0;
  for (int i = 0; i < 7; i++) {
    vec2 c = c0 + around(i);
    ivec4 t = tileAt(c);
    vec2 away = q - c;
    float w = exp((base - dot(away, away)) / 62.0);
    all += w;
    if (t.x == 0) continue;
    known += w;
    deep += w * float(t.x == 1);
    if (t.x <= 2) continue;
    land += w;
    hills += w * float(has(t, ${HILL}));
    sand += w * float(t.x == 5);
    vec2 straight = p - c;
    flat_ = max(flat_, float(has(t, ${FLAT})) * (1.0 - smoothstep(6.4, 9.0, length(straight))));
    if (t.x == 8) {
      peaks += w;
      vec4 lean = noiseAt(c + 40.0, 17.0);
      cone = max(cone, 1.0 - length(away + (lean.rb - 0.5) * 5.0) / 12.5);
    }
  }
  float chartedAt = known / all;
  known = max(known, 1e-4);
  land /= known; deep /= known; hills /= known; peaks /= known; sand /= known;

  float high = noiseAt(p, 7.0).r;
  float shore = smoothstep(0.30, 0.66, land);
  float h = mix(-2.6 - deep * 3.0, 0.62 + 0.5 * high, shore);
  float inland = smoothstep(0.55, 0.9, land);
  vec4 soft = noiseAt(p, 13.0), fine = noiseAt(p, 41.0);
  h += inland * (0.5 * (soft.b - 0.5) + 0.12 * (fine.r - 0.5));
  // Hills: broad rounded shoulders with a little erosion.
  float hill = smoothstep(0.18, 0.85, hills) * inland;
  float carved = worn(p * 1.0 + vec2(0.0, 300.0));
  h += hill * (1.5 + 2.6 * smoothstep(0.25, 0.75, noiseAt(p, 19.0).r) + 1.1 * carved);
  // Dunes.
  float dune = p.x * 0.35 + p.y * 1.05 + soft.r * 10.0;
  h += sand * inland * (1.0 - hill) * (1.0 - flat_) * 0.42 * pow(0.5 + 0.5 * sin(dune), 1.6);
  // Mountains.
  float peak = smoothstep(0.12, 0.72, peaks);
  h += peak * (1.5 + 7.5 * max(cone, 0.0) * (0.55 + 0.75 * worn(p)) + 4.6 * (worn(p) - 0.35));
  // Cities stand on level ground.
  h = mix(h, 0.95, flat_ * step(0.5, land));

  // Rivers follow the sides of tiles and cut down to the water.
  float river = 1e3;
  vec4 m1 = noiseAt(p, 15.0), m2 = noiseAt(p, 37.0);
  vec2 bend = p + (m1.gr - 0.5) * 4.6 + (m2.rb - 0.5) * 1.5;
  vec2 rc = nearest(bend);
  for (int i = 0; i < 7; i++) {
    vec2 c = rc + around(i);
    int sides = tileAt(c).w;
    if (sides == 0) continue;
    for (int d = 0; d < 6; d++) {
      if ((sides & (1 << d)) == 0) continue;
      vec2 o = around(d + 1) / W;
      vec2 along = vec2(-o.y, o.x);
      vec2 rel = bend - c - o * APOTHEM;
      river = min(river, length(rel - along * clamp(dot(rel, along), -SIDE * 0.5, SIDE * 0.5)));
    }
  }
  float wide = 0.95 + 0.5 * m1.b;
  float bank = 1.0 - smoothstep(wide * 0.45, wide + 1.1 + max(0.0, h - 1.0) * 0.7, river);
  h = mix(h, -0.75, bank * step(0.3, land));

  h = mix(0.0, h, smoothstep(0.35, 0.6, chartedAt));
  outShape = vec4(h, land, peak, bank);
}`;

const soilFragment = /* glsl */ `
${PLACE}
layout(location = 0) out vec4 outSoil;
uniform float uPart;
void main() {
  vec2 p = placeOf();
  vec2 q = p + (noiseAt(p, 23.0).rb - 0.5) * 8.0 + (noiseAt(p, 61.0).rb - 0.5) * 3.4;
  vec2 c0 = nearest(q);
  float base = dot(q - c0, q - c0);
  // Grass, dry grass, sand, tundra, snow, woodland floor, marsh, ploughed.
  float w[8];
  for (int i = 0; i < 8; i++) w[i] = 0.0;
  float total = 0.0;
  for (int i = 0; i < 7; i++) {
    vec2 c = c0 + around(i);
    ivec4 t = tileAt(c);
    if (t.x <= 2) continue;
    vec2 away = q - c;
    float k = exp((base - dot(away, away)) / 34.0);
    total += k;
    if (t.x == 3) w[0] += k;
    if (t.x == 4) w[1] += k;
    if (t.x == 5) w[2] += k;
    if (t.x == 6) w[3] += k;
    if (t.x == 7) w[4] += k;
    if (t.x == 8) {
      // Mountains rise out of whatever is around them.
      float row = abs(c.y / R / uGrid.y - 0.5) * 2.0;
      if (row > 0.76) w[3] += k * 0.5; else w[0] += k * 0.5;
    }
    if (has(t, ${WOODED})) w[5] += k;
    if (has(t, ${MARSH})) w[6] += k;
    if (has(t, ${FARMED})) w[7] += k;
  }
  total = max(total, 1e-4);
  for (int i = 0; i < 8; i++) w[i] /= total;
  // Patches of drier ground in green country, and greener ground in dry country.
  float patch_ = smoothstep(0.55, 0.85, noiseAt(p, 17.0).b);
  float swap = min(w[0], 1.0) * patch_ * 0.55;
  float back = min(w[1], 1.0) * smoothstep(0.6, 0.9, noiseAt(p, 14.0).r) * 0.5;
  w[0] += back - swap;
  w[1] += swap - back;
  outSoil = uPart < 0.5 ? vec4(w[0], w[1], w[2], w[3]) : vec4(w[4], w[5], w[6], w[7]);
}`;

const sightFragment = /* glsl */ `
${PLACE}
layout(location = 0) out vec4 outSight;
void main() {
  vec2 p = placeOf();
  vec2 q = wander(p);
  vec2 c0 = nearest(q);
  float base = dot(q - c0, q - c0);
  float all = 0.0, known = 0.0, seen = 0.0, fallout = 0.0, lamps = 0.0;
  for (int i = 0; i < 7; i++) {
    vec2 c = c0 + around(i);
    ivec4 t = tileAt(c);
    vec2 away = q - c;
    float w = exp((base - dot(away, away)) / 40.0);
    all += w;
    if (t.x == 0) continue;
    known += w;
    if (has(t, ${VISIBLE})) seen += w;
    if (has(t, ${FALLOUT})) fallout += w;
    // The light of a city reaches a little way into the country round it.
    if (has(t, ${LIT})) lamps = max(lamps, 1.0 - smoothstep(4.0, 16.0, length(p - c)));
  }
  outSight = vec4(seen / max(known, 1e-4), known / all, fallout / max(known, 1e-4), lamps * lamps);
}`;

const woesFragment = /* glsl */ `
${PLACE}
layout(location = 0) out vec4 outWoes;
void main() {
  vec2 p = placeOf();
  vec2 q = wander(p);
  vec2 c0 = nearest(q);
  float base = dot(q - c0, q - c0);
  float all = 0.0;
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 7; i++) {
    vec2 c = c0 + around(i);
    vec2 away = q - c;
    float w = exp((base - dot(away, away)) / 34.0);
    all += w;
    sum += w * woesOf(c);
  }
  outWoes = sum / all;
}`;

/** Loads the stacked squares made by art/blender/sets/ground.py into one layered picture. */
async function layers(url: string, colour: boolean): Promise<DataArrayTexture> {
  const image = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none' });
  const side = image.width;
  const count = image.height / side;
  const canvas = document.createElement('canvas');
  canvas.width = side;
  canvas.height = image.height;
  const pen = canvas.getContext('2d', { willReadFrequently: true })!;
  pen.drawImage(image, 0, 0);
  const t = new DataArrayTexture(
    new Uint8Array(pen.getImageData(0, 0, side, image.height).data.buffer),
    side,
    side,
    count,
  );
  if (colour) t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

const LAND_COLOUR = /* glsl */ `
vec2 spot = vPlace;
vec4 shapeHere = texture2D(uShape, worldUv(spot));
vec2 dot_ = uDot;
float hl = texture2D(uShape, worldUv(spot - vec2(dot_.x, 0.0))).r;
float hr = texture2D(uShape, worldUv(spot + vec2(dot_.x, 0.0))).r;
float hu = texture2D(uShape, worldUv(spot - vec2(0.0, dot_.y))).r;
float hd = texture2D(uShape, worldUv(spot + vec2(0.0, dot_.y))).r;
vec3 upward = normalize(vec3((hl - hr) / (2.0 * dot_.x), 1.0, (hu - hd) / (2.0 * dot_.y)));
float steep = 1.0 - upward.y;
float height = shapeHere.r;
vec4 soilA = texture2D(uSoilA, worldUv(spot));
vec4 soilB = texture2D(uSoilB, worldUv(spot));
vec4 broad = texture2D(uNoise, spot / uWorld.x * 6.0);
vec4 mid = texture2D(uNoise, spot / uWorld.x * 47.0);
vec2 st = spot * 0.165;
vec2 gx = dFdx(st), gy = dFdy(st);

float w[8];
w[0] = soilA.r; w[1] = soilA.g; w[2] = soilA.b; w[3] = soilA.a; w[4] = soilB.r;
w[6] = soilB.g; w[7] = soilB.b; w[5] = 0.0;
for (int i = 0; i < 5; i++) w[i] *= (1.0 - soilB.g * 0.9) * (1.0 - soilB.b * 0.8);
// Bare rock on steep ground, snow on high ledges, sand along the water.
float crag = smoothstep(0.16, 0.36, steep + (mid.g - 0.5) * 0.14) * smoothstep(0.9, 2.6, height);
crag = max(crag, smoothstep(3.6, 5.6, height + (mid.r - 0.5) * 2.2));
float cap = smoothstep(6.4, 8.2, height + (broad.b - 0.5) * 3.0 + upward.z * -0.8) * smoothstep(0.62, 0.36, steep);
cap = max(cap, soilB.r * smoothstep(0.55, 0.3, steep) * step(1.5, height));
float beach = (1.0 - smoothstep(0.40, 0.78, height + (mid.r - 0.5) * 0.3)) * (1.0 - soilB.r) * (1.0 - shapeHere.a * 0.75);
for (int i = 0; i < 8; i++) w[i] *= (1.0 - crag) * (1.0 - beach);
w[5] += crag * (1.0 - cap);
w[4] = max(w[4] * (1.0 - cap), cap);
w[2] += beach;
// In winter snow lies in patches, so that everyone can still tell what grows underneath.
vec2 season = seasonAt(spot);
float frost = season.x * 0.75 * smoothstep(0.44, 0.66, mid.b * 0.55 + broad.r * 0.45) * (1.0 - soilA.b) * (1.0 - beach);
for (int i = 0; i < 8; i++) w[i] *= 1.0 - frost;
w[4] += frost;

vec3 landColour = vec3(0.0);
vec3 landSlope = vec3(0.0);
float landSum = 0.0;
// Land nobody has charted is covered by the chart, so its ground is not worth working out.
float covered = texture2D(uSight, worldUv(spot)).g;
for (int i = 0; i < 8; i++) {
  if (w[i] < 0.045 || covered < 0.3) continue;
  float size = i == 5 ? 0.62 : 1.0;
  vec3 at = vec3(st * size, float(i));
  vec3 bump = textureGrad(uGroundShape, at, gx * size, gy * size).xyz;
  // Taller bits of one surface poke through the next, so edges look grown rather than faded.
  float k = w[i] * (0.25 + bump.z) * (0.25 + bump.z);
  landColour += k * textureGrad(uGroundColour, at, gx * size, gy * size).rgb;
  landSlope += k * vec3(bump.xy * 2.0 - 1.0, 0.0);
  landSum += k;
}
landColour /= max(landSum, 1e-4);
landSlope /= max(landSum, 1e-4);
// Large soft changes hide the repeat and give each region its own tone.
landColour *= mix(vec3(0.80, 0.86, 0.84), vec3(1.18, 1.05, 1.0), broad.r) * (0.82 + 0.34 * mid.b);
landColour = mix(vec3(dot(landColour, vec3(0.30, 0.59, 0.11))), landColour, 0.86);
landColour = mix(landColour, landColour * vec3(1.42, 0.98, 0.52), season.y * 0.6 * (soilA.r + soilA.g * 0.5));
// Strata: rock shows its layers.
float band = sin((height + (mid.r - 0.5) * 1.2) * 5.0) * 0.5 + 0.5;
landColour = mix(landColour, landColour * mix(vec3(0.74, 0.70, 0.68), vec3(1.12, 1.05, 0.96), band), w[5] * 0.75);
// Wet ground beside water.
landColour *= mix(0.62, 1.0, smoothstep(0.02, 0.34, height));
// Fallout scorches the ground and leaves a sickly dust.
float ruined = smoothstep(0.25, 0.7, texture2D(uSight, worldUv(spot)).b + (mid.r - 0.5) * 0.3);
landColour = mix(landColour, mix(vec3(0.045, 0.04, 0.035), vec3(0.30, 0.32, 0.10), smoothstep(0.45, 0.8, mid.b)), ruined * 0.82);
// Drought bleaches and cracks the ground, richer soil is dark and moist, and ash lies grey over everything.
vec4 woes = texture2D(uWoes, worldUv(spot));
float parched = smoothstep(0.25, 0.75, woes.r + (mid.b - 0.5) * 0.5);
float cracks = smoothstep(0.80, 0.97, texture2D(uNoise, spot / uWorld.x * 97.0).g);
landColour = mix(landColour, vec3(0.44, 0.33, 0.17) * (0.55 + 1.1 * dot(landColour, vec3(0.8, 1.4, 0.3))) * (1.0 - 0.45 * cracks), parched * 0.8);
float fertile = smoothstep(0.3, 0.8, woes.g + (mid.r - 0.5) * 0.7);
landColour = mix(landColour, landColour * vec3(0.60, 0.70, 0.50), fertile * 0.75);
float ashen = smoothstep(0.25, 0.7, woes.a + (mid.b - 0.5) * 0.6);
landColour = mix(landColour, vec3(0.115, 0.108, 0.105) * (0.7 + 0.6 * mid.r), ashen * 0.85);
float soaked = smoothstep(0.35, 0.62, woes.b + (mid.r - 0.5) * 0.45) * smoothstep(1.7, 1.0, height);
landColour = mix(landColour, vec3(0.075, 0.150, 0.155) * (0.8 + 0.5 * mid.r), soaked * 0.88);
landSlope *= 1.0 - soaked;
// Hollows are darker than crests.
float hollow = (hl + hr + hu + hd) * 0.25 - height;
landColour *= clamp(1.0 - hollow * 1.5, 0.6, 1.18);
landColour = drawRoads(landColour, spot, uPixel, broad, texture2D(uNoise, spot / uWorld.x * 170.0));
diffuseColor.rgb = landColour;
`;

const LAND_NORMAL = /* glsl */ `
vec3 relief = normalize(upward + vec3(landSlope.x, 0.0, -landSlope.y) * 0.85);
normal = normalize((viewMatrix * vec4(relief, 0.0)).xyz);
`;

const waterVertex = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
#include <shadowmap_pars_vertex>
out vec2 vPlace;
out vec3 vAway;
void main() {
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vPlace = worldPosition.xz;
  vAway = cameraPosition - worldPosition.xyz;
  vec3 objectNormal = vec3(0.0, 1.0, 0.0);
  vec3 transformedNormal = normalMatrix * objectNormal;
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
  #include <shadowmap_vertex>
}`;
const waterFragment = /* glsl */ `
precision highp float;
precision highp int;
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
in vec2 vPlace;
in vec3 vAway;
uniform float uTime;
uniform vec3 uSun;
${WORLD}
${MEMORY}
${HEXES}
${SKY}
${CHART}
vec4 ripple(vec2 p, float times, vec2 drift) { return texture2D(uNoise, (p + drift * uTime) / uWorld.x * times); }
void main() {
  vec4 shape = texture2D(uShape, worldUv(vPlace));
  float known = texture2D(uSight, worldUv(vPlace)).g;
  float depth = -shape.r;
  if (depth < -0.12 || known < 0.4) discard;
  float e = 0.35;
  vec2 slope = vec2(0.0);
  for (int i = 0; i < 2; i++) {
    float times = i == 0 ? 90.0 : 210.0;
    vec2 drift = i == 0 ? vec2(1.1, 0.5) : vec2(-0.5, 0.9);
    float a = ripple(vPlace, times, drift).r;
    slope += vec2(ripple(vPlace + vec2(e, 0.0), times, drift).r - a, ripple(vPlace + vec2(0.0, e), times, drift).r - a);
  }
  // Waves flatten in the distance, where they would only shimmer.
  slope *= 0.75 / (1.0 + uPixel * 9.0);
  vec3 up = normalize(vec3(-slope.x, 1.0, -slope.y));
  vec3 eye = normalize(vAway);
  float open = smoothstep(0.25, 2.2, depth);
  float far = smoothstep(2.6, 5.2, depth + (texture2D(uNoise, vPlace / uWorld.x * 9.0).b - 0.5) * 1.2);
  vec3 shallow = vec3(0.075, 0.40, 0.42);
  vec3 coast = vec3(0.022, 0.205, 0.285);
  vec3 ocean = vec3(0.010, 0.072, 0.150);
  vec3 body = mix(mix(shallow, coast, open), ocean, far);
  body *= 0.85 + 0.3 * texture2D(uNoise, vPlace / uWorld.x * 5.0).r;
  // Shadows on the sea fade out while the sun and the moon change places.
  float lit = mix(0.8, getShadowMask(), uSky.y);
  vec3 colour = body * (0.55 + 0.55 * lit) * 1.5;
  float facing = max(dot(up, eye), 0.0);
  float mirror = 0.03 + 0.97 * pow(1.0 - facing, 5.0);
  vec3 bounce = reflect(-eye, up);
  vec3 sky = mix(vec3(0.62, 0.74, 0.86), vec3(0.16, 0.34, 0.62), smoothstep(0.0, 0.8, bounce.y));
  colour = mix(colour, sky, mirror * 0.85);
  float glint = pow(max(dot(bounce, uSun), 0.0), 220.0);
  colour += vec3(1.0, 0.90, 0.70) * glint * 2.2 * lit;
  // Surf: a bright edge and two lines rolling in.
  float lace = texture2D(uNoise, vPlace / uWorld.x * 130.0 + uTime * 0.004).r;
  float edge = 1.0 - smoothstep(0.02, 0.22 + 0.12 * lace, depth);
  float roll = fract(depth * 0.95 + uTime * 0.075 + (texture2D(uNoise, vPlace / uWorld.x * 21.0).r - 0.5) * 0.6);
  float line = smoothstep(0.86, 0.97, roll) * (1.0 - smoothstep(0.97, 1.0, roll)) * (1.0 - smoothstep(0.7, 2.2, depth)) * (1.0 - shape.a);
  float foam = max(edge * smoothstep(0.35, 0.6, lace + edge * 0.35), line * smoothstep(0.38, 0.62, lace) * 0.8);
  colour = mix(colour, vec3(0.86, 0.93, 0.93) * (0.6 + 0.4 * lit), foam * 0.85);
  colour = underSky(colour * uTint, colour, vPlace);
  float clear = mix(0.60, 0.985, smoothstep(0.0, 1.5, depth));
  gl_FragColor = vec4(colour, max(clear, foam));
  gl_FragColor.rgb = drawBorders(gl_FragColor.rgb, vPlace, 0.16);
  gl_FragColor.rgb = remembered(gl_FragColor.rgb, vPlace);
  gl_FragColor.rgb = mix(blankChart(vPlace), gl_FragColor.rgb, smoothstep(0.42, 0.58, known));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

interface Part {
  x: number;
  y: number;
  w: number;
  h: number;
}
const PARTS_ACROSS = 14;
const PARTS_DOWN = 10;

export interface Quality {
  /** Dots across each world unit in the pictures of the world. */
  detail: number;
}

export class Land {
  readonly ground: Mesh;
  readonly water: Mesh;
  /** Values every program on the map shares. */
  readonly shared = {
    uTiles: { value: null as Texture | null },
    uGrid: { value: new Vector2(1, 1) },
    uWorld: { value: new Vector2(1, 1) },
    uShape: { value: null as Texture | null },
    uSight: { value: null as Texture | null },
    uSoilA: { value: null as Texture | null },
    uSoilB: { value: null as Texture | null },
    uWoes: { value: null as Texture | null },
    uNoise: { value: null as Texture | null },
    uGroundColour: { value: null as Texture | null },
    uGroundShape: { value: null as Texture | null },
    uMarks: { value: null as Texture | null },
    uShades: { value: SHADE_IDS.map((s) => new Color(SHADES[s])) },
    uLens: { value: 0 },
    uRoads: { value: null as Texture | null },
    uOwners: { value: Array.from({ length: OWNERS }, () => new Color()) },
    uTrims: { value: Array.from({ length: OWNERS }, () => new Color()) },
    uTime: { value: 0 },
    uPixel: { value: 0.1 },
    uDot: { value: new Vector2(0.5, 0.5) },
    uSun: { value: new Vector3(0, 1, 0) },
    /** Middle of the view, so that everything is drawn at its nearest copy round the globe. */
    uCentre: { value: 0 },
    uSpacing: { value: 1 },
    uSky: { value: new Vector4(0, 0, 0, 0) },
    uWind: { value: new Vector2() },
    uCast: { value: new Vector2() },
    uTint: { value: new Color(1, 1, 1) },
    uLamp: { value: new Color(0, 0, 0) },
  };
  private tiles: DataTexture | null = null;
  private marks: DataTexture | null = null;
  private roads: DataTexture | null = null;
  private readonly targets: {
    shape: WebGLRenderTarget;
    soilA: WebGLRenderTarget;
    soilB: WebGLRenderTarget;
    sight: WebGLRenderTarget;
    woes: WebGLRenderTarget;
    small: WebGLRenderTarget;
  }[] = [];
  private readonly painter = new Mesh(new PlaneGeometry(2, 2));
  private readonly easel = new Scene();
  private readonly lens = new OrthographicCamera();
  private readonly materials: ShaderMaterial[];
  private readonly copier: ShaderMaterial;
  private lastShape: Uint8Array | null = null;
  private lastSight: Uint8Array | null = null;
  private lastWoes: Uint8Array | null = null;
  private heights: { data: Float32Array; width: number; height: number } | null = null;

  constructor(
    private readonly renderer: WebGLRenderer,
    private readonly quality: Quality,
  ) {
    const u = this.shared;
    u.uNoise.value = noisePicture();
    const picture = (fragmentShader: string, more = {}) =>
      new ShaderMaterial({
        glslVersion: GLSL3,
        vertexShader: flatVertex,
        fragmentShader,
        depthTest: false,
        depthWrite: false,
        uniforms: { uTiles: u.uTiles, uGrid: u.uGrid, uWorld: u.uWorld, uNoise: u.uNoise, ...more },
      });
    this.materials = [
      picture(shapeFragment),
      picture(soilFragment, { uPart: { value: 0 } }),
      picture(soilFragment, { uPart: { value: 1 } }),
      picture(sightFragment),
      picture(woesFragment),
    ];
    this.copier = new ShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: flatVertex,
      fragmentShader: `precision highp float; in vec2 vUv; uniform sampler2D uFrom; out vec4 o;
        void main() { o = vec4(clamp(texture(uFrom, vUv).r / 20.0, 0.0, 1.0)); }`,
      depthTest: false,
      uniforms: { uFrom: { value: null } },
    });
    this.painter.frustumCulled = false;
    this.easel.add(this.painter);

    const place = `
      transformed = vec3(position.x * uSpacing, 0.0, position.z * uSpacing);
      vec2 onGround = (modelMatrix * vec4(transformed, 1.0)).xz;
      transformed.y = groundAt(onGround);`;
    const material = new MeshStandardMaterial({ roughness: 0.96, metalness: 0, envMapIntensity: 0.55 });
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          `#include <common>\n${WORLD}\nuniform float uSpacing;\nout vec2 vPlace;`,
        )
        .replace('#include <begin_vertex>', `vec3 ${place.trim()}\nvPlace = onGround;`);
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          precision highp sampler2DArray;
          in vec2 vPlace;
          uniform sampler2D uSoilB;
          uniform sampler2D uWoes;
          uniform sampler2DArray uGroundColour;
          uniform sampler2DArray uGroundShape;
          uniform vec2 uDot;
          ${WORLD}${MEMORY}${HEXES}${SKY}${CHART}${ROADS}`,
        )
        .replace('#include <map_fragment>', LAND_COLOUR)
        .replace('#include <normal_fragment_maps>', LAND_NORMAL)
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor = mix(mix(0.97, 0.6, w[4]), 0.12, soaked);',
        )
        .replace(
          '#include <opaque_fragment>',
          `#include <opaque_fragment>
          float charted = texture2D(uSight, worldUv(vPlace)).g + (mid.r - 0.5) * 0.10;
          gl_FragColor.rgb = underSky(gl_FragColor.rgb, landColour * 0.6, vPlace);
          gl_FragColor.rgb = drawBorders(gl_FragColor.rgb, vPlace, 0.30);
          gl_FragColor.rgb = remembered(gl_FragColor.rgb, vPlace);
          vec3 blank = blankChart(vPlace);
          gl_FragColor.rgb = mix(blank, gl_FragColor.rgb, smoothstep(0.44, 0.56, charted));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.72, 0.52, 0.24), 0.65 * (1.0 - smoothstep(0.0, 0.035, abs(charted - 0.48))));`,
        );
    };
    this.ground = new Mesh(new BufferGeometry(), material);
    this.ground.frustumCulled = false;
    this.ground.receiveShadow = this.ground.castShadow = true;
    const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
    depth.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\n${WORLD}\nuniform float uSpacing;`)
        .replace('#include <begin_vertex>', `vec3 ${place.trim()}`);
    };
    this.ground.customDepthMaterial = depth;

    const water = new ShaderMaterial({
      vertexShader: waterVertex,
      fragmentShader: waterFragment,
      transparent: true,
      depthWrite: false,
      lights: true,
      uniforms: UniformsUtils.merge([UniformsLib.lights]),
    });
    Object.assign(water.uniforms, u);
    this.water = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), water);
    this.water.frustumCulled = false;
    this.water.receiveShadow = true;
    this.water.renderOrder = 1;
  }

  async load(): Promise<void> {
    // Without the pictures the land is drawn in plain colours, because a match must always be playable.
    const get = (url: string, colour: boolean, plain: readonly number[]) =>
      layers(url, colour)
        .catch(() => layers(url, colour))
        .catch((error) => {
          console.warn('Ground pictures did not load', error);
          const bytes = plain.flatMap((c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255, 255]);
          const t = new DataArrayTexture(new Uint8Array(bytes), 1, 1, plain.length);
          if (colour) t.colorSpace = SRGBColorSpace;
          t.needsUpdate = true;
          return t;
        });
    const [colour, shape] = await Promise.all([
      get(
        colourPicture,
        true,
        [0x6f8f3f, 0xb39b57, 0xd9c08c, 0x8a8a6a, 0xe8eef2, 0x857c70, 0x5b6636, 0x6b5a40],
      ),
      get(shapePicture, false, new Array(8).fill(0x808080)),
    ]);
    this.shared.uGroundColour.value = colour;
    this.shared.uGroundShape.value = shape;
  }

  /** The grid that gets draped over the land. Bigger screens and faster phones get a finer one. */
  setMesh(across: number, down: number): void {
    const points = new Float32Array((across + 1) * (down + 1) * 3);
    for (let y = 0, i = 0; y <= down; y++)
      for (let x = 0; x <= across; x++) {
        points[i++] = x - across / 2;
        points[i++] = 0;
        points[i++] = y - down / 2;
      }
    const index = new Uint32Array(across * down * 6);
    for (let y = 0, i = 0; y < down; y++)
      for (let x = 0; x < across; x++) {
        const a = y * (across + 1) + x;
        const c = a + across + 1;
        index.set([a, c, a + 1, a + 1, c, c + 1], i);
        i += 6;
      }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(points, 3));
    g.setAttribute(
      'normal',
      new Float32BufferAttribute(
        points.map((_, i) => (i % 3 === 1 ? 1 : 0)),
        3,
      ),
    );
    g.setIndex(new BufferAttribute(index, 1));
    this.ground.geometry.dispose();
    this.ground.geometry = g;
    this.meshSize = { across, down };
  }
  private meshSize = { across: 1, down: 1 };

  /** Takes in the tiles of a new view and repaints whatever they change. */
  paint(view: View): void {
    const { width, height } = view.grid;
    if (this.tiles?.image.width !== width || this.tiles.image.height !== height) this.resize(view);
    const data = this.tiles!.image.data as Uint8Array;
    const u = this.shared;
    const slots = new Map<number, number>();
    const slot = (owner: number): number => {
      let n = slots.get(owner);
      if (n === undefined) {
        n = Math.min(slots.size, OWNERS - 1);
        slots.set(owner, n);
        const [main, trim] = coloursOf(view, owner);
        u.uOwners.value[n]!.set(main);
        u.uTrims.value[n]!.set(trim);
      }
      return n + 1;
    };
    const cities = new Set(view.cities.map((c) => c.at));
    // What each tile looks like, to tell which parts of the world have to be painted again.
    const shape = new Uint8Array(view.tiles.length * 3);
    const sight = new Uint8Array(view.tiles.length);
    const woes = new Uint8Array(view.tiles.length);
    const { water, ash } = aftermath(view);
    view.tiles.forEach((t, i) => {
      const extra = t as (ViewTile & { x?: number }) | null;
      let flags = 0;
      let kind = 0;
      if (t) {
        kind = kindOf(t);
        if (t.v) flags |= VISIBLE;
        if (t.h) flags |= HILL;
        if (t.f === 'marsh') flags |= MARSH;
        else if (t.f && t.f !== 'oasis') flags |= WOODED;
        if (t.i === 'farm') flags |= FARMED;
        if (extra?.x) flags |= FALLOUT;
        if (cities.has(i) || extra?.n || t.vo) flags |= FLAT;
        if (cities.has(i)) flags |= LIT;
        // A natural wonder or volcano is a model of its own, so the ground under it stays low.
        if ((extra?.n || t.vo) && kind === 8) kind = 3;
        woes[i] = (t.dr ? 1 : 0) | (t.rs ? 2 : 0) | (water.has(i) || t.fl ? 4 : 0) | (ash.has(i) ? 8 : 0);
      }
      // The numbers for the owner and the rivers leave two bits free each, which say what nature has done.
      const owner = t?.o === undefined ? 0 : slot(t.o);
      data.set(
        [kind, owner | ((woes[i]! >> 2) << 6), flags, (extra?.rv ?? 0) | ((woes[i]! & 3) << 6)],
        i * 4,
      );
      shape.set([kind, flags & ~(VISIBLE | FALLOUT | LIT), extra?.rv ?? 0], i * 3);
      sight[i] =
        (kind ? 1 : 0) | (flags & VISIBLE ? 2 : 0) | (flags & FALLOUT ? 4 : 0) | (flags & LIT ? 8 : 0);
    });
    this.tiles!.needsUpdate = true;
    this.paintRoads(view);
    const to = this.targets[0]!;
    const [heights, soilA, soilB, seen, nature] = this.materials as [
      ShaderMaterial,
      ShaderMaterial,
      ShaderMaterial,
      ShaderMaterial,
      ShaderMaterial,
    ];
    const moved = this.changed(this.lastShape, shape, 3);
    if (moved.length) {
      this.run(heights, to.shape, moved);
      this.run(soilA, to.soilA, moved);
      this.run(soilB, to.soilB, moved);
      this.measure(moved);
    }
    const looked = this.changed(this.lastSight, sight, 1);
    if (looked.length) this.run(seen, to.sight, looked);
    const struck = this.changed(this.lastWoes, woes, 1);
    if (struck.length) this.run(nature, to.woes, struck);
    this.lastWoes = woes;
    this.lastShape = shape;
    this.lastSight = sight;
  }

  /** Notes which way the roads of each tile lead: red for roads, green for railways, a bit for each side. */
  private paintRoads(view: View): void {
    const data = this.roads!.image.data as Uint8Array;
    data.fill(0);
    view.tiles.forEach((t, i) => {
      if (!t?.rd) return;
      roadsAcross(view, i).forEach((grade, d) => {
        if (grade) data[i * 4 + grade - 1]! |= 1 << d;
      });
    });
    this.roads!.needsUpdate = true;
  }

  /** Lights up tiles: where a unit can go, whom it can attack, what is chosen, and where nature will strike. */
  mark(tiles: {
    reach: Iterable<number>;
    danger: Iterable<number>;
    chosen: Iterable<number>;
    threat: Iterable<number>;
    /** Colours of the map view that is on, or null. */
    lens: Lens['tiles'] | null;
  }): void {
    if (!this.marks) return;
    const data = this.marks.image.data as Uint8Array;
    data.fill(0);
    for (const t of tiles.reach) data[t * 4]! |= 1;
    for (const t of tiles.danger) data[t * 4]! |= 2;
    for (const t of tiles.chosen) data[t * 4]! |= 4;
    for (const [t, shade] of tiles.lens ?? []) data[t * 4 + 1] = SHADE_IDS.indexOf(shade) + 1;
    this.shared.uLens.value = tiles.lens ? 1 : 0;
    for (const t of tiles.threat) data[t * 4]! |= 8;
    this.marks.needsUpdate = true;
  }

  private resize(view: View): void {
    this.dropTargets();
    this.tiles?.dispose();
    const { width, height } = view.grid;
    this.tiles = new DataTexture(new Uint8Array(width * height * 4), width, height);
    this.tiles.minFilter = this.tiles.magFilter = NearestFilter;
    this.marks?.dispose();
    this.marks = new DataTexture(new Uint8Array(width * height * 4), width, height);
    this.marks.minFilter = this.marks.magFilter = NearestFilter;
    this.marks.needsUpdate = true;
    this.roads?.dispose();
    this.roads = new DataTexture(new Uint8Array(width * height * 4), width, height);
    this.roads.minFilter = this.roads.magFilter = NearestFilter;
    const u = this.shared;
    u.uRoads.value = this.roads;
    u.uMarks.value = this.marks;
    u.uTiles.value = this.tiles;
    u.uGrid.value.set(width, height);
    const [w, h] = [worldWidth(view.grid), (height + 1) * ROW_H];
    u.uWorld.value.set(w, h);
    const most = Math.min(4096, this.renderer.capabilities.maxTextureSize);
    const detail = Math.min(this.quality.detail, most / w, most / h);
    const make = (share: number, half: boolean) => {
      const t = new WebGLRenderTarget(Math.round(w * detail * share), Math.round(h * detail * share), {
        depthBuffer: false,
        ...(half ? { type: HalfFloatType } : {}),
        magFilter: LinearFilter,
        minFilter: LinearFilter,
        wrapS: RepeatWrapping,
        wrapT: ClampToEdgeWrapping,
      });
      return t;
    };
    const t = {
      shape: make(1, true),
      soilA: make(0.6, false),
      soilB: make(0.6, false),
      sight: make(0.4, false),
      woes: make(0.4, false),
      small: new WebGLRenderTarget(Math.round(w / 2), Math.round(h / 2), { depthBuffer: false }),
    };
    this.targets[0] = t;
    u.uShape.value = t.shape.texture;
    u.uSoilA.value = t.soilA.texture;
    u.uSoilB.value = t.soilB.texture;
    u.uSight.value = t.sight.texture;
    u.uWoes.value = t.woes.texture;
    u.uDot.value.set(w / t.shape.width, h / t.shape.height);
    this.lastShape = this.lastSight = this.lastWoes = null;
  }

  /** Paints one picture of the world, or only some parts of it. Parts are in shares of the whole. */
  private run(material: ShaderMaterial, to: WebGLRenderTarget, parts: readonly Part[]): void {
    this.painter.material = material;
    const before = this.renderer.getRenderTarget();
    to.scissorTest = true;
    for (const p of parts) {
      const [x, y] = [Math.floor(p.x * to.width), Math.floor(p.y * to.height)];
      to.scissor.set(x, y, Math.ceil((p.x + p.w) * to.width) - x, Math.ceil((p.y + p.h) * to.height) - y);
      this.renderer.setRenderTarget(to);
      this.renderer.render(this.easel, this.lens);
    }
    this.renderer.setRenderTarget(before);
  }

  /**
   * Which parts of the world to paint again, given what each tile was and is. Exploring changes a few tiles
   * a turn, so this saves most of the work.
   */
  private changed(was: Uint8Array | null, is: Uint8Array, size: number): Part[] {
    if (!was || was.length !== is.length) return [{ x: 0, y: 0, w: 1, h: 1 }];
    const { x: width, y: height } = this.shared.uGrid.value;
    const dirty = new Set<number>();
    for (let i = 0; i < is.length; i += size) {
      let same = true;
      for (let k = 0; k < size; k++) same &&= was[i + k] === is[i + k];
      if (same) continue;
      const tile = i / size;
      const [col, row] = [tile % width, Math.floor(tile / width)];
      // A tile reaches two tiles beyond itself, because edges are blended and bent.
      const left = Math.floor(((col - 2.5) / width) * PARTS_ACROSS);
      const right = Math.floor(((col + 3) / width) * PARTS_ACROSS);
      const top = Math.max(0, Math.floor(((row - 2) / (height + 1)) * PARTS_DOWN));
      const bottom = Math.min(PARTS_DOWN - 1, Math.floor(((row + 4) / (height + 1)) * PARTS_DOWN));
      for (let y = top; y <= bottom; y++)
        for (let x = left; x <= right; x++) dirty.add(y * PARTS_ACROSS + ((x + PARTS_ACROSS) % PARTS_ACROSS));
    }
    if (dirty.size > PARTS_ACROSS * PARTS_DOWN * 0.6) return [{ x: 0, y: 0, w: 1, h: 1 }];
    const parts: Part[] = [];
    const [w, h] = [1 / PARTS_ACROSS, 1 / PARTS_DOWN];
    for (const d of [...dirty].sort((a, b) => a - b)) {
      const last = parts.at(-1);
      const part = { x: (d % PARTS_ACROSS) * w, y: Math.floor(d / PARTS_ACROSS) * h, w, h };
      if (last && last.y === part.y && Math.abs(last.x + last.w - part.x) < 1e-6) last.w += w;
      else parts.push(part);
    }
    return parts;
  }

  /** Reads back a small copy of the heights, for placing labels and working out taps. */
  private measure(parts: readonly Part[]): void {
    const small = this.targets[0]!.small;
    const { width, height } = small;
    this.copier.uniforms.uFrom!.value = this.targets[0]!.shape.texture;
    this.run(this.copier, small, parts);
    if (this.heights?.width !== width || this.heights.height !== height)
      this.heights = { data: new Float32Array(width * height), width, height };
    for (const p of parts) {
      const [x, y] = [Math.floor(p.x * width), Math.floor(p.y * height)];
      const w = Math.min(width, Math.ceil((p.x + p.w) * width)) - x;
      const h = Math.min(height, Math.ceil((p.y + p.h) * height)) - y;
      const bytes = new Uint8Array(w * h * 4);
      this.renderer.readRenderTargetPixels(small, x, y, w, h, bytes);
      for (let row = 0; row < h; row++)
        for (let col = 0; col < w; col++)
          this.heights.data[(y + row) * width + x + col] = (bytes[(row * w + col) * 4]! / 255) * 20;
    }
  }

  heightAt(x: number, y: number): number {
    if (!this.heights) return 0;
    const { data, width, height } = this.heights;
    const w = this.shared.uWorld.value;
    const col = Math.floor((((x / w.x) % 1) + 1) * width) % width;
    const row = Math.max(0, Math.min(height - 1, Math.floor(((y + ROW_H) / w.y) * height)));
    return data[row * width + col]!;
  }

  /** Drapes the land and sea over the part of the world on screen. */
  frame(x: number, y: number, width: number, depth: number, pixel: number, time: number): void {
    const u = this.shared;
    // Snapping to the grid keeps hills from rippling as the map moves.
    const spacing =
      2 ** (Math.ceil(Math.log2(Math.max(width / this.meshSize.across, depth / this.meshSize.down)) * 4) / 4);
    u.uSpacing.value = spacing;
    u.uPixel.value = pixel;
    u.uTime.value = time;
    u.uCentre.value = x;
    this.ground.position.set(Math.round(x / spacing) * spacing, 0, Math.round(y / spacing) * spacing);
    this.water.position.set(x, 0, y);
    this.water.scale.set(width * 1.1, 1, depth * 1.1);
  }

  /** After the phone has thrown away graphics memory, everything is painted again. */
  forget(): void {
    this.lastShape = this.lastSight = this.lastWoes = null;
  }
  private dropTargets(): void {
    for (const t of this.targets) for (const x of Object.values(t)) x.dispose();
    this.targets.length = 0;
  }
  destroy(): void {
    this.dropTargets();
    this.tiles?.dispose();
    this.marks?.dispose();
    this.roads?.dispose();
    for (const t of [this.shared.uNoise, this.shared.uGroundColour, this.shared.uGroundShape])
      t.value?.dispose();
    for (const m of [...this.materials, this.copier]) m.dispose();
    for (const m of [this.ground, this.water, this.painter]) {
      m.geometry.dispose();
      (m.material as ShaderMaterial).dispose();
    }
  }
}
