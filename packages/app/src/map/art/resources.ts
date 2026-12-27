/** Signs for the resources on the land: each one a coloured picture with its own outline. See /icons.html. */
import { RESOURCES, type ResourceId } from '@strata/engine';
import { INK } from './pen.ts';
import type { Stamp } from './stamp.ts';

const WHITE = 0xffffff;
const LEAF = 0x4f9a3a;

const PICTURES: Record<ResourceId, (s: Stamp) => unknown> = {
  // ---- Food ----
  wheat: (s) => {
    s.line('M24 46V20', 3, 0xb07f1e);
    for (const y of [32, 23, 14])
      s.fill(`M23 ${y}Q10 ${y} 9 ${y - 12}Q22 ${y - 12} 23 ${y}Z`, 0xf5bf2f).fill(
        `M25 ${y}Q38 ${y} 39 ${y - 12}Q26 ${y - 12} 25 ${y}Z`,
        0xf5bf2f,
      );
  },
  cattle: (s) =>
    s
      .line('M14 14Q4 13 4 4M34 14Q44 13 44 4', 5, 0xf6ecd6)
      .fill('M3 19L14 16V24ZM45 19L34 16V24Z', 0x8f4f2b)
      .fill('M12 13H36L35 30L31 43H17L13 30Z', 0xb5673a)
      .fill('M14 32H34L31 44H17Z', 0xf4c9b0)
      .hole(19, 23, 2.6, INK)
      .hole(29, 23, 2.6, INK)
      .hole(21, 38, 1.8, INK)
      .hole(27, 38, 1.8, INK),
  sheep: (s) =>
    s
      .line('M16 34V44M29 34V44', 4.5, 0x3b3434)
      .fill(
        'M9 33A8 8 0 0 1 5 20A8 8 0 0 1 13 9A9 9 0 0 1 28 9A8 8 0 0 1 37 19A8 8 0 0 1 33 33A9 9 0 0 1 21 36A9 9 0 0 1 9 33Z',
        WHITE,
      )
      .fill('M32 13Q43 9 46 18Q46 27 40 29Q32 27 32 13Z', 0x3b3434)
      .hole(40, 18, 1.8, WHITE),
  fish: (s) =>
    s
      .fill('M31 24L46 11V37Z', 0x2478b5)
      .fill('M2 25Q14 7 35 23Q36 25 35 26Q14 42 2 25Z', 0x3fa7e0)
      .slit('M18 16Q23 25 18 33', 2.4, 0x1d5f91)
      .hole(10, 22, 2.4, INK),
  crabs: (s) =>
    s
      .line('M11 32L4 38M14 36L9 44M37 32L44 38M34 36L39 44', 3.4, 0xd9432a)
      .line('M12 24L7 15M36 24L41 15', 4, 0xd9432a)
      .fill('M9 17Q-1 11 6 1L9 8L15 3Q18 13 9 17ZM39 17Q49 11 42 1L39 8L33 3Q30 13 39 17Z', 0xf0593c)
      .fill('M24 18Q42 18 40 30Q36 40 24 40Q12 40 8 30Q6 18 24 18Z', 0xf0593c)
      .hole(19, 25, 2.6, INK)
      .hole(29, 25, 2.6, INK),
  rice: (s) =>
    s
      .fill('M8 24Q8 9 24 8Q40 9 40 24Z', WHITE)
      .slit('M17 17L20 14M26 14L29 17M22 20H25M32 21L34 19M13 21L15 19', 2, 0xb9b29c)
      .fill('M3 23H45Q44 38 32 41V44H16V41Q4 38 3 23Z', 0x3478c9)
      .slit('M8 30Q24 34 40 30', 2.4, 0xcfe3fa),
  maize: (s) =>
    s
      .fill('M24 1Q35 7 35 24Q34 37 24 41Q14 37 13 24Q13 7 24 1Z', 0xffcb2e)
      .slit('M14 14H34M13 22H35M14 30H34M20 6V36M28 6V36', 1.8, 0xc98a10)
      .fill('M24 47Q6 42 5 18Q18 24 24 47ZM24 47Q42 42 43 18Q30 24 24 47Z', LEAF),
  bananas: (s) =>
    s
      .fill('M31 4Q46 24 26 41Q14 48 3 41Q21 36 24 6Z', 0xffd72e)
      .fill('M28 4Q30 30 3 34Q-1 28 4 24Q18 22 21 6Z', 0xffe25c)
      .fill('M20 1H32V9H20Z', 0x6b4a1f),
  deer: (s) =>
    s
      .line('M19 20Q9 17 9 3M10 11L3 7M12 16L4 17M29 20Q39 17 39 3M38 11L45 7M36 16L44 17', 3.4, 0xe8d3a6)
      .fill('M8 22L18 21V28ZM40 22L30 21V28Z', 0x8f5a30)
      .fill('M16 20H32L31 33L27 45H21L17 33Z', 0xb0703c)
      .hole(24, 42, 3, INK)
      .hole(20, 28, 2, INK)
      .hole(28, 28, 2, INK),

  // ---- For armies and industry ----
  horses: (s) =>
    s
      .fill('M10 45Q5 24 18 11L18 3L25 8Q35 11 43 26Q44 31 40 33Q36 34 32 29L26 28Q24 33 31 45Z', 0xa9622c)
      .cut('M10 45Q5 24 18 11L18 5L23 9Q13 24 17 45Z', 0x3f2415)
      .hole(29, 17, 2.4, INK),
  // An anvil.
  iron: (s) =>
    s
      .fill('M1 11H14V8H46V18Q35 19 31 26V32H38V41H11V32H18V26Q15 22 11 21Q2 20 1 11Z', 0x7d8fa1)
      .cut('M14 9.500H44V13H14Z', 0xc6d3df),
  coal: (s) =>
    s
      .fill('M14 24L20 8L33 6L39 20L31 27Z', 0x35353d)
      .fill('M2 41L5 27L17 22L26 31L24 42Z', 0x26262d)
      .fill('M23 42L26 29L38 22L46 32L44 42Z', 0x2e2e36)
      .cut('M20 21L23 11L29 10ZM9 36L11 29L16 27ZM31 36L33 30L38 27Z', 0x9292a4),
  oil: (s) =>
    s
      .fill('M9 6H39V43H9Z', 0x2f3036)
      .slit('M9 17H39M9 32H39', 3, 0x8b8d99)
      .cut('M24 16Q32 25 30 30Q24 36 18 30Q16 25 24 16Z', 0xffb02e),
  saltpetre: (s) =>
    s
      .line('M26 10Q29 1 38 5', 3, 0xd9c49b)
      .fill('M13 9H35Q42 26 35 44H13Q6 26 13 9Z', 0xa8652f)
      .slit('M11 17H37M11 36H37', 3.4, 0x3d3d46)
      .slit('M20 10V43M28 10V43', 1.4, 0x6e3e19)
      .fill('M41 0L43 4L47 5L43 7L41 11L39 7L35 5L39 4Z', 0xffa51f),
  // Two pale ingots.
  aluminium: (s) =>
    s
      .fill('M13 6H33L40 22H7Z', 0xd5e1ec)
      .fill('M9 6H37L34 11H12Z', WHITE)
      .fill('M4 26H44L47 43H1Z', 0xb3c5d6)
      .cut('M7 28H41L42 32H6Z', WHITE)
      .slit('M17 38H31', 2.6, 0x5d7285),
  uranium: (s) => {
    s.dot(24, 24, 21, 0xffe02e);
    for (const a of [-90, 30, 150]) {
      const at = (turn: number, r: number) => {
        const angle = ((a + turn) * Math.PI) / 180;
        return `${24 + Math.cos(angle) * r} ${24 + Math.sin(angle) * r}`;
      };
      s.cut(
        `M${at(-30, 7)}L${at(-30, 18)}A18 18 0 0 1 ${at(30, 18)}L${at(30, 7)}A7 7 0 0 0 ${at(-30, 7)}Z`,
        INK,
      );
    }
    s.hole(24, 24, 4, INK);
  },

  // ---- Luxuries ----
  // Three bars in a pile.
  gold: (s) =>
    s
      .fill('M15 8H33L38 22H10Z', 0xffd23a)
      .fill('M6 25H20L24 41H1Z', 0xf7b91c)
      .fill('M28 25H42L47 41H24Z', 0xf7b91c)
      .cut('M17 10.500H31L32 13.500H16ZM8 27.500H18L19 30.500H7ZM30 27.500H40L41 30.500H29Z', 0xfff1a8),
  silk: (s) =>
    s
      .fill('M10 13H38V35H10Z', 0xe85bb0)
      .fill('M26 30Q29 45 45 44L38 13Z', 0xf78fd0)
      .slit('M17 14V34M24 14V34', 2, 0xb93285)
      .fill('M7 5H41V13H7ZM7 35H27V43H7Z', 0x9a6232),
  spices: (s) =>
    s
      .fill('M7 25L20 7Q24 3 28 7L41 25Z', 0xe8541e)
      .hole(22, 14, 1.8, 0xffb45c)
      .hole(28, 19, 1.8, 0xffb45c)
      .hole(18, 21, 1.8, 0xffb45c)
      .fill('M2 24H46Q44 41 30 41V45H18V41Q4 41 2 24Z', 0x8a5a33),
  wine: (s) => {
    s.line('M24 13Q24 6 29 1', 3.4, 0x6b4a1f).fill('M25 11Q30 0 44 5Q41 16 25 11Z', LEAF);
    for (const [x, y] of [
      [24, 39],
      [17, 30],
      [31, 30],
      [10, 20],
      [24, 20],
      [38, 20],
    ] as const)
      s.dot(x, y, 7.2, 0x8a35b5).hole(x - 2, y - 2, 1.9, 0xd9a3f0);
  },
  cotton: (s) =>
    s
      .line('M24 46V32', 4, 0x7a5a33)
      .fill('M24 39L4 27L14 24L24 28L34 24L44 27Z', 0x7a5a33)
      .fill('M24 32Q10 36 6 26Q3 16 13 14Q13 3 24 3Q35 3 35 14Q45 16 42 26Q38 36 24 32Z', WHITE)
      .slit('M24 31V20M14 15Q19 16 20 21M34 15Q29 16 28 21', 2.2, 0xb8bcc8),
  incense: (s) =>
    s
      .line('M24 21Q15 15 23 9Q30 4 25 0', 3.6, 0xd9d3ea)
      .fill('M12 28Q13 18 24 18Q35 18 36 28Z', 0xd9952e)
      .fill('M6 27H42Q41 38 31 40L35 46H13L17 40Q7 38 6 27Z', 0xb9731c)
      .slit('M19 24V24.100M24 23V23.100M29 24V24.100', 2.8, INK),
  salt: (s) => {
    s.fill('M15 13H33L38 40Q38 45 33 45H15Q10 45 10 40Z', 0xdff0fb).cut(
      'M13.500 25H34.500L37 43H11.500Z',
      WHITE,
    );
    s.fill('M14 14Q14 2 24 2Q34 2 34 14Z', 0x8593a3);
    for (const [x, y] of [
      [20, 9],
      [28, 9],
      [24, 6],
    ] as const)
      s.hole(x, y, 1.5, INK);
    s.slit('M28.500 28Q20 26 20 31Q21 34 25 34Q29 35 28 39Q23 41 19.500 39', 2.6, 0x4f6478);
  },
  gems: (s) =>
    s
      .fill('M12 7H36L46 19L24 44L2 19Z', 0x22c3dd)
      .cut('M12 7H36L33 19H15Z', 0xa5f1fa)
      .slit('M3 19H45M15 19L24 43L33 19M15 19L19 8M33 19L29 8', 2, 0x0d7f96),
  furs: (s) =>
    s
      .fill(
        'M17 3H31L33 11L45 8L43 19L36 23L38 33L46 38L38 45L29 39L24 47L19 39L10 45L2 38L10 33L12 23L5 19L3 8L15 11Z',
        0x8f5a2e,
      )
      .cut('M19 13H29L31 32L24 38L17 32Z', 0xc98f58),
  ivory: (s) =>
    s
      .fill('M4 8Q2 40 38 45Q17 32 15 6Z', 0xfff3d6)
      .fill('M23 4Q22 27 46 32Q35 20 34 2Z', 0xfff3d6)
      .cut('M2 5H16V12H3ZM22 1H35V8H22.500Z', 0xc99a45),
  dyes: (s) => {
    for (const [x, y, c] of [
      [24, 2, 0xf2b91d],
      [12, 20, 0xd9304f],
      [36, 20, 0x2f62d9],
    ] as const)
      s.fill(
        `M${x} ${y}Q${x + 11} ${y + 13} ${x + 10} ${y + 17}A10 9 0 0 1 ${x - 10} ${y + 17}Q${x - 11} ${y + 13} ${x} ${y}Z`,
        c,
      );
  },
  coffee: (s) =>
    s
      .fill('M36 5Q48 16 38 32Q26 47 12 42Q0 32 10 16Q22 1 36 5Z', 0x7b4524)
      .slit('M35 8Q32 22 23 24Q14 27 13 40', 3.6, 0x34190a),
  tea: (s) =>
    s
      .line('M17 14Q12 9 17 3M28 14Q23 9 28 3', 3, WHITE)
      .line('M37 22Q47 21 45 28Q43 34 35 33', 4, 0x57b34a)
      .fill('M5 18H39V29Q38 40 28 40H16Q6 40 5 29Z', 0x57b34a)
      .cut('M8 20.500H36V25H8Z', 0xb5651d)
      .fill('M2 40H42V45H2Z', 0x3b8431),
  cacao: (s) =>
    s
      .fill('M37 2Q47 14 40 29Q30 46 9 46Q3 42 5 32Q12 9 37 2Z', 0xd2691e)
      .slit('M36 5Q36 28 9 43M34 5Q20 18 8 36', 2.4, 0x7a3208)
      .line('M37 3L43 1', 4, 0x5f7a2a),
  // An open shell, with the pearl on its lower half.
  pearls: (s) =>
    s
      .fill('M5 27Q0 12 9 8Q13 1 20 4Q24 -1 28 4Q35 1 39 8Q48 12 43 27Z', 0xb98ad6)
      .slit('M24 26V9M17 26L11 12M31 26L37 12', 2.2, 0x7c52a0)
      .fill('M2 28H46Q42 45 24 45Q6 45 2 28Z', 0x9464b8)
      .dot(24, 27, 9, WHITE)
      .hole(21, 24, 2.4, 0xd5dcf0),
  // A column, as it is mostly known from temples.
  marble: (s) =>
    s
      .fill('M13 13H35V37H13Z', WHITE)
      .slit('M19 14V36M24 14V36M29 14V36', 2, 0xa3adbf)
      .fill('M5 3H43V9L37 14H11L5 9Z', 0xe9edf4)
      .fill('M8 36H40V45H8Z', 0xe9edf4),
};

const LOOKS = {
  food: { rim: 0x3f8f2c, back: 0xe6f3cf },
  strategic: { rim: 0xc96310, back: 0xffe9cc },
  luxury: { rim: 0x7d3bb0, back: 0xf1e2fa },
} as const;
const SHAPES = {
  food: 'M0 -14A14 14 0 1 1 0 14A14 14 0 1 1 0 -14Z',
  strategic: 'M-9 -13H9Q13 -13 13 -9V9Q13 13 9 13H-9Q-13 13 -13 9V-9Q-13 -13 -9 -13Z',
  luxury: 'M0 -15.500L14 -7.500V7.500L0 15.500L-14 7.500V-7.500Z',
} as const;

/**
 * What a resource sits on: a green circle for food, an orange square for strategic goods and a purple
 * hexagon for luxuries, so colour is never the only clue.
 */
export function plateOf(id: string) {
  const { kind } = RESOURCES[id as ResourceId];
  return { ...LOOKS[kind], shape: SHAPES[kind] };
}
export const pictureOf = (id: string) => PICTURES[id as ResourceId];
