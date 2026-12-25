/**
 * What each ruler looks like. Where statues, coins, paintings or photographs of someone are well known, these
 * follow them loosely, for the hair, the dress and what is on the head. Everyone else is imagined, in the dress of
 * their time and place. No picture was copied or traced.
 */
import { CIVS, RULERS, type RulerId } from '@strata/engine';
import * as C from './clothes.ts';
import { ear, type Face, face, type Mood, neck } from './face.ts';
import type { Draw } from './hair.ts';
import * as H from './hair.ts';
import * as T from './hats.ts';
import { Defs, el, GOLD, group } from './paint.ts';
import { frame, scene } from './scenes.ts';

interface Look {
  face: Face;
  /** Hair on the cheeks and chin, which goes under the mouth. */
  beard?: Draw;
  moustache?: Draw;
  clothes: readonly Draw[];
  /** Hair first, then what is worn on it. */
  head: readonly Draw[];
  /** Looks the other way. Not for robes and cloaks, which are worn one way round. */
  turned?: boolean;
}

const black = '#1c1412';
const ink = '#17121a';
const white = '#d9d3c9';

/** Someone's face, starting from what is common in one part of the world. */
const from =
  (base: Face) =>
  (own: Partial<Face> = {}): Face => ({ ...base, ...own });
const nile = from({ skin: '#a8704a', brow: '#17100d', kohl: '#15100f', lips: 0.4 });
const roman = from({ skin: '#dba882', brow: '#3b2416', hook: 0.4 });
const malian = from({ skin: '#6a4029', brow: '#120b08', noseWide: 0.8, lips: 0.8, iris: '#2e1a10' });
const eastern = from({ skin: '#e0b186', brow: '#1c1412', smooth: true, iris: '#2e1a10' });
const andean = from({
  skin: '#a96b44',
  brow: '#17100d',
  hook: 0.7,
  noseWide: 0.3,
  iris: '#2e1a10',
  lips: 0.2,
});
const northern = from({ skin: '#ecc3a4', brow: '#6a452a', iris: '#5d7a8c' });
const persian = from({ skin: '#cd9c74', brow: '#1c1412', hook: 0.5, bushy: 0.5 });
const indian = from({ skin: '#a26b45', brow: '#17100d', lips: 0.4, eyes: 0.5, iris: '#2e1a10' });
const greek = from({ skin: '#d7a47c', brow: '#33200f' });
const ethiopian = from({ skin: '#7d4d33', brow: '#120b08', lips: 0.4, eyes: 0.5, iris: '#2e1a10' });
const turkish = from({ skin: '#dcab86', brow: '#33200f', hook: 0.7, noseLong: 0.4 });
const khmer = from({ skin: '#ad7650', brow: '#17100d', lips: 0.8, noseWide: 0.6, iris: '#2e1a10' });
const maya = from({ skin: '#ab6e47', brow: '#17100d', hook: 1, noseLong: 0.5, lips: 0.5, iris: '#2e1a10' });
const aztec = from({
  skin: '#a5683f',
  brow: '#17100d',
  noseWide: 0.4,
  hook: 0.3,
  lips: 0.4,
  iris: '#2e1a10',
});

