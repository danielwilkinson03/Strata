/** The military half of the unit card: experience, promotions, upgrades, special orders and fight previews. */
import {
  type Action,
  enemiesOf,
  LEVELS,
  levelOf,
  PERKS,
  perkChoices,
  previewFight,
  resourceDef,
  UNITS,
  upgradeOffer,
  type View,
  type ViewUnit,
} from '@strata/engine';
import { useState } from 'react';
import { plural } from '../../text.ts';

type Order = Extract<Action, { type: 'order' }>['order'];
interface Props {
  view: View;
  unit: ViewUnit;
  locked: boolean;
  send: (a: Action) => Promise<boolean>;
}

const range = ([low, high]: readonly [number, number]): string =>
  low === high ? `${low}` : `${low} to ${high}`;

/** What the ordered attack would probably do. Players can still cancel it until they end their turn. */
function FightPreview({ view, unit }: Pick<Props, 'view' | 'unit'>) {
  const { order } = unit;
  if (order?.do === 'nuke')
    return <p className="preview">Used once. It wrecks everything in the blast and leaves fallout behind.</p>;
  if (order?.do !== 'move' && order?.do !== 'shoot') return null;
  const p = previewFight(view, unit, order.to);
  if (!p) return null;
  const { target } = p;
  const name = target.unit ? UNITS[target.unit.type].name : target.city!.name;
  if (p.captures)
    return (
      <p className="preview" data-tone="good">
        Captures the {name}, unharmed.
      </p>
    );
  const hp = target.unit?.hp ?? target.city!.hp;
  return (
    <p className="preview" data-tone={p.risky ? 'bad' : p.wins ? 'good' : 'plain'}>
      <strong>
        Attack on {name} ({hp} health):
      </strong>{' '}
      likely to deal {range(p.dealt)}
      {p.taken[1] > 0 ? ` and take ${range(p.taken)}.` : ' and take nothing.'}
      {p.wins && (target.city ? ' That breaks its defences.' : ' That destroys it.')}
      {p.risky && ' Your unit may be lost.'}
    </p>
  );
}

export function UnitService({ view, unit, locked, send }: Props) {
  const [choosing, setChoosing] = useState(false);
  const def = UNITS[unit.type];
  if (def.kind !== 'military') return null;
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
          {unit.perks.length > 0 && ` · ${unit.perks.map((p) => PERKS[p].name).join(', ')}`}
        </p>
      )}
      {def.resource && !def.nuke && supply && supply.used > supply.have && (
        <p data-tone="bad">
          Short of {resourceDef(def.resource).name.toLowerCase()}: fights at three quarters strength.
        </p>
      )}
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
  if (def.kind !== 'military') return null;
  const tile = view.tiles[unit.at]!;
  const offer = upgradeOffer(view, unit);
  const canPillage = def.domain === 'land' && !!tile.i && tile.o !== undefined && enemiesOf(view).has(tile.o);
  return (
    <>
      {def.domain === 'air' && def.guardsAir && (
        <button type="button" disabled={locked} onClick={() => order({ do: 'patrol' })}>
          Patrol
        </button>
      )}
      <button type="button" disabled={locked} onClick={() => order({ do: 'fortify' })}>
        {def.domain === 'air' ? 'Stand by' : 'Fortify'}
      </button>
      {canPillage && (
        <button type="button" disabled={locked} onClick={() => order({ do: 'pillage' })}>
          Pillage
        </button>
      )}
      {offer && (
        <button type="button" disabled={locked || !offer.affordable} onClick={() => order({ do: 'upgrade' })}>
          Upgrade to {UNITS[offer.to].name} ({offer.cost} gold)
        </button>
      )}
    </>
  );
}

/** One line on what a unit does, for its card and the production list. */
export function strengthText(type: ViewUnit['type']): string {
  const u = UNITS[type];
  const parts = u.nuke
    ? [`nuclear weapon, used once`, `range ${u.nuke.range}`, `blast ${plural(u.nuke.blast, 'tile')}`]
    : [
        ...(u.domain === 'air' ? [] : [`strength ${u.strength}`]),
        ...(u.ranged
          ? [
              `${u.domain === 'air' ? 'strikes' : 'shoots'} for ${u.ranged.strength} within ${plural(u.ranged.range, 'tile')}`,
            ]
          : []),
        ...(u.carries ? [`carries ${u.carries} aircraft`] : []),
        ...(u.guardsAir ? ['fights aircraft'] : []),
        ...(u.hidden ? ['hard to spot'] : []),
      ];
  if (u.resource) parts.push(`needs ${resourceDef(u.resource).name.toLowerCase()}`);
  return parts.join(', ');
}
