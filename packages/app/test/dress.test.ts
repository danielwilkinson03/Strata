import { CIV_IDS, UNITS } from '@strata/engine';
import { describe, expect, it } from 'vitest';
import { DRESS, unitModel } from '../src/map/formation.ts';
import { hasModel, modelNames } from '../src/map/models.ts';

const ON_FOOT = [
  'scout',
  'worker',
  'warrior',
  'spearman',
  'swordsman',
  'archer',
  'pikeman',
  'crossbowman',
  'musketeer',
  'rifleman',
  'infantry',
  'mechanized-infantry',
];
const MOUNTED = ['horseman', 'knight', 'cavalry'];

describe('national dress', () => {
  it('finds a model for every unit of every country, and for raiders and towns', () => {
    for (const type of Object.keys(UNITS))
      for (const civ of [...CIV_IDS, undefined])
        expect(unitModel(type, civ), `${type} of ${civ}`).toBeTruthy();
  });

  it('dresses soldiers for their part of the world, and leaves machines alike', () => {
    expect(unitModel('warrior', 'japan')).toBe('units/east-asian/warrior');
    expect(unitModel('warrior', 'rome')).toBe('units/warrior');
    expect(unitModel('warrior')).toBe('units/warrior');
    expect(unitModel('tank', 'japan')).toBe('units/tank');
  });

  it('has a whole set for each part of the world', () => {
    const early = ['scout', 'worker', 'warrior', 'spearman', 'swordsman', 'archer', 'horseman'];
    // Later soldiers of northern Europe wear what the shared models already show.
    for (const dress of new Set(Object.values(DRESS)))
      for (const type of dress === 'northern' ? early : [...ON_FOOT, ...MOUNTED])
        expect(hasModel(`units/${dress}/${type}`), `${dress} ${type}`).toBe(true);
  });

  it('has no model that no country can show', () => {
    const shown = new Set(CIV_IDS.flatMap((civ) => Object.keys(UNITS).map((type) => unitModel(type, civ))));
    for (const name of modelNames().filter((n) => /^units\/.+\//.test(n)))
      expect(shown, name).toContain(name);
  });

  it('shows generals as their time would, by the calendar', () => {
    const looks = [0, 2, 3, 4, 5, 8].map((era) => unitModel('general', 'japan', era));
    const [horse, officer, car] = ['units/general', 'units/general-officer', 'units/general-car'];
    expect(looks).toEqual([horse, horse, officer, officer, car, car]);
  });

  it("has a model for every country's own unit", () => {
    const own = Object.keys(UNITS).filter((id) => 'replaces' in UNITS[id as keyof typeof UNITS]);
    for (const id of own) expect(hasModel(`units/${id}`), id).toBe(true);
  });
});
