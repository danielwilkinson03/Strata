/** Plays bot-only matches and prints how they went. Usage: npm run simulate -- [speed] [matches] [map] [size] */
import {
  createMatch,
  eraOf,
  nextStep,
  runStep,
  SPEEDS,
  type SpeedId,
  scoreOf,
  seededRng,
  serialize,
  type World,
} from '@strata/engine';

const speeds = process.argv[2] ? [process.argv[2] as SpeedId] : (Object.keys(SPEEDS) as SpeedId[]);
const world = {
  type: process.argv[4] ?? 'continents',
  size: process.argv[5] ?? 'standard',
} as World;
const matches = Number(process.argv[3] ?? 1);
for (const speed of speeds)
  for (let n = 1; n <= matches; n++) {
    const rng = seededRng(n * 7919);
    const s = createMatch({ speed, seats: [], world }, rng);
    const started = performance.now();
    const eras: string[] = [];
    let slowest = 0;
    let wars = 0;
    let captures = 0;
    for (let step = nextStep(s); step; step = nextStep(s)) {
      const t = performance.now();
      const before = Object.keys(s.wars).length;
      const at = s.turn;
      runStep(s, step, rng);
      slowest = Math.max(slowest, performance.now() - t);
      if (step.do === 'resolve') {
        wars += Math.max(0, Object.keys(s.wars).length - before);
        captures += s.players
          .flatMap((p) => p.events)
          .filter((e) => e.type === 'took-city' && e.turn === at).length;
        if (at % Math.round(s.turnLimit / 10) === 0) eras.push(s.players.map((p) => eraOf(p.techs)).join(''));
      }
    }
    const allies = s.towns.map((t) => t.ally ?? '-').join('');
    const cities = s.players.map((p) => Object.values(s.cities).filter((c) => c.owner === p.seat));
    console.log(
      `${speed} #${n}: ${s.turn} turns, ${s.ending?.reason}, scores ${s.players.map((p) => scoreOf(s, p)).join(' ')}`,
      `\n  cities ${cities.map((c) => c.length).join(' ')}, people ${cities.map((c) => c.reduce((a, x) => a + x.size, 0)).join(' ')}, units ${Object.keys(s.units).length}, techs ${s.players.map((p) => p.techs.length).join(' ')}`,
      `\n  eras every tenth of the match ${eras.join(' ')}, wars ${wars}, captures ${captures}`,
      `\n  towns' allies ${allies || 'none'}, camps ${s.camps.length}, wonders found ${s.players.map((p) => p.wonders.length).join(' ')}`,
      `\n  ${Math.round(performance.now() - started)} ms, slowest step ${slowest.toFixed(1)} ms, save ${Math.round(serialize(s).length / 1024)} KB`,
    );
  }
