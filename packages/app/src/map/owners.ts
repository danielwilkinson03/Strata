import { ownerLook, type View } from '@strata/engine';

/** Main and trim colours of whoever owns something. */
export const coloursOf = (view: Pick<View, 'players' | 'towns'>, owner: number): readonly [string, string] =>
  ownerLook(view, owner).colours;
