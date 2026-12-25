import { ABILITIES, BUILDINGS, type CivId, UNITS } from '@strata/engine';
import type { EntryId } from '../guide/book.ts';
import { abilityText, buildingEffects, ownBuilding, ownUnit, unitEdge } from '../guide/effects.ts';
import { Icon, type IconName } from '../ui/Icon.tsx';

/** What a country has that no other does: its ability, its unit and its building. */
export function Strengths({
  civ,
  climate,
  about,
}: {
  civ: CivId;
  climate?: boolean;
  about?: (id: EntryId) => void;
}) {
  const unit = ownUnit(civ);
  const building = ownBuilding(civ);
  const [u, b, ability] = [UNITS[unit], BUILDINGS[building], ABILITIES[civ]];
  const rows: { icon: IconName; name: string; kind: string; does: string; story: string; id?: EntryId }[] = [
    { icon: 'country', name: ability.name, kind: 'Ability', does: abilityText(civ), story: ability.story },
    {
      icon: 'strength',
      name: u.name,
      kind: `Unit, instead of the ${UNITS[u.replaces!].name}`,
      does: unitEdge(unit),
      story: u.story!,
      id: `unit:${unit}`,
    },
    {
      icon: 'city',
      name: b.name,
      kind: `Building, instead of the ${BUILDINGS[b.replaces!].name}`,
      does: `${capitalised(buildingEffects(building, climate))} (${BUILDINGS[b.replaces!].name}: ${buildingEffects(b.replaces!, climate)})`,
      story: b.story!,
      id: `building:${building}`,
    },
  ];
  return (
    <div className="strengths">
      {rows.map(({ icon, name, kind, does, story, id }) => (
        <article key={kind} className="row">
          <Icon name={icon} />
          <div>
            <strong>{name}</strong>
            <span>{kind}</span>
            <em>{does}.</em>
            <p>{story}</p>
          </div>
          {about && (
            <button
              type="button"
              className="icon"
              aria-label={`About ${name}`}
              onClick={() => about(id ?? `civ:${civ}`)}
            >
              <Icon name="info" />
            </button>
          )}
        </article>
      ))}
    </div>
  );
}
const capitalised = (s: string): string => s[0]!.toUpperCase() + s.slice(1);
