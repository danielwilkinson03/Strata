/** Pieces of graphics code shared by the land, the sea and everything standing on them. */
import { HEX, HEX_W, ROW_H } from './geometry.ts';
import { SHADE_IDS } from './lenses.ts';

/** What the world pictures hold, and how to find a place in them. */
export const WORLD = /* glsl */ `
uniform highp sampler2D uShape;
uniform sampler2D uSight;
uniform vec2 uWorld;
vec2 worldUv(vec2 p) { return vec2(p.x / uWorld.x, (p.y + ${ROW_H.toFixed(1)}) / uWorld.y); }
/** Height of the ground. */
float groundAt(vec2 p) { return texture2D(uShape, worldUv(p)).r; }
`;

/** Country that is remembered but out of sight turns cool and quiet. */
export const MEMORY = /* glsl */ `
vec3 remembered(vec3 c, vec2 p) {
  float seen = texture2D(uSight, worldUv(p)).r;
  float grey = dot(c, vec3(0.3, 0.59, 0.11));
  vec3 faded = mix(vec3(grey), c, 0.38) * vec3(0.40, 0.46, 0.56) + vec3(0.012, 0.018, 0.03);
  return mix(faded, c, smoothstep(0.3, 0.7, seen));
}
`;

/** The season, the clouds and the lamps at any place. Must come after WORLD. */
export const SKY = /* glsl */ `
uniform sampler2D uNoise;
uniform sampler2D uSoilA;
/** How much weather (0 to 1), how clearly shadows show (0 to 1), the time of the year (0 to 1), whether there are seasons. */
uniform vec4 uSky;
uniform vec2 uWind;
/** How far sideways a cloud throws its shadow. */
uniform vec2 uCast;
uniform vec3 uTint;
uniform vec3 uLamp;
/** -1 at the north pole, 1 at the south pole. */
float latitude(vec2 p) { return worldUv(p).y * 2.0 - 1.0; }
/** Winter and autumn, from 0 to 1. The south has them half a year later, and the tropics never. */
vec2 seasonAt(vec2 p) {
  float lat = latitude(p);
  float far = smoothstep(0.24, 0.5, abs(lat)) * uSky.w;
  float when = uSky.z + (lat > 0.0 ? 0.5 : 0.0);
  return far * vec2(smoothstep(0.1, 0.8, cos(6.2832 * when)), smoothstep(0.3, 0.85, cos(6.2832 * (when - 0.8))));
}
/** Whether it snows here rather than rains. */
float coldAt(vec2 p) { return max(seasonAt(p).x, smoothstep(0.70, 0.82, abs(latitude(p)))); }
/** The weather map: high where clouds are. The pattern repeats round the globe without a seam. */
float weatherAt(vec2 p) {
  vec2 q = (p + uWind) / uWorld.x;
  return texture2D(uNoise, q * 5.0).r * 0.7 + texture2D(uNoise, q * 11.0).b * 0.3;
}
float rainOf(float mass) { return smoothstep(0.60, 0.72, mass); }
/** Clouds dim the ground under them, and lamps light what stands near a city. own: the colour of the thing itself. */
vec3 underSky(vec3 c, vec3 own, vec2 p) {
  if (uSky.x > 0.0) {
    float mass = weatherAt(p + uCast);
    c *= 1.0 - uSky.x * uSky.y * (0.28 * smoothstep(0.50, 0.68, mass) + 0.20 * rainOf(mass));
  }
  if (uLamp.r > 0.0) c += own * uLamp * texture2D(uSight, worldUv(p)).a;
  return c;
}
`;

export const HEXES = /* glsl */ `
const float W = ${HEX_W.toFixed(6)};
const float R = ${ROW_H.toFixed(6)};
const float SIDE = ${HEX.toFixed(6)};
const float APOTHEM = W * 0.5;
uniform sampler2D uTiles;
uniform vec2 uGrid;
vec2 around(int i) {
  if (i == 0) return vec2(0.0);
  if (i == 1) return vec2(W, 0.0);
  if (i == 2) return vec2(W * 0.5, -R);
  if (i == 3) return vec2(-W * 0.5, -R);
  if (i == 4) return vec2(-W, 0.0);
  if (i == 5) return vec2(-W * 0.5, R);
  return vec2(W * 0.5, R);
}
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
/** Kind of ground, owner's place in the list (from 1), flags, rivers. All zero where nothing is known. */
ivec4 dotAt(sampler2D from, vec2 c) {
  int row = int(floor(c.y / R + 0.5));
  if (row < 0 || row >= int(uGrid.y)) return ivec4(0);
  int col = int(floor(c.x / W - float(row & 1) * 0.5 + 0.5));
  int w = int(uGrid.x);
  col = ((col % w) + w) % w;
  return ivec4(texelFetch(from, ivec2(col, row), 0) * 255.0 + 0.5);
}
ivec4 tileAt(vec2 c) { return dotAt(uTiles, c) & ivec4(255, 63, 255, 63); }
/** What nature has done to a tile: dried it out, made it richer, put it under water or covered it in ash. */
vec4 woesOf(vec2 c) {
  ivec4 t = dotAt(uTiles, c);
  return vec4((t.w >> 6) & 1, (t.w >> 7) & 1, (t.y >> 6) & 1, (t.y >> 7) & 1);
}
bool has(ivec4 t, int flag) { return (t.z & flag) != 0; }
`;

