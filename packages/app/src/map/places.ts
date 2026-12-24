/** Works out where the names of rivers, ranges, deserts and natural wonders go on the map. */
import { distance, neighbourIn, type PlaceKind, placeTitle, type View, type ViewPlace } from '@strata/engine';
import { type Point, tilePoint, wrap } from './geometry.ts';

export interface PlaceLabel extends Point {
  text: string;
  kind: PlaceKind;
}

/** The tile in the middle of what this player knows of a place. */
export function middleOf(view: Pick<View, 'grid'>, place: Pick<ViewPlace, 'tiles'>): number {
  const far = (i: number) => place.tiles.reduce((sum, o) => sum + distance(view.grid, i, o), 0);
  return place.tiles.map((i) => ({ i, d: far(i) })).reduce((a, b) => (b.d < a.d ? b : a)).i;
}

/** The biggest places come first, because names that do not fit are left out. */
export function placeLabels(view: View): PlaceLabel[] {
  return [...view.places]
    .sort((a, b) => b.tiles.length - a.tiles.length)
    .flatMap((p) => {
      if (!p.name) return [];
      const at = middleOf(view, p);
      let { x, y } = tilePoint(view.grid, at);
      // A river's name lies on the water, which runs along the side of the tile.
      const river = p.kind === 'river' ? (view.tiles[at]?.rv ?? 0) : 0;
      const side = [0, 1, 2, 3, 4, 5].find((d) => (river >> d) % 2 === 1);
      const across = side === undefined ? undefined : neighbourIn(view.grid, at, side);
      if (across !== undefined) {
        const to = tilePoint(view.grid, across);
        x += wrap(view.grid, to.x - x) / 2;
        y += (to.y - y) / 2;
      }
      // Below a wonder, which towers over its own tile.
      if (p.kind === 'wonder') y += 9;
      return [{ x, y, kind: p.kind, text: placeTitle({ kind: p.kind, name: p.name }) }];
    });
}
