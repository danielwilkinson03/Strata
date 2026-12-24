import { ERAS, neighbours, rowOf, type View, type ViewCity, type ViewUnit } from '@strata/engine';
import { Application, Container, Graphics, Sprite, Text, type Texture } from 'pixi.js';
import { Art } from './art/index.ts';
import { Camera } from './camera.ts';
import { corners, HEX, type Point, tilePoint, worldWidth, wrap } from './geometry.ts';
import { Ground } from './ground.ts';
import { coloursOf } from './owners.ts';
import {
  type Fight,
  follows,
  isBig,
  type Moment,
  type Move,
  momentOf,
  replays,
  type Scene,
  scenesBetween,
} from './playback.ts';
import { reachable, routeOf, targets } from './reach.ts';

/** Zoomed out further than this, units become plain badges that stay readable. */
const BADGE_ZOOM = 0.66;
const INK = 0x101a23;
const GOLD = 0xffe28a;

export interface Selection {
  unit?: string;
  city?: string;
}

/** Something standing at a place in the world. The world wraps, so each one is moved to the nearest copy. */
interface Placed {
  key: string;
  at: Point;
  node: Container;
}
class Layer<T extends Placed = Placed> extends Container {
  readonly items = new Map<string, T>();

  /** Keeps what has not changed, so choosing a unit does not rebuild the whole map. */
  sync(wanted: Map<string, { key: string; at: Point; draw: () => T['node'] }>): void {
    for (const [id, item] of this.items)
      if (wanted.get(id)?.key !== item.key) {
        item.node.destroy({ children: true });
        this.items.delete(id);
      }
    for (const [id, { key, at, draw }] of wanted) {
      const old = this.items.get(id);
      if (old) {
        old.at = at;
        continue;
      }
      const node = this.addChild(draw());
      this.items.set(id, { key, at, node } as T);
    }
    for (const { node, at } of this.items.values()) node.zIndex = at.y;
    this.sortableChildren = true;
  }
  drop(): void {
    for (const { node } of this.items.values()) node.destroy({ children: true });
    this.items.clear();
  }
}

/** One timed part of a playback. `during` gets how far along it is, from 0 to 1. */
interface Part {
  ms: number;
  start?: () => void;
  during?: (share: number) => void;
  end?: () => void;
}

const ease = (t: number): number => t * t * (3 - 2 * t);

/** Draws the map, handles panning, pinching and tapping, and plays back each turn. It never changes the match. */
export class MapView {
  private readonly app = new Application();
  private readonly world = new Container();
  private readonly decor = new Layer();
  private readonly marks = new Layer();
  private readonly cities = new Layer();
  private readonly units = new Layer();
  private readonly labels = new Layer();
  private readonly effects = new Layer();
  private ground!: Ground;
  private art!: Art;
  private readonly camera = new Camera(() => this.wake());
  private view: View | null = null;
  private selection: Selection = {};
  private ready = false;
  private destroyed = false;
  private paintedTiles: View['tiles'] | null = null;

  /** Turns movement and battle animation on or off. */
  motion = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private before: Moment | null = null;
  private playing: { parts: Part[]; at: number; guided: boolean; turn: number; since: number } | null = null;
  /** What the map shows while a playback runs, in place of the newest units and cities. */
  private stage: { units: Map<string, ViewUnit>; cities: Map<string, ViewCity> } | null = null;
  private pendingCentre: number | null = null;

  constructor(
    private readonly host: HTMLElement,
    private readonly onTap: (tile: number) => void,
    private readonly match: string | null = null,
  ) {
    void this.begin();
  }