export const LOOKS: Record<RulerId, Look> = {
  // Egypt
  hatshepsut: {
    face: nile({ woman: true, age: 0.25, rouge: '#a04a3c' }),
    clothes: [C.beadCollar()],
    head: [T.nemes(GOLD, '#2b4a86'), T.falseBeard()],
  },
  'ramesses-ii': {
    face: nile({ age: 0.45, hook: 1, noseLong: 0.5, jaw: 0.3 }),
    clothes: [C.beadCollar(['#a8382a', GOLD, '#2b4a86', GOLD, '#2f8f86'])],
    head: [T.blueCrown()],
    turned: true,
  },
  'thutmose-iii': {
    face: nile({ age: 0.35, hook: 0.7, wide: 0.2, skin: '#9c6540' }),
    clothes: [C.beadCollar(['#2f8f86', GOLD, '#2b4a86', GOLD, '#2f8f86'])],
    head: [T.doubleCrown(), T.falseBeard()],
  },
  'amenhotep-iii': {
    face: nile({ age: 0.5, cheeks: 0.7, lips: 1, eyes: 0.6, wide: 0.3 }),
    clothes: [C.beadCollar(['#a8382a', GOLD, '#2f8f86', '#a8382a', GOLD])],
    head: [T.courtWig()],
    turned: true,
  },
  cleopatra: {
    face: nile({ skin: '#cf9a70', woman: true, age: 0.2, hook: 0.6, noseLong: 0.3, rouge: '#a8433c' }),
    clothes: [C.toga('#e9e2f0', '#6a2a7a', '#efe6da'), C.necklace(3.6, '#f0e6d6')],
    head: [T.queenlyKnot('#3a1f14'), T.earDrop()],
  },
  // Rome
  augustus: {
    face: roman({ age: 0.3, brow: '#7a5230', iris: '#5d7a8c', skin: '#e2b490' }),
    clothes: [C.toga()],
    head: [H.crop('#8a6238', { way: 'fringe', high: 0.1 }), T.laurel()],
  },
  trajan: {
    face: roman({ age: 0.6, wide: 0.2, brow: '#5a4a3c', noseLong: 0.3, lips: -0.4 }),
    clothes: [C.cuirass('#b58a45', '#a3231f')],
    head: [H.crop('#6d5f52', { way: 'fringe', bare: -0.35 })],
  },
  hadrian: {
    face: roman({ age: 0.45, wide: 0.2, cheeks: 0.3 }),
    beard: H.beard('#4a3020', { curled: true }),
    moustache: H.moustache('#4a3020', { thick: 0.5 }),
    clothes: [C.cuirass('#9aa0a8', '#6a2a7a')],
    head: [H.curly('#4a3020', { high: 0.4, size: 9 })],
  },
  'marcus-aurelius': {
    face: roman({ age: 0.65, eyes: 0.6, cheeks: -0.3 }),
    beard: H.beard('#78705e', { long: 0.45, curled: true, tip: 'fork' }),
    moustache: H.moustache('#78705e', { thick: 0.7 }),
    clothes: [C.toga('#efe8da', '#7a1f4a', '#a3231f')],
    head: [H.curly('#78705e', { high: 0.5, size: 7 })],
  },
  constantine: {
    face: roman({ age: 0.45, eyes: 1, hook: 1, noseLong: 0.4, jaw: 0.7, chin: 0.4 }),
    clothes: [C.cloak('#5a2468', { inner: '#efe6d6', pin: '#b0302a' })],
    head: [H.crop('#4a3020', { way: 'fringe', down: 0.3 }), T.jewelBand()],
  },
  // Mali
  'mansa-musa': {
    face: malian({ age: 0.45 }),
    beard: H.beard(black, { tip: 'point', thin: 0.1 }),
    moustache: H.moustache(black, { thick: 0.2 }),
    clothes: [C.wideRobe('#e8dfc8', GOLD, '#2f6f5a'), C.necklace(4.4, GOLD)],
    head: [
      T.turban('#efe6d6', { high: 0.1, wide: 0.1 }),
      T.crown({ at: 102, out: 9, tall: 30, points: 'fleur', gems: ['#3f8f5a', '#b0302a'] }),
    ],
  },
  sundiata: {
    face: malian({ age: 0.25, jaw: 0.6, skin: '#5c3522' }),
    moustache: H.moustache(black, { thick: 0.1 }),
    beard: H.beard(black, { chin: true, thin: 0.3 }),
    clothes: [C.wideRobe('#8a5a2c', '#efe4cf'), C.necklace(5, '#efe4cf', '#b0402a', '#efe4cf')],
    head: [T.hunterCap()],
  },
  'mansa-uli': {
    face: malian({ age: 0.4, wide: -0.3, skin: '#74482e' }),
    beard: H.beard(black, { long: 0.12 }),
    moustache: H.moustache(black, { thick: 0.4 }),
    clothes: [C.wideRobe('#efe8da', '#2f6f86', '#efe8da')],
    head: [T.turban('#efe8da', { high: 0.4, wide: 0.35, tail: true })],
  },
  sakura: {
    face: malian({ age: 0.5, jaw: 0.7, wide: 0.4, skin: '#543020' }),
    beard: H.beard(black, { thin: 0.35 }),
    moustache: H.moustache(black, { thick: 0.5 }),
    clothes: [C.wideRobe('#23406a', '#d9a336', '#8f2f24')],
    head: [T.wrappedHelm('#a3401f')],
  },
  sulayman: {
    face: malian({ age: 0.75, cheeks: -0.5 }),
    beard: H.beard('#8f8780', { long: 0.15 }),
    moustache: H.moustache('#8f8780', { thick: 0.3 }),
    clothes: [C.tunic('#a3231f', GOLD, { deep: 0.4 }), C.chain('#3f8f5a')],
    head: [H.curly('#5a504a', { size: 4, high: -0.2 }), T.skullcap(GOLD, GOLD)],
    turned: true,
  },
  // Japan
  'tokugawa-ieyasu': {
    face: eastern({ age: 0.75, wide: 0.9, cheeks: 1, jaw: 0.5, brow: '#3a3230' }),
    beard: H.beard('#4a423e', { chin: true, tip: 'point', thin: 0.2 }),
    moustache: H.moustache('#4a423e', { thick: 0.15, long: 0.2, up: -0.3 }),
    clothes: [C.crossed('#1f1b24', ['#f0e8da', '#a3231f'])],
    head: [H.crop('#2a2422'), T.courtCap()],
  },
  suiko: {
    face: eastern({ woman: true, age: 0.4, rouge: '#b8332f' }),
    clothes: [C.crossed('#a3231f', ['#f0e8da', '#d9a336'], { edge: '#2f6f5a' })],
    head: [H.long(ink, { to: 290 }), H.crop(ink, { high: 0.5, bare: -0.3 }), T.sunCrown()],
  },
  yoritomo: {
    face: eastern({ age: 0.35, wide: -0.3, noseLong: 0.4, hook: 0.3 }),
    beard: H.beard(ink, { chin: true, tip: 'point', thin: 0.4 }),
    moustache: H.moustache(ink, { thick: 0 }),
    clothes: [C.crossed('#201d2a', ['#f0e8da', '#6a2a3a'], { edge: '#201d2a' })],
    head: [H.crop(ink), T.tallCap()],
  },
  hideyoshi: {
    face: eastern({ age: 0.8, cheeks: -1, wide: -0.4, chin: -0.3, jaw: -0.4 }),
    beard: H.beard('#5a524c', { chin: true, tip: 'point', long: 0.25, thin: 0.4 }),
    moustache: H.moustache('#5a524c', { thick: 0.1, long: 0.3, up: -0.4 }),
    clothes: [C.crossed('#e6dcc4', ['#f0e8da', '#d9a336'], { edge: GOLD })],
    head: [H.crop('#2a2422'), T.courtCap({ wings: true })],
  },
  meiji: {
    face: eastern({ age: 0.45, wide: 0.3, lips: 0.5, bushy: 0.7 }),
    beard: H.beard(ink, { chin: true, tip: 'round', long: 0.12 }),
    moustache: H.moustache(ink, { thick: 0.6, long: 0.25 }),
    clothes: [C.uniform('#1b1f33', { collar: '#1b1f33', sash: '#b0302a', medals: 4 })],
    head: [H.crop(ink, { way: 'side', high: 0.15, bare: 0.1 })],
    turned: true,
  },
  // Inca
  pachacuti: {
    face: andean({ age: 0.5, jaw: 0.4 }),
    clothes: [C.incaTunic('#8f2f24', undefined, '#a3231f')],
    head: [H.crop(black, { down: 0.6 }), T.incaFringe({ gold: true, helmet: '#c9a24a' }), T.earDisc()],
  },
  'topa-inca': {
    face: andean({ age: 0.35, wide: -0.2, skin: '#b3764e' }),
    clothes: [C.incaTunic('#2f5f8a', ['#2f5f8a', '#efe6d6', '#1d1a20', '#d9a336'], '#23406a')],
    head: [
      T.incaFringe({ braid: ['#2f5f8a', '#efe6d6', '#b0302a'], feathers: ['#d9a336', '#2f5f8a', '#d9a336'] }),
      T.earDisc(),
    ],
  },
  'viracocha-inca': {
    face: andean({ age: 0.85, cheeks: -0.5, brow: '#5a504a' }),
    clothes: [C.incaTunic('#efe6d6', ['#efe6d6', '#8a5a2c', '#b0302a', '#1d1a20'], '#c9b58a')],
    head: [
      T.incaFringe({ braid: ['#efe6d6', '#8a5a2c', '#b0302a'], feathers: ['#f2ead8', '#8a5a2c'] }),
      T.earDisc(),
    ],
    turned: true,
  },
  'huayna-capac': {
    face: andean({ age: 0.55, wide: 0.5, cheeks: 0.6 }),
    clothes: [
      C.incaTunic('#2f6f5a', ['#2f6f5a', '#d9a336', '#efe6d6', '#b0302a'], '#1f5040'),
      C.chain('#3f8f5a'),
    ],
    head: [
      T.incaFringe({
        braid: ['#2f8f5a', '#d9a336', '#b0302a'],
        feathers: ['#2f8f5a', '#d9a336', '#b0302a', '#d9a336', '#2f8f5a'],
        gold: true,
      }),
      T.earDisc(),
    ],
    turned: true,
  },
  'manco-inca': {
    face: andean({ age: 0.15, wide: -0.1, jaw: 0.3 }),
    clothes: [C.armour('#8a6a3a', { lace: '#d9a336' })],
    head: [
      H.long(black, { to: 226, wide: -0.2 }),
      H.crop(black, { down: 0.6 }),
      T.incaFringe({
        helmet: '#8f2f24',
        braid: ['#1d1a20', '#d9a336', '#efe6d6'],
        feathers: ['#b0302a', '#f2ead8'],
      }),
      T.earDisc(),
    ],
  },
  // England
  'elizabeth-i': {
    face: northern({
      skin: '#f3d9c6',
      woman: true,
      age: 0.35,
      brow: '#b06a3c',
      noseLong: 0.4,
      hook: 0.5,
      rouge: '#b83a34',
      cheeks: -0.2,
      iris: '#4a3524',
    }),
    clothes: [C.ruff('#6a1f2a', { open: true })],
    head: [
      H.curly('#b4552a', { high: 0.7, bare: 0.25, size: 6 }),
      T.hairJewels(),
      T.crown({ at: 72, out: -26, count: 5, tall: 18, points: 'leaf' }),
      T.earDrop(),
    ],
  },
  alfred: {
    face: northern({ age: 0.4, brow: '#8a6238' }),
    beard: H.beard('#8a5a30', { long: 0.2 }),
    moustache: H.moustache('#8a5a30', { thick: 0.6, up: -0.2 }),
    clothes: [C.cloak('#2f5a3a', { inner: '#c9a86a' })],
    head: [
      H.long('#9a6a38', { to: 240, wide: -0.1, wave: 0.6 }),
      H.crop('#9a6a38', { high: 0.1 }),
      T.circlet('#3f8f5a'),
    ],
  },
  'william-i': {
    face: northern({ age: 0.5, wide: 0.6, jaw: 0.8, brow: '#5a3520', bushy: 0.8 }),
    moustache: H.moustache('#6a4022', { thick: 0.7, up: -0.1 }),
    clothes: [C.cloak('#8f2f24', { inner: '#7e868e' })],
    head: [T.mailHood(), T.nasalHelm()],
  },
  'henry-vii': {
    face: northern({ age: 0.65, wide: -0.5, cheeks: -0.7, noseLong: 0.4, brow: '#5a4030', lips: -0.7 }),
    clothes: [C.cloak('#a3231f', { side: false, fur: '#d9cfc0', inner: '#1d1a20' }), C.chain('#b0302a')],
    head: [
      H.long('#6a4a34', { to: 226, wide: -0.2, wave: 0.4 }),
      H.crop('#6a4a34', { down: 0.8 }),
      T.flatCap({ fold: '#2a2430' }),
    ],
  },
  victoria: {
    face: northern({
      skin: '#f0cdb8',
      woman: true,
      age: 0.85,
      wide: 0.7,
      cheeks: 1,
      chin: -0.5,
      brow: '#a09488',
    }),
    clothes: [C.gown('#1f1c26', { high: true, sash: '#2d6ea8', star: true }), C.necklace(4, '#e8eef4')],
    head: [H.crop('#a59c92', { down: 0.2 }), T.smallCrown('#f4efe6'), T.earDrop('#e8eef4')],
    turned: true,
  },
  // Persia
  cyrus: {
    face: persian({ age: 0.45 }),
    beard: H.beard(black, { long: 0.55, tip: 'square', curled: true }),
    moustache: H.moustache(black, { thick: 0.7 }),
    clothes: [C.tunic('#6a2a6a', GOLD), C.necklace(5)],
    head: [H.long(black, { to: 232, wide: 0.4 }), H.curly(black, { down: 0.8, size: 6 }), T.fluted()],
    turned: true,
  },
  darius: {
    face: persian({ age: 0.5, noseLong: 0.4 }),
    beard: H.beard('#241812', { long: 1, tip: 'square', curled: true }),
    moustache: H.moustache('#241812', { thick: 0.9, long: 0.4 }),
    clothes: [C.tunic('#23508a', GOLD), C.cloak('#8f2f5a', { inner: '#23508a', side: false })],
    head: [
      H.long('#241812', { to: 232, wide: 0.6 }),
      H.curly('#241812', { down: 1, size: 6 }),
      T.battlements(),
    ],
  },
  'shapur-i': {
    face: persian({ age: 0.4, jaw: 0.4 }),
    beard: H.beard('#2a1a12', { long: 0.4, tip: 'point' }),
    moustache: H.moustache('#2a1a12', { thick: 0.8, long: 0.6, up: 0.3 }),
    clothes: [C.cloak('#b23a5a', { inner: '#d8b45a', side: false }), C.necklace(6, '#f0e6d6')],
    head: [
      H.long('#2a1a12', { to: 240, wide: 1.2, wave: 0.6 }),
      H.crop('#2a1a12', { down: 1 }),
      T.sasanian({ ball: '#b23a5a' }),
      T.earDrop('#f0e6d6', 1.4),
    ],
  },
  'khosrow-i': {
    face: persian({ age: 0.65, brow: '#4a3a30' }),
    beard: H.beard('#5a4638', { long: 0.35 }),
    moustache: H.moustache('#5a4638', { thick: 0.7, long: 0.5, up: 0.2 }),
    clothes: [C.kaftan('#2d5f8a', { pattern: GOLD }), C.necklace(6, '#f0e6d6')],
    head: [
      H.long('#4a382c', { to: 236, wide: 0.9, wave: 0.5 }),
      H.crop('#4a382c', { down: 0.9 }),
      T.sasanian({ wings: true, ball: '#2d5f8a' }),
      T.earDrop('#f0e6d6', 1.4),
    ],
    turned: true,
  },
  abbas: {
    face: persian({ age: 0.4, wide: -0.1, skin: '#d6a57e' }),
    moustache: H.moustache(black, { thick: 0.75, long: 1, up: -0.35 }),
    clothes: [C.kaftan('#c9702f', { fur: '#4a3022', pattern: '#efe6d6' })],
    head: [
      H.crop(black),
      T.turban('#b0302a', { high: 0.45, wide: 0.7, stripe: '#efe6d6', plume: '#efe9df', gem: '#3f8f5a' }),
    ],
  },
  // Maurya
  ashoka: {
    face: indian({ age: 0.5, wide: 0.4, cheeks: 0.4 }),
    moustache: H.moustache(black, { thick: 0.5, up: 0.2 }),
    clothes: [C.bareChest({ sash: '#e8dcc0' })],
    head: [
      H.crop(black, { down: 0.5 }),
      T.turban('#d9c8a0', { high: 0.15, wide: 0.25, knot: true, gold: true }),
      T.earDisc(GOLD, 12),
    ],
  },
  chandragupta: {
    face: indian({ age: 0.2, jaw: 0.4, skin: '#935d3a' }),
    moustache: H.moustache(black, { thick: 0.4, long: 0.4, up: 0.8 }),
    clothes: [C.bareChest({ sash: '#a3231f', gem: '#3f8f5a' })],
    head: [
      H.long(black, { to: 244, wide: 0.1 }),
      H.crop(black, { down: 0.6 }),
      T.crown({ points: 'leaf', tall: 34, gems: ['#b0302a', '#3f8f5a'] }),
      T.earDisc(GOLD, 11),
    ],
  },
  bindusara: {
    face: indian({ age: 0.6, cheeks: 0.7, wide: 0.6, brow: '#3a302a' }),
    beard: H.beard('#4a4038', { thin: 0.1 }),
    moustache: H.moustache('#4a4038', { thick: 0.7, up: 0.3 }),
    clothes: [C.bareChest({ sash: '#2f6f86' })],
    head: [
      H.crop('#3a302a', { down: 0.4 }),
      T.turban('#8f2f5a', { high: 0.35, wide: 0.4, gem: '#3f8f5a', gold: true }),
      T.earDisc(GOLD, 11),
    ],
  },
  dasharatha: {
    face: indian({ age: 0.3, wide: -0.4 }),
    clothes: [C.bareChest({ sash: '#c9702f', gem: '#2d6ea8' })],
    head: [
      H.crop(black, { down: 0.6 }),
      T.turban('#c9702f', { high: 0.05, wide: 0.1, knot: true, gem: '#2d6ea8' }),
      T.earDisc(GOLD, 11),
    ],
  },
  samprati: {
    face: indian({ age: 0.4, skin: '#b47c54', noseLong: 0.3 }),
    moustache: H.moustache(black, { thick: 0.15 }),
    clothes: [C.toga('#f0e8d8', GOLD, '#f0e8d8'), C.necklace(4.4, '#f0e6d6', '#b0302a')],
    head: [
      H.long(black, { to: 236 }),
      H.crop(black, { down: 0.6 }),
      T.khmerCrown({ cone: 'round', gems: '#3f8f5a' }),
      T.earDisc(GOLD, 11),
    ],
  },
  // Greece
  pericles: {
    face: greek({ age: 0.5 }),
    beard: H.beard('#4a3020', { curled: true, long: 0.1 }),
    moustache: H.moustache('#4a3020', { thick: 0.4 }),
    clothes: [C.cloak('#23508a', { inner: '#efe8da' })],
    head: [H.curly('#4a3020'), T.corinthian()],
  },
  alexander: {
    face: greek({ age: 0.05, skin: '#e2b088', brow: '#8a5a2a', iris: '#5d7a8c', eyes: 0.5 }),
    clothes: [C.cuirass('#c9a24a', '#6a2a7a')],
    head: [
      H.long('#a8743a', { to: 236, wide: 0.2, wave: 1 }),
      H.crop('#a8743a', { high: 0.85, down: 0.9, bare: 0.15 }),
      T.ribbonBand('#efe7d8'),
    ],
  },
  solon: {
    face: greek({ age: 0.9, brow: '#a59c92', cheeks: -0.4 }),
    beard: H.beard(white, { long: 0.75, wide: 0.3 }),
    moustache: H.moustache(white, { thick: 0.7, up: -0.4 }),
    clothes: [C.toga('#e4dcc8', '#8a6a4a', '#e4dcc8')],
    head: [H.crop(white, { bare: 1.6, down: 0.5 })],
  },
  themistocles: {
    face: greek({ age: 0.5, wide: 0.9, jaw: 0.9, noseWide: 0.6, bushy: 0.8, cheeks: 0.3 }),
    beard: H.beard('#33200f', { curled: true }),
    moustache: H.moustache('#33200f', { thick: 0.6 }),
    clothes: [C.cuirass('#a9793a', '#2f6f86')],
    head: [H.curly('#33200f', { high: -0.1, size: 6 })],
  },
  kapodistrias: {
    face: greek({ age: 0.7, brow: '#5a504a', wide: -0.4, eyes: 0.6, hook: 0.5, noseLong: 0.4 }),
    clothes: [C.suit('#22283a', { tie: 'cravat', waistcoat: '#efe6d6' })],
    head: [H.crop('#a59c92', { way: 'side', high: 0.5, bare: 0.3 }), H.whiskers('#a59c92', 0.1)],
  },
  // China
  taizong: {
    face: eastern({ age: 0.45, wide: 0.7, cheeks: 0.5, bushy: 0.5 }),
    beard: H.beard(ink, { chin: true, long: 0.35, tip: 'point' }),
    moustache: H.moustache(ink, { thick: 0.5, long: 0.7, up: 0.9 }),
    clothes: [C.dragonRobe('#d9a02a')],
    head: [H.crop(ink), T.gauzeCap({ wings: 'soft' })],
  },
  'qin-shi-huang': {
    face: eastern({ age: 0.45, wide: 0.6, hook: 0.6, bushy: 0.8, jaw: 0.4 }),
    beard: H.beard(ink, { long: 0.5, tip: 'point' }),
    moustache: H.moustache(ink, { thick: 0.5, long: 0.6, up: -0.3 }),
    clothes: [C.crossed('#1f1b22', ['#f0e8da', '#a3231f'], { edge: '#a3231f' })],
    head: [H.crop(ink), T.beadedBoard()],
  },
  'wu-zetian': {
    face: eastern({ woman: true, age: 0.35, wide: 0.5, cheeks: 0.6, rouge: '#c0302c' }),
    clothes: [
      C.crossed('#d9a02a', ['#f0e8da', '#a3231f'], { edge: '#a3231f' }),
      C.necklace(4.6, '#f0e6d6', '#3f8f7a'),
    ],
    head: [T.phoenixHair()],
  },
  yongle: {
    face: eastern({ age: 0.5, wide: 0.5, jaw: 0.5, skin: '#d6a379' }),
    beard: H.beard(ink, { chin: true, long: 0.9, tip: 'fork', thin: 0.15 }),
    moustache: H.moustache(ink, { thick: 0.4, long: 0.9, up: -0.9 }),
    clothes: [C.dragonRobe('#e0a92c', { cloud: '#b0302a' })],
    head: [H.crop(ink), T.gauzeCap({ wings: 'up', gold: true })],
    turned: true,
  },
  kangxi: {
    face: eastern({ age: 0.65, wide: -0.3, cheeks: -0.5, noseLong: 0.4 }),
    beard: H.beard('#4a423e', { chin: true, tip: 'point', thin: 0.4, long: 0.2 }),
    moustache: H.moustache('#4a423e', { thick: 0.05, long: 0.5, up: -0.7 }),
    clothes: [C.dragonRobe('#2b4a86', { cloud: '#d9a336' }), C.chain('#b0302a')],
    head: [T.furHat()],
  },
  // Ethiopia
  'menelik-ii': {
    face: ethiopian({ age: 0.55, wide: 0.5, noseWide: 0.6, cheeks: 0.4 }),
    beard: H.beard('#2a2220', { wide: 0.2 }),
    moustache: H.moustache('#2a2220', { thick: 0.5 }),
    clothes: [C.cloak('#1d1a26', { side: false, fur: '#c98a35', inner: '#efe6d6' })],
    head: [H.curly('#2a2220', { size: 4 }), T.brimHat()],
  },
  ezana: {
    face: ethiopian({ age: 0.1, eyes: 1, wide: -0.3 }),
    clothes: [C.toga('#efe8da', GOLD, '#efe8da'), C.necklace(5)],
    head: [
      T.headcloth('#efe6d6', GOLD),
      T.crown({ at: 96, out: 6, points: 'spike', count: 7, tall: 24 }),
      T.earDrop(GOLD),
    ],
  },
  lalibela: {
    face: ethiopian({ age: 0.55, eyes: 0.8 }),
    beard: H.beard('#3a302c', { long: 0.2 }),
    moustache: H.moustache('#3a302c', { thick: 0.4 }),
    clothes: [C.toga('#f4efe4', '#3f8f5a', '#f4efe4')],
    head: [
      T.turban('#f4efe4', { high: 0.5, wide: 0.4 }),
      T.crown({ at: 100, out: 7, points: 'fleur', count: 3, tall: 30, gems: ['#3f8f5a'] }),
    ],
  },
  'zara-yaqob': {
    face: ethiopian({ age: 0.7, cheeks: -0.5, noseLong: 0.3, skin: '#6d412a' }),
    beard: H.beard('#6a605a', { long: 0.5, tip: 'point' }),
    moustache: H.moustache('#6a605a', { thick: 0.5 }),
    clothes: [C.kaftan('#5a2468', { pattern: GOLD }), C.necklace(5)],
    head: [T.tieredCrown({ cloth: '#efe9df', tiers: 3 })],
  },
  'tewodros-ii': {
    face: ethiopian({ age: 0.35, hook: 0.3, cheeks: -0.3 }),
    beard: H.beard(black, { chin: true, thin: 0.2 }),
    moustache: H.moustache(black, { thick: 0.35 }),
    clothes: [C.toga('#efe8da', '#a3231f', '#efe8da')],
    head: [T.cornrows('#17110f')],
  },
  // Ottomans
  suleiman: {
    face: turkish({ age: 0.5, wide: -0.6, noseLong: 0.8, hook: 1, cheeks: -0.4 }),
    beard: H.beard('#33241a', {}),
    moustache: H.moustache('#33241a', { thick: 0.7, long: 0.8 }),
    clothes: [C.kaftan('#23508a', { fur: '#4a3022', pattern: GOLD })],
    head: [T.turban('#f0e9dc', { high: 1, wide: 0.9, cap: '#a3231f', plume: '#1d1512', gem: '#b0302a' })],
  },
  'mehmed-ii': {
    face: turkish({ age: 0.45, noseLong: 0.9, hook: 1, wide: -0.2, brow: '#5a3520', lips: 0.3 }),
    beard: H.beard('#7a4a26', { tip: 'point', long: 0.1 }),
    moustache: H.moustache('#7a4a26', { thick: 0.5 }),
    clothes: [C.kaftan('#a3231f', { fur: '#7a5a3c' })],
    head: [T.turban('#f0e9dc', { high: 0.6, wide: 0.7, cap: '#a3231f' })],
  },
  'osman-i': {
    face: turkish({ age: 0.5, bushy: 0.8, wide: 0.3 }),
    beard: H.beard(black, { long: 0.35 }),
    moustache: H.moustache(black, { thick: 0.7 }),
    clothes: [C.kaftan('#2f5a3a', { fur: '#5a4632' })],
    head: [T.turban('#e4d8bc', { high: 0.45, wide: 0.5, cap: '#8f2f24', stripe: '#c9b58a' })],
    turned: true,
  },
  'selim-i': {
    face: turkish({ age: 0.45, wide: 0.5, jaw: 0.5, bushy: 1 }),
    moustache: H.moustache(black, { thick: 1, long: 1, up: 0.25 }),
    clothes: [C.kaftan('#5a1f2a', { pattern: GOLD, fur: '#241c1a' })],
    head: [
      T.turban('#f0e9dc', {
        high: 0.7,
        wide: 0.75,
        cap: '#a3231f',
        gem: '#3f8f5a',
        gold: true,
        plume: '#8a2a1c',
      }),
    ],
    turned: true,
  },
  'mahmud-ii': {
    face: turkish({ age: 0.45, wide: 0.2, eyes: 0.4 }),
    beard: H.beard(black, { wide: 0.1 }),
    moustache: H.moustache(black, { thick: 0.5 }),
    clothes: [
      C.uniform('#1d2a4a', { collar: '#1d2a4a', medals: 1 }),
      C.cloak('#1d2a4a', { side: false, inner: '#1d2a4a', pin: '#8fb6d8' }),
    ],
    head: [H.crop(black), T.fez('#8fb6d8')],
    turned: true,
  },
  // France
  'louis-xiv': {
    face: northern({ age: 0.5, noseLong: 0.5, hook: 0.7, brow: '#33200f', cheeks: 0.2, iris: '#4a3524' }),
    moustache: H.moustache('#33200f', { thick: 0 }),
    clothes: [C.suit('#23406a', { tie: 'lace', waistcoat: '#a3231f' })],
    head: [H.wig('#33200f')],
  },
  napoleon: {
    face: northern({ age: 0.35, brow: '#3b2416', wide: 0.2, chin: 0.2, skin: '#e8c0a0' }),
    clothes: [C.uniform('#1f2f55', { lapel: '#efe9df', cravat: true, medals: 2 })],
    head: [H.crop('#3b2416', { way: 'fringe' }), T.bicorne()],
    turned: true,
  },
  'philip-ii': {
    face: northern({ age: 0.5, wide: 0.4, brow: '#6a4022', cheeks: 0.4 }),
    beard: H.beard('#7a4a26', { thin: 0.1 }),
    moustache: H.moustache('#7a4a26', { thick: 0.5 }),
    clothes: [C.cloak('#2b4a9a', { inner: '#a3231f', side: false, fur: '#efe9df' })],
    head: [
      H.long('#7a4a26', { to: 228, wave: 0.7 }),
      H.crop('#7a4a26', { down: 0.8, bare: 0.4 }),
      T.crown({ points: 'fleur', tall: 32, gems: ['#2d6ea8', '#b0302a'] }),
    ],
  },
  'francis-i': {
    face: northern({ age: 0.35, noseLong: 1, hook: 0.5, brow: '#33200f', wide: 0.2, iris: '#4a3524' }),
    beard: H.beard('#3b2416', { thin: 0.05 }),
    moustache: H.moustache('#3b2416', { thick: 0.35 }),
    clothes: [
      C.gown('#d8cdb8', { high: true, lace: '#1d1a20' }),
      C.cloak('#1d1a20', { side: false, inner: '#e8dcc4' }),
      C.chain(),
    ],
    head: [
      H.long('#3b2416', { to: 218, wide: -0.3 }),
      H.crop('#3b2416', { down: 0.9 }),
      T.flatCap({ plume: '#efe9df', gem: '#b0302a' }),
    ],
    turned: true,
  },
  'henry-iv': {
    face: northern({ age: 0.75, hook: 1, noseLong: 0.7, brow: '#8f8780', skin: '#e6b896' }),
    beard: H.beard('#cfc8bd', { wide: 0.2, long: 0.1 }),
    moustache: H.moustache('#cfc8bd', { thick: 0.6, long: 0.5, up: 1 }),
    clothes: [C.ruff('#1d1a20', { trim: '#8f8780', gems: '#2d6ea8' })],
    head: [H.crop('#a59c92', { high: 0.35, bare: 0.4 })],
    turned: true,
  },
  // Khmer
  'jayavarman-vii': {
    face: khmer({ age: 0.4, wide: 0.7, cheeks: 0.4, lips: 1 }),
    clothes: [C.bareChest({ sash: '#c9702f' })],
    head: [T.khmerCrown({ cone: 'knot' })],
  },
  'suryavarman-ii': {
    face: khmer({ age: 0.3, jaw: 0.3 }),
    clothes: [C.bareChest({})],
    head: [T.khmerCrown({}), T.earDrop(GOLD, 1.6)],
    turned: true,
  },
  'jayavarman-ii': {
    face: khmer({ age: 0.5, skin: '#9c6540' }),
    beard: H.beard(black, { chin: true, thin: 0.1, tip: 'point' }),
    moustache: H.moustache(black, { thick: 0.2 }),
    clothes: [C.bareChest({ sash: '#efe6d6', gem: '#2d6ea8' })],
    head: [H.long(black, { to: 230 }), T.khmerCrown({ cone: 'round', gems: '#2d6ea8' }), T.earDisc(GOLD, 11)],
  },
  'yasovarman-i': {
    face: khmer({ age: 0.2, wide: -0.3, eyes: 0.4 }),
    clothes: [C.bareChest({ sash: '#2f6f5a', gem: '#3f8f5a' })],
    head: [T.khmerCrown({ gems: '#3f8f5a' }), T.earDisc(GOLD, 11)],
  },
  'suryavarman-i': {
    face: khmer({ age: 0.65, jaw: 0.6, brow: '#3a302a', cheeks: -0.2 }),
    moustache: H.moustache('#3a302a', { thick: 0.4 }),
    clothes: [C.bareChest({ sash: '#8f2f24' })],
    head: [
      H.crop('#3a302a'),
      T.crown({ points: 'leaf', count: 7, tall: 32, gems: ['#b0302a'] }),
      T.earDisc(GOLD, 12),
    ],
  },
  // Maya
  pakal: {
    face: maya({ age: 0.6, cheeks: -0.3 }),
    clothes: [C.jadeCollar('#c9b58a')],
    head: [T.mayaCrown({ mask: 'flower' }), T.earDisc('#4aa07e')],
  },
  jasaw: {
    face: maya({ age: 0.4, jaw: 0.4 }),
    clothes: [C.jadeCollar('#c98a35')],
    head: [T.mayaCrown({ mask: 'jaguar' }), T.earDisc('#4aa07e')],
    turned: true,
  },
  yuknoom: {
    face: maya({ age: 0.7, wide: 0.4, skin: '#9c6240' }),
    clothes: [C.jadeCollar('#8f2f24')],
    head: [T.mayaCrown({ mask: 'jade', plume: ['#23508a', '#2f8f86', '#1f8a62'] }), T.earDisc('#4aa07e')],
    turned: true,
  },
  'lady-six-sky': {
    face: maya({ woman: true, age: 0.3, hook: 0.6, noseLong: 0.2, rouge: '#a8433c' }),
    clothes: [C.jadeCollar('#2f7f6c')],
    head: [H.long(ink, { to: 262 }), T.mayaCrown({ mask: 'net' }), T.earDisc('#4aa07e')],
  },
  uaxaclajuun: {
    face: maya({ age: 0.45, wide: 0.3, cheeks: 0.4 }),
    clothes: [C.jadeCollar('#6a4a7a')],
    head: [H.crop(ink, { down: 0.4 }), T.mayaCrown({ mask: 'none', wrap: '#d8c79a' }), T.earDisc('#4aa07e')],
    turned: true,
  },
  // Aztecs
  'moctezuma-i': {
    face: aztec({ age: 0.55 }),
    clothes: [C.knotted('#2f8f86')],
    head: [T.turquoiseCrown({}), T.earDisc('#2fa39a', 11)],
  },
  ahuitzotl: {
    face: aztec({ age: 0.35, jaw: 0.8, wide: 0.5, bushy: 0.5 }),
    clothes: [C.knotted('#a3401f', '#1d1a20', '#efe6d6')],
    head: [T.turquoiseCrown({ plume: ['#1f8a62', '#2ba277', '#17705a'], fan: 15 }), T.earDisc(GOLD, 11)],
  },
  itzcoatl: {
    face: aztec({ age: 0.65, cheeks: -0.5, noseLong: 0.4, brow: '#3a302a' }),
    clothes: [C.knotted('#2a2430', '#2fa39a', '#8d949c'), C.necklace(5, '#2fa39a', '#1d1a20')],
    head: [T.turquoiseCrown({ beast: 'eagle', plume: ['#efe6d6', '#6a4a30'] }), T.earDisc('#2a2430', 11)],
  },
  nezahualcoyotl: {
    face: aztec({ age: 0.5, wide: -0.3, eyes: 0.4 }),
    clothes: [C.knotted('#e4d8bc', '#23508a', '#2f8f86'), C.necklace(5, '#4aa07e')],
    head: [T.turquoiseCrown({ beast: 'coyote' }), T.earDisc(GOLD, 11)],
  },
  axayacatl: {
    face: aztec({ age: 0.15, cheeks: 0.2 }),
    clothes: [C.knotted('#23508a', '#d9a336', '#efe6d6')],
    head: [T.turquoiseCrown({ plume: ['#b0302a', '#d9a336', '#b0302a'], fan: 13 }), T.earDisc('#2fa39a', 11)],
  },
  // Korea
  sejong: {
    face: eastern({ age: 0.45, wide: 0.6, cheeks: 0.6 }),
    beard: H.beard(ink, { chin: true, long: 0.3, tip: 'point' }),
    moustache: H.moustache(ink, { thick: 0.25, long: 0.2, up: -0.3 }),
    clothes: [C.dragonRobe('#b0261f')],
    head: [H.crop(ink), T.gauzeCap({ wings: 'up' })],
    turned: true,
  },
  seondeok: {
    face: eastern({ woman: true, age: 0.3, rouge: '#b8332f' }),
    clothes: [C.crossed('#7a2a5a', ['#f0e8da', '#d9a336'], { edge: GOLD }), C.necklace(5, '#4f9a78', GOLD)],
    head: [H.long(ink, { to: 270 }), H.crop(ink, { high: 0.3, bare: -0.3 }), T.goldTrees()],
  },
  gwanggaeto: {
    face: eastern({ age: 0.2, jaw: 0.6, bushy: 0.7, skin: '#d6a379' }),
    beard: H.beard(ink, { chin: true, thin: 0.1 }),
    moustache: H.moustache(ink, { thick: 0.3 }),
    clothes: [C.armour('#7c828c', { lace: '#a3231f' })],
    head: [T.lamellarHelm()],
  },
  'wang-geon': {
    face: eastern({ age: 0.5, wide: 0.7, cheeks: 0.5, eyes: 0.3 }),
    beard: H.beard(ink, { long: 0.15, thin: 0.1 }),
    moustache: H.moustache(ink, { thick: 0.4, long: 0.3 }),
    clothes: [C.crossed('#5a2468', ['#f0e8da', '#a3231f'], { edge: '#1f1b22' })],
    head: [H.crop(ink), T.ribbedCrown()],
  },
  jeongjo: {
    face: eastern({ age: 0.4, wide: 0.3, jaw: 0.4, bushy: 0.4 }),
    beard: H.beard(ink, { chin: true, long: 0.15, tip: 'point' }),
    moustache: H.moustache(ink, { thick: 0.3, long: 0.2 }),
    clothes: [C.dragonRobe('#23508a', { gold: false }), C.armour('#c9a24a', { lace: '#23508a' })],
    head: [H.crop(ink), T.officerHat()],
  },
  // Russia
  catherine: {
    face: northern({
      skin: '#f0cdb8',
      woman: true,
      age: 0.6,
      wide: 0.5,
      cheeks: 0.7,
      brow: '#5a4636',
      rouge: '#b8504a',
    }),
    clothes: [C.gown('#cfc4ac', { sash: '#2d6ea8', star: true }), C.necklace(4)],
    head: [
      H.long('#cfc8bd', { to: 250, wide: -0.4, wave: 0.8 }),
      H.crop('#cfc8bd', { high: 1.1 }),
      T.crown({
        at: 62,
        out: -28,
        count: 5,
        tall: 16,
        points: 'leaf',
        metal: '#d8dade',
        gems: ['#8fb6d8'],
        arches: false,
      }),
      T.earDrop('#e8eef4'),
    ],
    turned: true,
  },
  peter: {
    face: northern({ age: 0.4, brow: '#2a1a12', wide: 0.3, eyes: 0.8, iris: '#3a2417', cheeks: 0.3 }),
    moustache: H.moustache('#2a1a12', { thick: 0.15, up: 0.3 }),
    clothes: [C.armour('#9aa0a8', { plate: true, sash: '#2d6ea8' })],
    head: [
      H.long('#2f1e14', { to: 244, wide: 0.5, wave: 1 }),
      H.crop('#2f1e14', { high: 0.4, down: 1.2, bare: 0.1 }),
    ],
  },
  'ivan-iii': {
    face: northern({ age: 0.65, wide: -0.2, noseLong: 0.5, brow: '#5a4636' }),
    beard: H.beard('#6a4e38', { long: 0.85, wide: 0.1 }),
    moustache: H.moustache('#6a4e38', { thick: 0.8, up: -0.4 }),
    clothes: [C.kaftan('#8f2f24', { pattern: GOLD, fur: '#33241a' })],
    head: [H.long('#6a4e38', { to: 226 }), H.crop('#6a4e38', { down: 0.8 }), T.furCrown()],
  },
  'elizabeth-petrovna': {
    face: northern({
      skin: '#f4d3c0',
      woman: true,
      age: 0.35,
      wide: 0.5,
      cheeks: 0.8,
      brow: '#7a5a40',
      rouge: '#c25a56',
    }),
    clothes: [C.gown('#d98aa0', { sash: '#2d6ea8', star: true }), C.necklace(4.6, '#e8eef4')],
    head: [H.crop('#d9d0c4', { high: 0.7, down: 0.3 }), T.hairJewels('#2d6ea8'), T.earDrop('#e8eef4')],
    turned: true,
  },
  'alexander-ii': {
    face: northern({ age: 0.5, brow: '#4a3424', eyes: 0.5 }),
    moustache: H.moustache('#4a3424', { thick: 0.8, long: 0.7, up: 0.2 }),
    clothes: [C.uniform('#2f4a3a', { collar: '#a3231f', medals: 4, sash: '#2d6ea8' })],
    head: [H.crop('#4a3424', { way: 'side', bare: 0.4 }), H.whiskers('#4a3424', 1)],
    turned: true,
  },
  // Brazil
  'pedro-ii': {
    face: northern({ age: 0.8, wide: 0.3, brow: '#a59c92', noseLong: 0.2, iris: '#5d86a8' }),
    beard: H.beard('#e4dfd6', { long: 0.45, wide: 0.7 }),
    moustache: H.moustache('#e4dfd6', { thick: 1, up: -0.2 }),
    clothes: [C.suit('#1d1a22', { tie: 'bow', chain: true })],
    head: [H.crop('#d9d3c9', { way: 'side', bare: 0.5, high: 0.2 })],
    turned: true,
  },
  'pedro-i': {
    face: northern({ age: 0.15, brow: '#2a1a12', iris: '#33200f', skin: '#e4b592' }),
    moustache: H.moustache('#2a1a12', { thick: 0.3 }),
    clothes: [C.uniform('#1f3f33', { collar: '#d9a336', sash: '#3f8f5a', medals: 3 })],
    head: [H.curly('#2a1a12', { high: 0.4, size: 8 }), H.whiskers('#2a1a12', 0.9)],
    turned: true,
  },
  'john-vi': {
    face: northern({ age: 0.6, wide: 1, cheeks: 1, chin: -0.4, brow: '#8f8780', lips: 0.8, iris: '#4a3524' }),
    clothes: [C.uniform('#23406a', { collar: '#a3231f', sash: '#a3231f', medals: 3, cravat: true })],
    head: [H.crop('#b5aca2', { high: 0.15, bare: 0.2 }), H.whiskers('#b5aca2', 0.2)],
    turned: true,
  },
  isabel: {
    face: northern({ woman: true, age: 0.35, wide: 0.4, cheeks: 0.4, brow: '#a8844a', skin: '#f0cdb4' }),
    clothes: [C.gown('#e6dcc8', { high: true, sash: '#3f8f5a' }), C.necklace(4)],
    head: [H.crop('#b8935a', { high: 0.6, bare: -0.1 }), T.hairJewels('#3f8f5a'), T.earDrop()],
  },
  'rodrigues-alves': {
    face: northern({ age: 0.7, brow: '#5a504a', iris: '#33200f', skin: '#e4b896', cheeks: -0.3 }),
    beard: H.beard('#b5aca2', { chin: true, tip: 'point', long: 0.1 }),
    moustache: H.moustache('#a59c92', { thick: 0.9, long: 0.5, up: 0.3 }),
    clothes: [C.suit('#2a2830', { tie: 'long', tieColour: '#23406a', sash: '#3f8f5a' })],
    head: [H.crop('#a59c92', { way: 'back', bare: 0.8 }), T.glasses()],
  },
  // America
  lincoln: {
    face: northern({
      age: 0.75,
      wide: -0.6,
      cheeks: -1,
      noseLong: 0.7,
      noseWide: 0.4,
      jaw: 0.2,
      chin: 0.4,
      brow: '#241a16',
      bushy: 0.8,
      iris: '#6a7078',
      skin: '#dcb08e',
    }),
    beard: H.beard('#2a201c', { long: 0.12, lip: true }),
    clothes: [C.suit('#1d1b20', { tie: 'bow' })],
    head: [H.crop('#241c18', { way: 'side', high: 0.45, bare: 0.1 })],
  },
  washington: {
    face: northern({
      age: 0.65,
      jaw: 0.7,
      wide: 0.4,
      noseLong: 0.5,
      noseWide: 0.2,
      brow: '#8f8780',
      lips: -0.8,
    }),
    clothes: [C.suit('#1f2f4a', { tie: 'jabot', waistcoat: '#d8c79a' })],
    head: [
      H.long('#d9d3c9', { to: 224, wide: -0.1 }),
      H.crop('#d9d3c9', { high: 0.35, bare: 0.3, down: 0.2 }),
    ],
  },
  jefferson: {
    face: northern({ age: 0.55, wide: -0.3, noseLong: 0.4, chin: 0.4, brow: '#a07a5a', iris: '#6a7a6a' }),
    clothes: [C.suit('#3a2a26', { tie: 'cravat', waistcoat: '#a3231f' })],
    head: [
      H.long('#b08a68', { to: 220, wide: -0.1, wave: 0.3 }),
      H.crop('#b08a68', { way: 'side', high: 0.35, down: 0.3 }),
    ],
    turned: true,
  },
  grant: {
    face: northern({ age: 0.5, wide: 0.4, brow: '#4a3222', bushy: 0.3 }),
    beard: H.beard('#5a3c26', { wide: 0.2 }),
    moustache: H.moustache('#5a3c26', { thick: 0.7, up: -0.2 }),
    clothes: [C.uniform('#1f2a4a', { collar: '#1f2a4a', braid: false })],
    head: [H.crop('#4a3222', { way: 'side', high: 0.1 })],
    turned: true,
  },
  'theodore-roosevelt': {
    face: northern({ age: 0.45, wide: 0.8, jaw: 0.7, cheeks: 0.3, brow: '#6a4a30', iris: '#5d7a8c' }),
    moustache: H.moustache('#7a5636', { thick: 1, long: 0.4, up: -0.35 }),
    clothes: [C.suit('#3a3a42', { tie: 'long', tieColour: '#7a1f2a', chain: true })],
    head: [H.crop('#6a4a30', { way: 'side' }), T.glasses()],
    turned: true,
  },
};

