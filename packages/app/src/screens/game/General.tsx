/** Leading an army: the general's part of the unit card, and the line on a soldier's card about its general. */
import {
  type Action,
  armyOf,
  canServe,
  distance,
  FIT_TO_LEAD,
  GATHER_REACH,
  isFit,
  isGeneral,
  leadOf,
  previewFight,
  reachOf,
  roomOf,
  UNITS,
  type View,
  type ViewUnit,
} from '@strata/engine';
import { plural, range, unitName, unitText } from '../../text.ts';
import type { Send } from './shared.ts';

interface Props {
  view: View;
  unit: ViewUnit;
  locked: boolean;
  send: Send;
  select: (u: ViewUnit) => void;
}

const share = (n: number) => Math.round((n - 1) * 100);

/** What soldiers near this general gain, in a sentence. */
export function helpText(g: ViewUnit): string {
  const { attack, defend, city } = leadOf(g);
  const near = `Soldiers within ${reachOf(g)} tiles`;
  const both =
    attack === defend
      ? `fight ${share(attack)}% stronger`
      : `are ${share(attack)}% stronger in attack and ${share(defend)}% in defence`;
  return `${near} ${both}${city > 1 ? `, and another ${share(city)}% against cities` : ''}.`;
}

/** What the whole army's attack would probably do, added up. */
function ArmyPreview({ view, army }: { view: View; army: readonly ViewUnit[] }) {
  const fights = army.flatMap((u) => {
    const { order } = u;
    const p = order?.do === 'move' || order?.do === 'shoot' ? previewFight(view, u, order.to) : null;
    return p && !p.captures ? [p] : [];
  });
  const [first] = fights;
  if (!first) return null;
  const { target } = first;
  const deals: [number, number] = [0, 0];
  for (const p of fights) for (const i of [0, 1] as const) deals[i] += p.dealt[i];
  const hp = target.unit?.hp ?? target.city!.hp;
  return (
    <p className="preview" data-tone={deals[0] >= hp ? 'good' : 'plain'}>
      <strong>
        {plural(fights.length, 'soldier attacks', 'soldiers attack')}{' '}
        {target.unit ? `the ${unitName(target.unit)}` : target.city!.name} ({hp} health):
      </strong>{' '}
      together likely to deal {range(deals)}. Tap a soldier to see what it risks.
    </p>
  );
}

/** Soldiers who could join now, best guards first. Whoever has a job of their own is left alone. */
const recruits = (view: View, g: ViewUnit): ViewUnit[] =>
  view.units
    .filter(
      (u) =>
        u.owner === g.owner &&
        canServe(u) &&
        !u.army &&
        !u.auto &&
        distance(view.grid, u.at, g.at) <= GATHER_REACH,
    )
    .sort(
      (a, b) =>
        distance(view.grid, a.at, g.at) - distance(view.grid, b.at, g.at) ||
        UNITS[b.type].strength - UNITS[a.type].strength,
    );

export function ArmyPart({ view, unit, locked, send, select }: Props) {
  if (!isGeneral(unit)) return <Member {...{ view, unit, locked, send, select }} />;
  const army = armyOf(view.units, unit);
  const room = roomOf(unit);
  const free = recruits(view, unit).slice(0, room - army.length);
  const muster = (units: readonly ViewUnit[]) =>
    send({ type: 'army', general: unit.id, units: units.map((u) => u.id) });
  return (
    <>
      <p>
        {isFit(unit)
          ? helpText(unit)
          : `Too badly wounded to help anyone until back at ${FIT_TO_LEAD} health. Rest in a city.`}
      </p>
      <ArmyPreview {...{ view, army }} />
      <p>
        Army: {army.length} of {room} soldiers.{' '}
        {army.length > 0
          ? 'Tap a tile to send everyone there, or an enemy to attack together.'
          : free.length === 0 && 'Bring soldiers close to form one.'}
      </p>
      {army.length > 0 && (
        <ul className="army">
          {army.map((u) => (
            <li key={u.id}>
              <button type="button" className="row" onClick={() => select(u)}>
                <strong>{unitName(u)}</strong>
                <span>
                  {u.hp < 100 && `${u.hp}/100 health · `}
                  {unitText(u)}
                </span>
              </button>
              <button
                type="button"
                className="icon"
                disabled={locked}
                aria-label={`Take ${unitName(u)} out of the army`}
                onClick={() => muster(army.filter((o) => o !== u))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="actions">
        {free.length > 0 && (
          <button
            type="button"
            className="gold"
            data-hint="army"
            disabled={locked}
            onClick={() => muster([...army, ...free])}
          >
            {army.length ? `Add ${plural(free.length, 'soldier')}` : `Form an army of ${free.length}`}
          </button>
        )}
        {army.length > 0 && army.some((u) => distance(view.grid, u.at, unit.at) > 1) && (
          <button
            type="button"
            disabled={locked}
            onClick={() => send({ type: 'lead', general: unit.id, order: { do: 'move', to: unit.at } })}
          >
            Gather here
          </button>
        )}
      </div>
    </>
  );
}

/** Whose army a soldier is in, or could join. */
function Member({ view, unit, locked, send, select }: Props) {
  if (!canServe(unit)) return null;
  const change = (g: ViewUnit, joins: boolean): Action => {
    const others = armyOf(view.units, g).filter((u) => u !== unit);
    return { type: 'army', general: g.id, units: [...others, ...(joins ? [unit] : [])].map((u) => u.id) };
  };
  const mine = view.units.find((g) => g.id === unit.army);
  if (mine)
    return (
      <div className="actions">
        <em>In the army of {unitName(mine)}</em>
        <button type="button" onClick={() => select(mine)}>
          Show
        </button>
        <button type="button" disabled={locked} onClick={() => send(change(mine, false))}>
          Leave
        </button>
      </div>
    );
  const near = view.units.find(
    (g) =>
      g.owner === unit.owner &&
      isGeneral(g) &&
      distance(view.grid, g.at, unit.at) <= GATHER_REACH &&
      armyOf(view.units, g).length < roomOf(g),
  );
  return near && !unit.auto ? (
    <div className="actions">
      <button type="button" disabled={locked} onClick={() => send(change(near, true))}>
        Join {unitName(near)}
      </button>
    </div>
  ) : null;
}

/** The order a tap on the map gives a general with an army, or null when the general would go alone. */
export const armyOrder = (view: View, u: ViewUnit, to: number): Action | null =>
  isGeneral(u) && armyOf(view.units, u).length
    ? { type: 'lead', general: u.id, order: { do: 'move', to } }
    : null;
