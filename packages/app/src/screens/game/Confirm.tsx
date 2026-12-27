/** The last word before an order is given: what will happen, when, and whether it can still be changed. */
import { type Action, armyOf, type Order, type View, type ViewUnit } from '@strata/engine';
import type { EntryId } from '../../guide/book.ts';
import { armyAt, happensNow, obstacle, parkedAt, reachable, roadsFor } from '../../map/reach.ts';
import { ERRORS, unitName } from '../../text.ts';
import { ArmyPreview } from './General.tsx';
import type { Send } from './shared.ts';
import { FightPreview } from './UnitService.tsx';

/** An order the player has pointed at, but not given yet. */
export interface Intent {
  unit: string;
  order: Order;
  /** Everyone in this general's army goes along. */
  army?: boolean;
  /** Where the unit stood, and in which turn. It means nothing anywhere else. */
  at: number;
  turn: number;
}
export const intend = (view: View, u: ViewUnit, order: Order): Intent => ({
  unit: u.id,
  order,
  ...(armyOf(view.units, u).length ? { army: true } : {}),
  at: u.at,
  turn: view.turn,
});
export const actionOf = ({ unit, order, army }: Intent): Action =>
  army && order.do === 'move'
    ? { type: 'lead', general: unit, order: { do: 'move', to: order.to } }
    : { type: 'order', unit, order };

/** Whether someone else is in sight on a tile. */
const visibleAt = (view: View, at: number): boolean =>
  [...view.units, ...view.cities].some((x) => x.at === at && x.owner !== view.seat);

function titleOf(view: View, u: ViewUnit, { order, army }: Intent, now: boolean): string {
  const who = army ? `${unitName(u)} and the army` : unitName(u);
  switch (order.do) {
    case 'found':
      return 'Found a city here?';
    case 'nuke':
      return `Launch the ${unitName(u)}?`;
    case 'shoot':
      return `${who}: shoot?`;
    case 'move':
      if (order.to === u.at) return `Gather around ${unitName(u)}?`;
      return !now && visibleAt(view, order.to) ? `${who}: attack?` : `${who}: go there?`;
    default:
      return `${who}?`;
  }
}

function whenText(view: View, u: ViewUnit, { order, army }: Intent, now: boolean): string {
  if (order.do === 'found') return 'This happens at once and cannot be undone.';
  if (!now) {
    const attack = order.do !== 'move' || visibleAt(view, order.to);
    const near =
      order.do !== 'move' ||
      (army ? armyAt(view, u, order.to).some((s) => s.order) : reachable(view, u).includes(order.to));
    if (attack && !near)
      return `Too far away to attack this turn. ${army ? 'They move' : 'It moves'} closer when the turn ends. You can change this until you end your turn.`;
    return `${attack ? 'Attacks happen' : 'You are at war, so armies move'} when the turn ends, together with everyone else’s. You can change this until you end your turn.`;
  }
  if (order.do === 'move' && order.to !== u.at && parkedAt(view, u).has(order.to))
    return 'Another of your units leaves no room there. It goes as close as it can now, which cannot be undone, and moves in once there is room.';
  if (order.do === 'move' && order.to !== u.at && !reachable(view, u).includes(order.to))
    return u.left === 0
      ? 'It has used up its movement, so it sets off when the next turn ends.'
      : `Too far for one turn. ${army ? 'They go' : 'It goes'} as far as possible now, which cannot be undone, and on from there as each turn ends.`;
  return 'This happens at once and cannot be undone.';
}

/** What still waits for the end of the turn at the place a unit goes to. */
function stayText(view: View, order: Order): string | null {
  if (order.do !== 'move') return null;
  if (view.tiles[order.to]?.find) return 'Stay there until the turn ends to see what the settlement holds.';
  if (view.camps.some((c) => c.at === order.to)) return 'Stay there until the turn ends to clear the camp.';
  return null;
}

export function ConfirmCard(props: {
  view: View;
  unit: ViewUnit;
  intent: Intent;
  locked: boolean;
  send: Send;
  explain: (id: EntryId) => void;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { view, unit, intent, locked } = props;
  const { order, army } = intent;
  const gathers = order.do === 'move' && order.to === unit.at;
  const problem = gathers ? null : obstacle(view, unit, order, !!army);
  const now = happensNow(view, unit, order);
  const planned = { ...unit, order };
  const { along } = army ? { along: null } : roadsFor(view, planned);
  const stay = now && stayText(view, order);
  return (
    <section className="card confirm" aria-live="polite">
      <h3>{titleOf(view, unit, intent, now)}</h3>
      {problem ? (
        <p data-tone="bad">{ERRORS[problem]}</p>
      ) : (
        <>
          {army && order.do === 'move' ? (
            <ArmyPreview view={view} army={armyAt(view, unit, order.to)} />
          ) : (
            <FightPreview view={view} unit={planned} />
          )}
          <p>{whenText(view, unit, intent, now)}</p>
          {stay && <p>{stay}</p>}
        </>
      )}
      <div className="actions">
        {!problem && (
          <button
            type="button"
            className="gold"
            data-hint="confirm"
            disabled={locked}
            onClick={props.onConfirm}
          >
            Confirm
          </button>
        )}
        <button type="button" onClick={props.onClose}>
          Cancel
        </button>
        {!problem && along !== null && (
          <button
            type="button"
            disabled={locked}
            onClick={() => {
              void props.send({ type: 'order', unit: unit.id, order: { do: 'road', to: along } });
              props.onClose();
            }}
          >
            Build a road on the way
          </button>
        )}
      </div>
    </section>
  );
}
