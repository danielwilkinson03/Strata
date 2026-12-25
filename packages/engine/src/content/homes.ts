/**
 * Where each country starts on the Earth map with true starting places: its capital, as latitude and longitude
 * in degrees, rounded to about a tenth. `source` is the page the place comes from.
 */
import type { CivId } from './civs.ts';

export interface HomeDef {
  where: readonly [latitude: number, longitude: number];
  source: string;
}
const at = (latitude: number, longitude: number, page: string): HomeDef => ({
  where: [latitude, longitude],
  source: `https://en.wikipedia.org/wiki/${page}`,
});

export const HOMES: Record<CivId, HomeDef> = {
  egypt: at(25.7, 32.6, 'Thebes,_Egypt'),
  rome: at(41.9, 12.5, 'Rome'),
  mali: at(11.4, -8.4, 'Niani,_Guinea'),
  japan: at(35.7, 139.7, 'Tokyo'),
  inca: at(-13.5, -72, 'Cusco'),
  england: at(51.5, -0.1, 'London'),
  persia: at(30.2, 53.2, 'Pasargadae'),
  maurya: at(25.6, 85.1, 'Patna'),
  greece: at(38, 23.7, 'Athens'),
  china: at(34.3, 108.9, 'Xi%27an'),
  ethiopia: at(9, 38.8, 'Addis_Ababa'),
  ottomans: at(41, 29, 'Istanbul'),
  france: at(48.9, 2.4, 'Paris'),
  khmer: at(13.4, 103.9, 'Angkor'),
  maya: at(17.5, -92, 'Palenque'),
  aztec: at(19.4, -99.1, 'Mexico_City'),
  korea: at(37.6, 127, 'Seoul'),
  russia: at(59.9, 30.3, 'Saint_Petersburg'),
  brazil: at(-22.9, -43.2, 'Rio_de_Janeiro'),
  america: at(38.9, -77, 'Washington,_D.C.'),
};