/**
 * Roads and railways, drawn on the ground from the ways each tile's roads lead. They bend inside a tile, but
 * always cross its edges in the middle, where the bridges are.
 */
export const ROADS = /* glsl */ `
uniform sampler2D uRoads;
vec3 drawRoads(vec3 c, vec2 p, float unit, vec4 soft, vec4 fine) {
  vec2 middle = nearest(p);
  ivec4 ways = dotAt(uRoads, middle);
  if ((ways.x | ways.y) == 0) return c;
  vec2 from = p - middle;
  float out_ = clamp(length(from) / APOTHEM, 0.0, 1.0);
  from += (soft.rb - 0.5) * 13.0 * out_ * (1.0 - out_);
  float road = 1e3, rail = 1e3, along = 0.0;
  for (int d = 0; d < 6; d++) {
    bool iron = (ways.y & (1 << d)) != 0;
    if (!iron && (ways.x & (1 << d)) == 0) continue;
    vec2 o = around(d + 1) / W;
    float t = dot(from, o);
    float off = length(from - o * max(t, 0.0));
    if (iron) { if (off < rail) { rail = off; along = t; } }
    else road = min(road, off);
  }
  float blur = max(unit, 0.16);
  if (road < 1e2) {
    float wide = max(0.74, unit * 1.5) + (fine.r - 0.5) * 0.35;
    float ruts = smoothstep(0.16, 0.0, abs(road - 0.36)) * (1.0 - smoothstep(0.08, 0.2, unit));
    vec3 paved = mix(vec3(0.27, 0.205, 0.13), vec3(0.47, 0.385, 0.265), fine.b) * (1.0 - 0.28 * ruts);
    c *= 1.0 - 0.35 * (1.0 - smoothstep(wide, wide + 0.6 + unit, road));
    c = mix(c, paved, 0.94 * (1.0 - smoothstep(wide - blur, wide, road)));
  }
  if (rail < 1e2) {
    float wide = max(0.98, unit * 1.7);
    float near = 1.0 - smoothstep(0.07, 0.2, unit);
    vec3 bed = mix(vec3(0.085, 0.078, 0.072), vec3(0.24, 0.22, 0.20), fine.b * (0.35 + 0.65 * near));
    float tie = smoothstep(0.5, 0.62, abs(fract(along * 1.55) - 0.5) * 2.0) * (1.0 - smoothstep(0.62, 0.72, rail));
    bed = mix(bed, vec3(0.13, 0.072, 0.036), tie * near);
    float line = 1.0 - smoothstep(0.05, 0.05 + max(unit, 0.05), abs(rail - 0.42));
    bed = mix(bed, vec3(0.60, 0.63, 0.67), line * near);
    // From far away a railway is a dark line with pale ties, as on a paper map.
    bed = mix(bed, vec3(0.62, 0.59, 0.53), (1.0 - near) * step(0.62, fract(along * 0.4)) * 0.75);
    c = mix(c, bed, 0.96 * (1.0 - smoothstep(wide - blur, wide, rail)));
  }
  return c;
}
`;

/** Colours of the map view that is on. Must come after HEXES. */
export const LENS = /* glsl */ `
#define SHADES ${SHADE_IDS.length}
uniform sampler2D uMarks;
uniform vec3 uShades[SHADES];
/** 1 while a map view is on. */
uniform float uLens;
/** Greys out the world and colours the tiles that matter. solid: how much of the colour covers what is there. */
vec3 throughLens(vec3 c, vec2 p, float solid) {
  if (uLens < 0.5) return c;
  vec2 middle = nearest(p);
  int shade = dotAt(uMarks, middle).y;
  float light = dot(c, vec3(0.30, 0.59, 0.11));
  c = mix(vec3(light), c, 0.45) * 0.62;
  if (shade == 0) return c;
  vec2 from = p - middle;
  float rim = 1e3;
  for (int i = 1; i < 7; i++) rim = min(rim, APOTHEM - dot(from, around(i) / W));
  // A gap between tiles keeps neighbours of one colour apart.
  float inside = smoothstep(0.25, 0.6, rim);
  float edge = 1.0 - smoothstep(1.1, 1.5, rim);
  // The shape of the land still shows through the colour.
  return mix(c, uShades[shade - 1] * (0.55 + 0.9 * light), inside * mix(solid, 0.95, edge));
}
`;

