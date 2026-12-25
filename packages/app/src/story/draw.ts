/** Draws the film, on screen and in the pictures that can be saved. Everything here is flat, like an old atlas. */
import {
  CIVS,
  type Grid,
  isSeat,
  type Moment,
  neighbourIn,
  ownerLook,
  StoryWorld,
  type TerrainId,
  terrainIn,
  yearOf,
} from '@strata/engine';
import { yearText } from '../text.ts';
import { type Beat, type Board, beatAt, type Finished, scoresAt, turnAt } from './board.ts';
import {
  flight,
  heightOf,
  homesOn,
  type Look,
  lookAt,
  nearer,
  type Spot,
  spotOf,
  wholeWorld,
} from './camera.ts';
import { beatText, endingText, matchText } from './words.ts';

const LAND: Record<TerrainId, string> = {
  ocean: '#16324a',
  coast: '#235272',
  grassland: '#7f9a56',
  plains: '#a8a062',
  desert: '#d3b985',
  tundra: '#94937f',
  snow: '#dde4e6',
  mountain: '#76706c',
};
const HILL = 'rgb(60 45 20 / 0.16)';
const INK = '#241b1e';
const TEXT = '#fbf0de';
const SOFT = '#d6c4b6';
const GOLD = '#f0b24a';
/** The layers of the ground that mark everything of the game, as in styles.css. */
const LAYERS = ['#6d9440', '#d99a35', '#b4472a', '#5e3b33'];
const TITLE = '"Rokkitt Variable", Rockwell, serif';
const SANS = '"Libre Franklin Variable", system-ui, Roboto, sans-serif';

const RADIUS = 1 / Math.sqrt(3);
/** Corners of a tile, in tiles from its middle. Side `d` lies between corner d and corner d + 1. */
const CORNERS = Array.from({ length: 7 }, (_, k): Spot => {
  const a = ((30 - 60 * k) * Math.PI) / 180;
  return { x: Math.cos(a) * RADIUS, y: Math.sin(a) * RADIUS };
});

/** A canvas that holds the world once around. Its edges meet, because tiles across the cut are drawn on both sides. */
class Layer {
  readonly canvas = document.createElement('canvas');
  readonly ctx: CanvasRenderingContext2D;
  constructor(
    readonly grid: Grid,
    readonly scale: number,
  ) {
    this.canvas.width = Math.round(grid.width * scale);
    this.canvas.height = Math.round(heightOf(grid) * scale);
    this.ctx = this.canvas.getContext('2d')!;
  }
  /** The middle of a tile, in pixels, and once more where it sticks out on the other side. */
  places(at: number): Spot[] {
    const { x, y } = spotOf(this.grid, at);
    const here = { x: x * this.scale, y: y * this.scale };
    return x + 0.5 > this.grid.width ? [here, { ...here, x: here.x - this.canvas.width }] : [here];
  }
  tile(path: Path2D, at: number, size = 1.02): void {
    for (const { x, y } of this.places(at)) {
      for (let k = 0; k < 6; k++) {
        const c = CORNERS[k]!;
        const [cx, cy] = [x + c.x * this.scale * size, y + c.y * this.scale * size];
        if (k) path.lineTo(cx, cy);
        else path.moveTo(cx, cy);
      }
      path.closePath();
    }
  }
}

/** How strongly a tile is tinted by its owner. The sea stays sea. */
const TINT = 0.66;

export class Painter {
  readonly rest: Look;
  readonly aspect: number;
  private readonly world = { frames: 0, now: new StoryWorld() };
  private readonly ground: Layer;
  private readonly owned: Layer;
  /** Frames of the story already painted on `owned`. */
  private painted = -1;
  private readonly keys: ReturnType<typeof flight>;

  constructor(
    readonly film: Finished,
    readonly board: Board,
    /** Without movement, the whole world stays in view all the time. */
    private readonly still = false,
  ) {
    const { grid, story } = film;
    const scale = Math.min(26, 2400 / grid.width);
    this.ground = new Layer(grid, scale);
    this.owned = new Layer(grid, scale);
    this.rest = wholeWorld(grid, story);
    this.aspect = grid.width / heightOf(grid);
    this.keys = flight(grid, story, board);
    this.paintGround();
  }

