import {
  armyOf,
  calendarEra,
  followsGeneral,
  hostile,
  inTrench,
  isGeneral,
  isVolcano,
  type Order,
  techDef,
  terrainDef,
  UNITS,
  type UnitTypeId,
  type View,
  type ViewCity,
  type ViewPin,
  type ViewUnit,
  WONDERS,
  type WonderId,
} from '@strata/engine';
import {
  ACESFilmicToneMapping,
  BackSide,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  PCFShadowMap,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  WebGLRenderer,
} from 'three';
import { type IconName, outlineOf, ROLE_ICONS } from '../ui/Icon.tsx';
import { Icons, type Picture } from './art/index.ts';
import { Camera, MARGIN, type Orbit, POINTS } from './camera.ts';
import { Effects } from './effects.ts';
import {
  BUILT,
  builtAt,
  hourAt,
  inTheWay,
  orbitAt,
  REST,
  type Stage,
  scaffoldAt,
  stageFor,
  VEIL,
  widest,
} from './film.ts';
import { isAfloat, METRE, ranks, unitModel } from './formation.ts';
import { HEX_W, type Point, ROW_H, tilePoint, wrap } from './geometry.ts';
import { Land } from './land.ts';
import type { Lens } from './lenses.ts';
import { type Copy, copyOf, hasModel, Library } from './models.ts';
import { type Crater, cratersOf, stir, WOE_MS } from './nature.ts';
import { coloursOf, unitColours } from './owners.ts';
import { PIN_LOOKS } from './pins.ts';
import { type PlaceLabel, placeLabels } from './places.ts';
import {
  type Scene as Act,
  asBegun,
  type Fight,
  follows,
  isBig,
  type Moment,
  type Move,
  momentOf,
  replays,
  sceneNow,
  scenesBetween,
} from './playback.ts';
import { reachable, routeOf, strikes } from './reach.ts';
import { eraByYear, type Item, itemsInCity, itemsOnTile, signFor } from './scenery.ts';
import { type Shot, shotOf } from './shots.ts';
import { type Hold, lampAt, lightAt, NOON, Sky } from './sky.ts';
import { CLOUD_HEIGHT, Weather } from './weather.ts';

/** Zoomed out further than this, figures become flags alone. */
const FLAG_ZOOM = 0.5;
/** After this long without a touch the map holds still, to save the battery. */
const REST_MS = 25_000;
/** Milliseconds between frames while nothing but idle figures and waves moves. */
const CALM_MS = 1000 / 30;
const FPS = 30;
const SCAFFOLD = 'film/scaffold';
/** Until this era people build scaffolds from wood, and later from steel. */
const TIMBER_ERA = 4;
/** Milliseconds between puffs of smoke over a volcano. */
const FUME_MS = 260;
/** Zoomed out further than this, names of rivers and mountains would only be in the way. */
const PLACE_ZOOM = 0.42;
const PLACE_COLOURS = { river: '#c3e6ff', range: '#f3ead7', desert: '#ffe0a6', wonder: '#ffe28a' } as const;
/** The longest a playback waits for models to load. */
const MOMENT_MS = 2500;
const INK = '#1d1518';
/** The game's own lettering. The first words may be drawn in the phone's own, until it has loaded. */
const FONT = '"Libre Franklin Variable", system-ui, sans-serif';
const GOLD = '#ffe28a';

export interface Selection {
  unit?: string;
  city?: string;
  /** An order for the unit that the player has not confirmed yet. */
  plan?: Order;
  /** An empty tile the player tapped to read about. */
  tile?: number;
}

/** One unit as it is being shown, which during a playback is not yet where it will end up. */
interface Actor {
  unit: ViewUnit;
  x: number;
  y: number;
  turn: number;
  clip: string;
  /** Seconds into the clip. */
  time: number;
  fade: number;
}
/** One timed part of a playback. `during` gets how far along it is, from 0 to 1. */
interface Part {
  ms: number;
  start?: () => void;
  during?: (share: number) => void;
  end?: () => void;
}
interface Spark {
  text?: string;
  x: number;
  y: number;
  rise: number;
  alpha: number;
}

/** Something in a playback that a player could feel. */
export type Beat = 'hit' | 'boom' | 'quake' | 'stone';
/** `dark` once the map has faded out, `film` when it starts, `built` when the wonder is whole. */
export type FilmStep = 'dark' | 'film' | 'built' | 'failed';
interface Film {
  wonder: WonderId;
  tell: (step: FilmStep) => void;
  /** It waits for a playback to end, then for the models, and then it runs. */
  state: 'wait' | 'load' | 'run';
  at: number;
  /** When it began to load. Real time, because a phone that struggles must not wait any longer. */
  since: number;
  frames: number;
  stage: Stage | null;
  /** The next puff of dust. */
  puff: number;
}

const ease = (t: number): number => t * t * (3 - 2 * t);
/** How much work each frame is. `test` is for automatic checks, which have no graphics chip. */
const LEVELS = {
  best: { detail: 2.1, shadow: 2048, mesh: 200, sharpest: 3, drops: 3600, clouds: true },
  light: { detail: 1.3, shadow: 1024, mesh: 120, sharpest: 1.5, drops: 1500, clouds: false },
  test: { detail: 0.7, shadow: 512, mesh: 60, sharpest: 0.8, drops: 300, clouds: false },
} as const;
export type MapQuality = keyof typeof LEVELS;

const domainOf = (type: UnitTypeId): string => UNITS[type].domain ?? 'land';

/** The last turn already shown for each match since the app was opened. */
const sessionSeen = new Map<string, number>();
/** How sharp this phone can draw smoothly, learned while playing. */
let sharpness: number | null = null;
/** Whether this phone also needs fewer trees, because less sharpness alone did not make it smooth. */
let lean = false;
/** How often that happened. The second time is for good, so that trees do not keep coming and going. */
let leaned = 0;

/** Draws the map, handles panning, pinching and tapping, and plays back each turn. It never changes the match. */
export class MapView {
  private readonly renderer: WebGLRenderer;
  private readonly canvas = document.createElement('canvas');
  private readonly signs = document.createElement('canvas');
  private readonly pen: CanvasRenderingContext2D;
  private readonly scene = new Scene();
  private readonly sun = new DirectionalLight(0xffe2b8, 4.6);
  private readonly heaven = new HemisphereLight(0xa9c8f0, 0x5a5236, 0.62);
  /** Towards the sun or the moon. */
  private readonly shining = NOON.clone();
  private readonly sky = new Sky();
  private readonly weather: Weather;
  private readonly land: Land;
  private readonly library: Library;
  private readonly icons: Icons;
  private readonly camera = new Camera(() => this.wake());
  private readonly watcher: ResizeObserver;
  private view: View | null = null;
  private placeNames: (PlaceLabel & { long?: number })[] = [];
  private selection: Selection = {};
  private ready = false;
  private destroyed = false;

  private items = new Map<number, Item[]>();
  private drawnFrom: { x: number; y: number; zoom: number } | null = null;
  private actors = new Map<string, Actor>();
  private routes: { points: Point[]; chosen: boolean; attack: boolean }[] = [];
  private sparks: Spark[] = [];
  private readonly effects = new Effects();
  /** Smoke over volcanoes. It never keeps the map awake by itself, unlike the effects of a playback. */
  private readonly fumes = new Effects();
  private craters: Crater[] = [];
  private sinceFume = 0;
  private missiles: { x: number; y: number; height: number; tail: Point; kind: Shot }[] = [];

  private motionOn = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private before: Moment | null = null;
  /** How the open turn began. */
  private begun: Moment | null = null;
  private playing: {
    parts: Part[];
    at: number;
    guided: boolean;
    since: number;
    /** How long it has waited for models, or null once it has begun. */
    held: number | null;
    /** Models of attackers, kept until their battle comes up. */
    needs: string[];
  } | null = null;
  /** The units and cities to show while a playback runs, in place of the newest ones. */
  private stage: {
    units: Map<string, ViewUnit>;
    cities: Map<string, ViewCity>;
    /** What the player knew before, until whoever is exploring gets there. */
    land?: View | undefined;
  } | null = null;
  private pendingCentre: number | null = null;

