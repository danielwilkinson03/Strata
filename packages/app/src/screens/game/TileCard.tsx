import {
  CIVS,
  FEATURES,
  IMPROVEMENTS,
  RESOURCES,
  resourceDef,
  terrainDef,
  tileYields,
  type View,
} from '@strata/engine';
import type { EntryId } from '../../guide/book.ts';
import { plural } from '../../text.ts';
import { Yields } from '../../ui/Sheet.tsx';
import { CardHead } from './UnitCard.tsx';

/** Explains a piece of land when nothing else is standing there. */
export function TileCard(props: {
  view: View;
  at: number;
  explain: (id: EntryId) => void;
  onClose: () => void;
}) {
  const { view } = props;
  const tile = view.tiles[props.at];
  if (!tile)
    return (
      <section className="card">
        <CardHead {...props} title="Unexplored" about="guide:start" />
        <p>Nobody from your country has been here yet.</p>
      </section>
    );
  const name = [
    terrainDef(tile.t).name,
    tile.h && 'hills',
    tile.f && FEATURES[tile.f].name.toLowerCase(),
  ].filter(Boolean);
  const owner = tile.o === undefined ? null : view.players[tile.o]!;
  const resource = tile.r && resourceDef(tile.r);
  const fits = resource && resource.improvement;
  return (
    <section className="card">
      <CardHead
        {...props}
        title={name.join(', ')}
        about={tile.r ? `resource:${tile.r}` : tile.f ? `land:${tile.f}` : `land:${tile.t}`}
      />
      <p className="numbers">
        <Yields of={tileYields(tile, view.you.techs)} />
      </p>
      {tile.r && (
        <p>
          {RESOURCES[tile.r].name}
          {fits && tile.i !== fits && `, best used with a ${IMPROVEMENTS[fits].name.toLowerCase()}`}
        </p>
      )}
      {tile.x && (
        <p data-tone="bad">
          Nuclear fallout: nothing can be worked here, and units take 10 damage a turn, for{' '}
          {plural(tile.x, 'more turn')}.
        </p>
      )}
      {tile.i && <p>{IMPROVEMENTS[tile.i].name}</p>}
      {tile.w && (
        <p>
          {IMPROVEMENTS[tile.w.i].name} ready after {plural(tile.w.left, 'turn')} of work
        </p>
      )}
      <p>
        {owner
          ? owner.seat === view.seat
            ? 'Your land'
            : `Belongs to ${CIVS[owner.civ].name}`
          : 'Belongs to nobody'}
        {!tile.v && '. Not in sight now, so this may have changed'}
      </p>
    </section>
  );
}
