/**
 * Plays many bot matches at once and shows who wins them, to find a country, start or choice with an edge.
 * Usage: npm run balance -- [speeds] [matches each] [maps] [size] [difficulty] [first match] [match rules]
 * Set BALANCE_LOG=file to add each finished match to that file, and add up such files with
 * `npm run balance -- read file [file ...]`, because one change needs more matches than fit in one run.
 * Speeds and maps are names with commas between them, or `all`, and match rules are words such as `era=3,homes,power`. Example: npm run balance -- blitz,quick 40 all
 */
import { appendFileSync, readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import {
  type CivId,
  createMatch,
  type Difficulty,
  disc,
  distance,
  eraOf,
  type GameState,
  type GovernmentId,
  MAP_TYPES,
  type MapTypeId,
  type MatchRules,
  medalsOf,
  nextStep,
  RULERS,
  type RulerId,
  runStep,
  SPEEDS,
  type SpeedId,
  scoreOf,
  seededRng,
  terrainDef,
  tileYields,
  type World,
} from '@strata/engine';
import { readRules } from './rules.ts';

interface Job {
  speed: SpeedId;
  map: MapTypeId;
  size: string;
  bots: Difficulty;
  rules: MatchRules;
  n: number;
}
interface SeatResult {
  civ: CivId;
  alive: boolean;
  score: number;
  techs: number;
  cities: number;
  /** What the start was like: its land, how near the closest rival was and how much land lies within reach. */
  land: number;
  room: number;
  reach: number;
  /** Turns spent under each government, by era. */
  ruled: Record<string, number>;
  policies: string[];
  rulers: RulerId[];
  gold: number;
  /** Place by score, 1 to 5, halfway through. */
  halfway: number;
  ages: string[];
  /** How it handled each crisis, as "plague well". */
  crises: string[];
}
interface Result extends Job {
  turns: number;
  reason: string;
  winner: number;
  wars: number;
  captures: number;
  /** The share of the match gone when the sea first rose, or null if it never did. */
  sea: number | null;
  medals: string[];
  /** How many districts of each kind stand at the end. */
  districts: Record<string, number>;
  /** Cities that chose another country, and national parks at the end. */
  joined: number;
  parks: number;
  seats: SeatResult[];
}

const place = (scores: readonly number[], seat: number): number =>
  1 + scores.filter((s) => s > scores[seat]!).length;

function startOf(s: GameState, seat: number): Pick<SeatResult, 'land' | 'room' | 'reach'> {
  const home = (x: number) => Object.values(s.units).find((u) => u.owner === x && u.type === 'settler')!.at;
  const at = home(seat);
  const sum = (steps: number) =>
    disc(s.grid, at, steps).reduce((n, i) => {
      const y = tileYields({ ...s.tiles[i]! }, []);
      return n + y.food * 1.3 + y.production * 1.2 + y.gold * 0.5;
    }, 0);
  const dry = disc(s.grid, at, 8).filter((i) => {
    const t = terrainDef(s.tiles[i]!.t);
    return !t.water && !t.impassable;
  });
  const others = s.players.filter((p) => p.seat !== seat).map((p) => distance(s.grid, at, home(p.seat)));
  return { land: sum(3), room: Math.min(...others), reach: dry.length };
}

function play(job: Job): Result {
  const rng = seededRng(job.n * 7919);
  const s = createMatch(
    {
      speed: job.speed,
      seats: [],
      world: { type: job.map, size: job.size } as World,
      bots: job.bots,
      rules: job.rules,
    },
    rng,
  );
  const starts = s.players.map((p) => startOf(s, p.seat));
  const ruled = s.players.map((): Record<string, number> => ({}));
  let half: number[] = [];
  let wars = 0;
  let captures = 0;
  let joined = 0;
  let sea: number | null = null;
  for (let step = nextStep(s); step; step = nextStep(s)) {
    const before = new Set(Object.keys(s.wars));
    const at = s.turn;
    runStep(s, step, rng);
    if (step.do !== 'resolve') continue;
    wars += Object.keys(s.wars).filter((k) => !before.has(k)).length;
    if (sea === null && s.climate?.sea) sea = at / s.turnLimit;
    if (at === Math.round(s.turnLimit / 2)) half = s.players.map((p) => scoreOf(s, p));
    for (const p of s.players) {
      captures += p.events.filter((e) => e.turn === at && e.type === 'took-city').length;
      joined += p.events.filter((e) => e.turn === at && e.type === 'joined-city' && e.to === p.seat).length;
      const key = `${eraOf(p.techs)} ${p.society.government}`;
      if (p.alive) ruled[p.seat]![key] = (ruled[p.seat]![key] ?? 0) + 1;
    }
  }
  const districts: Record<string, number> = {};
  for (const { q } of s.tiles) if (q) districts[q] = (districts[q] ?? 0) + 1;
  return {
    ...job,
    sea,
    medals: medalsOf(s).map((a) => a.medal),
    districts,
    turns: s.turn,
    reason: s.ending!.reason,
    winner: s.ending!.winner,
    wars,
    captures,
    joined,
    parks: new Set(s.tiles.flatMap((t) => (t.pk ? [t.c] : []))).size,
    seats: s.players.map((p) => ({
      civ: p.civ,
      alive: p.alive,
      score: scoreOf(s, p),
      techs: p.techs.length,
      cities: Object.values(s.cities).filter((c) => c.owner === p.seat).length,
      ...starts[p.seat]!,
      ruled: ruled[p.seat]!,
      policies: p.society.active,
      rulers: p.society.reigns.map((r) => r.ruler),
      gold: Math.round(p.gold),
      ages: p.ages.past,
      crises: (s.crises?.past ?? []).flatMap((c) =>
        c.grades[p.seat] ? [`${c.kind} ${c.grades[p.seat]}`] : [],
      ),
      halfway: half.length ? place(half, p.seat) : 3,
    })),
  };
}

// ---- What it all adds up to ----

type Row = { r: Result; s: SeatResult; won: boolean };

/** Wins out of matches played, next to the fifth that chance alone would give. `z` beyond 2.5 is suspicious. */
function table<R extends Row>(title: string, rows: readonly R[], key: (row: R) => string): void {
  const groups = Map.groupBy(rows, key);
  const mean = (list: readonly R[], f: (row: R) => number) =>
    list.reduce((n, row) => n + f(row), 0) / list.length;
  console.log(`\n${title}`);
  for (const [name, list] of [...groups].sort((a, b) => a[0].localeCompare(b[0]))) {
    const share = mean(list, (x) => (x.won ? 1 : 0));
    const z = (share - 0.2) / Math.sqrt(0.16 / list.length);
    // A score only means something next to the others in its match.
    const score = mean(list, (x) => (x.s.score * 5) / x.r.seats.reduce((n, o) => n + o.score, 0));
    console.log(
      `  ${name.padEnd(24)} won ${`${(share * 100).toFixed(0)}%`.padStart(4)} of ${String(list.length).padStart(4)}  z ${z.toFixed(1).padStart(5)}  score ${score.toFixed(2)}`,
    );
  }
}

/** Splits seats into thirds by how they compare with the others in their match. */
const third = (f: (s: SeatResult) => number) => (row: Row) => {
  const all = row.r.seats.map(f);
  const mine = f(row.s);
  // Ties count, because the two closest rivals are always equally close.
  if (mine === Math.max(...all)) return '1 best in the match';
  return mine === Math.min(...all) ? '3 worst in the match' : '2 between';
};

function report(results: readonly Result[]): void {
  const rows = results.flatMap((r) => r.seats.map((s, i) => ({ r, s, won: r.winner === i })));
  for (const speed of new Set(results.map((r) => r.speed))) {
    const list = results.filter((r) => r.speed === speed);
    const ends = Map.groupBy(list, (r) => r.reason);
    const seats = list.flatMap((r) => r.seats);
    const avg = (f: (r: Result) => number) => (list.reduce((n, r) => n + f(r), 0) / list.length).toFixed(1);
    console.log(
      `\n${speed}: ${list.length} matches of ${SPEEDS[speed].turns} turns, wars ${avg((r) => r.wars)}, cities taken ${avg((r) => r.captures)}, joined another country ${avg((r) => r.joined)}, national parks ${avg((r) => r.parks)}`,
      `\n  ends: ${[...ends]
        .map(([k, l]) => {
          const t = l.map((r) => r.turns).sort((a, b) => a - b);
          return `${k} ${l.length} (turn ${t[0]}, usually ${t[t.length >> 1]}, last ${t.at(-1)})`;
        })
        .join('; ')}`,
      `\n  winner's score ${avg((r) => r.seats[r.winner]!.score)}, last ${avg((r) => Math.min(...r.seats.map((s) => s.score)))}; knocked out ${seats.filter((s) => !s.alive).length} of ${seats.length}`,
      `\n  technologies ${avg((r) => r.seats.reduce((n, s) => n + s.techs, 0) / 5)}, gold left ${avg((r) => r.seats.reduce((n, s) => n + s.gold, 0) / 5)}`,
    );
    const seas = list.flatMap((r) => r.sea ?? []).sort((a, b) => a - b);
    const kinds = new Set(list.flatMap((r) => Object.keys(r.districts)));
    const medals = list.map((r) => r.medals.length);
    console.log(
      `  the sea rose in ${seas.length} of ${list.length} matches, usually ${((seas[seas.length >> 1] ?? 0) * 100).toFixed(0)}% of the way in, earliest ${((seas[0] ?? 0) * 100).toFixed(0)}%`,
      `\n  medals ${avg((r) => r.medals.length)} (${Math.min(...medals)} to ${Math.max(...medals)})`,
      `\n  districts ${[...kinds].map((k) => `${k} ${avg((r) => r.districts[k] ?? 0)}`).join(', ')}`,
    );
  }
  const ages = results.flatMap((r) => r.seats.flatMap((s) => s.ages));
  const share = (kind: string) => ((100 * ages.filter((k) => k === kind).length) / ages.length).toFixed(0);
  console.log(
    `\nAges: golden ${share('golden')}%, renewal ${share('renewal')}%, dark ${share('dark')}%, steady ${share('steady')}%`,
  );
  const handled = Map.groupBy(
    results.flatMap((r) => r.seats.flatMap((s) => s.crises)),
    (c) => c,
  );
  console.log(
    `Crises: ${[...handled]
      .sort()
      .map(([what, all]) => `${what} ${all.length}`)
      .join(', ')}`,
  );
  table('Seat', rows, (x) => `seat ${x.r.seats.indexOf(x.s)}`);
  // A country has several rulers in a match, so it counts once for each of them.
  const reigns = rows.flatMap((row) => row.s.rulers.map((id, n) => ({ ...row, id, n })));
  table(
    'Who ruled first',
    reigns.filter((x) => x.n === 0),
    (x) => `${x.s.civ} ${x.id}`,
  );
  table('Manner of a ruler', reigns, (x) => RULERS[x.id].manner);
  table('What a ruler is good at', reigns, (x) => RULERS[x.id].gift);
  table('The same, by quarter', reigns, (x) => `${x.n + 1} ${RULERS[x.id].gift}`);
  table('Country', rows, (x) => x.s.civ);
  table(
    'Land at the start',
    rows,
    third((s) => s.land),
  );
  table(
    'Distance to the nearest rival',
    rows,
    third((s) => s.room),
  );
  table(
    'Dry land within 8 tiles',
    rows,
    third((s) => s.reach),
  );
  table('Place halfway', rows, (x) => `place ${x.s.halfway}`);

  console.log('\nShare of turns under each government, by era');
  for (let era = 0; era <= 8; era++) {
    const turns = new Map<string, number>();
    for (const { s } of rows)
      for (const [k, n] of Object.entries(s.ruled))
        if (k.startsWith(`${era} `)) turns.set(k.slice(2) as GovernmentId, (turns.get(k.slice(2)) ?? 0) + n);
    const all = [...turns.values()].reduce((a, b) => a + b, 0);
    const parts = [...turns]
      .sort((a, b) => b[1] - a[1])
      .map(([k, n]) => `${k} ${Math.round((n / all) * 100)}%`);
    console.log(`  era ${era}: ${parts.join(', ')}`);
  }
  const last = Map.groupBy(rows, (x) => Object.keys(x.s.ruled).at(-1)?.slice(2) ?? '');
  console.log(`\nPolicies in force at the end, of ${rows.length} countries`);
  const active = Map.groupBy(
    rows.flatMap((x) => x.s.policies),
    (p) => p,
  );
  console.log(
    `  ${[...active]
      .sort((a, b) => b[1].length - a[1].length)
      .map(([k, l]) => `${k} ${l.length}`)
      .join(', ')}`,
  );
  console.log(
    `Last government: ${[...last]
      .sort((a, b) => b[1].length - a[1].length)
      .map(([k, l]) => `${k} ${l.length}`)
      .join(', ')}`,
  );
}

if (isMainThread && process.argv[2] === 'read') {
  const lines = process.argv.slice(3).flatMap((f) => readFileSync(f, 'utf8').trim().split('\n'));
  report(lines.map((l) => JSON.parse(l) as Result));
} else if (isMainThread) {
  const [
    speeds = 'all',
    each = '20',
    maps = 'continents',
    size = 'standard',
    bots = 'hard',
    first = '1',
    words,
  ] = process.argv.slice(2);
  const pick = (given: string, all: object) => (given === 'all' ? Object.keys(all) : given.split(','));
  const jobs: Job[] = pick(speeds, SPEEDS).flatMap((speed) =>
    pick(maps, MAP_TYPES).flatMap((map) =>
      Array.from(
        { length: Number(each) },
        (_, i) => ({ speed, map, size, bots, rules: readRules(words), n: Number(first) + i }) as Job,
      ),
    ),
  );
  // The longest first, so no single one is left running at the end.
  jobs.sort((a, b) => SPEEDS[b.speed].turns - SPEEDS[a.speed].turns);
  const results: Result[] = [];
  const total = jobs.length;
  await Promise.all(
    Array.from({ length: Math.min(availableParallelism(), total) }, () => {
      const worker = new Worker(new URL(import.meta.url), { workerData: 'play' });
      return new Promise<void>((done, fail) => {
        const next = () => {
          const job = jobs.shift();
          if (job) worker.postMessage(job);
          else void worker.terminate().then(() => done());
        };
        worker.on('message', (r: Result) => {
          results.push(r);
          if (process.env.BALANCE_LOG) appendFileSync(process.env.BALANCE_LOG, `${JSON.stringify(r)}\n`);
          if (results.length % 20 === 0) console.error(`${results.length} of ${total} played`);
          next();
        });
        worker.on('error', fail);
        next();
      });
    }),
  );
  report(results);
} else if (workerData === 'play') parentPort!.on('message', (job: Job) => parentPort!.postMessage(play(job)));