  private paintGround(): void {
    const { film, ground } = this;
    const paths = new Map<string, Path2D>();
    const into = (fill: string) => {
      const path = paths.get(fill) ?? new Path2D();
      paths.set(fill, path);
      return path;
    };
    const { width, height } = film.grid;
    for (let at = 0; at < width * height; at++) ground.tile(into(LAND[terrainIn(film.story, at).t]), at);
    for (let at = 0; at < width * height; at++) {
      const { t, h } = terrainIn(film.story, at);
      if (h) ground.tile(into(HILL), at, 0.7);
      if (t === 'mountain')
        for (const { x, y } of ground.places(at)) {
          const s = ground.scale;
          const peak = into('#a9a39d');
          peak.moveTo(x, y - 0.4 * s);
          peak.lineTo(x + 0.38 * s, y + 0.28 * s);
          peak.lineTo(x - 0.38 * s, y + 0.28 * s);
          peak.closePath();
          const cap = into('#eef0f0');
          cap.moveTo(x, y - 0.4 * s);
          cap.lineTo(x + 0.14 * s, y - 0.15 * s);
          cap.lineTo(x - 0.14 * s, y - 0.15 * s);
          cap.closePath();
        }
    }
    for (const [fill, path] of paths) {
      ground.ctx.fillStyle = fill;
      ground.ctx.fill(path);
    }
  }

  private colours(owner: number): readonly [string, string] {
    const { players } = this.film;
    // Independent towns are drawn alike, so that the eye follows the players.
    return isSeat(owner)
      ? CIVS[players[owner]!.civ].colours
      : ownerLook({ players, towns: [] }, owner).colours;
  }

  /** Brings the world to a turn. Going back starts again from the first turn, which takes no time worth hiding. */
  private goTo(turn: number): StoryWorld {
    const { frames } = this.film.story;
    if (this.world.frames && frames[this.world.frames - 1]!.t > turn) {
      this.world.frames = 0;
      this.world.now = new StoryWorld();
    }
    while (this.world.frames < frames.length && frames[this.world.frames]!.t <= turn)
      this.world.now.apply(frames[this.world.frames++]!);
    if (this.painted !== this.world.frames) this.paintOwned();
    return this.world.now;
  }

  private paintOwned(): void {
    const { owned, film } = this;
    const { land } = this.world.now;
    this.painted = this.world.frames;
    const { ctx, scale, canvas } = owned;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const owners = new Map<number, { fill: Path2D; edge: Path2D }>();
    for (const [at, owner] of land) {
      let path = owners.get(owner);
      if (!path) {
        path = { fill: new Path2D(), edge: new Path2D() };
        owners.set(owner, path);
      }
      owned.tile(path.fill, at, 1);
      for (let d = 0; d < 6; d++) {
        const next = neighbourIn(film.grid, at, d);
        if (next !== undefined && land.get(next) === owner) continue;
        // A little inside, so that both sides of a border between two countries can be seen.
        const [a, b] = [CORNERS[d]!, CORNERS[d + 1]!];
        for (const { x, y } of owned.places(at)) {
          path.edge.moveTo(x + a.x * scale * 0.9, y + a.y * scale * 0.9);
          path.edge.lineTo(x + b.x * scale * 0.9, y + b.y * scale * 0.9);
        }
      }
    }
    ctx.lineWidth = scale * 0.2;
    ctx.lineCap = 'round';
    for (const [owner, { fill, edge }] of owners) {
      const [main] = this.colours(owner);
      ctx.globalAlpha = TINT;
      ctx.fillStyle = main;
      ctx.fill(fill);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = main;
      ctx.stroke(edge);
    }
  }

