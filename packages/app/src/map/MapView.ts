import {
  colOf,
  hostile,
  neighbours,
  ownerLook,
  rowOf,
  type View,
  type ViewCity,
  type ViewUnit,
} from '@strata/engine';
import { Application, Container, Graphics, Sprite, Text } from 'pixi.js';
import { Art, corners, HEX, HEX_W, ROW_H } from './art.ts';
import { reachable, routeOf, targets } from './reach.ts';

const MIN_ZOOM = 0.42;
const MAX_ZOOM = 2.4;
const TAP_SLOP = 12;

export interface Selection {
  unit?: string;
  city?: string;
}

/** One drawing layer. Each map column is its own group, so the world can wrap by moving columns around. */
class Layer extends Container {
  columns: Container[] = [];
  reset(count: number): void {
    for (const c of this.removeChildren()) c.destroy({ children: true });
    this.columns = Array.from({ length: count }, () => this.addChild(new Container()));
  }
}

/** Draws the map and handles panning, pinching and tapping. It never changes the match. */
export class MapView {
  private readonly app = new Application();
  private readonly world = new Container();
  private readonly layers = {
    ground: new Layer(),
    land: new Layer(),
    marks: new Layer(),
    pieces: new Layer(),
  };
  private art!: Art;
  private view: View | null = null;
  private selection: Selection = {};
  private readonly camera = { x: 0, y: 0, zoom: 1 };
  private readonly fingers = new Map<number, { x: number; y: number }>();
  private travelled = 0;
  private ready = false;
  private destroyed = false;
  private drawn: { tiles: View['tiles'] | null } = { tiles: null };
  /** Space covered by the panels at the top and bottom, so "centre" means the visible part. */
  private readonly inset = { top: 70, bottom: 190 };

  constructor(
    private readonly host: HTMLElement,
    private readonly onTap: (tile: number) => void,
  ) {
    void this.begin();
  }

  private async begin(): Promise<void> {
    await this.app.init({
      background: 0x14202b,
      resizeTo: this.host,
      antialias: true,
      resolution: Math.min(window.devicePixelRatio, 3),
      autoDensity: true,
      // Redrawing only when something changes keeps the phone cool.
      autoStart: false,
    });
    if (this.destroyed) {
      this.app.destroy(true, { children: true });
      return;
    }
    this.host.appendChild(this.app.canvas);
    this.art = new Art(this.app.renderer);
    this.app.stage.addChild(this.world);
    this.world.addChild(...Object.values(this.layers));
    this.app.renderer.on('resize', this.place);
    this.listen();
    this.ready = true;
    this.redraw();
  }

  destroy(): void {
    this.destroyed = true;
    if (this.ready) this.app.destroy(true, { children: true });
  }

  show(view: View, selection: Selection): void {
    this.view = view;
    this.selection = selection;
    this.redraw();
  }

  centreOn(tile: number): void {
    if (!this.view) return;
    this.camera.x = this.tileX(tile);
    this.camera.y = rowOf(this.view.grid, tile) * ROW_H;
    this.place();
  }

  /** Where a tile is on screen. Also used by the automatic screenshots. */
  screenOf(tile: number): { x: number; y: number } {
    const { width, zoom, middle } = this.frame();
    return {
      x: width / 2 + this.wrap(this.tileX(tile) - this.camera.x) * zoom,
      y: middle + (rowOf(this.view!.grid, tile) * ROW_H - this.camera.y) * zoom,
    };
  }

  private frame() {
    const { width, height } = this.app.screen;
    const middle = (this.inset.top + height - this.inset.bottom) / 2;
    return { width, height, zoom: this.camera.zoom, middle };
  }
  private tileX(tile: number): number {
    const g = this.view!.grid;
    return (colOf(g, tile) + (rowOf(g, tile) % 2) / 2) * HEX_W;
  }
  /** The shortest way round the globe to something this far away. */
  private wrap(dx: number): number {
    const w = this.view!.grid.width * HEX_W;
    return dx - Math.round(dx / w) * w;
  }

