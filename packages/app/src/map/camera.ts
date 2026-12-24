import type { Grid } from '@strata/engine';
import { PerspectiveCamera } from 'three';
import { HEX_W, type Point, ROW_H, tilePoint, tileUnder, worldWidth, wrap } from './geometry.ts';

const MIN_ZOOM = 0.36;
const MAX_ZOOM = 2.6;
const TAP_SLOP = 12;
const GLIDE_MS = 420;
/** Screen points for each world unit when zoom is 1. A tile is then about as wide as a thumb. */
export const POINTS = 3.6;
const FIELD = 28;
const RAD = Math.PI / 180;

/** Where the player is looking, and the fingers that move it. x and y are the ground in the middle of the view. */
export class Camera {
  readonly lens = new PerspectiveCamera(FIELD, 1, 10, 4000);
  x = 0;
  y = 0;
  zoom = 1;
  width = 1;
  height = 1;
  /** Space covered by the panels at the top and bottom. */
  private readonly inset = { top: 70, bottom: 190 };
  private grid: Grid = { width: 1, height: 1 };
  private readonly fingers = new Map<number, Point>();
  private travelled = 0;
  private drift: Point = { x: 0, y: 0 };
  private lastMove = 0;
  private glide: { from: Point; by: Point; at: number } | null = null;
  private aimed = false;

  constructor(private readonly changed: () => void) {}

  setGrid(grid: Grid): void {
    this.grid = grid;
  }
  get middle(): number {
    return this.height / 2;
  }
  /** Middle of the part of the screen that no panel covers. */
  private get clear(): number {
    return (this.inset.top + this.height - this.inset.bottom) / 2;
  }
  private goal: { tile: number; until: number } | null = null;
  /** Panels often open just after the map starts moving somewhere, so it then aims again. */
  setInset(top: number, bottom: number): void {
    if (this.inset.top === top && this.inset.bottom === bottom) return;
    Object.assign(this.inset, { top, bottom });
    if (this.goal && performance.now() < this.goal.until) this.goTo(this.goal.tile, !!this.glide);
  }
  get busy(): boolean {
    return !!this.glide || Math.hypot(this.drift.x, this.drift.y) > 0.02;
  }
  /** How far the view tips towards straight down. Close up it is lower, to see faces and mountains. */
  get pitch(): number {
    const t = Math.max(0, Math.min(1, Math.log(this.zoom / MIN_ZOOM) / Math.log(MAX_ZOOM / MIN_ZOOM)));
    return (64 - 20 * t) * RAD;
  }
  /** Pixels from the lens to a one-pixel picture plane. */
  private get focal(): number {
    return this.height / 2 / Math.tan((FIELD / 2) * RAD);
  }
  get distance(): number {
    return this.focal / (POINTS * this.zoom);
  }
  /** World units across one screen point in the middle of the view. */
  get unit(): number {
    return 1 / (POINTS * this.zoom);
  }

  /** The place on level ground under a point on the screen. */
  groundUnder(p: Point, height = 0): Point {
    const [s, c, d] = [Math.sin(this.pitch), Math.cos(this.pitch), this.distance];
    const u = (p.x - this.width / 2) / this.focal;
    const v = -(p.y - this.middle) / this.focal;
    // Never look above the horizon.
    const down = Math.max(0.08, s - v * c);
    const t = (d * s - height) / down;
    return { x: this.x + u * t, y: this.y + d * c - (c + v * s) * t };
  }
  /** Where a place in the world is on the screen. */
  toScreen(x: number, y: number, height = 0): Point & { scale: number } {
    const [s, c, d] = [Math.sin(this.pitch), Math.cos(this.pitch), this.distance];
    const dx = wrap(this.grid, x - this.x);
    const dy = height - d * s;
    const dz = y - this.y - d * c;
    const depth = Math.max(1, -dy * s - dz * c);
    const up = dy * c - dz * s;
    const k = this.focal / depth;
    return { x: this.width / 2 + dx * k, y: this.middle - up * k, scale: k / POINTS };
  }
  screenOf(tile: number, height = 0): Point {
    const p = tilePoint(this.grid, tile);
    const { x, y } = this.toScreen(p.x, p.y, height);
    return { x, y };
  }
  tileInMiddle(): number | null {
    const p = this.groundUnder({ x: this.width / 2, y: this.clear });
    return tileUnder(this.grid, p.x, p.y);
  }

  /** The part of the ground that is on screen. */
  get window(): { left: number; right: number; top: number; bottom: number } {
    const a = this.groundUnder({ x: 0, y: 0 });
    const b = this.groundUnder({ x: this.width, y: 0 });
    const c = this.groundUnder({ x: 0, y: this.height });
    return { left: a.x, right: b.x, top: a.y, bottom: c.y };
  }

  /** Points the lens. */
  aim(): void {
    const { lens } = this;
    const [s, c, d] = [Math.sin(this.pitch), Math.cos(this.pitch), this.distance];
    lens.aspect = this.width / this.height;
    lens.near = d * 0.25;
    lens.far = d * 3.2;
    lens.setViewOffset(this.width, this.height, 0, this.height / 2 - this.middle, this.width, this.height);
    lens.position.set(this.x, d * s, this.y + d * c);
    lens.lookAt(this.x, 0, this.y);
    lens.updateProjectionMatrix();
    lens.updateMatrixWorld();
  }

