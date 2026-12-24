/** Where a bot sends its spies. It knows only what a person would: the cities on its map and what is public. */
import type { MissionId } from '../content/missions.ts';
import { missionOdds, rescueInTime } from '../diplomacy.ts';
import { isSeat } from '../world/owners.ts';
import { dislikes, nearlyWon } from './deals.ts';
import type { Mind } from './mind.ts';

export function runSpies(m: Mind): void {
  const { view, manner, skill } = m;
  const { spies } = view.you;
  const race = view.players[view.seat]!.race;
  const busy = new Set(spies.flatMap((s) => (s.city ? [s.city] : [])));
  let guarding = spies.some((s) => s.mission === 'guard');
  const mine = view.players[view.seat]!.score ?? 1;
  for (const spy of spies) {
    if (spy.held || spy.next || (spy.city && spy.mission !== 'watch')) continue;
    // A careless bot often forgets about its spies.
    if (m.rng() > 0.25 + skill.spending * 0.5) continue;
    const options: { city: string; mission: MissionId; value: number }[] = [];
    const add = (city: string, mission: MissionId, value: number) => {
      if (city === spy.city || !busy.has(city))
        options.push({
          city,
          mission,
          value: m.guess((value * missionOdds(mission, spy.skill, false)) / 100),
        });
    };
    for (const c of view.cities) {
      if (c.own) {
        // One of them keeps watch at home once there is a spacecraft to lose.
        const craft = c.own.making?.startsWith('project:');
        if (!guarding && craft) add(c.id, 'guard', 6 + (race?.projects.length ?? 0) * 2);
        continue;
      }
      if (!isSeat(c.owner)) {
        const town = view.towns.find((t) => t.owner === c.owner);
        if (town && !town.atWar && town.ally !== view.seat)
          add(c.id, 'sway', (town.allyAt - town.standing < 45 ? 6 : 2.5) * manner.trade);
        continue;
      }
      const p = view.players[c.owner]!;
      if (!p.alive || !p.met || p.pacts?.some((x) => x.kind === 'alliance')) continue;
      if (p.vows?.some((v) => v.mine && v.what === 'no-spies')) continue;
      // Robbing a friend is a poor way to keep one.
      const friend = p.pacts?.some((x) => x.kind === 'research' || x.kind === 'borders') ? 0.5 : 1;
      const ahead = (p.score ?? mine) / Math.max(1, mine);
      if (view.you.choices.length) add(c.id, 'plans', 6 * friend * Math.min(1.6, ahead));
      // A trained spy is worth more than the new one who would come in time.
      const held = spies.find((s) => s.held?.city === c.id && rescueInTime(s, view.turn, view.speed));
      if (held) add(c.id, 'rescue', 10 + held.skill * 3);
      // Without a report, the capital of a country far enough to have museums is the best guess.
      if (c.spied ? c.spied.treasures.length : c.capital && view.you.era >= 5)
        add(c.id, 'heist', (c.spied ? 12 : 6) * friend);
      // A second report would not add to the first.
      const foe = p.atWar || nearlyWon(m, p) || dislikes(m, p);
      if (foe && !p.deeds?.some((d) => d.what === 'rumour')) add(c.id, 'rumour', 10);
      add(c.id, 'gold', 4.5 * friend * manner.trade);
      const making = c.spied?.making;
      const craft = making?.startsWith('project:') || making?.startsWith('wonder:');
      add(c.id, 'sabotage', (craft ? 12 : nearlyWon(m, p) ? 5 + c.size / 4 : 2) * friend);
    }
    const best = options.sort((a, b) => b.value - a.value)[0];
    if (!best) continue;
    if (best.mission === 'guard') guarding = true;
    busy.add(best.city);
    m.add({ type: 'spy', spy: spy.id, to: { city: best.city, mission: best.mission } });
  }
}
