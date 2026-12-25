import { ownerLook, type View, type ViewUnit } from '@strata/engine';

/** Main and trim colours of whoever owns something. */
export const coloursOf = (view: Pick<View, 'players' | 'towns'>, owner: number): readonly [string, string] =>
  ownerLook(view, owner).colours;

/** Peoples on the move belong to nobody, and should not be taken for the raiders whose seat they share. */
const FOLK_COLOURS = ['#e7dcc0', '#7a5c3a'] as const;
export const unitColours = (
  view: Pick<View, 'players' | 'towns'>,
  unit: Pick<ViewUnit, 'owner' | 'type'>,
): readonly [string, string] => (unit.type === 'migrants' ? FOLK_COLOURS : coloursOf(view, unit.owner));
