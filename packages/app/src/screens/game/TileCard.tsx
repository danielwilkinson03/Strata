import {
  FEATURES,
  IMPROVEMENTS,
  IN_FORT,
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
import { percent, plural, workName } from '../../text.ts';
import { Yields } from '../../ui/Sheet.tsx';
import { creditOf, nameOf } from './Places.tsx';
import type { Panel } from './shared.ts';
import { CardHead } from './UnitCard.tsx';

/** Explains a piece of land when nothing else is standing there. */
export function TileCard(props: {
  view: View;
  at: number;
  explain: (id: EntryId) => void;
  open: (panel: Panel) => void;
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
        title={
          tile.camp
            ? 'Raider camp'
            : tile.find
              ? 'Abandoned settlement'
              : wonder
                ? wonder.name
                : name.join(', ')
        }
        about={
          tile.camp
            ? 'guide:raiders'
            : tile.find
              ? 'guide:exploring'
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
      {tile.find && (
        <p>The first to get here learns something, or finds gold or a map. Send a Scout or any other unit.</p>
      )}
      {tile.camp && <p>Send a soldier here to clear it out for gold.</p>}
      {view.places
        .filter((p) => p.tiles.includes(props.at))
        .map((p) => (
          <button
            type="button"
            key={p.id}
            className="line"
            onClick={() => props.open({ at: 'place', id: p.id })}
          >
            {p.kind !== 'wonder' && `${nameOf(p)}. `}
            {creditOf(view, p)}
            {p.options && p.options.length > 1 && '. Tap to name it'}
          </button>
        ))}
      {!!tile.rv && <p>{isFloodplain(tile) ? 'Rich soil beside a river' : 'Beside a river'}</p>}
      {tile.i && (
        <p>
          {IMPROVEMENTS[tile.i].name}
          {tile.i === 'fort' && `. Soldiers here defend with ${percent(IN_FORT)} strength`}
        </p>
      )}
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
