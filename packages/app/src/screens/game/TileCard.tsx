import {
  FEATURES,
  IMPROVEMENTS,
  isFloodplain,
  NATURAL_WONDERS,
  ownerLook,
  RESOURCES,
  ROADS,
  resourceDef,
  roadOf,
  terrainDef,
  tileYields,
  type View,
} from '@strata/engine';
import type { EntryId } from '../../guide/book.ts';
import { plural, workName } from '../../text.ts';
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
  const wonder = tile.n && NATURAL_WONDERS[tile.n];
  const name = [
    terrainDef(tile.t).name,
    tile.h && 'hills',
    tile.f && FEATURES[tile.f].name.toLowerCase(),
  ].filter(Boolean);
  const resource = tile.r && resourceDef(tile.r);
  const fits = resource && resource.improvement;
  return (
    <section className="card">
      <CardHead
        {...props}
        title={tile.camp ? 'Raider camp' : wonder ? wonder.name : name.join(', ')}
        about={
          tile.camp
            ? 'guide:raiders'
            : tile.n
              ? `natural:${tile.n}`
              : tile.r
                ? `resource:${tile.r}`
                : tile.f
                  ? `land:${tile.f}`
                  : `land:${tile.t}`
        }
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
      {!!tile.dig && (
        <p>Something from the past lies buried here. A Worker can dig it up in {plural(tile.dig, 'turn')}.</p>
      )}
      {tile.camp && <p>Send a soldier here to clear it out for gold.</p>}
      {!!tile.rv && <p>{isFloodplain(tile) ? 'Rich soil beside a river' : 'Beside a river'}</p>}
      {tile.i && <p>{IMPROVEMENTS[tile.i].name}</p>}
      {tile.rd && <p>{ROADS[roadOf(tile.rd)].name}</p>}
      {tile.w && (
        <p>
          {workName(tile.w.i)} ready after {plural(tile.w.left, 'turn')} of work
        </p>
      )}
      <p>
        {tile.o === undefined
          ? 'Belongs to nobody'
          : tile.o === view.seat
            ? 'Your land'
            : `Belongs to ${ownerLook(view, tile.o).name}`}
        {!tile.v && '. Not in sight now, so this may have changed'}
      </p>
    </section>
  );
}
