/** The military half of the unit card: experience, promotions, upgrades, special orders and fight previews. */
import {
  type Action,
  enemiesOf,
  flankBonus,
  hireCost,
  hireTurns,
  isGeneral,
  isWreckable,
  LEVELS,
  levelOf,
  PERKS,
  perkChoices,
  perksOf,
  previewFight,
  resourceDef,
  UNITS,
  upgradeOffer,
  type View,
  type ViewUnit,
} from '@strata/engine';
import { useState } from 'react';
import { percent, plural, range, unitName } from '../../text.ts';
import { spareGold } from './Camps.tsx';

type Order = Extract<Action, { type: 'order' }>['order'];
interface Props {
  view: View;
  unit: ViewUnit;
  locked: boolean;
  send: (a: Action) => Promise<boolean>;
}

/** What an attack would probably do, before and after it is confirmed. It can be cancelled until the turn ends. */
export function FightPreview({ view, unit }: Pick<Props, 'view' | 'unit'>) {
  const { order } = unit;
  if (order?.do === 'nuke')
    return (
      <p className="preview">
        Used once. It wrecks everything within {plural(UNITS[unit.type].nuke!.blast, 'tile')} of the target
        and leaves fallout behind.
      </p>
    );
  if (order?.do !== 'move' && order?.do !== 'shoot') return null;
  const p = previewFight(view, unit, order.to);
  if (!p) return null;
  const { target } = p;
  const name = target.unit ? unitName(target.unit) : target.city!.name;
  if (p.captures)
    return (
      <p className="preview" data-tone="good">
        {target.unit && isGeneral(target.unit)
          ? `Drives off ${name}, who flees to a city badly wounded.`
          : `Captures the ${name}, unharmed.`}
      </p>
    );
  const hp = target.unit?.hp ?? target.city!.hp;
  return (
    <p className="preview" data-tone={p.risky ? 'bad' : p.wins ? 'good' : 'plain'}>
      <strong>
        Attack on {name} ({hp} health):
      </strong>{' '}
      likely to deal {range(p.dealt)}
      {p.taken[1] > 0
        ? ` and take ${range(p.taken)}.`
        : UNITS[unit.type].domain === 'air'
          ? ' and meets no defences you can see.'
          : ' and take nothing.'}
      {p.wins && (target.city ? ' That breaks its defences.' : ' That destroys it.')}
      {p.risky && ' Your unit may be lost.'}
      {p.flank > 0 && ` Flanking: ${percent(flankBonus(p.flank))} strength.`}
      {p.led.mine && ' A general of yours is near and helps.'}
      {p.led.theirs && ' Their general is near and helps them.'}
      {p.shelter && ` It is in ${p.shelter === 'fort' ? 'a fort' : 'trenches'}, which helps it hold.`}
    </p>
  );
}

/** How long a hired soldier stays, and what it costs to keep it. */
function Contract({ view, unit, until, locked, send }: Props & { until: number }) {
  const paid = view.you.plan.stay[unit.id];
  const cost = hireCost(unit.type, view.speed);
  const turns = plural(hireTurns(view.speed), 'more turn');
  return (
    <>
      <p>
        Hired until turn {until}
        {paid !== undefined && `, and paid for ${turns}`}
      </p>
      {!view.ending && (
        <div className="actions">
          <button
            type="button"
            disabled={locked || (paid === undefined && spareGold(view) < cost)}
            onClick={() => send({ type: 'keep-hired', unit: unit.id, on: paid === undefined })}
          >
            {paid === undefined ? `Keep for ${turns} for ${cost} gold` : `Cancel payment of ${paid}`}
          </button>
        </div>
      )}
    </>
  );
}

export function UnitService({ view, unit, locked, send }: Props) {
  const [choosing, setChoosing] = useState(false);
  const def = UNITS[unit.type];
  if (def.kind !== 'military' && !isGeneral(unit)) return null;
  const skills = perksOf(unit);
  const xp = unit.xp ?? 0;
  const next = LEVELS[levelOf(xp)];
  const choices = perkChoices({ type: unit.type, xp, perks: unit.perks });
  const supply = def.resource && view.you.supply[def.resource];
  const promote = (perk: (typeof choices)[number] | null) => {
    void send({ type: 'promote', unit: unit.id, perk });
    setChoosing(false);
  };
  return (
    <>
      {!def.nuke && (
        <p>
          {next ? `Experience ${xp}/${next}` : 'Fully trained'}
          {skills.length > 0 && ` · ${skills.map((p) => PERKS[p].name).join(', ')}`}
        </p>
      )}
      {def.resource && !def.nuke && unit.until === undefined && supply && supply.used > supply.have && (
        <p data-tone="bad">
          Short of {resourceDef(def.resource).name.toLowerCase()}: fights at three quarters strength.
        </p>
      )}
      {unit.until !== undefined && <Contract {...{ view, unit, locked, send }} until={unit.until} />}
      <FightPreview view={view} unit={unit} />
      {unit.pick ? (
        <div className="actions">
          <em>
            Learning {PERKS[unit.pick].name}: {PERKS[unit.pick].blurb}
          </em>
          <button type="button" disabled={locked} onClick={() => promote(null)}>
            Change
          </button>
        </div>
      ) : (
        choices.length > 0 && (
          <div className={choosing ? 'perks' : 'actions'}>
            {choosing ? (
              choices.map((p) => (
                <button type="button" key={p} disabled={locked} onClick={() => promote(p)}>
                  <strong>{PERKS[p].name}</strong>
                  <span>{PERKS[p].blurb}</span>
                </button>
              ))
            ) : (
              <button type="button" className="gold" disabled={locked} onClick={() => setChoosing(true)}>
                Promote
              </button>
            )}
          </div>
        )
      )}
    </>
  );
}

/** Orders only some soldiers can give, next to the usual ones. */
export function ServiceOrders({
  view,
  unit,
  locked,
  order,
}: Omit<Props, 'send'> & { order: (o: Order) => Promise<boolean> }) {
  const def = UNITS[unit.type];
  if (isGeneral(unit))
    return (
      <button type="button" data-hint="fortify" disabled={locked} onClick={() => order({ do: 'fortify' })}>
        Hold here
      </button>
    );
  if (def.kind !== 'military') return null;
  const tile = view.tiles[unit.at]!;
  const offer = upgradeOffer(view, unit);
  const wreckable = isWreckable(tile) || (!!tile.rd && !view.cities.some((c) => c.at === unit.at));
  const canPillage =
    def.domain === 'land' &&
    (tile.o === undefined ? tile.i === 'fort' : wreckable && enemiesOf(view).has(tile.o));
  return (
    <>
      {def.domain === 'air' && def.guardsAir && (
        <button type="button" disabled={locked} onClick={() => order({ do: 'patrol' })}>
          Patrol
        </button>
      )}
      <button type="button" data-hint="fortify" disabled={locked} onClick={() => order({ do: 'fortify' })}>
        {def.domain === 'air' ? 'Stand by' : 'Fortify'}
      </button>
      {canPillage && (
        <button type="button" disabled={locked} onClick={() => order({ do: 'pillage' })}>
          Pillage
        </button>
      )}
      {offer && (
        <button
          type="button"
          disabled={locked || !offer.affordable}
          onClick={() => order({ do: 'upgrade', into: offer.to })}
        >
          Upgrade to {UNITS[offer.to].name} ({offer.cost} gold)
        </button>
      )}
    </>
  );
}