const NOD: Record<Mood, number> = { calm: 0, pleased: 2, wary: -2, angry: -3.5 };
export const WIDTH = 300;
export const HEIGHT = 372;
/** A whole portrait as SVG. `shut` has the eyes closed, for blinking. */
export function paint(id: RulerId, mood: Mood, shut = false): string {
  const { face: f, beard, moustache, clothes, head, turned } = LOOKS[id];
  const d = new Defs();
  const seed = Object.keys(LOOKS).indexOf(id);
  const { civ } = RULERS[id];
  const worn = clothes.map((w) => w(d, f));
  const top = head.map((h) => h(d, f));
  const parts = face(d, f, mood, seed, shut);
  // Nobody holds their head quite like anyone else, and a mood shows in it too.
  const lean = ((seed * 7) % 9) - 4 + NOD[mood];
  const nod = (inside: string): string => group(inside, { transform: `rotate(${lean} 156 250)` });
  const inside = [
    scene(d, civ, CIVS[civ].colours[0], mood),
    // The last thing put on is furthest out, so its back lies behind everything else.
    nod(
      top
        .map((l) => l.back ?? '')
        .reverse()
        .join(''),
    ),
    ...worn.map((l) => l.back ?? ''),
    neck(d, f),
    ...worn.map((l) => l.front ?? ''),
    nod(
      [
        ear(f),
        parts.head,
        beard?.(d, f).front ?? '',
        parts.mouth,
        moustache?.(d, f).front ?? '',
        ...top.map((l) => l.front ?? ''),
      ].join(''),
    ),
    frame(d),
  ].join('');
  return el(
    'svg',
    {
      xmlns: 'http://www.w3.org/2000/svg',
      viewBox: `0 -40 ${WIDTH} ${HEIGHT}`,
      width: WIDTH,
      height: HEIGHT,
    },
    `${d}${turned ? group(inside, { transform: `translate(${WIDTH} 0) scale(-1 1)` }) : inside}`,
  );
}
