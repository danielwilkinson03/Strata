/**
 * Clouds, rain and snow. Both are drawn in one go each: a sheet of cloud, and a box of drops that travels with
 * the camera. The graphics chip decides for every drop whether it is raining where it falls.
 */
import {
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three';
import { SKY, WORLD } from './glsl.ts';
import type { Land } from './land.ts';

/** How high the clouds are, above the highest peaks. */
export const CLOUD_HEIGHT = 27;

const cloudVertex = /* glsl */ `
varying vec2 vPlace;
void main() {
  vec4 at = modelMatrix * vec4(position, 1.0);
  vPlace = at.xz;
  gl_Position = projectionMatrix * viewMatrix * at;
}`;
const cloudFragment = /* glsl */ `
varying vec2 vPlace;
uniform float uThick;
${WORLD}
${SKY}
/** Round heaps: big soft ones with smaller ones on them. */
float billow(vec2 p) {
  vec2 q = (p + uWind) / uWorld.x;
  return texture2D(uNoise, q * 13.0).b * 0.68 + texture2D(uNoise, q * 37.0).r * 0.32;
}
void main() {
  float mass = weatherAt(vPlace);
  if (mass < 0.46) discard;
  float charted = smoothstep(0.45, 0.8, texture2D(uSight, worldUv(vPlace)).g);
  float puff = billow(vPlace);
  float thick = mass + (puff - 0.5) * 0.42;
  float body = smoothstep(0.57, 0.80, thick);
  // Lit where it is thinner towards the sun.
  float relief = clamp((puff - billow(vPlace + normalize(uCast) * 5.0)) * 3.0 + 0.66, 0.0, 1.0);
  vec3 colour = mix(vec3(0.34, 0.41, 0.53), vec3(1.05, 1.02, 0.98), relief) * mix(1.0, 0.72, rainOf(mass));
  gl_FragColor = vec4(colour * uTint, body * charted * uThick * uSky.x);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const dropVertex = /* glsl */ `
attribute vec4 aSeed;
uniform vec3 uBox;
uniform vec2 uMiddle;
uniform vec2 uLean;
uniform float uTime;
uniform float uPixel;
varying vec2 vAcross;
varying float vShow;
varying float vSnow;
${WORLD}
${SKY}
void main() {
  // Each drop belongs to a fixed place in the world, so the rain stands still while the map moves.
  vec2 at = uMiddle + mod(aSeed.xz * uBox.xz - uMiddle, uBox.xz) - uBox.xz * 0.5;
  float snow = step(aSeed.w, coldAt(at));
  float mass = weatherAt(at);
  float charted = texture2D(uSight, worldUv(at)).g;
  // Showers start with a few drops. It never rains in a desert.
  float dry = texture2D(uSoilA, worldUv(at)).b;
  vShow = step(aSeed.w * 0.8 + 0.1, rainOf(mass) * (1.0 - dry)) * smoothstep(0.5, 0.8, charted) * uSky.x;
  vAcross = position.xy;
  vSnow = snow;
  if (vShow < 0.01) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float height = fract(aSeed.y - uTime * (snow > 0.5 ? 0.13 : 1.25) * (0.8 + 0.4 * aSeed.w)) * uBox.y;
  float swing = aSeed.w * 40.0 + uTime * 1.4;
  vec3 middle = vec3(at.x, height, at.y);
  middle.xz += snow > 0.5 ? vec2(sin(swing), cos(swing * 0.8)) * 1.1 : vec2(height * 0.16, 0.0);
  // Never thinner than about a pixel, or it would flicker.
  float wide = snow > 0.5 ? max(0.24, uPixel * 1.6) : max(0.07, uPixel * 0.8);
  vec3 along = snow > 0.5 ? vec3(0.0, uLean.x, -uLean.y) * wide : vec3(0.16, 1.0, 0.0) * max(1.9, uPixel * 8.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(middle + vec3(1.0, 0.0, 0.0) * position.x * wide + along * position.y, 1.0);
}`;
const dropFragment = /* glsl */ `
varying vec2 vAcross;
varying float vShow;
varying float vSnow;
uniform vec3 uTint;
void main() {
  float flake = 1.0 - smoothstep(0.45, 1.0, length(vAcross));
  float streak = (1.0 - abs(vAcross.x)) * smoothstep(-1.0, 0.6, vAcross.y);
  // At night the drops still catch a little light.
  gl_FragColor = vec4(mix(vec3(0.72, 0.82, 0.92), vec3(1.0), vSnow) * max(uTint, vec3(0.34)), vShow * mix(streak * 0.75, flake * 0.95, vSnow));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Weather {
  readonly clouds: Mesh<PlaneGeometry, ShaderMaterial>;
  readonly drops: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly box = new Vector3(1, 1, 1);
  private readonly middle = new Vector2();
  private readonly lean = new Vector2();

  constructor(
    shared: Land['shared'],
    private readonly most: number,
  ) {
    const material = (vertexShader: string, fragmentShader: string, more: ShaderMaterial['uniforms']) => {
      const m = new ShaderMaterial({ vertexShader, fragmentShader, transparent: true, depthWrite: false });
      Object.assign(m.uniforms, shared, more);
      return m;
    };
    this.clouds = new Mesh(
      new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      material(cloudVertex, cloudFragment, { uThick: { value: 0 } }),
    );
    const g = new InstancedBufferGeometry();
    const quad = new PlaneGeometry(2, 2);
    g.index = quad.index;
    g.setAttribute('position', quad.getAttribute('position'));
    g.setAttribute(
      'aSeed',
      new InstancedBufferAttribute(
        Float32Array.from({ length: most * 4 }, () => Math.random()),
        4,
      ),
    );
    this.drops = new Mesh(
      g,
      material(dropVertex, dropFragment, {
        uBox: { value: this.box },
        uMiddle: { value: this.middle },
        uLean: { value: this.lean },
      }),
    );
    this.clouds.renderOrder = 3;
    this.drops.renderOrder = 2;
    this.clouds.frustumCulled = this.drops.frustumCulled = false;
    this.clouds.visible = this.drops.visible = false;
  }

  /** Fits both to what is on screen. `fine` also draws the sheet of cloud and every drop. */
  frame(
    on: boolean,
    fine: boolean,
    x: number,
    y: number,
    width: number,
    depth: number,
    zoom: number,
    pitch: number,
  ): void {
    this.drops.visible = on;
    this.clouds.visible = on && fine;
    if (!on) return;
    this.drops.geometry.instanceCount = fine ? this.most : Math.round(this.most * 0.4);
    // Whole steps, so that drops keep their places while the map is pinched.
    const step = (size: number) => 2 ** (Math.ceil(Math.log2(size) * 2) / 2);
    this.box.set(step(width * 1.1), 34, step(depth * 1.15));
    this.middle.set(x, y);
    this.lean.set(Math.cos(pitch), Math.sin(pitch));
    this.clouds.position.set(x, CLOUD_HEIGHT, y);
    this.clouds.scale.set(width * 1.15, 1, depth * 1.3);
    // Close up, a player wants to see the ground.
    this.clouds.material.uniforms.uThick!.value = Math.max(0.2, Math.min(0.62, 0.66 - zoom * 0.2));
  }

  destroy(): void {
    for (const m of [this.clouds, this.drops]) {
      m.geometry.dispose();
      m.material.dispose();
    }
  }
}