  private frameRequest = 0;
  private readonly place = (): void => {
    if (!this.ready || !this.view || this.frameRequest) return;
    this.frameRequest = requestAnimationFrame(() => {
      this.frameRequest = 0;
      if (this.destroyed || !this.view) return;
      const { width, zoom, middle } = this.frame();
      const g = this.view.grid;
      this.camera.y = Math.max(0, Math.min((g.height - 1) * ROW_H, this.camera.y));
      const half = width / 2 / zoom + HEX_W * 1.5;
      for (const layer of Object.values(this.layers))
        layer.columns.forEach((c, col) => {
          c.x = this.wrap(col * HEX_W - this.camera.x);
          c.visible = Math.abs(c.x) < half;
        });
      this.world.scale.set(zoom);
      this.world.position.set(width / 2, middle - this.camera.y * zoom);
      this.app.render();
    });
  };

  private redraw(): void {
    const { view } = this;
    if (!this.ready || !view) return;
    if (this.drawn.tiles !== view.tiles) {
      this.drawLand(view);
      this.drawn = { tiles: view.tiles };
    }
    this.drawMarks(view);
    this.drawPieces(view);
    this.place();
  }

  private put(layer: Layer, tile: number, thing: Container): void {
    const g = this.view!.grid;
    thing.position.set(((rowOf(g, tile) % 2) / 2) * HEX_W, rowOf(g, tile) * ROW_H);
    layer.columns[colOf(g, tile)]!.addChild(thing);
  }
  private sprite(texture: Sprite['texture'], scale = 1): Sprite {
    const s = new Sprite(texture);
    s.anchor.set(0.5);
    s.scale.set(scale);
    return s;
  }

  private drawLand(view: View): void {
    const { ground, land } = this.layers;
    ground.reset(view.grid.width);
    land.reset(view.grid.width);
    const cities = new Set(view.cities.map((c) => c.at));
    view.tiles.forEach((t, i) => {
      if (!t) return;
      this.put(ground, i, this.sprite(this.art.ground(t.t, (i * 7 + rowOf(view.grid, i)) % 3)));
      if (t.n || t.camp) this.put(land, i, this.sprite(this.art.landmark(t.n ? 'wonder' : 'camp')));
      if (t.rv) this.put(land, i, this.river(t.rv));
      if (t.t === 'mountain' && !t.n) this.put(land, i, this.sprite(this.art.mountain()));
      if (t.h) this.put(land, i, this.sprite(this.art.hills()));
      if (t.i) this.put(land, i, this.sprite(this.art.improvement(t.i)));
      if (t.f) this.put(land, i, this.sprite(this.art.feature(t.f)));
      if (t.r && !cities.has(i)) {
        const badge = this.sprite(this.art.resource(t.r));
        this.put(land, i, badge);
        badge.x -= 17;
        badge.y += 14;
      }
      if (!t.v) this.put(land, i, this.sprite(this.art.shadow()));
      if (t.o !== undefined) this.drawBorder(view, i, t.o);
    });
  }

  private river(sides: number): Graphics {
    const c = corners(HEX);
    const g = new Graphics();
    // Corner 0 is at the top and they go clockwise. Sides count anticlockwise from the east.
    for (let d = 0; d < 6; d++) {
      if (!((sides >> d) & 1)) continue;
      const a = (7 - d) % 6;
      const b = (a + 1) % 6;
      g.moveTo(c[a * 2]!, c[a * 2 + 1]!).lineTo(c[b * 2]!, c[b * 2 + 1]!);
    }
    return g.stroke({ width: 6, color: 0x3585a3, cap: 'round' });
  }

  /** Lines along the edges where a country's land stops. */
  private drawBorder(view: View, tile: number, owner: number): void {
    const edges = this.edges(view, tile).filter(([n]) => n === undefined || view.tiles[n]?.o !== owner);
    if (!edges.length) return;
    const g = new Graphics();
    const [main] = ownerLook(view, owner).colours;
    for (const [, x1, y1, x2, y2] of edges) g.moveTo(x1, y1).lineTo(x2, y2);
    g.stroke({ width: 5, color: 0x0f1820, alpha: 0.45, cap: 'round' });
    for (const [, x1, y1, x2, y2] of edges) g.moveTo(x1, y1).lineTo(x2, y2);
    g.stroke({ width: 3, color: main, cap: 'round' });
    this.put(this.layers.land, tile, g);
  }

