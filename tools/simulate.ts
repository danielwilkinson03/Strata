/** Plays bot-only matches and prints how they went. Usage: npm run simulate -- [speed] [matches] [map] [size] [difficulty] [match rules] */
import {
  createMatch,
  DEFAULT_DIFFICULTY,
  type Difficulty,
  eraOf,
  nextStep,
  runStep,
  SPEEDS,
  type SpeedId,
  scoreOf,
  seededRng,
  serialize,
  viewFor,
  type World,
} from '@strata/engine';
import { readRules } from './rules.ts';

const list = (m: Map<string, number>): string =>
  [...m]
    .sort((a, b) => b[1] - a[1])
    .map(([k, n]) => `${k} ${n}`)
    .join(', ');
const speeds = process.argv[2] ? [process.argv[2] as SpeedId] : (Object.keys(SPEEDS) as SpeedId[]);
const world = {
  type: process.argv[4] ?? 'continents',
  size: process.argv[5] ?? 'standard',
} as World;
const bots = (process.argv[6] ?? DEFAULT_DIFFICULTY) as Difficulty;
const rules = readRules(process.argv[7]);
const matches = Number(process.argv[3] ?? 1);
for (const speed of speeds)
  for (let n = 1; n <= matches; n++) {
    const rng = seededRng(n * 7919);
    const s = createMatch({ speed, seats: [], world, bots, rules }, rng);
    const started = performance.now();
    const eras: string[] = [];
    const spread: string[] = [];
    let slowest = 0;
    let wars = 0;
    let captures = 0;
    const made = new Map<string, number>();
    const news = new Map<string, number>();
    const race: string[] = [];
    const elected: (number | string)[] = [];
    const moods: Record<string, number> = {};
    for (let step = nextStep(s); step; step = nextStep(s)) {
      const t = performance.now();
      const before = Object.keys(s.wars).length;
      const at = s.turn;
      runStep(s, step, rng);
      slowest = Math.max(slowest, performance.now() - t);
      if (step.do === 'resolve') {
        wars += Math.max(0, Object.keys(s.wars).length - before);
        for (const e of s.players.flatMap((p) => p.events).filter((e) => e.turn === at)) {
          if (e.type === 'built' && e.item.startsWith('unit:'))
            made.set(e.item.slice(5), (made.get(e.item.slice(5)) ?? 0) + 1);
          const kind =
            e.type === 'pact' ? `pact-${e.pact}` : e.type === 'spy-done' ? `spy-done-${e.mission}` : e.type;
          news.set(kind, (news.get(kind) ?? 0) + 1);
          if (e.type === 'council' && !e.again) elected.push(e.leader ?? '-');
          if (e.type === 'project' && e.seat !== null && e.city) race.push(`${e.project} ${e.seat} on ${at}`);
        }
        for (const p of s.players)
          for (const c of at % 10 ? [] : viewFor(s, p.seat).cities)
            if (c.own) moods[c.own.happiness.mood] = (moods[c.own.happiness.mood] ?? 0) + 1;
        captures += s.players
          .flatMap((p) => p.events)
          .filter((e) => e.type === 'took-city' && e.turn === at).length;
        if (at % Math.round(s.turnLimit / 10) === 0) {
          eras.push(s.players.map((p) => eraOf(p.techs)).join(''));
          spread.push(
            s.players.map((p) => Object.values(s.cities).filter((c) => c.owner === p.seat).length).join('/'),
          );
        }
      }
    }
    const allies = s.towns.map((t) => t.ally ?? '-').join('');
    const cities = s.players.map((p) => Object.values(s.cities).filter((c) => c.owner === p.seat));
    console.log(
      `${speed} #${n}: ${s.turn} turns, ${s.ending?.reason} by ${s.ending?.winner}, scores ${s.players.map((p) => scoreOf(s, p)).join(' ')}`,
      `\n  cities ${cities.map((c) => c.length).join(' ')}, people ${cities.map((c) => c.reduce((a, x) => a + x.size, 0)).join(' ')}, units ${Object.keys(s.units).length}, techs ${s.players.map((p) => p.techs.length).join(' ')}`,
      `\n  eras every tenth of the match ${eras.join(' ')}, wars ${wars}, captures ${captures}`,
      `\n  cities every tenth of the match ${spread.join(' ')}`,
      `\n  units made: ${list(made)}`,
      `\n  news: ${list(news)}`,
      `\n  wonders ${s.players.map((p) => Object.values(s.wonders).filter((w) => w.seat === p.seat).length).join(' ')}, buildings per city ${cities.map((c) => Math.round(c.reduce((a, x) => a + x.buildings.length, 0) / (c.length || 1))).join(' ')}, routes ${cities.map((c) => c.filter((x) => x.route).length).join(' ')}, gold ${s.players.map((p) => Math.round(p.gold)).join(' ')}, moods ${JSON.stringify(moods)}`,
      `\n  governments ${s.players.map((p) => p.society.government).join(' ')}, policies ${s.players.map((p) => p.society.policies.length).join(' ')}, beliefs ${s.players.map((p) => p.society.beliefs.length).join(' ')}, great people ${s.players.map((p) => p.society.met).join(' ')}, treasures ${s.players.map((p) => Object.values(s.treasures).filter((t) => t.owner === p.seat).length).join(' ')}`,
      `\n  space: ${race.join(', ') || 'nothing'}; elected ${elected.filter((_, i) => i % 5 === 0).join(' ') || 'nobody'}`,
      `\n  treaties now ${s.pacts.map((p) => `${p.kind} ${p.pair.join('-')}`).join(', ') || 'none'}`,
      `\n  renown as a share of what it takes ${s.players.map((p) => s.players.map((o) => (o === p ? '-' : (p.society.renown[o.seat]! / Math.max(1, o.society.total)).toFixed(1))).join('/')).join(' ')}`,
      `\n  towns' allies ${allies || 'none'}, camps ${s.camps.length}, wonders found ${s.players.map((p) => p.wonders.length).join(' ')}`,
      `\n  ${Math.round(performance.now() - started)} ms, slowest step ${slowest.toFixed(1)} ms, save ${Math.round(serialize(s).length / 1024)} KB`,
    );
  }