  /** Draws the map as it is at a time in the film, into a box of the canvas. `unit` is one point of text. */
  map(ctx: CanvasRenderingContext2D, box: Box, ms: number, unit: number): void {
    const { film, board, ground, owned } = this;
    const turn = turnAt(board, ms);
    const world = this.goTo(Math.floor(turn));
    const look = this.still ? this.rest : lookAt(this.keys, ms);
    const { grid } = film;
    const scale = (box.w / grid.width) * look.zoom;
    const tall = box.h / scale;
    const high = heightOf(grid);
    // Never past a pole, unless the box is taller than the world.
    const top = tall >= high ? (high - tall) / 2 : Math.min(high - tall, Math.max(0, look.y - tall / 2));
    const left = look.x - grid.width / look.zoom / 2;
    const at = ({ x, y }: Spot): Spot => ({
      x: box.x + (nearer(grid, x, look.x) - left) * scale,
      y: box.y + (y - top) * scale,
    });

    ctx.save();
    ctx.beginPath();
    ctx.rect(box.x, box.y, box.w, box.h);
    ctx.clip();
    ctx.fillStyle = LAND.ocean;
    ctx.fillRect(box.x, box.y, box.w, box.h);
    for (let n = Math.floor(left / grid.width); n * grid.width < left + grid.width / look.zoom; n++)
      for (const { canvas } of [ground, owned])
        ctx.drawImage(
          canvas,
          box.x + (n * grid.width - left) * scale,
          box.y - top * scale,
          grid.width * scale,
          high * scale,
        );

    const beat = beatAt(board, ms);
    const capitals = this.capitals(turn);
    const dot = Math.max(scale, unit * 5.5);
    for (const [tile, { owner, size }] of world.cities) {
      const { x, y } = at(spotOf(grid, tile));
      const [main, trim] = this.colours(owner);
      const r = dot * (0.24 + 0.055 * Math.sqrt(size)) * (isSeat(owner) ? 1 : 0.75);
      ctx.beginPath();
      if (capitals.get(owner) === tile) star(ctx, x, y, r * 1.9);
      else ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.lineWidth = Math.max(unit * 1.6, r * 0.35);
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = isSeat(owner) ? main : trim;
      ctx.fill();
      ctx.lineWidth = Math.max(unit * 0.7, r * 0.16);
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }
    if (beat) this.mark(ctx, beat, ms, at, unit, grid.width * scale);
    ctx.restore();
  }

  /** Where each country is ruled from on a turn. */
  private capitals(turn: number): Map<number, number> {
    const all = new Map<number, number>();
    for (const m of this.film.story.moments)
      if (m.turn <= turn && m.what === 'capital' && m.at !== undefined) all.set(m.seat, m.at);
    return all;
  }

  private known: { turn: number; homes: Map<number, number> } | null = null;
  private homes(turn: number): Map<number, number> {
    if (this.known?.turn !== turn) this.known = { turn, homes: homesOn(turn, this.film.story) };
    return this.known.homes;
  }