  /** Moves to a tile. The first time there is nothing to glide from, so it jumps. */
  goTo(tile: number, smooth = true): void {
    const to = tilePoint(this.grid, tile);
    const aside = this.groundUnder({ x: this.width / 2, y: this.clear }).y - this.y;
    const by = { x: wrap(this.grid, to.x - this.x), y: to.y - aside - this.y };
    this.goal = { tile, until: performance.now() + 700 };
    this.drift = { x: 0, y: 0 };
    const far = Math.hypot(by.x, by.y) * this.zoom * POINTS > 2500;
    if (!smooth || !this.aimed || far) {
      this.glide = null;
      this.x += by.x;
      this.y += by.y;
    } else this.glide = { from: { x: this.x, y: this.y }, by, at: 0 };
    this.aimed = true;
    this.changed();
  }

  /** Starts out looking where another map was. */
  jump(to: { x: number; y: number; zoom: number }): void {
    this.x = to.x;
    this.y = to.y;
    this.zoom = to.zoom;
    this.aimed = true;
    this.changed();
  }

  /** Moves the camera on by some milliseconds. */
  advance(ms: number): void {
    if (this.glide) {
      this.glide.at = Math.min(1, this.glide.at + ms / GLIDE_MS);
      const { from, by, at } = this.glide;
      const ease = 1 - (1 - at) ** 3;
      this.x = from.x + by.x * ease;
      this.y = from.y + by.y * ease;
      if (at === 1) this.glide = null;
    } else if (!this.fingers.size && this.busy) {
      this.x -= this.drift.x * ms;
      this.y -= this.drift.y * ms;
      const slow = Math.exp(-ms / 280);
      this.drift = { x: this.drift.x * slow, y: this.drift.y * slow };
    }
    const w = worldWidth(this.grid);
    // Staying near zero keeps positions exact however many times someone circles the globe.
    if (!this.glide) this.x = ((this.x % w) + w) % w;
    this.y = Math.max(0, Math.min((this.grid.height - 1) * ROW_H, this.y));
  }

  zoomBy(factor: number, about: Point = { x: this.width / 2, y: this.middle }): void {
    const before = this.groundUnder(about);
    this.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this.zoom * factor));
    const after = this.groundUnder(about);
    this.x += before.x - after.x;
    this.y += before.y - after.y;
    this.changed();
  }

  /** heightAt lets a tap on a mountain find the mountain and not the ground behind it. */
  listen(
    el: HTMLElement,
    touched: () => void,
    heightAt: (x: number, y: number) => number,
    onTap: (tile: number) => void,
  ): void {
    el.style.touchAction = 'none';
    const at = (e: MouseEvent): Point => {
      const box = el.getBoundingClientRect();
      return { x: e.clientX - box.left, y: e.clientY - box.top };
    };
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      this.goal = null;
      this.travelled = this.fingers.size ? TAP_SLOP : 0;
      this.fingers.set(e.pointerId, at(e));
      this.drift = { x: 0, y: 0 };
      this.lastMove = e.timeStamp;
      this.changed();
    });
    el.addEventListener('pointermove', (e) => {
      const before = this.fingers.get(e.pointerId);
      if (!before) return;
      const now = at(e);
      const other = [...this.fingers].find(([id]) => id !== e.pointerId)?.[1];
      this.travelled += Math.hypot(now.x - before.x, now.y - before.y);
      this.fingers.set(e.pointerId, now);
      if (this.travelled < TAP_SLOP && !other) return;
      this.glide = null;
      touched();
      if (other) {
        const spread = (p: Point) => Math.max(20, Math.hypot(p.x - other.x, p.y - other.y));
        this.zoomBy(spread(now) / spread(before), { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 });
      }
      // The ground stays under the finger. With two fingers each moves it half as much.
      const share = other ? 0.5 : 1;
      const [a, b] = [this.groundUnder(before), this.groundUnder(now)];
      const by = { x: (b.x - a.x) * share, y: (b.y - a.y) * share };
      this.x -= by.x;
      this.y -= by.y;
      const ms = Math.max(4, e.timeStamp - this.lastMove);
      this.lastMove = e.timeStamp;
      this.drift = other
        ? { x: 0, y: 0 }
        : { x: this.drift.x * 0.6 + (by.x / ms) * 0.4, y: this.drift.y * 0.6 + (by.y / ms) * 0.4 };
      this.changed();
    });
    const lift = (e: PointerEvent, tap: boolean) => {
      if (!this.fingers.delete(e.pointerId) || this.fingers.size) return;
      // A finger that rested before letting go meant to stop there.
      if (e.timeStamp - this.lastMove > 60 || this.travelled < TAP_SLOP) this.drift = { x: 0, y: 0 };
      this.changed();
      if (!tap || this.travelled >= TAP_SLOP) return;
      let p = this.groundUnder(at(e));
      for (let i = 0; i < 4; i++) p = this.groundUnder(at(e), heightAt(p.x, p.y));
      const tile = tileUnder(this.grid, p.x, p.y);
      if (tile !== null) onTap(tile);
    };
    el.addEventListener('pointerup', (e) => lift(e, true));
    el.addEventListener('pointercancel', (e) => lift(e, false));
    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        touched();
        this.zoomBy(Math.exp(-e.deltaY / 400), at(e));
      },
      { passive: false },
    );
  }
}

/** Tiles this much beyond the edge of the screen are still drawn, so tall things do not pop in. */
export const MARGIN = HEX_W * 1.6;
