import { type Grid, rowOf } from '@strata/engine';
import { HEX_W, type Point, ROW_H, tilePoint, tileUnder, worldWidth, wrap } from './geometry.ts';

const MIN_ZOOM = 0.38;
const MAX_ZOOM = 2.4;
const TAP_SLOP = 12;
const GLIDE_MS = 380;

/** Where the player is looking, and the fingers that move it. */
export class Camera {
  x = 0;
  y = 0;
  zoom = 1;
  width = 1;
  height = 1;
  /** Space covered by the panels at the top and bottom, so "centre" means the visible part. */
  readonly inset = { top: 70, bottom: 190 };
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
    return (this.inset.top + this.height - this.inset.bottom) / 2;
  }
  get busy(): boolean {
    return !!this.glide || Math.hypot(this.drift.x, this.drift.y) > 0.02;
  }

  /** Moves to a tile. The first time there is nothing to glide from, so it jumps. */
  goTo(tile: number, smooth = true): void {
    const to = tilePoint(this.grid, tile);
    const by = { x: wrap(this.grid, to.x - this.x), y: to.y - this.y };
    this.drift = { x: 0, y: 0 };
    const far = Math.hypot(by.x, by.y) * this.zoom > 2500;
    if (!smooth || !this.aimed || far) {
      this.glide = null;
      this.x += by.x;
      this.y += by.y;
    } else this.glide = { from: { x: this.x, y: this.y }, by, at: 0 };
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
      this.x -= (this.drift.x * ms) / this.zoom;
      this.y -= (this.drift.y * ms) / this.zoom;
      const slow = Math.exp(-ms / 260);
      this.drift = { x: this.drift.x * slow, y: this.drift.y * slow };
    }
    const w = worldWidth(this.grid);
    // Staying near zero keeps positions exact however many times someone circles the globe.
    if (!this.glide) this.x = ((this.x % w) + w) % w;
    this.y = Math.max(0, Math.min((this.grid.height - 1) * ROW_H, this.y));
  }

  tileInMiddle(): number | null {
    return tileUnder(this.grid, this.x, this.y);
  }
  screenOf(tile: number): Point {
    const p = tilePoint(this.grid, tile);
    return {
      x: this.width / 2 + wrap(this.grid, p.x - this.x) * this.zoom,
      y: this.middle + (rowOf(this.grid, tile) * ROW_H - this.y) * this.zoom,
    };
  }
  /** How far from the middle something can be and still show, in world units. */
  get reach(): Point {
    return {
      x: this.width / 2 / this.zoom + HEX_W * 1.2,
      y: Math.max(this.middle, this.height - this.middle) / this.zoom + ROW_H * 1.4,
    };
  }

  zoomBy(factor: number, about: Point = { x: this.width / 2, y: this.middle }): void {
    const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this.zoom * factor));
    this.x += (about.x - this.width / 2) * (1 / this.zoom - 1 / zoom);
    this.y += (about.y - this.middle) * (1 / this.zoom - 1 / zoom);
    this.zoom = zoom;
    this.changed();
  }

  listen(el: HTMLElement, touched: () => void, onTap: (tile: number) => void): void {
    el.style.touchAction = 'none';
    const at = (e: MouseEvent): Point => {
      const box = el.getBoundingClientRect();
      return { x: e.clientX - box.left, y: e.clientY - box.top };
    };
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      this.travelled = this.fingers.size ? TAP_SLOP : 0;
      this.fingers.set(e.pointerId, at(e));
      this.drift = { x: 0, y: 0 };
      this.lastMove = e.timeStamp;
    });
    el.addEventListener('pointermove', (e) => {
      const before = this.fingers.get(e.pointerId);
      if (!before) return;
      const now = at(e);
      const other = [...this.fingers].find(([id]) => id !== e.pointerId)?.[1];
      const by = { x: now.x - before.x, y: now.y - before.y };
      this.fingers.set(e.pointerId, now);
      this.travelled += Math.hypot(by.x, by.y);
      if (this.travelled < TAP_SLOP && !other) return;
      if (this.glide) this.glide = null;
      touched();
      if (other) {
        const spread = (p: Point) => Math.max(20, Math.hypot(p.x - other.x, p.y - other.y));
        this.zoomBy(spread(now) / spread(before), { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 });
      }
      // With two fingers each one moves the map half as much, so the pair moves it once.
      const share = other ? 0.5 : 1;
      this.x -= (by.x / this.zoom) * share;
      this.y -= (by.y / this.zoom) * share;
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
      const p = at(e);
      const tile = tileUnder(
        this.grid,
        (p.x - this.width / 2) / this.zoom + this.x,
        (p.y - this.middle) / this.zoom + this.y,
      );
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