  /** Points at the moments the film has stopped for. */
  private mark(
    ctx: CanvasRenderingContext2D,
    { from, to, moments }: Beat,
    ms: number,
    at: (spot: Spot) => Spot,
    unit: number,
    /** Once around the globe, in pixels. */
    round: number,
  ): void {
    const { film } = this;
    const since = Math.max(0, ms - from);
    const [first] = moments;
    ctx.globalAlpha = Math.max(0, Math.min(1, since / 250, (to + 700 - ms) / 700));
    const seen = new Set<number>();
    const homes = this.homes(first!.turn);
    const where = (m: Moment, seat = m.seat): Spot | null => {
      const tile = seat === m.seat ? (m.at ?? homes.get(seat)) : homes.get(seat);
      return tile === undefined ? null : at(spotOf(film.grid, tile));
    };
    for (const m of moments.filter((o) => o.what === first!.what)) {
      const spot = where(m);
      if (!spot) continue;
      const other =
        m.what === 'war' ? m.on : m.what === 'peace' ? m.with : m.what === 'coalition' ? m.against : null;
      const end = other === null ? null : where(m, other);
      if (end) {
        // The nearer way may lead off the edge of the picture. Then the line does too, as it does on a globe.
        const far = Math.abs(end.x - spot.x) > round / 2;
        const lines: [Spot, Spot][] = far
          ? [
              [spot, { ...end, x: end.x + Math.sign(spot.x - end.x) * round }],
              [{ ...spot, x: spot.x + Math.sign(end.x - spot.x) * round }, end],
            ]
          : [[spot, end]];
        for (const [width, colour] of [
          [5, INK],
          [2.6, m.what === 'peace' ? '#a8e0a0' : '#ff8069'],
        ] as const) {
          ctx.beginPath();
          for (const [a, b] of lines) {
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
          }
          ctx.lineWidth = unit * width;
          ctx.strokeStyle = colour;
          ctx.stroke();
        }
      }
      for (const s of end ? [spot, end] : [spot]) {
        const key = Math.round(s.x) * 10_000 + Math.round(s.y);
        if (seen.has(key)) continue;
        seen.add(key);
        for (const [width, colour] of [
          [4.5, INK],
          [2.4, GOLD],
        ] as const) {
          ctx.beginPath();
          ctx.arc(s.x, s.y, unit * (12 + (this.still ? 0 : 3 * Math.sin(since / 170))), 0, Math.PI * 2);
          ctx.lineWidth = unit * width;
          ctx.strokeStyle = colour;
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  /** One picture to keep: the map with its caption and the scores, all in one. */
  picture(ms: number): HTMLCanvasElement {
    const { film, board } = this;
    const canvas = document.createElement('canvas');
    canvas.width = PICTURE.w;
    canvas.height = PICTURE.h;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, PICTURE.w, PICTURE.h);
    LAYERS.forEach((colour, i) => {
      ctx.fillStyle = colour;
      ctx.fillRect(0, i * 7, PICTURE.w, 7);
    });
    const turn = Math.floor(turnAt(board, ms));
    const over = ms >= board.end;
    const beat = beatAt(board, ms);
    ctx.textAlign = 'center';
    const middle = PICTURE.w / 2;
    ctx.fillStyle = GOLD;
    ctx.font = `700 64px ${TITLE}`;
    ctx.fillText(over ? 'The end of the story' : yearText(yearOf(turn, film.turnLimit)), middle, 104);
    ctx.fillStyle = SOFT;
    ctx.font = `34px ${SANS}`;
    ctx.fillText(`Turn ${turn} of ${film.turnLimit}. ${matchText(film)}`, middle, 160);

    const box = { x: 0, y: 200, w: PICTURE.w, h: Math.min(580, PICTURE.w / this.aspect) };
    this.map(ctx, box, ms, 2.4);

    ctx.fillStyle = TEXT;
    ctx.font = `700 42px ${TITLE}`;
    let y = box.y + box.h + 68;
    for (const line of wrapped(ctx, over ? endingText(film) : beat ? beatText(beat, film) : '', 960).slice(
      0,
      3,
    )) {
      ctx.fillText(line, middle, y);
      y += 54;
    }

    const scores = scoresAt(film, turn);
    const most = Math.max(1, ...scores.map((s) => s.score ?? 0));
    const row = Math.min(72, (PICTURE.h - 70 - y) / scores.length);
    for (const { seat, score } of scores) {
      const { name, civ } = film.players[seat]!;
      const [main] = CIVS[civ].colours;
      ctx.fillStyle = 'rgb(255 255 255 / 0.07)';
      ctx.fillRect(60, y, 960, row - 12);
      ctx.fillStyle = main;
      ctx.fillRect(60, y + row - 20, Math.max(8, (960 * (score ?? 0)) / most), 8);
      ctx.fillRect(60, y, 14, row - 12);
      // Dark colours would be lost on the dark background.
      ctx.fillStyle = 'rgb(255 255 255 / 0.3)';
      ctx.fillRect(60, y + row - 21, Math.max(8, (960 * (score ?? 0)) / most), 2);
      ctx.fillRect(74, y, 2, row - 12);
      ctx.fillStyle = TEXT;
      ctx.textAlign = 'left';
      ctx.font = `700 32px ${SANS}`;
      const base = y + (row - 12) / 2 + 9;
      ctx.fillText(name, 96, base, 480);
      const after = 96 + Math.min(480, ctx.measureText(name).width) + 16;
      ctx.font = `30px ${SANS}`;
      ctx.fillStyle = SOFT;
      ctx.fillText(CIVS[civ].name, after, base, 880 - after);
      ctx.textAlign = 'right';
      ctx.fillStyle = TEXT;
      ctx.font = `700 32px ${SANS}`;
      ctx.fillText(`${score ?? '–'}`, 1000, base);
      y += row;
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = SOFT;
    ctx.font = `700 28px ${TITLE}`;
    ctx.fillText('Strata', middle, PICTURE.h - 26);
    return canvas;
  }
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** The shape that chats and photo apps show largest on a phone held upright. */
export const PICTURE = { w: 1080, h: 1350 };

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const s = i % 2 ? r * 0.5 : r;
    ctx.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s);
  }
  ctx.closePath();
}

function wrapped(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(' ')) {
    const last = lines.at(-1);
    if (last !== undefined && ctx.measureText(`${last} ${word}`).width <= width)
      lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}