/** Borders, the tile grid and the blank chart, drawn over land and sea alike. */
export const CHART = /* glsl */ `
${LENS}
#define OWNERS 32
uniform vec3 uOwners[OWNERS];
uniform vec3 uTrims[OWNERS];
uniform float uPixel;
vec3 blankChart(vec2 p) {
  vec4 n = texture2D(uNoise, vec2(p.x / uWorld.x * 6.0, p.y / uWorld.x * 6.0));
  vec3 c = mix(vec3(0.030, 0.052, 0.078), vec3(0.062, 0.100, 0.138), n.r);
  vec2 cell = vec2(uWorld.x / 14.0, R * 4.0);
  vec2 to = abs(fract(p / cell + 0.5) - 0.5) * cell;
  float w = max(uPixel, 0.1);
  c += vec3(0.85, 0.66, 0.32) * 0.11 * (1.0 - smoothstep(w * 0.4, w * 1.4, min(to.x, to.y)));
  c += vec3(0.85, 0.66, 0.32) * 0.20 * (1.0 - smoothstep(w * 0.6, w * 1.6, abs(length(to) - 1.7)));
  return c;
}
/** p: place on the ground. strength: how clearly the grid shows. */
vec3 drawBorders(vec3 c, vec2 p, float strength) {
  c = throughLens(c, p, 0.62);
  vec2 middle = nearest(p);
  ivec4 own = tileAt(middle);
  vec2 from = p - middle;
  float edge = APOTHEM, border = 1e3;
  for (int i = 1; i < 7; i++) {
    float d = APOTHEM - dot(from, around(i) / W);
    edge = min(edge, d);
    if (own.y > 0 && d < 5.0 && tileAt(middle + around(i)).y != own.y) border = min(border, d);
  }
  float line = 1.0 - smoothstep(0.05, 0.05 + max(uPixel * 1.2, 0.12), edge);
  c *= 1.0 - line * strength * (1.0 - smoothstep(0.2, 0.45, uPixel));
  if (border < 1e3) {
    int who = own.y - 1;
    float wide = max(0.62, uPixel * 2.0);
    c = mix(c, uOwners[who], 0.40 * (1.0 - smoothstep(wide, 4.4, border)));
    c = mix(c, uTrims[who], 0.85 * (1.0 - smoothstep(wide * 1.45, wide * 1.45 + uPixel, border)));
    c = mix(c, uOwners[who], 1.0 - smoothstep(wide, wide + uPixel, border));
  }
  int mark = dotAt(uMarks, middle).x;
  if ((mark & 7) != 0) {
    float rim = 1e3;
    for (int i = 1; i < 7; i++) {
      int next = dotAt(uMarks, middle + around(i)).x;
      // One line round everywhere a unit can go, but a line of its own round each target.
      if ((mark & 5) == 1 && (next & 5) != 0) continue;
      rim = min(rim, APOTHEM - dot(from, around(i) / W));
    }
    float thick = max(0.42, uPixel * 1.6);
    float rimLine = 1.0 - smoothstep(thick, thick + uPixel, rim);
    float glow = 1.0 - smoothstep(0.0, 4.5, rim);
    if ((mark & 1) != 0) c = mix(c, vec3(1.0), 0.13 + 0.18 * glow + 0.7 * rimLine);
    if ((mark & 2) != 0) c = mix(c, vec3(0.95, 0.12, 0.05), 0.30 + 0.30 * glow + 0.6 * rimLine);
    if ((mark & 4) != 0) c = mix(c, vec3(1.0, 0.70, 0.22), 0.30 * glow + 0.9 * rimLine);
  }
  // Land where a disaster is expected is striped, so that it never looks like a target.
  if ((mark & 8) != 0) {
    float rim = 1e3;
    for (int i = 1; i < 7; i++)
      if ((dotAt(uMarks, middle + around(i)).x & 8) == 0) rim = min(rim, APOTHEM - dot(from, around(i) / W));
    float thick = max(0.42, uPixel * 1.6);
    float line = 1.0 - smoothstep(thick, thick + uPixel, rim);
    float soft = max(0.04, uPixel * 0.3);
    float wave = abs(fract((p.x + p.y) * 0.22) - 0.5);
    float stripe = smoothstep(0.25 - soft, 0.25 + soft, wave);
    c = mix(c, vec3(1.0, 0.42, 0.06), max(0.10 + 0.32 * stripe, 0.85 * line));
  }
  return c;
}
`;
