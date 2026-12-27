import {
  ABILITIES,
  DISASTERS,
  DISTRICTS,
  FEATURES,
  IMPROVEMENTS,
  IN_FORT,
  isFloodplain,
  isVolcano,
  lowAt,
  NATURAL_WONDERS,
  ownerLook,
  RESOURCES,
  ROADS,
  resourceDef,
  roadOf,
  SEA_STEPS,
  terrainDef,
  tileYields,
  type View,
  type ViewPin,
  VOLCANOES,
} from '@strata/engine';
import type { EntryId } from '../../guide/book.ts';
import { percent, plural, threatText, workName } from '../../text.ts';
import { MapSign } from '../../ui/MapSign.tsx';
import { Yields } from '../../ui/Sheet.tsx';
import { DistrictNote } from './Districts.tsx';
import { pinTitle } from './MapViews.tsx';
import { ParkNote } from './Parks.tsx';
import { creditOf, nameOf } from './Places.tsx';
import type { Panel } from './shared.ts';
import { CampNote, CardHead } from './UnitCard.tsx';

/** The marks on a tile, and a way to add one. */
export function Pins({
  view,
  pins,
  at,
  locked,
  open,
}: Omit<Parameters<typeof TileCard>[0], 'explain' | 'onClose'>) {
  const here = pins.filter((p) => p.at === at);
  const mine = here.some((p) => p.by === view.seat);
  return (
    <>
      {here.map((p) => (
        <p key={p.by} className="pinned">
          <strong>{pinTitle(view, p)}</strong>
          {p.note && `: ${p.note}`}
        </p>
      ))}
      {!locked && (
        <div className="actions">
          <button type="button" onClick={() => open({ at: 'pin', tile: at })}>
            {mine ? 'Change your mark' : 'Put a mark here'}
          </button>
        </div>
      )}
    </>
  );
}

/** Explains a piece of land when nothing else is standing there. */
export function TileCard(props: {
  view: View;
  /** Marks this player wants to see. */
  pins: readonly ViewPin[];
  locked: boolean;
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
        <Pins {...props} />
      </section>
    );
  const wonder = tile.n && NATURAL_WONDERS[tile.n];
  const name = [
    terrainDef(tile.t).name,
    tile.h && 'hills',
    tile.f && FEATURES[tile.f].name.toLowerCase(),
  ].filter(Boolean);
  const resource = tile.r && resourceDef(tile.r);
  const coming = view.disasters?.filter((d) => d.tiles.includes(props.at)) ?? [];
  const fits = resource && resource.improvement;
  const low = view.climate && view.climate.warmth >= 0.05 ? lowAt(view, props.at) : 0;
  return (
    <section className="card">
      <CardHead
        {...props}
        title={
          tile.camp
            ? 'Raider camp'
            : tile.find
              ? 'Abandoned settlement'
              : tile.q
                ? DISTRICTS[tile.q].name
                : wonder
                  ? wonder.name
                  : tile.vo
                    ? VOLCANOES[tile.vo].name
                    : name.join(', ')
        }
        about={
          tile.camp
            ? 'guide:raiders'
            : tile.find
              ? 'guide:exploring'
              : tile.q
                ? `district:${tile.q}`
                : tile.n
                  ? `natural:${tile.n}`
                  : tile.vo
                    ? `volcano:${tile.vo}`
                    : tile.pk
                      ? 'guide:parks'
                      : tile.r
                        ? `resource:${tile.r}`
                        : tile.f
                          ? `land:${tile.f}`
                          : `land:${tile.t}`
        }
      />
      {tile.q ? (
        <DistrictNote view={view} tile={tile} at={props.at} id={tile.q} />
      ) : (
        <p className="numbers">
          <Yields
            of={tileYields(tile, view.you.techs, ABILITIES[view.players[view.seat]!.civ].effects.land)}
          />
        </p>
      )}
      {tile.pk && <ParkNote view={view} at={props.at} />}
      {coming.map((d) => (
        <p key={d.kind} data-tone="bad">
          {DISASTERS[d.kind].signs}. {DISASTERS[d.kind].name} expected when{' '}
          {d.strikes === view.turn ? 'this turn' : `turn ${d.strikes}`} ends. {threatText(d.kind)}
        </p>
      ))}
      {tile.r && (
        <p className="signed">
          <MapSign of={`resource:${tile.r}`} />
          <span>
            {RESOURCES[tile.r].name}
            {fits && tile.i !== fits && `, best used with a ${IMPROVEMENTS[fits].name.toLowerCase()}`}
          </span>
        </p>
      )}
      {tile.x && (
        <p data-tone="bad">
          Nuclear fallout: nothing can be worked here, and units take 10 damage a turn, for{' '}
          {plural(tile.x, 'more turn')}.
        </p>
      )}
      {view.disasters && isVolcano(tile) && (
        <p>A volcano. Its ash can wreck the land around it, and leaves richer soil.</p>
      )}
      {tile.fl ? (
        <p data-tone="bad">
          Under water since the sea rose. Nothing can be built here until it is dry again. Sea Walls in its
          city drain it.
        </p>
      ) : (
        low > 0 && (
          <p>
            Low land. It floods when the sea rises {low === 1 ? 'for the first time' : 'further'}, at +
            {SEA_STEPS[low - 1]} °C, unless its city has Sea Walls.
          </p>
        )
      )}
      {!!tile.dr && (
        <p data-tone="bad">Drought: the land gives a third less food for {plural(tile.dr, 'more turn')}.</p>
      )}
      {!!tile.rs && <p data-tone="good">Richer soil after a flood or ash: +{tile.rs} food</p>}
      {!!tile.dig && (
        <p>Something from the past lies buried here. A Worker can dig it up in {plural(tile.dig, 'turn')}.</p>
      )}
      {tile.find && (
        <p>The first to get here learns something, or finds gold or a map. Send a Scout or any other unit.</p>
      )}
      {tile.camp && <CampNote view={view} at={props.at} open={props.open} />}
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
      <Pins {...props} />
    </section>
  );
}
