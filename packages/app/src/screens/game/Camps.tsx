/** Dealing with raiders: paying a camp to stay away or to bother a rival. */
import { bargainTurns, distance, freeGold, raiderPrice, type View, type ViewCamp } from '@strata/engine';
import { plural } from '../../text.ts';
import { Sheet } from '../../ui/Sheet.tsx';
import type { Place, Send } from './shared.ts';

interface Props {
  view: View;
  locked: boolean;
  send: Send;
}

/** Gold this player has not promised to anyone yet this turn. */
export const spareGold = (view: View): number =>
  freeGold(
    view.you,
    view.units.filter((u) => u.owner === view.seat),
    view.speed,
  );

const nearestCity = (view: View, at: number) =>
  view.cities
    .filter((c) => c.own)
    .map((c) => ({ name: c.name, steps: distance(view.grid, c.at, at) }))
    .sort((a, b) => a.steps - b.steps)[0];

function Camp({ camp, view, locked, send }: Props & { camp: ViewCamp }) {
  const plan = view.you.plan.camps[camp.at];
  const spare = spareGold(view) + (plan?.gold ?? 0);
  const [quiet, job] = [raiderPrice(view, false), raiderPrice(view, true)];
  const turns = plural(bargainTurns(view.speed), 'turn');
  const name = (seat: number) => view.players[seat]!.name;
  const near = nearestCity(view, camp.at);
  const pay = (against: number | null, on = true) =>
    void send({ type: 'pay-raiders', camp: camp.at, against, on });
  return (
    <section className="rival">
      <header>
        <div>
          <strong>Raider camp</strong>
          {near && (
            <span>
              {plural(near.steps, 'tile')} from {near.name}
            </span>
          )}
        </div>
        <em data-war={(camp.truce === undefined && !camp.job) || undefined}>
          {camp.job ? 'Working for you' : camp.truce === undefined ? 'Hostile' : 'Leaves you alone'}
        </em>
      </header>
      {camp.truce !== undefined && <p>You paid them to leave you alone until turn {camp.truce}.</p>}
      {camp.job && (
        <p>
          You paid them to bother {name(camp.job.against)} until turn {camp.job.until}. They leave you alone
          until then.
        </p>
      )}
      {!view.ending && (
        <div className="actions">
          {plan ? (
            <button type="button" disabled={locked} onClick={() => pay(plan.against, false)}>
              Cancel payment of {plan.gold}
            </button>
          ) : (
            <>
              <button
                type="button"
                className="gold"
                disabled={locked || spare < quiet}
                onClick={() => pay(null)}
              >
                {camp.truce === undefined ? 'Buy peace' : 'Extend peace'} for {quiet} gold
              </button>
              {!camp.job &&
                camp.targets.map((seat) => (
                  <button type="button" key={seat} disabled={locked || spare < job} onClick={() => pay(seat)}>
                    Send against {name(seat)} for {job} gold
                  </button>
                ))}
            </>
          )}
        </div>
      )}
      {plan && (
        <p className="note">
          {plan.against === null
            ? `They leave you alone for ${turns}, starting as this turn ends.`
            : `As this turn ends they gather more people and go after ${name(plan.against)} for ${turns}.`}{' '}
          If they turn you down, you keep your gold.
        </p>
      )}
    </section>
  );
}

/** Every camp this player knows of, nearest first. */
export function Camps(props: Props) {
  const { view } = props;
  const steps = (c: ViewCamp) => nearestCity(view, c.at)?.steps ?? 0;
  const turns = plural(bargainTurns(view.speed), 'turn');
  return (
    <>
      <h4>Raider camps</h4>
      <p className="note">
        {view.camps.length
          ? `Paying a camp works for ${turns}. A rival never hears who sent raiders after them, unless they take the camp. That costs you trust and gives them a reason for war.`
          : 'You do not know of any raider camps now.'}
      </p>
      {[...view.camps]
        .sort((a, b) => steps(a) - steps(b))
        .map((c) => (
          <Camp key={c.at} camp={c} {...props} />
        ))}
    </>
  );
}

/** One camp, opened from the map. */
export function CampSheet({ view, locked, send, at, ...place }: Place & Props & { at: number }) {
  const camp = view.camps.find((c) => c.at === at);
  return (
    <Sheet {...place} title="Bargain with raiders">
      <p className="note">
        A rival never hears who sent raiders after them, unless they take the camp. That costs you trust and
        gives them a reason for war.
      </p>
      {camp ? <Camp {...{ camp, view, locked, send }} /> : <p className="note">Nobody is there any more.</p>}
      <div className="actions">
        <button type="button" onClick={() => place.open({ at: 'entry', id: 'guide:raiders' })}>
          About raiders
        </button>
        <button type="button" onClick={() => place.open({ at: 'entry', id: 'guide:pirates' })}>
          About pirates
        </button>
      </div>
    </Sheet>
  );
}