  /** Each side of a tile: the neighbour across it, and the line to draw. */
  private edges(view: View, tile: number): [number | undefined, number, number, number, number][] {
    const c = corners(HEX - 2.5);
    const around = neighbours(view.grid, tile);
    return Array.from({ length: 6 }, (_, i) => {
      const [x1, y1, x2, y2] = [c[i * 2]!, c[i * 2 + 1]!, c[((i + 1) % 6) * 2]!, c[((i + 1) % 6) * 2 + 1]!];
      const angle = Math.atan2(y1 + y2, x1 + x2);
      const across = around.find((n) => {
        const dx = this.wrap(this.tileX(n) - this.tileX(tile));
        const dy = (rowOf(view.grid, n) - rowOf(view.grid, tile)) * ROW_H;
        return (
          Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - angle), Math.cos(Math.atan2(dy, dx) - angle))) <
          0.1
        );
      });
      return [across, x1, y1, x2, y2];
    });
  }

  private drawMarks(view: View): void {
    const { marks } = this.layers;
    marks.reset(view.grid.width);
    const unit = view.units.find((u) => u.id === this.selection.unit);
    const at = unit?.at ?? view.cities.find((c) => c.id === this.selection.city)?.at;
    if (unit && unit.owner === view.seat && !view.you.confirmed) {
      const hits = new Set(targets(view, unit));
      const foes = new Set(
        [...view.units, ...view.cities]
          .filter((x) => x.owner !== view.seat && hostile(view, x.owner))
          .map((x) => x.at),
      );
      for (const t of new Set([...reachable(view, unit), ...hits])) {
        const danger = hits.has(t) || foes.has(t);
        const g = new Graphics().poly(corners(HEX - 5));
        g.fill({ color: danger ? 0xd8432f : 0xffffff, alpha: danger ? 0.4 : 0.2 });
        g.poly(corners(HEX - 5)).stroke({ width: 1.6, color: danger ? 0xff7a66 : 0xffffff, alpha: 0.75 });
        this.put(marks, t, g);
      }
    }
    if (at !== undefined)
      this.put(marks, at, new Graphics().poly(corners(HEX - 3)).stroke({ width: 4, color: 0xffe28a }));
    for (const u of view.units) {
      const route = routeOf(view, u);
      if (!route.length) continue;
      const g = new Graphics();
      const chosen = u.id === unit?.id;
      let x = 0;
      let y = 0;
      let from = u.at;
      g.moveTo(0, 0);
      for (const t of route) {
        x += this.wrap(this.tileX(t) - this.tileX(from));
        y += (rowOf(view.grid, t) - rowOf(view.grid, from)) * ROW_H;
        g.lineTo(x, y);
        from = t;
      }
      g.stroke({
        width: chosen ? 5 : 3,
        color: 0xffe28a,
        alpha: chosen ? 0.95 : 0.55,
        cap: 'round',
        join: 'round',
      });
      g.circle(x, y, chosen ? 8 : 5).fill({ color: 0xffe28a, alpha: chosen ? 1 : 0.6 });
      this.put(marks, u.at, g);
    }
  }

  private drawPieces(view: View): void {
    const { pieces } = this.layers;
    pieces.reset(view.grid.width);
    const cityTiles = new Set(view.cities.map((c) => c.at));
    for (const c of view.cities) this.drawCity(view, c);
    for (const u of view.units) this.drawUnit(view, u, cityTiles.has(u.at));
  }

  private bar(y: number, share: number): Graphics {
    return new Graphics()
      .roundRect(-15, y, 30, 5, 2)
      .fill(0x0f1820)
      .roundRect(-14, y + 1, Math.max(1, 28 * share), 3, 1)
      .fill(share > 0.6 ? 0x6fce62 : share > 0.3 ? 0xf0b93a : 0xe0533d);
  }

  private drawUnit(view: View, u: ViewUnit, inCity: boolean): void {
    const [main, accent] = ownerLook(view, u.owner).colours;
    const box = new Container();
    const sharing = view.units.filter((o) => o.at === u.at);
    const badge = this.sprite(
      this.art.unit(u.type, main, accent),
      inCity ? 0.72 : sharing.length > 1 ? 0.82 : 1,
    );
    box.addChild(badge);
    if (u.hp < 100) box.addChild(this.bar(19, u.hp / 100));
    if (u.owner === view.seat && !u.order && !view.you.confirmed)
      box.addChild(new Graphics().circle(13, -14, 6).fill(0xffe28a).stroke({ width: 2, color: 0x0f1820 }));
    this.put(this.layers.pieces, u.at, box);
    const index = sharing.indexOf(u);
    if (sharing.length > 1) box.x += index === 0 ? -13 : 13;
    if (inCity) box.y += 25;
  }

  private drawCity(view: View, c: ViewCity): void {
    const [main, accent] = ownerLook(view, c.owner).colours;
    const box = new Container();
    box.addChild(this.sprite(this.art.city(c.size, main)));
    const label = new Text({
      text: `${c.capital ? '★ ' : ''}${c.name}  ${c.size}`,
      style: { fontFamily: 'system-ui, sans-serif', fontSize: 13, fontWeight: '700', fill: accent },
      resolution: 4,
    });
    label.anchor.set(0.5);
    label.y = -28;
    const w = label.width + 14;
    box.addChild(
      new Graphics()
        .roundRect(-w / 2, -38, w, 20, 6)
        .fill(main)
        .stroke({ width: 2, color: 0x0f1820 }),
      label,
    );
    if (c.hp < c.maxHp) box.addChild(this.bar(-16, c.hp / c.maxHp));
    this.put(this.layers.pieces, c.at, box);
  }

  private tileAt(x: number, y: number): number | null {
    const g = this.view!.grid;
    const { width, zoom, middle } = this.frame();
    const wx = (x - width / 2) / zoom + this.camera.x;
    const wy = (y - middle) / zoom + this.camera.y;
    let best: number | null = null;
    let bestDistance = HEX * HEX;
    const near = Math.round(wy / ROW_H);
    for (let row = Math.max(0, near - 1); row <= Math.min(g.height - 1, near + 1); row++) {
      const col = Math.round(wx / HEX_W - (row % 2) / 2);
      for (const c of [col - 1, col, col + 1]) {
        const dx = (c + (row % 2) / 2) * HEX_W - wx;
        const d = dx * dx + (row * ROW_H - wy) ** 2;
        if (d < bestDistance) {
          bestDistance = d;
          best = row * g.width + (((c % g.width) + g.width) % g.width);
        }
      }
    }
    return best;
  }

  private listen(): void {
    const el = this.app.canvas;
    el.style.touchAction = 'none';
    const at = (e: PointerEvent | WheelEvent) => {
      const box = el.getBoundingClientRect();
      return { x: e.clientX - box.left, y: e.clientY - box.top };
    };
    const zoomAt = (p: { x: number; y: number }, factor: number) => {
      const { width, middle } = this.frame();
      const { camera } = this;
      const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, camera.zoom * factor));
      camera.x += (p.x - width / 2) * (1 / camera.zoom - 1 / zoom);
      camera.y += (p.y - middle) * (1 / camera.zoom - 1 / zoom);
      camera.zoom = zoom;
    };
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      if (!this.fingers.size) this.travelled = 0;
      else this.travelled = TAP_SLOP;
      this.fingers.set(e.pointerId, at(e));
    });
    el.addEventListener('pointermove', (e) => {
      const before = this.fingers.get(e.pointerId);
      if (!before || !this.view) return;
      const now = at(e);
      const other = [...this.fingers].find(([id]) => id !== e.pointerId)?.[1];
      if (other) {
        const spread = (p: { x: number; y: number }) =>
          Math.max(20, Math.hypot(p.x - other.x, p.y - other.y));
        zoomAt({ x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 }, spread(now) / spread(before));
      }
      // With two fingers each one moves the map half as much, so the pair moves it once.
      const share = other ? 0.5 : 1;
      this.travelled += Math.hypot(now.x - before.x, now.y - before.y);
      if (this.travelled >= TAP_SLOP || other) {
        this.camera.x -= ((now.x - before.x) / this.camera.zoom) * share;
        this.camera.y -= ((now.y - before.y) / this.camera.zoom) * share;
        this.place();
      }
      this.fingers.set(e.pointerId, now);
    });
    const lift = (e: PointerEvent, tap: boolean) => {
      if (
        !this.fingers.delete(e.pointerId) ||
        !tap ||
        this.fingers.size ||
        this.travelled >= TAP_SLOP ||
        !this.view
      )
        return;
      const p = at(e);
      const tile = this.tileAt(p.x, p.y);
      if (tile !== null) this.onTap(tile);
    };
    el.addEventListener('pointerup', (e) => lift(e, true));
    el.addEventListener('pointercancel', (e) => lift(e, false));
    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        zoomAt(at(e), Math.exp(-e.deltaY / 400));
        this.place();
      },
      { passive: false },
    );
  }
}