  constructor(
    private readonly host: HTMLElement,
    private readonly onTap: (tile: number) => void,
    private readonly match: string | null = null,
    private readonly quality: MapQuality = 'best',
  ) {
    host.append(this.canvas, this.signs);
    this.signs.style.cssText = 'position:absolute;inset:0;pointer-events:none';
    this.pen = this.signs.getContext('2d')!;
    this.renderer = new WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    const r = this.renderer;
    r.toneMapping = ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;
    r.info.autoReset = true;
    this.icons = new Icons(Math.min(window.devicePixelRatio, 3));

    this.land = new Land(r, { detail: this.level.detail });
    this.weather = new Weather(this.land.shared, this.level.drops);
    this.library = new Library(
      this.land.shared,
      (m) => this.scene.add(m),
      () => {
        this.drawnFrom = null;
        this.wake();
      },
    );
    this.scene.add(this.land.ground, this.land.water, this.sun, this.sun.target);
    this.scene.add(this.heaven, this.weather.clouds, this.weather.drops);
    this.scene.environment = skyLight(r);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(this.level.shadow);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.06;
    this.sun.shadow.radius = 2.2;

    this.watcher = new ResizeObserver(() => this.resize());
    this.watcher.observe(host);
    this.resize();
    this.camera.listen(
      this.canvas,
      () => this.finish(false),
      (x, y) => this.land.heightAt(x, y),
      (tile) => {
        // A tap during a guided replay only stops it, because the map is about to move back.
        const guided = this.playing?.guided;
        this.finish();
        if (!guided) this.onTap(tile);
      },
    );
    // Phones may throw away graphics memory while the app is in the background, so it is painted again.
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.land.forget();
      this.library.forget();
      this.drawnFrom = null;
      if (this.view) this.land.paint(this.stage?.land ?? this.view);
      this.scene.environment = skyLight(r);
      this.wake();
    });
    // Words drawn before the game's lettering arrived are drawn again, and names measured again.
    void document.fonts.load(`600 16px ${FONT}`).then(
      () => {
        if (this.destroyed) return;
        for (const l of this.placeNames) delete l.long;
        this.wake();
      },
      () => {},
    );
    void this.land.load().then(() => {
      if (this.destroyed) return;
      this.ready = true;
      this.redraw();
    });
  }

  destroy(): void {
    this.destroyed = true;
    this.ready = false;
    cancelAnimationFrame(this.frameRequest);
    clearTimeout(this.calm);
    this.watcher.disconnect();
    this.land.destroy();
    this.weather.destroy();
    this.library.destroy();
    this.scene.environment?.dispose();
    this.sun.shadow.dispose();
    this.renderer.dispose();
    this.icons.clear();
    // Browsers allow only a few live 3D pictures at once, so this one is given back straight away.
    this.renderer.forceContextLoss();
    this.canvas.remove();
    this.signs.remove();
  }

  // ---- What the screens use ----

  /** Turns movement on or off. Off shows every result at once and lets nothing move by itself. */
  set motion(on: boolean) {
    this.motionOn = on && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!on) this.finish();
    this.wake();
  }
  get motion(): boolean {
    return this.motionOn;
  }

  private weatherOn = true;
  private nightOn = true;
  /** Turns the weather with its seasons, and the change of day and night, on or off. */
  setSky(weather: boolean, night: boolean): void {
    this.weatherOn = weather;
    this.nightOn = night;
    this.wake();
  }
  /** Fixes the hour, the season and the clouds. Only the gallery does so. */
  holdSky(hold: Hold): void {
    this.sky.hold = hold;
    this.wake();
  }

  private lens: Lens | null = null;
  private pins: readonly ViewPin[] = [];
  /** Colours the map to show one thing, or stops doing so. */
  setLens(lens: Lens | null): void {
    this.lens = lens;
    this.redraw();
  }
  setPins(pins: readonly ViewPin[]): void {
    this.pins = pins;
    this.wake();
  }

  /** Tells the map how much of its top and bottom the panels cover, in screen points. */
  setInset(top: number, bottom: number): void {
    this.camera.setInset(top, bottom);
    this.wake();
  }

  show(view: View, selection: Selection): void {
    const last = this.view;
    if (this.view !== view) {
      this.placeNames = placeLabels(view);
      this.craters = cratersOf(view);
    }
    this.view = view;
    this.selection = selection;
    this.camera.setGrid(view.grid);
    this.sky.setTurn(view.turn, !this.motion);
    if (last !== view) {
      const ended = !!last && (last.turn !== view.turn || !!last.ending !== !!view.ending);
      if (last) {
        if (ended) this.before = momentOf(last);
        if (ended) this.begun = null;
      } else if (this.match) {
        const saved = replays.load(this.match);
        if (saved) this.before = follows(saved.now, view) ? saved.now : saved.before;
        const same = saved?.now.turn === view.turn && saved.now.seat === view.seat;
        if (same && saved.now.over === !!view.ending) this.begun = saved.begun ?? saved.now;
      }
      if (this.before && !follows(this.before, view)) this.before = null;
      if (this.begun?.turn !== view.turn || this.begun.seat !== view.seat) this.begun = momentOf(view);
      if (this.match)
        replays.save(this.match, { before: this.before, now: momentOf(view), begun: this.begun });
      // On opening a match, its last turn is played if this phone has not shown it yet.
      const unseen = !last && !!this.match && !!this.before && sessionSeen.get(this.key) !== view.turn;
      if (ended || unseen) this.play(false);
      // The same turn often arrives twice, over the live connection and as an answer. That stops nothing.
      else if (!last || last.turn !== view.turn || last.seat !== view.seat) this.finish();
      else this.playNow(last, view);
      this.items.clear();
    }
    this.redraw();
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
    const p = this.view ? tilePoint(this.view.grid, tile) : { x: 0, y: 0 };
    return this.camera.screenOf(tile, this.land.heightAt(p.x, p.y));
  }
  /** Where the map is looking, to hand on to the map that replaces this one. */
  get place(): { x: number; y: number; zoom: number } {
    const { x, y, zoom } = this.camera;
    return { x, y, zoom };
  }
  set place(to: { x: number; y: number; zoom: number }) {
    this.camera.jump(to);
  }
  /** Whether everything has loaded and come to rest. Used by the automatic screenshots. */
  get still(): boolean {
    return this.ready && this.library.ready && !this.playing && !this.camera.busy && this.frames > 1;
  }
  private frames = 0;
  /** Holds every unit in one movement. Only the gallery does so. */
  pose: string | null = null;

  // ---- The film of a finished wonder ----

  private film: Film | null = null;
  /** The longest a film waits for the map, and then for the wonder. After that the player sees only its page. */
  filmWait = 7000;
  /** How black the picture is, from 0 to 1. */
  private veil = 0;

  /** The player's own city with this wonder, if it can be filmed. */
  private filmCity(wonder: WonderId, view = this.view): ViewCity | undefined {
    return hasModel(`wonders/${wonder}`)
      ? view?.cities.find((c) => c.owner === view.seat && c.wonders?.includes(wonder))
      : undefined;
  }
  /** `view` may be one that the map is about to be given. */
  canFilm(wonders: readonly WonderId[], view = this.view): boolean {
    return this.motion && wonders.length > 0 && wonders.every((w) => this.filmCity(w, view));
  }
  /** Films a wonder being built, as soon as any playback is over. Call `stop` to go back to the map. */
  startFilm(wonder: WonderId, tell: (step: FilmStep) => void): { skip: () => void; stop: () => void } {
    const film: Film = { wonder, tell, state: 'wait', at: 0, since: 0, frames: 0, stage: null, puff: 0 };
    this.film = film;
    this.wake();
    // A map that cannot draw must not keep the player waiting.
    const late = setTimeout(() => !this.ready && film === this.film && tell('failed'), this.filmWait);
    return {
      skip: () => {
        if (this.film !== film) return;
        if (film.state === 'wait') {
          if (this.playing) this.finish();
          else if (!this.ready) tell('failed');
        } else if (film.state === 'run' && film.at < BUILT) {
          film.at = BUILT;
          this.veil = 1;
        }
        this.wake();
      },
      stop: () => {
        clearTimeout(late);
        if (this.film !== film) return;
        this.film = null;
        if (film.state === 'wait' || this.destroyed) return;
        this.veil = 1;
        this.effects.clear();
        this.beats = [];
        this.library.peek(`wonders/${wonder}`)?.set([]);
        this.library.peek(SCAFFOLD)?.set([]);
        const star = this.library.peek(`wonders/${wonder}`);
        if (star) star.hollow = false;
        this.items.clear();
        this.camera.release();
        this.redraw();
      },
    };
  }

  /** Moves the film on. */
  private roll(ms: number): void {
    const { film, camera } = this;
    const dark = film && film.state !== 'run' && !this.playing;
    this.veil = Math.max(0, Math.min(1, this.veil + (dark ? ms : -ms) / VEIL));
    if (!film || this.playing) return;
    if (film.state === 'wait') {
      if (this.veil < 1) return;
      film.state = 'load';
      film.since = performance.now();
      this.items.clear();
      this.redraw();
      film.tell('dark');
    }
    const star = this.library.get(`wonders/${film.wonder}`);
    const scaffold = this.library.get(SCAFFOLD);
    if (film.state === 'load') {
      const held = performance.now() - film.since;
      const put = this.starCopy(film.wonder);
      if (star && put && !film.stage) {
        const tall = star.tall * put.scale;
        film.stage = stageFor(put, tall, 2.9 * put.scale, camera, (x, y) => this.land.heightAt(x, y));
        camera.circle(widest(film.stage));
        star.hollow = true;
        this.drawnFrom = null;
      }
      const all = scaffold && this.library.ready;
      if (star && film.stage && (all || held > MOMENT_MS)) film.frames++;
      if (held > this.filmWait && !film.stage) {
        film.tell('failed');
        return;
      }
      // A few pictures are drawn in the dark first, because the first ones take a phone the longest.
      if (film.frames > 4) {
        film.state = 'run';
        film.tell('film');
      }
      return;
    }
    const before = film.at;
    film.at = Math.min(REST, film.at + ms);
    const { at, stage } = film;
    if (!stage) return;
    camera.circling = orbitAt(stage, at);
    if (at > film.puff && at < BUILT - 300) {
      film.puff = at + 750;
      const angle = at * 0.0047;
      const high = stage.tall * builtAt(at);
      this.effects.burst('chips', stage.x + Math.cos(angle) * 2, stage.y + Math.sin(angle) * 2, high);
      if (at > 900) this.beat('stone');
    }
    if (at < BUILT || before > BUILT) return;
    film.at = Math.max(at, BUILT + 1);
    for (let i = 0; i < 8; i++) {
      const [x, y] = [Math.cos((i * Math.PI) / 4) * 2.6, Math.sin((i * Math.PI) / 4) * 2.6];
      this.effects.burst('chips', stage.x + x, stage.y + y, 0.4, 0.5 + (i % 3) * 0.25);
      if (i % 2)
        this.effects.burst('cheer', stage.x + x * 0.7, stage.y + y * 0.7, stage.tall * 0.6, i * 0.06);
    }
    film.tell('built');
  }
  /** Where the wonder stands in its city. */
  private starCopy(wonder: WonderId): Copy | undefined {
    const city = this.filmCity(wonder);
    if (!city) return undefined;
    return itemsInCity(this.view!, city, wonder).find((i) => i.model === `wonders/${wonder}`)?.copy;
  }
  /** Draws the wonder as far as it is built, with the scaffold round it. */
  private raise(ms: number): void {
    const { film } = this;
    if (!film?.stage) return;
    const star = this.library.peek(`wonders/${film.wonder}`);
    const scaffold = this.library.peek(SCAFFOLD);
    const put = this.starCopy(film.wonder);
    if (!star || !put) return;
    // A picture that had to be loaded again starts out with only its outside.
    star.hollow = film.at < BUILT;
    const built = builtAt(film.at);
    star.set([{ ...put, cut: built < 1 ? Math.max(0.01, built * star.tall + 0.3) : 0 }]);
    const wooden = techDef(WONDERS[film.wonder].tech).era <= TIMBER_ERA;
    const up = scaffoldAt(film.at);
    const cut = Math.max(0.01, up * (star.tall + 1.3));
    const main = this.colour(wooden ? '#a8733c' : '#9aa5ad');
    scaffold?.set(up > 0 ? [{ ...put, cut, main, trim: main }] : []);
    // Before the film starts nobody sees them go.
    this.part(film.stage, orbitAt(film.stage, film.at), film.state === 'run' ? ms / 380 : 1);
  }
  /** What stands near the screen, by model. */
  private standing: ReadonlyMap<string, Copy[]> = new Map();
  /** Takes the houses between the camera and the wonder out of the picture. */
  private part({ x, y }: Stage, orbit: Orbit, step: number): void {
    const changed = new Set<string>();
    for (const { model, copy } of this.items.get(this.filmCity(this.film!.wonder)?.at ?? -1) ?? []) {
      if (!/^(cities|wonders)\//.test(model) || /square|walls/.test(model)) continue;
      if (model === `wonders/${this.film!.wonder}`) continue;
      const tall = (this.library.peek(model)?.tall ?? 0) * copy.scale;
      const to = inTheWay(orbit, copy.x - x, copy.y - y, tall) ? 0 : 1;
      const fade = copy.fade + Math.max(-step, Math.min(step, to - copy.fade));
      if (fade === copy.fade) continue;
      copy.fade = fade;
      changed.add(model);
    }
    for (const model of changed) this.library.peek(model)?.set(this.standing.get(model) ?? []);
  }

  /** Called when something in a playback lands. */
  onBeat: ((beat: Beat) => void) | null = null;
  private beats: { beat: Beat; left: number }[] = [];
  private beat(beat: Beat, late = 0): void {
    this.beats.push({ beat, left: late * 1000 });
  }
  private tick(ms: number): void {
    if (!this.beats.length) return;
    for (const b of this.beats) b.left -= ms;
    const due = this.beats.filter((b) => b.left <= 0);
    this.beats = this.beats.filter((b) => b.left > 0);
    if (due[0]) this.onBeat?.(due[0].beat);
  }

  get canReplay(): boolean {
    return !!this.before && !!this.view && scenesBetween(this.before, this.ending(this.view)).length > 0;
  }
  /** Shows the last turn again, visiting every place where something happened. */
  replay(): void {
    this.play(true);
    this.redraw();
  }

  /** How the last turn ended, without what the player has done since. */
  private ending(view: View): View {
    return this.begun ? asBegun(view, this.begun) : view;
  }

  /** Whether the picture belongs to a film rather than the map. */
  private get filming(): boolean {
    return !!this.film && this.film.state !== 'wait';
  }
  private get key(): string {
    return `${this.match}:${this.view?.seat}`;
  }

  // ---- Playing back a turn ----

  private play(asked: boolean): void {
    this.finish();
    const { before } = this;
    if (!this.view) return;
    const view = this.ending(this.view);
    if (this.match) sessionSeen.set(this.key, view.turn);
    if (!before || (!this.motion && !asked)) return;
    const all = scenesBetween(before, view);
    if (!all.length) return;
    const guided = asked || all.some(isBig);
    // On its own, the map only travels for battles and captures. Everything else plays where it is.
    const visit = all.filter((s) => s.at !== null && (asked || isBig(s)));
    const rest = all.filter((s) => !visit.includes(s));
    const acts: Act[] = visit;
    if (rest.length)
      acts.unshift({
        at: null,
        moves: rest.flatMap((s) => s.moves),
        fights: rest.flatMap((s) => s.fights),
        gone: rest.flatMap((s) => s.gone),
        fresh: rest.flatMap((s) => s.fresh),
        founded: rest.flatMap((s) => s.founded),
        taken: rest.flatMap((s) => s.taken),
        launched: rest.flatMap((s) => s.launched),
        blasts: rest.flatMap((s) => s.blasts),
        woes: rest.flatMap((s) => s.woes),
      });
    if (guided && this.pendingCentre === null) this.pendingCentre = this.camera.tileInMiddle();
    this.stage = {
      units: new Map(before.units.map((u) => [u.id, u])),
      cities: new Map(view.cities.map((c) => [c.id, c])),
    };
    for (const s of acts) {
      for (const id of s.founded) this.stage.cities.delete(id);
      for (const id of s.taken) {
        const old = before.cities.find((c) => c.id === id);
        if (old) this.stage.cities.set(id, { ...old });
      }
    }
    this.playing = {
      parts: acts.slice(0, asked ? 12 : 6).flatMap((s) => this.partsOf(s, view)),
      at: 0,
      guided,
      since: performance.now(),
      held: 0,
      needs: [],
    };
    this.items.clear();
    this.setActors();
    for (const f of acts.flatMap((s) => s.fights)) {
      const a = f.attacker && this.actors.get(f.attacker.id);
      const name = a && this.modelOf(a);
      if (name) this.playing.needs.push(name);
    }
  }

  /** Shows what the player just did. The camera only follows whoever would walk out of the picture. */
  private playNow(last: View, view: View): void {
    const scene = this.motion ? sceneNow(last, view) : null;
    if (!scene) return;
    this.finish();
    const { founded } = scene;
    this.stage = {
      units: new Map(last.units.map((u) => [u.id, u])),
      cities: new Map(view.cities.filter((c) => !founded.includes(c.id)).map((c) => [c.id, c])),
      land: last,
    };
    this.playing = {
      parts: this.partsOf(scene, view),
      at: 0,
      guided: false,
      since: 0,
      held: 0,
      needs: [],
    };
    const [m] = scene.moves;
    const to = m?.path.at(-1);
    if (to !== undefined && !this.camera.shows(to)) this.camera.goTo(to);
  }

  /** Stops any playback and shows things as they are now. */
  private finish(moveCamera = true): void {
    if (!this.playing) return;
    const { guided } = this.playing;
    this.playing = null;
    this.stage = null;
    this.sparks = [];
    this.missiles = [];
    this.beats = [];
    this.effects.clear();
    this.actors.clear();
    this.items.clear();
    const to = this.pendingCentre;
    this.pendingCentre = null;
    if (guided && to !== null && moveCamera) this.camera.goTo(to);
    this.redraw();
  }

  private partsOf(s: Act, view: View): Part[] {
    const g = view.grid;
    const now = new Map(view.units.map((u) => [u.id, u]));
    const parts: Part[] = [];
    if (s.at !== null) parts.push({ ms: 520, start: () => this.camera.goTo(s.at!) });
    if (s.launched.length)
      parts.push({
        ms: 1500,
        start: () => {
          for (const id of s.launched) {
            this.act(id, 'attack');
            const a = this.actors.get(id);
            if (a) this.effects.burst('smoke', a.x, a.y, 1, 0.3);
          }
        },
        // The weapon has left the picture by two thirds of its launch.
        during: (t) => {
          for (const id of s.launched) {
            const a = this.actors.get(id);
            if (a) a.fade = Math.max(0, Math.min(1, (0.62 - t) * 12));
          }
        },
        end: () => {
          for (const id of s.launched) {
            this.stage?.units.delete(id);
            this.actors.delete(id);
          }
        },
      });
    if (s.blasts.length)
      parts.push({
        ms: 3300,
        start: () => {
          for (const at of s.blasts) {
            const p = tilePoint(g, at);
            this.effects.cloud(p.x, p.y);
          }
          this.beat('quake');
        },
      });
    const shots = s.fights.filter((f) => f.ranged);
    if (shots.length) parts.push(this.shots(shots));

    // Everyone walks at once. Whoever is about to fight stops one step short.
    const walks = s.moves.map((m) => ({ ...m, first: m.waits ? m.path.slice(0, -1) : m.path }));
    if (walks.some((w) => w.first.length))
      parts.push({
        ms: Math.min(1700, 500 + 330 * Math.max(...walks.map((w) => w.first.length))),
        during: (t) => {
          for (const w of walks) this.walk(w, w.first, ease(t));
        },
        end: () => {
          for (const w of walks) this.rest(w.id);
        },
      });

    const clashes = s.fights.filter((f) => !f.ranged);
    const falling = new Set(s.gone.filter((x) => x.died).map((x) => x.id));
    if (clashes.length) parts.push(this.clash(clashes, falling));

    if (s.gone.length)
      parts.push({
        ms: falling.size ? 1500 : 320,
        start: () => {
          for (const id of falling) {
            this.act(id, 'die');
            const a = this.actors.get(id);
            if (a) this.effects.burst('dust', a.x, a.y, 0.4, 0.55);
          }
        },
        during: (t) => {
          for (const { id, died } of s.gone) {
            const a = this.actors.get(id);
            if (a) a.fade = died ? Math.min(1, (1 - t) * 4) : 1 - t;
          }
        },
        end: () => {
          for (const { id } of s.gone) {
            this.stage?.units.delete(id);
            this.actors.delete(id);
          }
        },
      });

    const late = walks.filter((w) => w.waits);
    if (late.length)
      parts.push({
        ms: 600,
        during: (t) => {
          for (const w of late) this.walk(w, w.path, (w.path.length - 1 + ease(t)) / w.path.length);
        },
        end: () => {
          for (const w of late) this.rest(w.id);
        },
      });

    // Nature strikes once everyone has moved, as it does in the rules.
    if (s.woes.length)
      parts.push({
        ms: WOE_MS,
        start: () => {
          for (const w of s.woes)
            stir(
              this.effects,
              w.kind,
              tilePoint(g, w.at),
              w.tiles.map((i) => tilePoint(g, i)),
              !!view.tiles[w.at] && isVolcano(view.tiles[w.at]!),
            );
        },
      });

    const places = [...s.founded, ...s.taken];
    parts.push({
      ms: places.length ? 800 : s.fresh.length ? 300 : 40,
      start: () => {
        const { stage } = this;
        if (!stage) return;
        for (const id of places) {
          const c = view.cities.find((x) => x.id === id);
          if (!c) continue;
          stage.cities.set(id, c);
          const p = tilePoint(g, c.at);
          this.effects.burst('cheer', p.x, p.y, 5);
        }
        this.items.clear();
        this.drawnFrom = null;
        if (stage.land) {
          stage.land = undefined;
          this.land.paint(view);
        }
        for (const id of [...s.fresh, ...s.moves.map((m) => m.id)]) {
          const u = now.get(id);
          if (u) stage.units.set(id, u);
        }
        this.setActors();
        for (const id of s.fresh) {
          const a = this.actors.get(id);
          if (a) a.fade = 0;
        }
      },
      during: (t) => {
        for (const id of s.fresh) {
          const a = this.actors.get(id);
          if (a) a.fade = Math.min(1, t * 1.6);
        }
        this.sparks = places.flatMap((id) => {
          const c = view.cities.find((x) => x.id === id);
          if (!c) return [];
          const p = tilePoint(g, c.at);
          return [
            {
              x: p.x,
              y: p.y,
              rise: 10 + 6 * t,
              alpha: Math.min(1, (1 - t) * 3),
              text: s.taken.includes(id) ? 'Captured' : 'Founded',
            },
          ];
        });
      },
      end: () => {
        this.sparks = [];
      },
    });
    return parts;
  }

  private act(id: string, clip: string): void {
    const a = this.actors.get(id);
    if (!a || a.clip === clip) return;
    a.clip = clip;
    a.time = 0;
  }
  private rest(id: string): void {
    this.act(id, 'idle');
  }
  private face(a: Actor, dx: number, dy: number): void {
    if (Math.hypot(dx, dy) > 0.01) a.turn = Math.atan2(dx, dy);
  }

  private walk(m: Move, path: number[], share: number): void {
    const a = this.actors.get(m.id);
    if (!a || !path.length) return;
    const g = this.view!.grid;
    const leg = Math.min(path.length - 1e-6, share * path.length);
    const i = Math.floor(leg);
    const from = tilePoint(g, i === 0 ? a.unit.at : path[i - 1]!);
    const to = tilePoint(g, path[i]!);
    const [dx, dy] = [wrap(g, to.x - from.x), to.y - from.y];
    a.x = from.x + dx * (leg - i);
    a.y = from.y + dy * (leg - i);
    this.face(a, dx, dy);
    this.act(m.id, 'walk');
  }

  /** Both sides of a fight turn to each other and strike. */
  private square(fights: Fight[]): void {
    const g = this.view!.grid;
    for (const f of fights) {
      if (!f.attacker) continue;
      const from = tilePoint(g, f.attacker.from);
      const to = tilePoint(g, f.at);
      const [dx, dy] = [wrap(g, to.x - from.x), to.y - from.y];
      const a = this.actors.get(f.attacker.id);
      if (a) {
        this.face(a, dx, dy);
        this.act(f.attacker.id, 'attack');
      }
      if (f.ranged) continue;
      for (const [id, d] of this.actors)
        if (d.unit.at === f.at && d.unit.owner !== a?.unit.owner && d.clip === 'idle') {
          this.face(d, -dx, -dy);
          this.act(id, 'attack');
        }
    }
  }

  private shots(fights: Fight[]): Part {
    const g = this.view!.grid;
    const flights = fights.map((f) => {
      const to = tilePoint(g, f.at);
      const from = f.attacker ? tilePoint(g, f.attacker.from) : { x: to.x - 14, y: to.y - 24 };
      const type = this.before!.units.find((u) => u.id === f.attacker?.id)?.type ?? '';
      const { kind, powder } = shotOf(type);
      return { from, dx: wrap(g, to.x - from.x), dy: to.y - from.y, kind, leaves: 0.37, powder };
    });
    /** Seconds since this one's shot left. */
    const since = (i: number, t: number) => (t * part.ms) / 1000 - flights[i]!.leaves;
    const part: Part = {
      ms: 1700,
      start: () => {
        // The shot leaves when the figures let go of it, which their model says.
        fights.forEach((f, i) => {
          const actor = f.attacker && this.actors.get(f.attacker.id);
          const name = actor && this.modelOf(actor);
          const model = name ? this.library.get(name)?.model : undefined;
          const attack = model?.clips.attack;
          if (attack && model?.info.hit) flights[i]!.leaves = (attack.frames / FPS) * model.info.hit;
        });
        part.ms = 1330 + 1000 * Math.max(...flights.map((f) => f.leaves));
        this.square(fights);
        const first = flights.reduce((a, b) => (a.leaves < b.leaves ? a : b));
        this.beat(first.powder ? 'boom' : 'hit', first.leaves + 0.43);
        for (const f of flights) {
          const end = { x: f.from.x + f.dx, y: f.from.y + f.dy };
          // These wait until the shot leaves and lands, as timed below.
          if (f.powder && f.kind !== 'own')
            this.effects.burst('smoke', f.from.x + f.dx * 0.14, f.from.y + f.dy * 0.14, 3, f.leaves);
          this.effects.burst(f.powder ? 'blast' : 'dust', end.x, end.y, 1, f.leaves + 0.43);
        }
      },
      during: (t) => {
        const at = (f: (typeof flights)[number], u: number, i: number) => ({
          x: f.from.x + f.dx * u + (i - 1) * 1.1,
          y: f.from.y + f.dy * u + ((i * 7) % 3) * 0.6,
          height: 3 + Math.sin(Math.PI * u) * (f.kind === 'beam' ? 0 : Math.hypot(f.dx, f.dy) * 0.28),
        });
        this.missiles = flights.flatMap((f, n) => {
          const fly = since(n, t) / 0.44;
          if (fly <= 0 || fly >= 1) return [];
          return (f.kind === 'arrow' || f.kind === 'volley' ? [0, 1, 2] : f.kind === 'own' ? [] : [1]).map(
            (i) => {
              const here = at(f, fly, i);
              const past = at(f, Math.max(0, fly - 0.07), i);
              const tail = this.camera.toScreen(
                past.x,
                past.y,
                past.height + this.land.heightAt(past.x, past.y),
              );
              return { ...here, tail, kind: f.kind };
            },
          );
        });
        this.numbers(fights, (i) => (since(i, t) - 0.44) / 0.88);
      },
      end: () => {
        this.sparks = [];
        this.missiles = [];
        for (const f of fights) if (f.attacker) this.rest(f.attacker.id);
      },
    };
    return part;
  }

  private clash(fights: Fight[], falling: Set<string>): Part {
    const g = this.view!.grid;
    return {
      ms: 1500,
      start: () => {
        this.square(fights);
        this.beat('hit', 0.46);
        this.beat('hit', 0.85);
        for (const f of fights) {
          if (!f.attacker) continue;
          const from = tilePoint(g, f.attacker.from);
          const to = tilePoint(g, f.at);
          const [x, y] = [from.x + wrap(g, to.x - from.x) * 0.62, from.y + (to.y - from.y) * 0.62];
          this.effects.burst('hit', x, y, 3, 0.46);
          this.effects.burst('hit', x, y, 3, 0.85);
        }
      },
      during: (t) => {
        for (const f of fights) {
          const a = f.attacker && this.actors.get(f.attacker.id);
          if (!a || !f.attacker) continue;
          // Close in on the other side, then fall back.
          const from = tilePoint(g, f.attacker.from);
          const to = tilePoint(g, f.at);
          const push =
            0.38 *
            ease(Math.min(1, t * 4)) *
            (falling.has(f.attacker.id) ? 1 : 1 - ease(Math.max(0, t * 2.6 - 1.6)));
          a.x = from.x + wrap(g, to.x - from.x) * push;
          a.y = from.y + (to.y - from.y) * push;
        }
        this.numbers(fights, () => (t - 0.3) / 0.7);
      },
      end: () => {
        this.sparks = [];
        for (const [id, a] of this.actors) if (a.clip === 'attack') this.rest(id);
      },
    };
  }

  private numbers(fights: Fight[], progress: (fight: number) => number): void {
    this.sparks = [];
    const g = this.view!.grid;
    fights.forEach((f, i) => {
      const t = progress(i);
      if (t < 0 || t > 1) return;
      const add = (tile: number, hurt: number, across: number) => {
        if (!hurt) return;
        const p = tilePoint(g, tile);
        this.sparks.push({
          text: `−${hurt}`,
          x: p.x + across,
          y: p.y,
          rise: 8 + 7 * ease(Math.min(1, t)),
          alpha: Math.min(1, (1 - t) * 3),
        });
      };
      // Several blows on one tile stand side by side instead of hiding each other.
      add(f.at, f.hurtThere, fights.slice(0, i).filter((x) => x.at === f.at).length * 5);
      if (f.attacker) add(f.attacker.from, f.hurtAttacker, 0);
    });
  }

  // ---- What is on the map ----

  private redraw(): void {
    const { view } = this;
    if (!this.ready || !view) return;
    this.land.paint(this.stage?.land ?? view);
    this.setActors();
    this.setMarks(view);
    this.drawnFrom = null;
    this.lastTouch = performance.now();
    this.wake();
  }

  private setActors(): void {
    const view = this.view!;
    const units = this.stage ? [...this.stage.units.values()] : view.units;
    const g = view.grid;
    const kept = new Map<string, Actor>();
    const stacks = Map.groupBy(units, (u) => u.at);
    for (const stack of stacks.values())
      stack.forEach((u, i) => {
        const p = tilePoint(g, u.at);
        // People sharing a tile stand side by side.
        const side = (i - (stack.length - 1) / 2) * Math.min(6.4, 11 / Math.max(1, stack.length - 1));
        const old = this.actors.get(u.id);
        const turn = old?.turn ?? ((u.at * 2.4) % 1.6) - 0.8;
        kept.set(u.id, {
          unit: u,
          x: p.x + side,
          y: p.y + Math.abs(side) * 0.25,
          turn,
          clip: old?.clip ?? 'idle',
          time: old?.time ?? (u.at * 0.37) % 2,
          fade: 1,
        });
      });
    this.actors = kept;
  }

  private setMarks(view: View): void {
    this.routes = [];
    // During a playback the marks would point at things that have not happened yet.
    if (this.playing || this.filming) {
      this.land.mark({ reach: [], danger: [], chosen: [], threat: [], lens: null });
      return;
    }
    const unit = view.units.find((u) => u.id === this.selection.unit);
    const at = unit?.at ?? view.cities.find((c) => c.id === this.selection.city)?.at ?? this.selection.tile;
    const reach = new Set<number>();
    const danger = new Set<number>();
    if (unit && unit.owner === view.seat && !view.you.confirmed) {
      const foes = new Set(
        [...view.units, ...view.cities]
          .filter((x) => x.owner !== view.seat && hostile(view, x.owner) && !('truce' in x))
          .map((x) => x.at),
      );
      // A general never attacks alone.
      for (const t of reachable(view, unit))
        if (!foes.has(t)) reach.add(t);
        else if (!isGeneral(unit)) danger.add(t);
      for (const t of strikes(view, unit)) {
        reach.delete(t);
        danger.add(t);
      }
    }
    const threat = (view.disasters ?? []).flatMap((d) => d.tiles);
    this.land.mark({
      reach,
      danger,
      chosen: at === undefined ? [] : [at, ...(unit ? armyOf(view.units, unit).map((u) => u.at) : [])],
      threat,
      lens: this.lens?.tiles ?? null,
    });
    for (const had of view.units) {
      const { plan } = this.selection;
      const u = plan && had === unit ? { ...had, order: plan } : had;
      const to = u.order && 'to' in u.order ? u.order.to : undefined;
      if (to === undefined) continue;
      const moving = u.order?.do === 'move' || u.order?.do === 'road';
      const route = moving ? routeOf(view, u) : [to];
      if (route.length)
        this.routes.push({
          points: [u.at, ...route].map((t) => tilePoint(view.grid, t)),
          chosen: !!unit && (u.id === unit.id || u.army === unit.id),
          attack: !moving,
        });
    }
  }

  // ---- Drawing frames ----

  private resize(): void {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.camera.width = w;
    this.camera.height = h;
    this.renderer.setPixelRatio(this.sharp);
    this.renderer.setSize(w, h);
    const sharp = Math.min(window.devicePixelRatio, 3);
    this.signs.width = Math.round(w * sharp);
    this.signs.height = Math.round(h * sharp);
    this.signs.style.width = `${w}px`;
    this.signs.style.height = `${h}px`;
    this.drawnFrom = null;
    this.land.setMesh(this.level.mesh, this.level.mesh * 1.5);
    this.wake();
  }

  private frameRequest = 0;
  private calm: ReturnType<typeof setTimeout> | undefined;
  private lastFrame = 0;
  private lastTouch = 0;
  private clock = 0;
  /** Asks for a frame now. Frames only follow each other while something is moving. */
  private readonly wake = (): void => {
    this.lastTouch = performance.now();
    clearTimeout(this.calm);
    this.ask();
  };
  private ask(): void {
    if (!this.ready || !this.view || this.frameRequest) return;
    this.frameRequest = requestAnimationFrame((now) => {
      this.frameRequest = 0;
      if (this.destroyed || !this.view) return;
      const gap = now - this.lastFrame;
      const ms = Math.min(100, Math.max(0, gap));
      this.lastFrame = now;
      this.sharpen();
      this.draw(ms);
      const quick = !!this.playing || this.camera.busy || this.effects.busy || this.passing || this.showing;
      // Loading makes any phone stutter, which says nothing about how fast it draws.
      if (quick && this.library.ready) this.learn(gap);
      if (quick) this.ask();
      else if (this.motion && now - this.lastTouch < REST_MS)
        this.calm = setTimeout(() => this.ask(), Math.max(0, CALM_MS - (performance.now() - now) - 4));
    });
  }

  private get showing(): boolean {
    return this.veil > 0 || (!!this.film && this.film.at < REST);
  }
  /** Whether the sky is moving on because a turn ended. */
  private get passing(): boolean {
    return this.motion && (this.weatherOn || this.nightOn) && this.sky.busy;
  }
  private get level() {
    return LEVELS[this.quality];
  }
  private get finest(): number {
    return Math.min(window.devicePixelRatio, this.level.sharpest);
  }
  private get sharp(): number {
    return Math.min(sharpness ?? 3, this.finest);
  }
  /** Frames a second while the map moves, for the speed check in the settings. */
  onSpeed: ((text: string) => void) | null = null;
  private pace: number[] = [];
  /** Batches of frames since the sharpness last changed, and a sharpness that proved too much. */
  private steady = 0;
  private tooSharp = Number.POSITIVE_INFINITY;
  private wanted: number | null = null;
  /** Lowers the sharpness a step when frames come too slowly, and raises it again when they have been steady. */
  private learn(gap: number): void {
    if (gap > 1000) return;
    this.pace.push(gap);
    if (this.pace.length < 24) return;
    const typical = this.pace.sort((a, b) => a - b)[12]!;
    this.pace = [];
    const { triangles } = this.renderer.info.render;
    const share = this.sharp / Math.min(window.devicePixelRatio, 3);
    this.onSpeed?.(
      `${Math.round(1000 / typical)} frames a second · sharpness ${Math.round(share * 100)}% · ${Math.round(triangles / 1000)}k shapes${lean ? ' · fewer trees' : ''}`,
    );
    this.steady++;
    if (typical > 21) {
      // Sharpness is not everything: a phone can also be held up by how many things there are.
      if (this.sharp < this.finest * 0.75 && !lean) {
        lean = true;
        leaned++;
        this.drawnFrom = null;
      }
      this.tooSharp = this.sharp;
      this.wanted = Math.max(Math.min(0.8, this.finest), this.sharp * 0.84);
      this.steady = 0;
      return;
    }
    // What was too much once may be fine later, such as when the phone has cooled down.
    if (this.steady > 60) {
      this.tooSharp = Number.POSITIVE_INFINITY;
      if (lean && leaned < 2 && this.sharp > this.finest * 0.97) {
        lean = false;
        this.drawnFrom = null;
      }
    }
    const next = Math.min(this.finest, this.sharp * 1.12);
    if (this.steady % 5 === 0 && next < this.tooSharp) this.wanted = next;
  }
  /** Changing the sharpness wipes the picture, so it happens just before a new one is drawn. */
  private sharpen(): void {
    if (this.wanted === null) return;
    if (Math.abs(this.wanted - this.sharp) > 0.01) {
      sharpness = this.wanted;
      this.renderer.setPixelRatio(this.sharp);
    }
    this.wanted = null;
  }

  private draw(ms: number): void {
    if (this.motion || this.playing) {
      this.clock += ms / 1000;
      for (const a of this.actors.values()) a.time += ms / 1000;
    }
    if (this.motion) this.sky.advance(ms);
    this.advance(ms);
    this.roll(ms);
    this.tick(ms);
    this.effects.advance(ms);
    this.smoulder(ms);
    const { camera } = this;
    camera.advance(ms);
    camera.aim();
    const w = camera.window;
    const [width, depth] = [w.right - w.left, w.bottom - w.top];
    this.land.frame(camera.x, (w.top + w.bottom) / 2, width + 12, depth + 24, camera.unit, this.clock);
    this.lightUp();
    this.weather.frame(
      // The film is shot from below the clouds.
      this.weatherOn && this.motion && !this.filming,
      this.level.clouds && !lean,
      camera.x,
      (w.top + w.bottom) / 2,
      width,
      depth,
      camera.zoom,
      camera.pitch,
    );
    this.shine(this.filming ? closeTo(camera) : w);
    this.stand(w);
    this.raise(ms);
    this.muster(w);
    this.renderer.render(this.scene, camera.lens);
    this.paintSigns(w);
    this.frames++;
  }

  /** Lets volcanoes on screen smoke: a wisp from most, and a dark column from one about to erupt. */
  private smoulder(ms: number): void {
    if (!this.motion || this.camera.zoom < FLAG_ZOOM) {
      this.fumes.clear();
      return;
    }
    this.fumes.advance(ms);
    this.sinceFume += ms;
    if (this.sinceFume < FUME_MS) return;
    this.sinceFume = 0;
    const { width, height } = this.camera;
    for (const c of this.craters) {
      const s = this.camera.toScreen(c.x, c.y, c.height);
      if (s.x < -40 || s.y < -40 || s.x > width + 40 || s.y > height + 40) continue;
      if (c.angry) this.fumes.burst('rumble', c.x, c.y, c.height);
      else if (Math.random() < 0.4) this.fumes.burst('wisp', c.x, c.y, c.height);
    }
  }

  private advance(ms: number): void {
    const p = this.playing;
    if (!p) return;
    const part = p.parts[0];
    if (!part) {
      this.finish();
      return;
    }
    for (const name of p.needs) this.library.get(name);
    if (p.held !== null) {
      // The figures set the timing of a fight, so give them a moment to load.
      p.held += ms;
      if (!this.library.ready && p.held < MOMENT_MS) return;
      p.held = null;
      part.start?.();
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

  /** Sets every light for the hour. Without movement it is always noon, because nothing may change by itself. */
  private lightUp(): void {
    const { sky, sun, heaven, shining } = this;
    const { uSun, uSky, uWind, uCast, uTint, uLamp, uWorld } = this.land.shared;
    const hour = this.nightOn && this.motion ? sky.hour : 0.5;
    const light = lightAt(this.film && this.filming ? hourAt(this.film.at) : hour);
    shining.copy(light.from);
    sun.color.copy(light.colour);
    sun.intensity = light.strength;
    heaven.color.copy(light.skyColour);
    heaven.intensity = 0.62 * light.sky;
    this.scene.environmentIntensity = 0.4 * light.sky;
    uSun.value.copy(shining);
    uTint.value.copy(light.tint);
    // A rival's own era is secret, so all lamps follow the calendar.
    uLamp.value.copy(lampAt(light.night, eraByYear(this.view!.year)));
    uSky.value.set(
      this.weatherOn && this.motion && !this.filming ? 1 : 0,
      light.shade,
      sky.year,
      this.weatherOn ? 1 : 0,
    );
    // The pattern of the clouds repeats after one trip round the globe, and small numbers stay exact.
    uWind.value.set(-sky.wind % uWorld.value.x, (sky.wind * 0.3) % uWorld.value.x);
    uCast.value.set(shining.x, shining.z).multiplyScalar(CLOUD_HEIGHT / shining.y);
  }

  /** Fits the shadow picture to what is on screen. */
  private shine(w: Camera['window']): void {
    const { sun, camera, shining } = this;
    const reach = Math.max(w.right - w.left, (w.bottom - w.top) * 0.9) * 0.56 + 10;
    const middle = { x: camera.x, y: (w.top + w.bottom) / 2 };
    // The light stands far enough back that even the nearest corner of the ground is in front of it.
    const corner = Math.hypot(w.right - w.left, w.bottom - w.top) / 2;
    const back = Math.max(300, corner + 80);
    // Whole steps of the shadow picture, so that edges do not crawl while the map moves.
    const step = (reach * 2) / this.level.shadow;
    const [x, y] = [Math.round(middle.x / step) * step, Math.round(middle.y / step) * step];
    sun.target.position.set(x, 0, y);
    sun.position.set(x + shining.x * back, shining.y * back, y + shining.z * back);
    const c = sun.shadow.camera;
    if (Math.abs(c.right - reach) > reach * 0.04) {
      c.left = c.bottom = -reach;
      c.right = c.top = reach;
      c.near = 40;
      c.far = Math.max(700, back + corner + 40);
      c.updateProjectionMatrix();
    }
  }

  /** Fills in the trees, fields and houses near the screen. */
  private stand(w: Camera['window']): void {
    const { camera } = this;
    const view = this.stage?.land ?? this.view!;
    const from = this.drawnFrom;
    if (
      from &&
      Math.abs(wrap(view.grid, camera.x - from.x)) < HEX_W &&
      Math.abs(camera.y - from.y) < ROW_H &&
      Math.abs(camera.zoom / from.zoom - 1) < 0.08
    )
      return;
    this.drawnFrom = { x: camera.x, y: camera.y, zoom: camera.zoom };
    const cities = new Map(
      [...(this.stage ? this.stage.cities.values() : view.cities)].map((c) => [c.at, c]),
    );
    const trenches = new Set(view.units.filter((u) => inTrench(u)).map((u) => u.at));
    const lists = new Map<string, Copy[]>();
    const { width, height } = view.grid;
    const half = Math.ceil(((w.right - w.left) / 2 + MARGIN + HEX_W) / HEX_W);
    const middle = Math.round(camera.x / HEX_W);
    const top = Math.max(0, Math.floor((w.top - MARGIN) / ROW_H) - 1);
    const bottom = Math.min(height - 1, Math.ceil((w.bottom + MARGIN * 1.6) / ROW_H) + 1);
    const columns = Math.min(width, half * 2 + 1);
    const far = camera.zoom < 0.62 || lean;
    for (let row = top; row <= bottom; row++)
      for (let k = 0; k < columns; k++) {
        const i = row * width + ((((middle - half + k) % width) + width) % width);
        let items = this.items.get(i);
        if (!items) {
          const c = cities.get(i);
          items = [
            ...itemsOnTile(view, i, !!c, trenches.has(i)),
            ...(c ? itemsInCity(view, c, this.film?.wonder) : []),
          ];
          this.items.set(i, items);
        }
        items.forEach(({ model, copy }, n) => {
          // From far away every second tree is enough.
          if (far && n % 2 && model.startsWith('nature/')) return;
          const list = lists.get(model);
          if (list) list.push(copy);
          else lists.set(model, [copy]);
        });
      }
    this.standing = lists;
    this.library.fill(lists, (n) => !n.startsWith('units/'));
  }

  /** Puts every figure of every unit in its place for this frame. */
  private muster(w: Camera['window']): void {
    const lists = new Map<string, Copy[]>();
    const view = this.view!;
    // Close to the ground, people as big as houses would only be in the way of a film.
    if (this.camera.zoom >= FLAG_ZOOM && !this.filming) {
      const cities = new Set((this.stage ? [...this.stage.cities.values()] : view.cities).map((c) => c.at));
      const half = (w.right - w.left) / 2 + MARGIN;
      for (const a of this.actors.values()) {
        if (a.clip === 'idle' && cities.has(a.unit.at)) continue;
        if (
          Math.abs(wrap(view.grid, a.x - this.camera.x)) > half ||
          a.y < w.top - MARGIN ||
          a.y > w.bottom + MARGIN
        )
          continue;
        const name = this.modelOf(a);
        const model = name && this.library.get(name)?.model;
        if (!name || !model) continue;
        const { info } = model;
        const posed = this.pose ?? a.clip;
        const clip = model.clips[posed] ?? model.clips.idle;
        const [main, trim] = this.dye(a.unit);
        const list = lists.get(name) ?? [];
        lists.set(name, list);
        const shared = [...this.actors.values()].filter((b) => b.unit.at === a.unit.at).length > 1;
        const count = shared ? Math.min(2, info.count ?? 1) : (info.count ?? 1);
        const [s, c] = [Math.sin(a.turn), Math.cos(a.turn)];
        ranks(count, info.space ?? 1.25).forEach((p, i) => {
          let frame = 0;
          if (clip) {
            const loops = this.pose !== 'die' && (this.pose || posed === 'idle' || posed === 'walk');
            // Nobody moves in perfect step.
            const late = loops ? i * 0.41 : i * 0.09;
            const f = Math.floor((loops ? a.time + late : Math.max(0, a.time - late)) * FPS);
            frame = clip.first + (loops ? f % clip.frames : Math.min(clip.frames, f));
          }
          const size = METRE * (shared ? 0.88 : 1);
          list.push(
            copyOf({
              x: a.x + (p.x * c + p.y * s) * size,
              y: a.y + (p.y * c - p.x * s) * size,
              turn: a.turn + (((i * 13) % 5) - 2) * 0.05,
              scale: size,
              frame,
              fade: a.fade,
              lift:
                (info.lift ?? 0) * (shared ? 0.88 : 1) +
                (isAfloat(a.unit.type) ? Math.sin(this.clock * 1.3 + a.x) * 0.12 : 0),
              main,
              trim,
            }),
          );
        });
      }
    }
    this.library.fill(lists, (n) => n.startsWith('units/'));
  }
  /** Flags have to clear whatever flies. */
  private liftOf(a: Actor): number {
    const name = this.modelOf(a);
    const lift = (name && this.library.peek(name)?.model.info.lift) || 0;
    return lift && lift + 2;
  }
  /** Land units at sea are shown in a boat. */
  private modelOf(a: Actor): string | null {
    const t = this.view!.tiles[a.unit.at];
    const sails = domainOf(a.unit.type) !== 'land';
    if (t && terrainDef(t.t).water && !sails && hasModel('units/embarked')) return 'units/embarked';
    const { owner } = a.unit;
    const { players, turn, turnLimit } = this.view!;
    return unitModel(a.unit.type, players.find((p) => p.seat === owner)?.civ, calendarEra(turn, turnLimit));
  }
  private readonly dyes = new Map<string, Color>();
  private colour(c: string): Color {
    const d = this.dyes.get(c) ?? new Color(c);
    this.dyes.set(c, d);
    return d;
  }
  private dye(unit: ViewUnit): [Color, Color] {
    const [a, b] = unitColours(this.view!, unit);
    return [this.colour(a), this.colour(b)];
  }

  // ---- Flags, names and numbers ----

  private paintSigns(w: Camera['window']): void {
    const { pen, camera } = this;
    const view = this.view!;
    const sharp = this.signs.width / camera.width;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, this.signs.width, this.signs.height);
    pen.setTransform(sharp, 0, 0, sharp, 0, 0);
    const spot = (x: number, y: number, rise: number) =>
      camera.toScreen(x, y, Math.max(0, this.land.heightAt(x, y)) + rise);
    const onScreen = (p: Point) =>
      p.x > -60 && p.x < camera.width + 60 && p.y > -40 && p.y < camera.height + 40;
    const stamp = (c: Picture, x: number, y: number, scale = 1) => {
      const size = this.icons.sizeOf(c) * scale;
      pen.drawImage(c, x - size / 2, y - size / 2, size, size);
    };
    if (this.filming) {
      this.effects.draw(pen, spot, POINTS);
      this.paintVeil();
      return;
    }
    const cities = this.stage ? [...this.stage.cities.values()] : view.cities;
    const cityTiles = new Set(cities.map((c) => c.at));
    const near = Math.max(0.55, Math.min(1.1, 0.55 + camera.zoom * 0.45));

    // A tick beside a resource belongs to its sign.
    const ticks = new Set((this.lens?.labels ?? []).filter((l) => l.text === '✓').map((l) => l.at));
    if (!this.playing) {
      const { width, height } = view.grid;
      const top = Math.max(0, Math.floor(w.top / ROW_H));
      const bottom = Math.min(height - 1, Math.ceil(w.bottom / ROW_H));
      for (let i = top * width; i < (bottom + 1) * width; i++) {
        const t = view.tiles[i];
        if (!t || cityTiles.has(i)) continue;
        const p = tilePoint(view.grid, i);
        // Whatever has no model yet gets a sign, so that nothing on the map goes unseen.
        const plain = signFor(t);
        if (plain) {
          const s = spot(p.x, p.y, 1);
          if (onScreen(s)) stamp(this.icons.sign(plain), s.x, s.y, near * 1.15);
        }
        if (!t.r) continue;
        const s = spot(p.x - 5.4, p.y + 5.2, 1);
        if (!onScreen(s)) continue;
        pen.globalAlpha = t.v ? 1 : 0.6;
        stamp(this.icons.resource(t.r), s.x, s.y, near * 0.88);
        // Hangs on the sign's corner, clear of its picture.
        if (ticks.has(i)) {
          pen.globalAlpha = 1;
          this.paintLabel('✓', s.x + 13 * near, s.y + 12 * near, near * 0.75);
        }
      }
      pen.globalAlpha = 1;
      this.paintPlaceNames(cities, near);
      for (const l of this.lens?.lines ?? [])
        this.paintRoute({
          points: [tilePoint(view.grid, l.from), tilePoint(view.grid, l.to)],
          chosen: l.running,
          attack: false,
        });
      for (const r of this.routes) this.paintRoute(r);
      this.paintWarnings(near, spot, onScreen);
    }

    for (const m of this.missiles) {
      const s = spot(m.x, m.y, m.height);
      const k = s.scale;
      pen.lineCap = 'round';
      pen.beginPath();
      pen.moveTo(m.tail.x, m.tail.y);
      pen.lineTo(s.x, s.y);
      pen.lineWidth = (m.kind === 'arrow' ? 1.6 : m.kind === 'ball' ? 4.5 : 3.4) * k;
      pen.strokeStyle =
        m.kind === 'arrow'
          ? '#3a2a1a'
          : m.kind === 'ball'
            ? 'rgba(60,56,52,0.55)'
            : m.kind === 'rocket' || m.kind === 'volley'
              ? '#ffb04a'
              : '#8df3ff';
      pen.stroke();
      if (m.kind === 'arrow') continue;
      pen.beginPath();
      pen.arc(s.x, s.y, 3 * k, 0, 7);
      pen.fillStyle = m.kind === 'ball' ? '#26242a' : '#ffffff';
      pen.fill();
    }

    this.fumes.draw(pen, spot, POINTS);
    this.effects.draw(pen, spot, POINTS);

    // Farther signs first, so nearer ones lie on top.
    const flags = [...this.actors.values()].sort((a, b) => a.y - b.y);
    /** Where the rows of units in cities were drawn. */
    const rows: Point[] = [];
    const stacks = Map.groupBy(flags, (a) => a.unit.at);
    for (const a of flags) {
      if (a.fade < 0.3 || a.clip === 'die') continue;
      const inCity = cityTiles.has(a.unit.at) && a.clip === 'idle';
      const stack = stacks.get(a.unit.at)!;
      const n = stack.indexOf(a);
      let s: Point;
      // Several units in a city stand in a row that stays on its own tile, or it would hide their neighbours.
      const fit = Math.max(0.8, Math.min(1, (HEX_W * POINTS * camera.zoom) / (stack.length * 32 * near)));
      if (inCity) {
        const p = tilePoint(view.grid, a.unit.at);
        s = spot(p.x, p.y + 5.5, 0);
        s = { x: s.x + (n - (stack.length - 1) / 2) * 32 * near * fit, y: s.y + 6 };
        rows.push(s);
      } else {
        s = camera.zoom >= FLAG_ZOOM ? spot(a.x, a.y, 9.2 + this.liftOf(a)) : spot(a.x, a.y, 1);
        // Just below a city it makes way for the units in it, as far as its own feet.
        const { x, y } = s;
        const over = rows.filter((c) => Math.abs(c.x - x) < 31 * near && Math.abs(c.y - y) < 31 * near);
        const foot = Math.max(y, spot(a.x, a.y, 1).y);
        if (over.length && a.clip === 'idle')
          s = { ...s, y: Math.min(foot, Math.max(...over.map((c) => c.y)) + 31 * near) };
      }
      if (!onScreen(s)) continue;
      const [main, trim] = unitColours(view, a.unit);
      stamp(this.icons.flag(a.unit.type, main, trim), s.x, s.y, near * (inCity ? 0.8 * fit : 0.94));
      if (a.unit.hp < 100) this.paintBar(s.x, s.y + 23 * near, a.unit.hp / 100, 32 * near);
      const mine = a.unit.owner === view.seat && !this.playing;
      if (
        mine &&
        !a.unit.order &&
        !a.unit.auto &&
        a.unit.left === undefined &&
        !view.you.confirmed &&
        !followsGeneral(view, a.unit)
      ) {
        pen.beginPath();
        pen.arc(s.x + 15 * near, s.y - 15 * near, 5.5, 0, 7);
        pen.fillStyle = GOLD;
        pen.fill();
        pen.lineWidth = 1.8;
        pen.strokeStyle = INK;
        pen.stroke();
      }
    }
    for (const c of [...cities].sort((a, b) => a.at - b.at)) {
      if (c.id === this.lens?.unnamed && !this.playing) continue;
      const p = tilePoint(view.grid, c.at);
      const s = spot(p.x, p.y - 2, 11);
      if (onScreen(s)) this.paintCityName(c, s.x, s.y, Math.max(0.78, Math.min(1.08, near)));
    }
    if (!this.playing) {
      for (const l of this.lens?.labels ?? []) {
        if (ticks.has(l.at) && !cityTiles.has(l.at)) continue;
        const p = tilePoint(view.grid, l.at);
        // Clear of the name of a city, and of the resource and the mark on either side.
        const s = spot(p.x, p.y + (cityTiles.has(l.at) ? 12 : 1), 1);
        if (onScreen(s)) this.paintLabel(l.text, s.x, s.y, near);
      }
      for (const m of this.pins) {
        const p = tilePoint(view.grid, m.at);
        const s = spot(p.x + 4.8, p.y + 4.4, 1);
        if (onScreen(s)) this.paintPin(m, s.x, s.y, near);
      }
    }
    for (const k of this.sparks) {
      const s = spot(k.x, k.y, k.rise);
      if (!k.text || k.alpha <= 0) continue;
      pen.globalAlpha = Math.max(0, k.alpha);
      const blow = k.text.startsWith('−');
      pen.font = `800 ${blow ? 22 : 17}px ${FONT}`;
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.lineJoin = 'round';
      pen.lineWidth = 5;
      pen.strokeStyle = blow ? '#5c120a' : INK;
      pen.strokeText(k.text, s.x, s.y);
      pen.fillStyle = blow ? '#ffd9cf' : GOLD;
      pen.fillText(k.text, s.x, s.y);
      pen.globalAlpha = 1;
    }
    this.paintVeil();
  }
  private paintVeil(): void {
    if (!this.veil) return;
    this.pen.fillStyle = `rgba(23,16,18,${ease(this.veil)})`;
    this.pen.fillRect(0, 0, this.camera.width, this.camera.height);
  }

  /** A short sign of the map view that is on. */
  private paintLabel(text: string, x: number, y: number, k: number): void {
    const { pen } = this;
    pen.save();
    pen.font = `800 ${Math.round(14 * k)}px ${FONT}`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    const high = 21 * k;
    const wide = Math.max(high, pen.measureText(text).width + 11 * k);
    pen.beginPath();
    pen.roundRect(x - wide / 2, y - high / 2, wide, high, high / 2);
    pen.fillStyle = INK;
    pen.fill();
    pen.fillStyle = GOLD;
    pen.fillText(text, x, y + 0.8);
    pen.restore();
  }

  /** A mark someone put on the map. Its point stands on the ground, and an ally's has a rim in their colour. */
  private paintPin(m: ViewPin, x: number, y: number, k: number): void {
    const { pen } = this;
    const view = this.view!;
    const mine = m.by === view.seat;
    const { icon, colour } = PIN_LOOKS[m.kind];
    pen.save();
    pen.translate(x, y);
    pen.scale(k, k);
    pen.lineJoin = pen.lineCap = 'round';
    pen.beginPath();
    pen.moveTo(0, 0);
    pen.lineTo(-9, -13);
    pen.arc(0, -22, 13, Math.PI * 0.78, Math.PI * 0.22);
    pen.closePath();
    pen.lineWidth = 7;
    pen.strokeStyle = INK;
    pen.stroke();
    pen.lineWidth = 4;
    pen.strokeStyle = mine ? '#f3ead7' : coloursOf(view, m.by)[0];
    pen.stroke();
    pen.fillStyle = colour;
    pen.fill();
    pen.save();
    pen.translate(-8.5, -30.5);
    pen.scale(17 / 24, 17 / 24);
    pen.lineWidth = 2.6;
    pen.strokeStyle = INK;
    pen.stroke(shapeOf(icon));
    pen.restore();
    // From far away only the marks themselves show, or the notes would cover the map.
    if (m.note && this.camera.zoom >= FLAG_ZOOM) {
      const note = shorten(m.note);
      pen.font = `600 12.5px ${FONT}`;
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      const wide = pen.measureText(note).width + 14;
      pen.beginPath();
      pen.roundRect(-wide / 2, 3, wide, 20, 6);
      pen.fillStyle = 'rgba(29,21,24,0.88)';
      pen.fill();
      pen.fillStyle = '#f3ead7';
      pen.fillText(note, 0, 13.6);
    }
    pen.restore();
  }

  /** Signs over land where a disaster is expected, with the turns left if there is more than this one. */
  private paintWarnings(
    near: number,
    spot: (x: number, y: number, rise: number) => Point,
    onScreen: (p: Point) => boolean,
  ): void {
    const { pen } = this;
    const view = this.view!;
    for (const d of view.disasters ?? []) {
      const p = tilePoint(view.grid, d.tiles[0]!);
      const s = spot(p.x, p.y - 2, 5);
      if (!onScreen(s)) continue;
      const icon = this.icons.disaster(d.kind);
      const size = this.icons.sizeOf(icon) * near * 1.2;
      pen.drawImage(icon, s.x - size / 2, s.y - size / 2, size, size);
      const turns = d.strikes - view.turn + 1;
      if (turns < 2) continue;
      pen.font = `800 14px ${FONT}`;
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.lineJoin = 'round';
      pen.lineWidth = 4;
      pen.strokeStyle = INK;
      pen.strokeText(`${turns} turns`, s.x, s.y + size * 0.62);
      pen.fillStyle = GOLD;
      pen.fillText(`${turns} turns`, s.x, s.y + size * 0.62);
    }
  }

  /** Names of rivers, ranges, deserts and wonders. One that would cover a city's name or another is left out. */
  private paintPlaceNames(cities: readonly { at: number; name: string }[], near: number): void {
    const { pen, camera } = this;
    const { grid } = this.view!;
    if (camera.zoom < PLACE_ZOOM) return;
    const taken: { x: number; y: number; w: number }[] = [];
    const lift = (x: number, y: number, rise: number) =>
      camera.toScreen(x, y, Math.max(0, this.land.heightAt(x, y)) + rise);
    for (const c of cities) {
      const p = tilePoint(grid, c.at);
      const s = lift(p.x, p.y - 2, 11);
      taken.push({ x: s.x, y: s.y, w: c.name.length * 4.5 + 24 });
    }
    pen.save();
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.lineJoin = 'round';
    const size = Math.round(14.5 * Math.min(1, near));
    pen.font = `italic 600 ${size}px ${FONT}`;
    for (const l of this.placeNames) {
      const s = lift(l.x, l.y, 2);
      l.long ??= pen.measureText(l.text).width / size;
      const wide = (l.long * size) / 2;
      if (s.x < -wide || s.x > camera.width + wide || s.y < 0 || s.y > camera.height) continue;
      if (taken.some((t) => Math.abs(t.x - s.x) < t.w + wide + 6 && Math.abs(t.y - s.y) < 20)) continue;
      taken.push({ x: s.x, y: s.y, w: wide });
      pen.lineWidth = 3.5;
      pen.strokeStyle = 'rgba(29,21,24,0.72)';
      pen.strokeText(l.text, s.x, s.y);
      pen.fillStyle = PLACE_COLOURS[l.kind];
      pen.fillText(l.text, s.x, s.y);
    }
    pen.restore();
  }

  private paintRoute(r: { points: Point[]; chosen: boolean; attack: boolean }): void {
    const { pen, camera } = this;
    const path: Point[] = [];
    for (let i = 1; i < r.points.length; i++) {
      const [a, b] = [r.points[i - 1]!, r.points[i]!];
      const dx = wrap(this.view!.grid, b.x - a.x);
      for (let k = i === 1 ? 0 : 1; k <= 5; k++) {
        const [x, y] = [a.x + (dx * k) / 5, a.y + ((b.y - a.y) * k) / 5];
        path.push(camera.toScreen(x, y, Math.max(0, this.land.heightAt(x, y)) + 0.7));
      }
    }
    const last = path.at(-1);
    if (!last || path.every((p) => p.x < -80 || p.x > camera.width + 80)) return;
    const trace = () => {
      pen.beginPath();
      for (const p of path) pen.lineTo(p.x, p.y);
    };
    pen.lineCap = pen.lineJoin = 'round';
    pen.strokeStyle = INK;
    pen.globalAlpha = r.chosen ? 0.6 : 0.4;
    pen.lineWidth = r.chosen ? 7 : 5;
    trace();
    pen.stroke();
    pen.globalAlpha = r.chosen ? 1 : 0.75;
    pen.strokeStyle = pen.fillStyle = r.attack ? '#ff8a70' : GOLD;
    pen.lineWidth = r.chosen ? 3.6 : 2.2;
    trace();
    pen.stroke();
    pen.beginPath();
    pen.arc(last.x, last.y, r.chosen ? 7 : 5, 0, 7);
    pen.fill();
    pen.lineWidth = 2;
    pen.strokeStyle = INK;
    pen.stroke();
    pen.globalAlpha = 1;
  }

  private paintBar(x: number, y: number, share: number, width: number): void {
    const { pen } = this;
    pen.fillStyle = INK;
    pen.beginPath();
    pen.roundRect(x - width / 2 - 1.5, y - 3, width + 3, 6, 3);
    pen.fill();
    pen.fillStyle = share > 0.6 ? '#7ed671' : share > 0.3 ? '#f0b93a' : '#f0644c';
    pen.beginPath();
    pen.roundRect(x - width / 2, y - 1.6, Math.max(3, width * share), 3.2, 1.6);
    pen.fill();
  }

  private paintCityName(
    c: Pick<ViewCity, 'name' | 'size' | 'capital' | 'hp' | 'maxHp' | 'owner' | 'small' | 'sick' | 'closed'>,
    x: number,
    y: number,
    k: number,
  ): void {
    const { pen } = this;
    const [main, trim] = coloursOf(this.view!, c.owner);
    pen.save();
    pen.translate(x, y);
    pen.scale(k, k);
    pen.textAlign = 'left';
    pen.textBaseline = 'middle';
    pen.font = `700 13.5px ${FONT}`;
    const name = `${c.capital ? '★ ' : ''}${c.name}`;
    const long = pen.measureText(name).width;
    const count = `${c.size}`;
    const left = Math.max(22, pen.measureText(count).width + 12);
    /** Room for the sign of what a small town lives from. */
    const sign = c.small ? 17 : 0;
    const w = left + sign + long + 15;
    const pill = (from: number, to: number, high: number, colour: string) => {
      pen.fillStyle = colour;
      pen.beginPath();
      pen.roundRect(from, -high / 2, to - from, high, high / 2);
      pen.fill();
    };
    pill(-w / 2 - 2, w / 2 + 2, 25, INK);
    pill(-w / 2 + left - 12, w / 2, 21, main);
    pill(-w / 2, -w / 2 + left, 21, INK);
    pen.fillStyle = '#f3ead7';
    pen.fillText(count, -w / 2 + (left - pen.measureText(count).width) / 2, 0.8);
    pen.fillStyle = trim;
    pen.fillText(name, -w / 2 + left + sign + 4, 0.8);
    if (c.small) {
      pen.translate(-w / 2 + left + 3, -7);
      pen.scale(14 / 24, 14 / 24);
      pen.strokeStyle = trim;
      pen.lineWidth = 2.6;
      pen.lineJoin = 'round';
      pen.lineCap = 'round';
      pen.stroke(shapeOf(ROLE_ICONS[c.small]));
    }
    pen.restore();
    const signs: [IconName, string][] = [
      ...(c.sick ? ([['sick', '#b23a6b']] as [IconName, string][]) : []),
      ...(c.closed ? ([['gate', '#4d5f70']] as [IconName, string][]) : []),
    ];
    signs.forEach(([icon, colour], i) => {
      pen.save();
      pen.translate(x + (w / 2 + 13 + i * 24) * k, y);
      pen.scale(k, k);
      pen.beginPath();
      pen.arc(0, 0, 11.5, 0, 7);
      pen.fillStyle = colour;
      pen.fill();
      pen.lineWidth = 2;
      pen.strokeStyle = INK;
      pen.stroke();
      pen.translate(-8, -8);
      pen.scale(16 / 24, 16 / 24);
      pen.lineWidth = 2.4;
      pen.lineJoin = pen.lineCap = 'round';
      pen.strokeStyle = '#fff6e4';
      pen.stroke(shapeOf(icon));
      pen.restore();
    });
    if (c.hp < c.maxHp) this.paintBar(x, y + 17 * k, c.hp / c.maxHp, 44 * k);
  }
}

/** As much of a note as fits on the map. Its card shows the rest. */
const shorten = (note: string): string => {
  const letters = [...note];
  return letters.length > 18 ? `${letters.slice(0, 17).join('').trimEnd()}…` : note;
};
const shapes = new Map<IconName, Path2D>();
function shapeOf(icon: IconName): Path2D {
  const made = shapes.get(icon) ?? new Path2D(outlineOf(icon));
  shapes.set(icon, made);
  return made;
}
/** The part of a film that needs sharp shadows. */
const closeTo = ({ x, y }: Camera) => ({ left: x - 34, right: x + 34, top: y - 34, bottom: y + 34 });

/** A soft sky for metal and water to reflect. */
function skyLight(renderer: WebGLRenderer) {
  const sky = new Scene();
  const dome = new Mesh(
    new SphereGeometry(50, 24, 16),
    new ShaderMaterial({
      side: BackSide,
      vertexShader:
        'varying vec3 vUp; void main() { vUp = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vUp;
        void main() {
          float h = normalize(vUp).y;
          vec3 c = h > 0.0 ? mix(vec3(0.95, 0.90, 0.80), vec3(0.25, 0.45, 0.80), pow(h, 0.55)) : vec3(0.24, 0.23, 0.18);
          float sun = max(dot(normalize(vUp), normalize(vec3(${NOON.toArray().join(',')}))), 0.0);
          gl_FragColor = vec4(c + vec3(1.0, 0.85, 0.6) * pow(sun, 60.0) * 6.0, 1.0);
        }`,
    }),
  );
  sky.add(dome);
  const maker = new PMREMGenerator(renderer);
  const { texture } = maker.fromScene(sky, 0.03);
  maker.dispose();
  dome.geometry.dispose();
  dome.material.dispose();
  return texture;
}
