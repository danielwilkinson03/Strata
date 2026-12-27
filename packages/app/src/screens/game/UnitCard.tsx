import {
  type Action,
  armyOf,
  autoTask,
  bestRoad,
  canImprove,
  DISASTERS,
  hostile,
  IMPROVEMENTS,
  type ImprovementId,
  IN_FORT,
  IN_TRENCH,
  inTrench,
  isGeneral,
  isWalled,
  MOVE_PARTS,
  mayBuild,
  movesOf,
  type Order,
  ownerLook,
  PERKS,
  perksOf,
  RAIDERS,
  rangeOf,
  roadOf,
  terrainDef,
  UNITS,
  type View,
  type ViewTile,
  type ViewUnit,
} from '@strata/engine';
import { type ReactNode, useState } from 'react';
import type { EntryId } from '../../guide/book.ts';
import { unitColours } from '../../map/owners.ts';
import { roadsFor } from '../../map/reach.ts';
import { percent, plural, unitName, unitText, workName } from '../../text.ts';
import { Icon } from '../../ui/Icon.tsx';
import { MapSign } from '../../ui/MapSign.tsx';
import { Amount } from '../../ui/Sheet.tsx';
import { FolkCare } from './Crises.tsx';
import { ArmyPart } from './General.tsx';
import type { Panel, Send } from './shared.ts';
import { ServiceOrders, UnitService } from './UnitService.tsx';

/** A general's own page tells who they were. */
const aboutUnit = (u: ViewUnit): EntryId => (u.who ? `general:${u.who}` : `unit:${u.type}`);

export const CardHead = (props: {
  title: string;
  /** Its sign on the map. */
  sign?: ReactNode;
  about: EntryId;
  explain: (id: EntryId) => void;
  onClose: () => void;
}) => (
  <header>
    {props.sign}
    <h3>{props.title}</h3>
    <button
      type="button"
      className="icon"
      aria-label={`About ${props.title}`}
      onClick={() => props.explain(props.about)}
    >
      <Icon name="info" />
    </button>
    <button type="button" className="icon" aria-label="Deselect" onClick={props.onClose}>
      ×
    </button>
  </header>
);

/** Its moves, and once it has set out, how many of them are left. */
const movesText = (u: ViewUnit): string => {
  const all = movesOf(u);
  return u.left === undefined ? `${all}` : `${Math.floor((u.left / MOVE_PARTS) * 10) / 10}/${all}`;
};

const signOf = (view: View, unit: ViewUnit) => (
  <MapSign of={`unit:${unit.type}`} colours={unitColours(view, unit)} size={36} />
);

const Numbers = ({ unit }: { unit: ViewUnit }) => {
  const def = UNITS[unit.type];
  return (
    <p className="numbers">
      <Amount icon="health" label="of 100 health" value={unit.hp} />
      {def.moves > 0 && <Amount icon="moves" label="moves" value={movesText(unit)} />}
      {def.strength > 0 && !def.nuke && <Amount icon="strength" label="strength" value={def.strength} />}
      {def.nuke && <Amount icon="ranged" label="range in tiles" value={`${def.nuke.range} tiles`} />}
      {def.ranged && (
        <Amount
          icon="ranged"
          label="shooting strength and range"
          value={`${def.ranged.strength} at ${rangeOf(unit)} tiles`}
        />
      )}
    </p>
  );
};

/** What a soldier stands in, and how much it helps. */
const Shelter = ({ unit, tile }: { unit: ViewUnit; tile: ViewTile | null | undefined }) => {
  const { kind, domain } = UNITS[unit.type];
  if (kind !== 'military' || domain !== 'land') return null;
  if (tile && isWalled(tile, unit.owner))
    return (
      <p>
        In a {tile.q ? 'garrison' : 'fort'}: {percent(IN_FORT)} defence, and cannot be flanked.
      </p>
    );
  return inTrench(unit) ? <p>In trenches: {percent(IN_TRENCH)} defence.</p> : null;
};

/** What a camp on this tile means for the player, and a way to bargain with it. */
export function CampNote({ view, at, open }: { view: View; at: number; open: (panel: Panel) => void }) {
  const camp = view.camps.find((c) => c.at === at);
  if (!camp) return null;
  const calm = camp.truce !== undefined || !!camp.job;
  return (
    <>
      <p>
        {calm
          ? 'These raiders took your gold and leave you alone for now.'
          : 'Send a soldier here to clear the camp out for gold, or pay the raiders.'}
      </p>
      <div className="actions">
        <button type="button" onClick={() => open({ at: 'camp', tile: at })}>
          Bargain with raiders
        </button>
      </div>
    </>
  );
}

export function RivalUnitCard(props: {
  open: (panel: Panel) => void;
  view: View;
  unit: ViewUnit;
  locked: boolean;
  send: Send;
  explain: (id: EntryId) => void;
  onClose: () => void;
}) {
  const { view, unit } = props;
  const skills = perksOf(unit);
  if (unit.folk)
    return (
      <section className="card">
        <CardHead {...props} title={unitName(unit)} sign={signOf(view, unit)} about="guide:crises" />
        <FolkCare {...props} />
      </section>
    );
  const pirates = unit.owner === RAIDERS && UNITS[unit.type].domain === 'sea';
  return (
    <section className="card">
      <CardHead {...props} title={unitName(unit)} sign={signOf(view, unit)} about={aboutUnit(unit)} />
      <p>
        {pirates ? 'Pirates' : ownerLook(view, unit.owner).name} ·{' '}
        {unit.truce
          ? 'paid to leave you alone'
          : hostile(view, unit.owner)
            ? 'at war with you'
            : 'at peace with you'}
      </p>
      {unit.who && <p>A general. Soldiers nearby fight better, so catching one alone is worth it.</p>}
      <Numbers unit={unit} />
      {skills.length > 0 && <p>{skills.map((p) => PERKS[p].name).join(', ')}</p>}
      <Shelter unit={unit} tile={view.tiles[unit.at]} />
      {unit.owner === RAIDERS && <CampNote view={view} at={unit.at} open={props.open} />}
    </section>
  );
}