  private async begin(): Promise<void> {
    await this.app.init({
      background: 0x101a23,
      resizeTo: this.host,
      antialias: true,
      preference: 'webgl',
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
    this.ground = new Ground();
    this.world.addChild(this.decor, this.marks, this.cities, this.units, this.labels, this.effects);
    this.app.stage.addChild(this.ground.mesh, this.world);
    this.app.renderer.on('resize', this.wake);
    this.camera.listen(
      this.app.canvas,
      () => this.finish(false),
      (tile) => {
        // A tap during a guided replay only stops it, because the map is about to move back.
        const guided = this.playing?.guided;
        this.finish();
        if (!guided) this.onTap(tile);
      },
    );
    // Phones may throw away graphics memory while the app is in the background, so pictures are redrawn.
    this.app.canvas.addEventListener('webglcontextrestored', () => {
      this.art.forget();
      this.paintedTiles = null;
      for (const layer of [this.decor, this.cities, this.units, this.labels]) layer.drop();
      this.finish();
      this.redraw();
    });
    this.ready = true;
    this.redraw();
  }

  destroy(): void {
    this.destroyed = true;
    if (!this.ready) return;
    this.ready = false;
    cancelAnimationFrame(this.frameRequest);
    this.ground.destroy();
    this.art.forget();
    this.app.destroy(true, { children: true });
  }

  show(view: View, selection: Selection): void {
    const last = this.view;
    const changed = last !== view;
    this.view = view;
    this.selection = selection;
    this.camera.setGrid(view.grid);
    if (changed) {
      if (last) {
        if (last.turn !== view.turn || !!last.ending !== !!view.ending) this.before = momentOf(last);
      } else if (this.match) {
        const saved = replays.load(this.match);
        if (saved) this.before = follows(saved.now, view) ? saved.now : saved.before;
      }
      if (this.before && !follows(this.before, view)) this.before = null;
      if (this.match) replays.save(this.match, { before: this.before, now: momentOf(view) });
      const newTurn = last ? last.turn !== view.turn || !!last.ending !== !!view.ending : this.isUnseen(view);
      if (newTurn) this.play(false);
      else this.finish();
    }
    this.redraw();
  }
  /** On opening a match: whether its last turn has not been shown on this phone yet. */
  private isUnseen(view: View): boolean {
    const seen = this.match ? sessionSeen.get(this.match) : undefined;
    return !!this.before && seen !== view.turn;
  }

  centreOn(tile: number): void {
    if (this.playing && performance.now() - this.playing.since < 400) {
      // The screens ask for the next unit as soon as a turn starts. A battle comes first.
      this.pendingCentre = tile;
      if (!this.playing.guided) this.camera.goTo(tile);
      return;
    }
    this.pendingCentre = null;
    this.finish(false);
    this.camera.goTo(tile, this.motion);
  }
  zoomTo(zoom: number): void {
    this.camera.zoomBy(zoom / this.camera.zoom);
  }
  /** Where a tile is on screen. Also used by the automatic screenshots. */
  screenOf(tile: number): Point {
    return this.camera.screenOf(tile);
  }
  /** Whether everything has come to rest. Used by the automatic screenshots. */
  get still(): boolean {
    return this.ready && !this.playing && !this.camera.busy;
  }

  // ---- Playing back a turn ----

  get canReplay(): boolean {
    return !!this.before && !!this.view && scenesBetween(this.before, this.view).length > 0;
  }
  /** Shows the last turn again, visiting every place where something happened. */
  replay(): void {
    this.play(true);
    this.redraw();
  }

  private play(asked: boolean): void {
    this.finish();
    const { view, before } = this;
    if (!view) return;
    if (this.match) sessionSeen.set(this.match, view.turn);
    if (!before || (!this.motion && !asked)) return;
    const all = scenesBetween(before, view);
    if (!all.length) return;
    const guided = asked || all.some(isBig);
    // On its own, the map only travels for battles and captures. Everything else plays where it is.
    const scenes = all.filter((s) => s.at === null || asked || isBig(s));
    const here = all.filter((s) => !scenes.includes(s));
    const quiet = scenes.find((s) => s.at === null) ?? here[0];
    if (quiet) for (const s of here) if (s !== quiet) merge(quiet, s);
    if (quiet && !scenes.includes(quiet)) scenes.unshift({ ...quiet, at: null });
    if (guided && this.pendingCentre === null) this.pendingCentre = this.camera.tileInMiddle();

    this.stage = {
      units: new Map(before.units.map((u) => [u.id, { ...u, order: { do: 'wait' } }])),
      cities: new Map(view.cities.map((c) => [c.id, c])),
    };
    for (const s of scenes) {
      for (const id of s.founded) this.stage.cities.delete(id);
      for (const id of s.taken) {
        const old = before.cities.find((c) => c.id === id);
        if (old) this.stage.cities.set(id, { ...old });
      }
    }
    this.playing = {
      parts: scenes.slice(0, asked ? 12 : 6).flatMap((s) => this.partsOf(s)),
      at: 0,
      guided,
      turn: view.turn,
      since: performance.now(),
    };
    this.playing.parts[0]?.start?.();
  }

  /** Stops any playback and shows things as they are now. */
  private finish(moveCamera = true): void {
    if (!this.playing) return;
    const { guided } = this.playing;
    this.playing = null;
    this.stage = null;
    this.effects.drop();
    this.units.drop();
    const to = this.pendingCentre;
    this.pendingCentre = null;
    if (guided && to !== null && moveCamera) this.camera.goTo(to);
    this.redraw();
  }

  private partsOf(s: Scene): Part[] {
    const view = this.view!;
    const now = new Map(view.units.map((u) => [u.id, u]));
    const parts: Part[] = [];
    const stage = () => this.stage!;
    if (s.at !== null) parts.push({ ms: 480, start: () => this.camera.goTo(s.at!) });

    const shots = s.fights.filter((f) => f.ranged);
    if (shots.length) parts.push(this.shots(shots));

    // Everyone walks at once. Whoever is about to fight stops one step short.
    const walks = s.moves.map((m) => ({ ...m, first: m.waits ? m.path.slice(0, -1) : m.path }));
    if (walks.some((w) => w.first.length))
      parts.push({
        ms: Math.min(900, 420 + 130 * Math.max(...walks.map((w) => w.first.length))),
        during: (t) => {
          for (const w of walks) this.walk(w, w.first, ease(t));
        },
        end: () => {
          for (const w of walks) this.arrive(w.id, w.first);
        },
      });

    const clashes = s.fights.filter((f) => !f.ranged);
    if (clashes.length) parts.push(...this.clashes(clashes));

    const late = walks.filter((w) => w.waits);
    const dying = s.gone.filter((g) => stage().units.has(g.id));
    if (dying.length)
      parts.push({
        ms: 260,
        during: (t) => {
          for (const g of dying) {
            const node = this.units.items.get(g.id)?.node;
            if (node) {
              node.alpha = 1 - t;
              if (g.died) node.scale.set((1 - 0.35 * t) * this.pieceScale);
            }
          }
        },
        end: () => {
          for (const g of dying) stage().units.delete(g.id);
          this.drawPieces();
        },
      });
    if (late.length)
      parts.push({
        ms: 300,
        during: (t) => {
          for (const w of late) this.walk(w, w.path, ease((w.path.length - 1 + t) / w.path.length));
        },
        end: () => {
          for (const w of late) this.arrive(w.id, w.path);
        },
      });

    const places = [...s.founded, ...s.taken];
    parts.push({
      ms: places.length ? 700 : s.fresh.length ? 260 : 60,
      start: () => {
        for (const id of places) {
          const c = view.cities.find((x) => x.id === id);
          if (!c) continue;
          stage().cities.set(id, c);
          this.ring(c.at, coloursOf(view, c.owner)[0]);
        }
        for (const id of [...s.fresh, ...s.moves.map((m) => m.id)]) {
          const u = now.get(id);
          if (u) stage().units.set(id, u);
        }
        this.drawPieces();
      },
      during: (t) => {
        for (const id of s.fresh) {
          const node = this.units.items.get(id)?.node;
          if (node) node.alpha = Math.min(1, t * 2);
        }
        for (const id of places) {
          const node = this.cities.items.get(id)?.node;
          if (node) node.scale.set(1 + 0.22 * Math.sin(Math.PI * Math.min(1, t * 1.6)));
        }
      },
      end: () => this.effects.drop(),
    });
    return parts;
  }

  private walk(m: Move, path: number[], share: number): void {
    const item = this.units.items.get(m.id);
    const u = this.stage?.units.get(m.id);
    if (!item || !u || !path.length) return;
    const g = this.view!.grid;
    const leg = Math.min(path.length - 1e-6, share * path.length);
    const i = Math.floor(leg);
    const a = tilePoint(g, i === 0 ? u.at : path[i - 1]!);
    const b = tilePoint(g, path[i]!);
    const dx = wrap(g, b.x - a.x);
    item.at = { x: a.x + dx * (leg - i), y: a.y + (b.y - a.y) * (leg - i) };
    const figure = item.node.getChildByLabel('figure');
    if (figure && Math.abs(dx) > 1) figure.scale.x = Math.abs(figure.scale.x) * Math.sign(dx);
    // A small hop with each stride.
    item.node.pivot.y = Math.abs(Math.sin(leg * Math.PI * 2)) * 2.4;
    item.node.zIndex = item.at.y;
  }
  /** Rests a walker. The path it already covered must not be walked again by a later part. */
  private arrive(id: string, path: number[]): void {
    const item = this.units.items.get(id);
    if (!item) return;
    item.node.pivot.y = 0;
    const last = path.at(-1);
    if (last !== undefined) item.at = tilePoint(this.view!.grid, last);
  }

  private shots(fights: Fight[]): Part {
    const g = this.view!.grid;
    const flights = fights.map((f) => {
      const to = tilePoint(g, f.at);
      const from = f.attacker ? tilePoint(g, f.attacker.from) : { x: to.x, y: to.y - 90 };
      const type = this.before!.units.find((u) => u.id === f.attacker?.id)?.type;
      return { f, from, dx: wrap(g, to.x - from.x), dy: to.y - from.y, picture: this.art.missile(type) };
    });
    let landed = false;
    return {
      ms: 1250,
      during: (t) => {
        const fly = Math.min(1, t / 0.42);
        flights.forEach(({ from, dx, dy, picture }, i) => {
          const arc = Math.min(46, Math.hypot(dx, dy) * 0.32);
          const x = from.x + dx * fly;
          const y = from.y + dy * fly - Math.sin(fly * Math.PI) * arc - 8;
          const item = this.effect(`shot${i}`, () => this.sprite(picture), { x, y });
          item.node.rotation = Math.atan2(dy - Math.cos(fly * Math.PI) * Math.PI * arc, dx);
          item.node.visible = fly < 1;
          item.node.alpha = fly < 1 ? 1 : 0;
        });
        if (fly >= 1 && !landed) {
          landed = true;
          flights.forEach(({ f }, i) => {
            this.burst(f.at, `hit${i}`);
          });
        }
        if (landed) this.fadeHits(fights, 'hit', (t - 0.42) / 0.58);
      },
      end: () => this.effects.drop(),
    };
  }

  private clashes(fights: Fight[]): Part[] {
    const g = this.view!.grid;
    let landed = false;
    return [
      {
        ms: 950,
        during: (t) => {
          for (const f of fights) {
            const item = f.attacker && this.units.items.get(f.attacker.id);
            if (!item || !f.attacker) continue;
            // Lunge at the other side and fall back.
            const from = tilePoint(g, f.attacker.from);
            const to = tilePoint(g, f.at);
            const push = 0.55 * Math.sin(Math.PI * Math.min(1, t / 0.42));
            item.at = { x: from.x + wrap(g, to.x - from.x) * push, y: from.y + (to.y - from.y) * push };
          }
          if (t > 0.2 && !landed) {
            landed = true;
            fights.forEach((f, i) => {
              this.burst(f.at, `hit${i}`);
            });
          }
          if (landed) this.fadeHits(fights, 'hit', (t - 0.2) / 0.8);
        },
        end: () => this.effects.drop(),
      },
    ];
  }

  private fadeHits(fights: Fight[], name: string, t: number): void {
    const g = this.view!.grid;
    fights.forEach((f, i) => {
      const spark = this.effects.items.get(`${name}${i}`);
      if (spark) {
        spark.node.scale.set(0.5 + 0.9 * Math.min(1, t * 3));
        spark.node.alpha = Math.max(0, 1 - t * 1.7);
      }
      const number = (key: string, tile: number, hurt: number) => {
        if (!hurt) return;
        const p = tilePoint(g, tile);
        const item = this.effect(key, () => this.damage(hurt), { x: p.x, y: p.y - 18 - 20 * ease(t) });
        item.node.alpha = Math.min(1, (1 - t) * 3);
        item.node.scale.set(Math.max(1, 0.95 / this.camera.zoom));
      };
      // Several blows on one tile stack upwards instead of hiding each other.
      const above = fights.slice(0, i).filter((x) => x.at === f.at).length;
      number(`there${i}`, f.at, f.hurtThere);
      const mine = this.effects.items.get(`there${i}`);
      if (mine) mine.at = { x: mine.at.x + above * 20, y: mine.at.y };
      if (f.attacker) number(`back${i}`, f.attacker.from, f.hurtAttacker);
    });
  }
  private damage(amount: number): Container {
    const t = new Text({
      text: `−${amount}`,
      style: {
        fontFamily: 'system-ui, sans-serif',
        fontSize: 17,
        fontWeight: '800',
        fill: 0xffd9cf,
        stroke: { color: 0x5c120a, width: 4, join: 'round' },
      },
      resolution: 4,
    });
    t.anchor.set(0.5);
    return t;
  }
  private effect(key: string, draw: () => Container, at: Point): Placed {
    let item = this.effects.items.get(key);
    if (!item) {
      item = { key, at, node: this.effects.addChild(draw()) };
      this.effects.items.set(key, item);
    }
    item.at = at;
    return item;
  }
  private burst(tile: number, key: string): void {
    this.effect(key, () => this.sprite(this.art.burst()), tilePoint(this.view!.grid, tile));
  }
  private ring(tile: number, colour: string): void {
    this.effect(
      `ring${tile}`,
      () =>
        new Graphics()
          .poly(corners(HEX - 1))
          .stroke({ width: 5, color: colour })
          .poly(corners(HEX + 4))
          .stroke({ width: 2, color: GOLD }),
      tilePoint(this.view!.grid, tile),
    );
  }

  // ---- Drawing frames ----

  private frameRequest = 0;
  private lastFrame = 0;
  private clock = 0;
  /** Asks for one more frame. Frames only follow each other while something is moving. */
  private readonly wake = (): void => {
    if (!this.ready || !this.view || this.frameRequest) return;
    this.frameRequest = requestAnimationFrame((now) => {
      this.frameRequest = 0;
      if (this.destroyed || !this.view) return;
      const ms = Math.min(50, Math.max(0, now - this.lastFrame));
      this.lastFrame = now;
      this.clock += ms / 1000;
      this.advance(ms);
      this.camera.width = this.app.screen.width;
      this.camera.height = this.app.screen.height;
      this.camera.advance(ms);
      this.place();
      this.app.render();
      if (this.playing || this.camera.busy) this.wake();
    });
  };

  private advance(ms: number): void {
    const p = this.playing;
    if (!p) return;
    const part = p.parts[0];
    if (!part) {
      this.finish();
      return;
    }
    p.at += ms;
    part.during?.(Math.min(1, p.at / part.ms));
    if (p.at < part.ms) return;
    part.end?.();
    p.parts.shift();
    p.at = 0;
    if (p.parts[0]) p.parts[0].start?.();
    else this.finish();
  }

  private get pieceScale(): number {
    return Math.min(1.75, Math.max(1, BADGE_ZOOM / this.camera.zoom));
  }

  /** Puts everything where the camera sees it. */
  private place(): void {
    const { camera } = this;
    const { zoom, width, height, middle } = camera;
    const w = worldWidth(this.view!.grid);
    const far = zoom < BADGE_ZOOM;
    const reach = camera.reach;
    const put = (layer: Layer) => {
      for (const { node, at } of layer.items.values()) {
        const x = at.x + Math.round((camera.x - at.x) / w) * w;
        node.position.set(x, at.y);
        node.visible = Math.abs(x - camera.x) < reach.x && Math.abs(at.y - camera.y) < reach.y;
      }
    };
    for (const layer of [this.decor, this.marks, this.cities, this.units, this.labels, this.effects])
      put(layer);
    const grow = this.pieceScale;
    if (!this.playing || far) for (const { node } of this.units.items.values()) node.scale.set(grow);
    for (const { node } of this.units.items.values()) {
      const figure = node.getChildByLabel('figure');
      const badge = node.getChildByLabel('badge');
      if (figure && badge) {
        figure.visible = !far;
        badge.visible = far;
      }
    }
    const label = Math.min(1.9, Math.max(0.62, 0.95 / zoom));
    for (const { node } of this.labels.items.values()) node.scale.set(label);

    this.world.scale.set(zoom);
    this.world.position.set(width / 2 - camera.x * zoom, middle - camera.y * zoom);
    this.ground.mesh.scale.set(width, height);
    this.ground.frame(
      camera.x - width / 2 / zoom,
      camera.y - middle / zoom,
      width / zoom,
      height / zoom,
      1 / zoom / this.app.renderer.resolution,
      this.motion ? this.clock : 0,
    );
  }

  private redraw(): void {
    const { view } = this;
    if (!this.ready || !view) return;
    if (this.paintedTiles !== view.tiles) {
      this.ground.paint(view);
      this.drawDecor(view);
      this.paintedTiles = view.tiles;
    }
    this.drawMarks(view);
    this.drawPieces();
    this.wake();
  }

  private sprite(texture: Texture, scale = 1): Sprite {
    const s = new Sprite(texture);
    s.anchor.set(0.5);
    s.scale.set(scale);
    return s;
  }

  /** Woods, farms, mines, resources and everything else that stands on the land. */
  private drawDecor(view: View): void {
    const cities = new Set(view.cities.map((c) => c.at));
    const wanted = new Map<string, { key: string; at: Point; draw: () => Container }>();
    view.tiles.forEach((t, i) => {
      if (!t) return;
      const city = cities.has(i);
      const pictures = this.art.decorOf(t, (i * 7 + rowOf(view.grid, i) * 3) % 4, city);
      if (!pictures.length) return;
      wanted.set(`${i}`, {
        key: `${t.t}${t.h}${t.f}${t.i}${t.r}${t.v}${t.w?.i}${city}${pictures.map((p) => p.name)}`,
        at: tilePoint(view.grid, i),
        draw: () => {
          const box = new Container();
          for (const p of pictures) {
            const s = this.sprite(p.texture());
            s.position.set(p.x ?? 0, p.y ?? 0);
            // Remembered country looks quieter, like the ground under it.
            if (!t.v) {
              s.tint = 0x7d8b9c;
              s.alpha = 0.85;
            }
            box.addChild(s);
          }
          return box;
        },
      });
    });
    this.decor.sync(wanted);
  }

  private drawMarks(view: View): void {
    this.marks.drop();
    // During a playback the marks would point at things that have not happened yet.
    if (this.playing) return;
    const g = view.grid;
    const put = (tile: number, node: Container) => {
      const id = `${this.marks.items.size}`;
      this.marks.items.set(id, { key: id, at: tilePoint(g, tile), node: this.marks.addChild(node) });
    };
    const unit = view.units.find((u) => u.id === this.selection.unit);
    const at = unit?.at ?? view.cities.find((c) => c.id === this.selection.city)?.at;
    const offset = (tile: number, from: number): Point => {
      const [a, b] = [tilePoint(g, from), tilePoint(g, tile)];
      return { x: wrap(g, b.x - a.x), y: b.y - a.y };
    };
    if (unit && unit.owner === view.seat && !view.you.confirmed) {
      const hits = new Set(targets(view, unit));
      const foes = new Set(
        [...view.units, ...view.cities]
          .filter((x) => view.players.find((p) => p.seat === x.owner)?.atWar)
          .map((x) => x.at),
      );
      const area = new Set(reachable(view, unit));
      const open = [...area].filter((t) => !hits.has(t) && !foes.has(t));
      const inside = new Set([...open, unit.at]);
      const shape = new Graphics();
      for (const t of open) {
        const o = offset(t, unit.at);
        shape.poly(shifted(corners(HEX), o)).fill({ color: 0xffffff, alpha: 0.17 });
      }
      // One bright line around everywhere the unit can go.
      const outline = () => {
        for (const t of inside)
          for (const [n, x1, y1, x2, y2] of sides(view, t)) {
            if (n !== undefined && inside.has(n)) continue;
            const o = offset(t, unit.at);
            shape.moveTo(o.x + x1, o.y + y1).lineTo(o.x + x2, o.y + y2);
          }
      };
      outline();
      shape.stroke({ width: 4.5, color: INK, alpha: 0.4, cap: 'round' });
      outline();
      shape.stroke({ width: 2, color: 0xffffff, alpha: 0.9, cap: 'round' });
      put(unit.at, shape);
      for (const t of new Set([...hits, ...[...area].filter((x) => foes.has(x))]))
        put(t, this.sprite(this.art.target()));
    }
    if (at !== undefined) put(at, this.sprite(this.art.chosen()));
    for (const u of view.units) {
      const to = u.order && 'to' in u.order ? u.order.to : undefined;
      const route = u.order?.do === 'move' ? routeOf(view, u) : to !== undefined ? [to] : [];
      if (!route.length) continue;
      const chosen = u.id === unit?.id;
      const points = [{ x: 0, y: 0 }, ...route.map((t) => offset(t, u.at))];
      // Each step the short way round, so a route across the edge of the map stays in one piece.
      const colour = u.order?.do === 'move' ? GOLD : 0xff8a70;
      const line = new Graphics();
      const trace = () => {
        line.moveTo(0, 0);
        for (const p of points.slice(1)) line.lineTo(p.x, p.y);
      };
      trace();
      line.stroke({ width: chosen ? 7 : 5, color: INK, alpha: 0.5, cap: 'round', join: 'round' });
      trace();
      line.stroke({
        width: chosen ? 4 : 2.4,
        color: colour,
        alpha: chosen ? 1 : 0.75,
        cap: 'round',
        join: 'round',
      });
      const end = points.at(-1)!;
      line
        .circle(end.x, end.y, chosen ? 8 : 6)
        .fill(INK)
        .circle(end.x, end.y, chosen ? 6 : 4.2)
        .fill(colour);
      put(u.at, line);
    }
  }

  private drawPieces(): void {
    const view = this.view!;
    const cities = this.stage ? [...this.stage.cities.values()] : view.cities;
    const units = this.stage ? [...this.stage.units.values()] : view.units;
    const g = view.grid;
    const now = eraByYear(view.year);

    const cityNodes = new Map<string, { key: string; at: Point; draw: () => Container }>();
    const labels = new Map<string, { key: string; at: Point; draw: () => Container }>();
    for (const c of cities) {
      const owner = view.players.find((p) => p.seat === c.owner);
      const own = c.owner === view.seat;
      // A rival's era is not public, so their cities follow the calendar instead.
      const era = own ? view.you.era : now;
      const walls = !!c.own?.buildings.some((b) => /wall|castle/.test(b));
      const [main, trim] = coloursOf(view, c.owner);
      const wonders = (c as { wonders?: string[] }).wonders ?? [];
      const seen = !!view.tiles[c.at]?.v;
      const look = [owner?.civ, era, c.size, walls, main, seen, wonders].join();
      cityNodes.set(c.id, {
        key: look,
        at: tilePoint(g, c.at),
        draw: () => {
          const box = new Container();
          const s = this.sprite(this.art.city(owner?.civ, era, c.size, walls, main));
          box.addChild(s);
          wonders.slice(-3).forEach((w, i) => {
            const icon = this.sprite(this.art.wonder(w), 0.5);
            icon.position.set([-23, 23, 0][i]!, [6, 6, 19][i]!);
            box.addChild(icon);
          });
          if (!seen) for (const child of box.children) (child as Sprite).tint = 0x8593a4;
          return box;
        },
      });
      labels.set(c.id, {
        key: `${c.name}${c.size}${c.capital}${main}${c.hp}/${c.maxHp}`,
        at: { x: tilePoint(g, c.at).x, y: tilePoint(g, c.at).y - 25 },
        draw: () => this.cityLabel(c, main, trim),
      });
    }
    this.cities.sync(cityNodes);
    this.labels.sync(labels);

    const cityTiles = new Set(cities.map((c) => c.at));
    const stacks = Map.groupBy(units, (u) => u.at);
    const unitNodes = new Map<string, { key: string; at: Point; draw: () => Container }>();
    for (const [at, stack] of stacks) {
      const inCity = cityTiles.has(at);
      stack.forEach((u, i) => {
        const [main, trim] = coloursOf(view, u.owner);
        const waiting = !this.stage && u.owner === view.seat && !u.order && !view.you.confirmed;
        const dug = u.order?.do === 'fortify';
        const spread = Math.min(26, 46 / Math.max(1, stack.length - 1));
        const x = (i - (stack.length - 1) / 2) * spread;
        const p = tilePoint(g, at);
        unitNodes.set(u.id, {
          key: [u.type, main, u.hp, waiting, dug, inCity, stack.length, i].join(),
          at: p,
          draw: () => {
            const box = new Container();
            if (!inCity) {
              const figure = this.sprite(this.art.unit(u.type, main, trim), stack.length > 1 ? 0.8 : 1);
              figure.label = 'figure';
              figure.position.set(x, 0);
              box.addChild(figure);
            }
            const badge = this.sprite(
              this.art.badge(u.type, main, trim),
              inCity ? 0.62 : stack.length > 1 ? 0.75 : 0.95,
            );
            badge.label = inCity ? 'token' : 'badge';
            badge.position.set(x, inCity ? 24 : 0);
            box.addChild(badge);
            if (dug) box.addChild(place(this.sprite(this.art.dugIn()), x - 13, inCity ? 32 : 13));
            if (u.hp < 100) box.addChild(place(this.bar(u.hp / 100), x, inCity ? 37 : 21));
            if (waiting)
              box.addChild(place(this.sprite(this.art.dot()), x + (inCity ? 8 : 13), inCity ? 15 : -15));
            return box;
          },
        });
      });
    }
    this.units.sync(unitNodes);
  }

  private bar(share: number): Graphics {
    return new Graphics()
      .roundRect(-14, -2.5, 28, 5, 2.5)
      .fill(INK)
      .roundRect(-13, -1.5, Math.max(2, 26 * share), 3, 1.5)
      .fill(share > 0.6 ? 0x7ed671 : share > 0.3 ? 0xf0b93a : 0xf0644c);
  }

  private cityLabel(
    c: Pick<ViewCity, 'name' | 'size' | 'capital' | 'hp' | 'maxHp'>,
    main: string,
    trim: string,
  ): Container {
    const box = new Container();
    const text = (value: string, fill: string | number, size: number) => {
      const t = new Text({
        text: value,
        style: { fontFamily: 'system-ui, sans-serif', fontSize: size, fontWeight: '700', fill },
        resolution: 4,
      });
      t.anchor.set(0, 0.5);
      return t;
    };
    const name = text(`${c.capital ? '★ ' : ''}${c.name}`, trim, 12.5);
    const size = text(`${c.size}`, 0xf3ead7, 12);
    const left = Math.max(18, size.width + 9);
    const w = left + name.width + 13;
    box.addChild(
      new Graphics()
        .roundRect(-w / 2 - 1.5, -20.5, w + 3, 21, 10.5)
        .fill({ color: INK, alpha: 0.9 })
        .roundRect(-w / 2 + left - 9, -19, w - left + 9, 18, 9)
        .fill(main)
        .roundRect(-w / 2, -19, left, 18, 9)
        .fill(INK),
    );
    size.position.set(-w / 2 + left / 2 - size.width / 2, -10);
    name.position.set(-w / 2 + left + 4, -10);
    box.addChild(size, name);
    if (c.hp < c.maxHp) box.addChild(place(this.bar(c.hp / c.maxHp), 0, 4));
    return box;
  }
}

/** The era the calendar has reached, which everyone can see. */
const eraByYear = (year: number): number =>
  Math.max(
    0,
    ERAS.findLastIndex((e) => e.year <= year),
  );

/** The last turn already shown for each match since the app was opened. */
const sessionSeen = new Map<string, number>();

const place = <T extends Container>(node: T, x: number, y: number): T => {
  node.position.set(x, y);
  return node;
};
const shifted = (points: number[], by: Point): number[] => points.map((v, i) => v + (i % 2 ? by.y : by.x));

function merge(into: Scene, s: Scene): void {
  into.moves.push(...s.moves);
  into.fights.push(...s.fights);
  into.gone.push(...s.gone);
  into.fresh.push(...s.fresh);
  into.founded.push(...s.founded);
  into.taken.push(...s.taken);
}

/** Each side of a tile: the neighbour across it, and the line to draw. */
function sides(view: View, tile: number): [number | undefined, number, number, number, number][] {
  const g = view.grid;
  const c = corners(HEX);
  const here = tilePoint(g, tile);
  const around = neighbours(g, tile).map((n) => {
    const p = tilePoint(g, n);
    return { n, x: wrap(g, p.x - here.x), y: p.y - here.y };
  });
  return Array.from({ length: 6 }, (_, i) => {
    const j = (i + 1) % 6;
    const [x1, y1, x2, y2] = [c[i * 2]!, c[i * 2 + 1]!, c[j * 2]!, c[j * 2 + 1]!];
    // The neighbour's centre is twice as far away as the middle of the side they share.
    const across = around.find((a) => Math.abs(a.x - x1 - x2) < 2 && Math.abs(a.y - y1 - y2) < 2);
    return [across?.n, x1, y1, x2, y2];
  });
}