export function UnitCard(props: {
  view: View;
  unit: ViewUnit;
  locked: boolean;
  send: Send;
  select: (u: ViewUnit) => void;
  /** Asks the player to confirm an order, for those that cannot be undone. */
  ask: (o: Order) => void;
  explain: (id: EntryId) => void;
  onClose: () => void;
}) {
  const { view, unit, locked } = props;
  const def = UNITS[unit.type];
  const tile = view.tiles[unit.at]!;
  const [sure, setSure] = useState(false);
  const leads = isGeneral(unit) && armyOf(view.units, unit).length > 0;
  const order = (o: Extract<Action, { type: 'order' }>['order']) =>
    // What a general with an army does as a whole, everyone in it does.
    leads && (!o || o.do === 'fortify')
      ? props.send({ type: 'lead', general: unit.id, order: o })
      : props.send({ type: 'order', unit: unit.id, order: o });
  /** It has no movement left, so whatever takes any has to wait for the next turn. */
  const spent = unit.left === 0;
  const alone = autoTask(unit.type);
  const automate = (on: boolean) => props.send({ type: 'automate', unit: unit.id, on });
  const inCity = view.cities.some((c) => c.at === unit.at);
  const jobs =
    def.can?.includes('improve') && !inCity && !spent
      ? (Object.keys(IMPROVEMENTS) as ImprovementId[]).filter(
          (k) => mayBuild(tile, view.seat, k) && canImprove(tile, k, view.you.techs),
        )
      : [];
  const roads = roadsFor(view, unit);
  const grade = bestRoad(view.you.techs);
  const road = grade ? workName(roadOf(grade)).toLowerCase() : '';
  return (
    <section className="card">
      <CardHead {...props} title={unitName(unit)} sign={signOf(view, unit)} about={aboutUnit(unit)} />
      <Numbers unit={unit} />
      <p className="status">{spent && !unit.order && !unit.auto ? 'Has moved this turn' : unitText(unit)}</p>
      <Shelter unit={unit} tile={tile} />
      {tile.x && (
        <p data-tone="bad">Nuclear fallout: 10 damage a turn here, for {plural(tile.x, 'more turn')}.</p>
      )}
      {!inCity &&
        view.disasters?.map(
          (d) =>
            d.tiles.includes(unit.at) &&
            DISASTERS[d.kind].harm[1] > 0 && (
              <p key={d.kind} data-tone="bad">
                {DISASTERS[d.kind].name} expected here when{' '}
                {d.strikes === view.turn ? 'this turn' : `turn ${d.strikes}`} ends. Whoever stays outside a
                city loses {DISASTERS[d.kind].harm[0]} to {DISASTERS[d.kind].harm[1]} health.
              </p>
            ),
        )}
      <UnitService view={view} unit={unit} locked={locked} send={props.send} />
      <ArmyPart {...{ view, unit, locked }} send={props.send} select={props.select} ask={props.ask} />
      <div className="actions">
        {unit.auto ? (
          <button type="button" disabled={locked} onClick={() => automate(false)}>
            Call back
          </button>
        ) : unit.order ? (
          <>
            {roads.along !== null && (
              <button type="button" disabled={locked} onClick={() => order({ do: 'road', to: roads.along! })}>
                Build a {road} on the way
              </button>
            )}
            <button type="button" disabled={locked} onClick={() => order(null)}>
              Cancel
            </button>
          </>
        ) : (
          <>
            {def.can?.includes('found') && !spent && !terrainDef(tile.t).water && (
              <button
                type="button"
                className="gold"
                data-hint="found"
                disabled={locked}
                onClick={() => props.ask({ do: 'found' })}
              >
                Found city
              </button>
            )}
            {def.can?.includes('improve') && !spent && !!tile.dig && (
              <button type="button" className="gold" disabled={locked} onClick={() => order({ do: 'dig' })}>
                Dig for artifacts ({plural(tile.dig, 'turn')})
              </button>
            )}
            {jobs.map((k) => (
              <button
                type="button"
                key={k}
                // Useful in few places, so it does not call for attention like the others.
                className={k === 'fort' ? '' : 'gold'}
                {...(k === 'fort' ? { 'data-hint': 'fort' } : {})}
                disabled={locked}
                onClick={() => order({ do: 'improve', what: k })}
              >
                Build {IMPROVEMENTS[k].name.toLowerCase()}
              </button>
            ))}
            {roads.cities.map((c) => (
              <button
                type="button"
                key={c.id}
                data-hint="road"
                disabled={locked}
                onClick={() => order({ do: 'road', to: c.at })}
              >
                Build {road} to {c.name}
              </button>
            ))}
            {alone && (
              <button type="button" data-hint="alone" disabled={locked} onClick={() => automate(true)}>
                {alone === 'explore' ? 'Explore alone' : 'Work alone'}
              </button>
            )}
            {!spent && <ServiceOrders view={view} unit={unit} locked={locked} order={order} />}
            <button type="button" disabled={locked} onClick={() => order({ do: 'wait' })}>
              Wait
            </button>
            <button
              type="button"
              className={sure ? 'danger' : ''}
              disabled={locked}
              onClick={() => (sure ? order({ do: 'disband' }) : setSure(true))}
            >
              {sure ? 'Tap again to dismiss' : 'Dismiss'}
            </button>
          </>
        )}
      </div>
    </section>
  );
}
