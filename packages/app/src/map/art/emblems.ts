/**
 * One bold symbol for every unit: the thing it is known by, such as a bow, a horse's head or a tank.
 * Drawn in one colour on the owner's flag. See all of them at /icons.html.
 */
import { TECHS, UNITS, type UnitDef } from '@strata/engine';
import type { Stamp } from './stamp.ts';

type Draw = (s: Stamp) => unknown;

function wheel(s: Stamp, x: number, y: number, r: number, spokes = true): Stamp {
  s.dot(x, y, r).hole(x, y, r - 3);
  if (spokes) {
    const k = r - 2;
    const d = k * 0.7;
    s.line(`M${x - k} ${y}H${x + k}M${x} ${y - k}V${y + k}`, 1.8);
    s.line(`M${x - d} ${y - d}L${x + d} ${y + d}M${x + d} ${y - d}L${x - d} ${y + d}`, 1.8);
  }
  return s.dot(x, y, 2.6);
}
function tracks(s: Stamp): Stamp {
  s.fill('M8 30H40A6 6 0 0 1 40 42H8A6 6 0 0 1 8 30Z');
  for (const x of [10, 19.3, 28.6, 38]) s.hole(x, 36, 2.9);
  return s;
}
function lorry(s: Stamp): Stamp {
  s.fill('M3 28H31V20H39L45 28V36H3Z').cut('M34 22.500H38L41.500 27.500H34Z');
  for (const x of [11, 22, 37]) s.dot(x, 37, 5.5).hole(x, 37, 2.2);
  return s;
}
const sea = (s: Stamp): Stamp => s.line('M5 44Q10 40.500 15 44T25 44T35 44T43 43', 2.4);
const horse = (s: Stamp): Stamp =>
  s
    .fill('M10 44Q6 24 18 11L18 3L25 8Q35 11 43 26Q44 31 40 33Q36 34 32 29L26 28Q24 33 31 44Z')
    .hole(28, 17, 2)
    .slit('M12.500 38Q11 25 20 14', 2.2);
const missile = (s: Stamp): Stamp =>
  s
    .line('M9 28L33 12', 8)
    .fill('M30.500 7L44 4L36 15.500Z')
    .fill('M2 26L10 21L15 30L7 35Z')
    .slit('M27 11L32 18', 2.2);
/** Three blades around a point, the sign for radiation. */
function atom(s: Stamp, x: number, y: number, r: number): Stamp {
  for (const a of [-90, 30, 150]) {
    const at = (turn: number) => {
      const angle = ((a + turn) * Math.PI) / 180;
      return `${x + Math.cos(angle) * r} ${y + Math.sin(angle) * r}`;
    };
    s.cut(`M${x} ${y}L${at(-30)}A${r} ${r} 0 0 1 ${at(30)}Z`);
  }
  return s;
}
const elephant = (s: Stamp): Stamp =>
  s
    .fill(
      'M14 10Q28 2 36 12Q41 18 40 28Q40 36 44 37L43 42Q34 43 33 31L30 28Q28 36 20 34Q6 34 4 22Q4 12 14 10Z',
    )
    .slit('M23 13Q27 22 20 29', 2.4)
    .hole(31, 17, 2)
    .line('M29 33Q31 41 38 45', 3);

const EMBLEMS: Partial<Record<string, Draw>> = {
  // ---- People who do not fight ----
  settler: (s) => {
    s.fill('M8 26Q1 6 13 6H35Q47 6 40 26Z').slit('M18 7Q14 16 18 26M30 7Q34 16 30 26', 2.6);
    s.fill('M5 28H43V34H5Z');
    wheel(wheel(s, 14, 38, 7, false), 34, 38, 7, false);
  },
  worker: (s) => s.line('M9 43L31 15', 5.5).fill('M12 7Q32 1 43 14Q48 23 43 35Q40 21 31 15Q23 9 12 13Z'),
  healers: (s) =>
    s
      .fill('M24 44C8 33 3 26 3 17A11 11 0 0 1 24 12A11 11 0 0 1 45 17C45 26 40 33 24 44Z')
      .cut('M20.500 14H27.500V20.500H34V27.500H27.500V34H20.500V27.500H14V20.500H20.500Z'),
  migrants: (s) =>
    s
      .dot(26, 9, 6)
      .fill('M19 17H31L33 31H19Z')
      .line('M23 30L16 43M29 30L34 43', 5)
      .line('M37 18V43', 3)
      .line('M30 20L37 25', 4)
      .dot(12, 22, 7.5),
  general: (s) =>
    s.fill('M24 2L30.200 16.500L46 18L34 28.500L37.600 44L24 35.800L10.400 44L14 28.500L2 18L17.800 16.500Z'),
  scout: (s) =>
    s
      .fill('M15 4H31V22Q32 26 38 27Q45 29 45 36V43H13Q11 38 14 30Q16 22 15 4Z')
      .slit('M12 37.500H46', 2.4)
      .slit('M24 14H32M24 20H32', 2.4),

  // ---- On foot, hand to hand ----
  warrior: (s) =>
    s
      .line('M7 43L22 27', 5)
      .fill('M17 25L28 8Q34 1 42 6Q48 13 41 20L25 33Z')
      .hole(35, 12, 2.3)
      .hole(27, 18, 2.3)
      .hole(33, 21, 2.3),
  swordsman: (s) =>
    s
      .fill('M45 3L43 14L21 35L13 27L34 5Z')
      .slit('M38 10L20 28', 2)
      .line('M8 25L23 40', 5)
      .line('M14 34L7 41', 5),
  spearman: (s) =>
    s.line('M38 46V16', 4).fill('M38 0L45 12L38 21L31 12Z').dot(16, 29, 14).hole(16, 29, 9.5).dot(16, 29, 5),
  pikeman: (s) =>
    s
      .line('M22 45V12', 4.5)
      .fill('M22 0L27 13H17Z')
      .fill('M23 14Q34 13 42 6Q47 19 42 32Q34 25 23 25Z')
      .fill('M21 14L8 12L13 19L8 26L21 24Z'),
  musketeer: (s) =>
    s
      .line('M17 31L43 5', 4.5)
      .fill('M2 38L16 26L22 31L10 46Z')
      .line('M18 34Q23 38 26 31', 2.6)
      .line('M23 21L27 25', 3.5),
  rifleman: (s) =>
    s
      .line('M15 33L38 10M33 33L10 10', 4)
      .line('M38 10L44 2M10 10L4 2', 2.4)
      .fill('M3 39L14 28L20 34L10 46Z')
      .fill('M45 39L34 28L28 34L38 46Z'),
  infantry: (s) =>
    s
      .fill('M7 27Q6 7 24 7Q42 7 41 27L46 33Q24 27 2 33Z')
      .line('M11 34Q12 44 24 44Q36 44 37 34', 3.2)
      .slit('M8 25Q24 20 40 25', 2),
  'mechanized-infantry': (s) => {
    s.line('M26 11H45', 3.6).fill('M14 7H28V17H14Z').fill('M2 27L9 16H38L46 25L43 34H5Z');
    s.slit('M12 23H34', 2.2);
    for (const x of [9, 19, 29, 39]) s.dot(x, 36, 5.6).hole(x, 36, 2.2);
  },
  'exosuit-infantry': (s) =>
    s
      .fill('M9 20Q9 5 24 5Q39 5 39 20V32L31 43H17L9 32Z')
      .cut('M13 18H35L33 27H15Z')
      .fill('M2 18H7V30H2ZM41 18H46V30H41Z')
      .slit('M19 35H29', 2.6),

  // ---- On foot, from afar ----
  archer: (s) =>
    s
      .line('M15 3Q35 9 35 24Q35 39 15 45', 5)
      .line('M15 3L9 24L15 45', 2)
      .line('M5 24H40', 3)
      .fill('M48 24L38 17.500V30.500Z'),
  crossbowman: (s) =>
    s
      .line('M24 45V12', 6)
      .line('M4 21Q9 11 24 11Q39 11 44 21', 5)
      .line('M4 21L24 31L44 21', 2)
      .fill('M24 0L30 9H18Z'),
  'gatling-gun': (s) => {
    s.line('M16 9H45M16 16H45M16 23H45', 4).fill('M6 5H19V27H6Z').line('M36 7V25', 3).line('M9 27L3 43', 4);
    wheel(s, 22, 33, 11);
  },
  'machine-gun': (s) =>
    s
      .line('M28 15H46', 4)
      .fill('M9 9H31V22H9Z')
      .line('M10 13L3 20', 4)
      .line('M21 22L7 43M21 22L36 43M21 22V41', 4)
      .slit('M14 15.500H26', 2.2),
  'drone-squad': (s) => {
    s.line('M11 12L37 36M37 12L11 36', 4.5);
    for (const [x, y] of [
      [11, 12],
      [37, 12],
      [11, 36],
      [37, 36],
    ] as const)
      s.dot(x, y, 9).hole(x, y, 6).dot(x, y, 2.4);
    s.dot(24, 24, 7.5).hole(24, 24, 3);
  },

  // ---- Siege and guns ----
  catapult: (s) => {
    s.line('M9 31L35 9', 4.5)
      .fill('M29 3Q44 -1 45 12Q43 19 35 16Z')
      .line('M27 32L22 20', 4.5)
      .fill('M3 29H45V36H3Z');
    s.dot(12, 38, 6.5).hole(12, 38, 2.6).dot(36, 38, 6.5).hole(36, 38, 2.6);
  },
  trebuchet: (s) =>
    s
      .line('M11 43L23 18L35 43M4 43H44', 4.5)
      .line('M8 23L40 5', 4.5)
      .fill('M2 21H16V35H2Z')
      .line('M40 5Q47 13 42 21', 2.2)
      .dot(41, 24, 5),
  cannon: (s) => {
    s.fill('M12 16L43 6L47 16L18 32Q8 33 7 25Q7 18 12 16Z').dot(7, 23, 3.6).line('M14 32L2 43', 5);
    wheel(s, 23, 33, 11);
  },
  artillery: (s) => {
    s.line('M16 27L45 3', 4.5).line('M17 34L2 43', 4.5).fill('M20 5L27 5L31 32H20Z');
    wheel(s, 25, 34, 10);
  },
  howitzer: (s) => tracks(s.line('M18 22L41 3', 7).fill('M4 28V18L12 12H25L33 28Z')),
  'rocket-artillery': (s) =>
    lorry(s.line('M4 23L31 5', 6).slit('M4 23L31 5', 1.6).line('M10 28L37 10', 6).slit('M10 28L37 10', 1.6)),
  'missile-launcher': (s) => {
    missile(s).fill('M3 35H45V39H3Z');
    for (const x of [10, 24, 38]) s.dot(x, 40, 5).hole(x, 40, 2);
  },
  'anti-air-gun': (s) =>
    s.line('M15 28L31 4M25 32L41 8', 5).fill('M6 22L16 19L31 29L29 37H9Z').fill('M3 38H41V44H3Z'),
  'railgun-battery': (s) =>
    tracks(
      s
        .line('M8 13L45 5M10 25L46 17', 3.8)
        .fill('M3 28V15L14 11L18 28Z')
        .fill('M32 7L24 16H29L25 25L36 14H31L35 7Z'),
    ),

  // ---- Mounted ----
  chariot: (s) => {
    s.fill('M4 11Q10 9 12 19H28V10H33V29H9Q4 24 4 11Z').line('M30 27Q40 26 46 17', 4);
    wheel(s, 19, 33, 12);
  },
  horseman: horse,
  knight: (s) =>
    s
      .fill('M9 15Q24 6 39 15V34L24 46L9 34Z')
      .slit('M12 22H36', 3.6)
      .slit('M24 15V42', 2.2)
      .slit('M30 30V30.100M35 30V30.100M30 35V35.100', 2.8)
      .fill('M25 10Q22 -1 6 2Q12 4 14 11Z'),
  cavalry: (s) =>
    s
      .line('M10 38Q32 32 42 4M38 38Q16 32 6 4', 4.5)
      .line('M7 33Q9 40 17 41M41 33Q39 40 31 41', 3.2)
      .line('M10 38L6 43M38 38L42 43', 4.5),

  // ---- Machines ----
  tank: (s) =>
    tracks(s.line('M27 13H46', 4).fill('M12 20V11Q12 7 17 7H28Q32 7 32 12V20Z').fill('M6 21H41L44 28H4Z')),
  'modern-tank': (s) =>
    tracks(
      s
        .line('M27 12H47', 3.4)
        .fill('M35 8.500H41V15.500H35Z')
        .line('M10 9L7 0', 2.4)
        .fill('M2 19L9 7H26L38 15L35 19Z')
        .fill('M1 21.500H38L48 28H3Z'),
    ),
  'robotic-tank': (s) =>
    tracks(
      s
        .line('M26 17H46M26 24H46', 3.4)
        .fill('M6 28L10 14H28L32 28Z')
        .line('M19 14V8', 4)
        .dot(19, 7, 6.5)
        .hole(19, 7, 3),
    ),
  helicopter: (s) =>
    s
      .line('M5 8H45', 3.6)
      .line('M27 8V15', 4)
      .fill('M14 21Q18 13 29 13Q44 14 45 27Q45 34 36 34H25Q17 33 14 25L4 23V12H8L10 19Z')
      .cut('M33 18Q40 19 41 26H33Z')
      .line('M20 42H42M26 34V41M36 34V41', 3),

  // ---- Ships ----
  galley: (s) =>
    s
      .line('M24 2V32', 3.4)
      .fill('M10 6H38Q43 15 38 25H10Q15 15 10 6Z')
      .fill('M2 24Q8 31 14 31H34Q41 31 46 23Q45 38 34 39H14Q4 38 2 24Z')
      .line('M14 38L10 45M22 38L18 45M30 38L26 45M38 37L34 45', 2.6),
  trireme: (s) =>
    s
      .line('M24 1V24', 3)
      .fill('M11 3H37V17H11Z')
      .slit('M19.500 3V17M28.500 3V17', 2.6)
      .fill('M0 8Q9 9 9 21H39L48 31L36 33H10Q1 30 3 17Z')
      .line('M12 32L6 44M19 32L13 44M26 32L20 44M33 32L27 44', 3)
      .hole(39, 27, 2),
  cog: (s) =>
    sea(
      s
        .line('M24 2V32', 3.4)
        .fill('M9 5H39V25Q24 21 9 25Z')
        .slit('M24 5V24M9 14H39', 3)
        .fill('M2 22H11V29H37V22H46L40 40H8Z'),
    ),
  galleon: (s) =>
    sea(
      s
        .fill('M2 18H10L13 29H46L39 40H8Z')
        .line('M15 6V30M27 1V30M38 8V30', 2.4)
        .fill(
          'M11 8H19Q22 17 19 25H11Q14 17 11 8ZM22 3H33Q36 9 33 13H22Q25 8 22 3ZM21 15H34Q38 20 34 26H21Q25 20 21 15ZM36 9H42Q45 17 42 25H36Q39 17 36 9Z',
        ),
    ),
  frigate: (s) =>
    sea(
      s
        .line('M16 2V28M31 2V28', 2.6)
        .fill('M14 4V25H3Z')
        .fill('M18 4H28V13H18ZM18 15H29V25H18ZM33 6L46 25H33Z')
        .fill('M2 27H46L40 40H8Z')
        .cut('M10 31H14V35H10ZM18 31H22V35H18ZM26 31H30V35H26ZM34 31H38V35H34Z'),
    ),
  ironclad: (s) => {
    s.fill('M20 12H29V24H20Z').line('M24 7Q17 1 8 5', 5).fill('M10 20H38V31H10Z').fill('M1 30H47L41 41H7Z');
    s.line('M36 25H46', 3.4);
    for (const x of [16, 24, 32]) s.hole(x, 26, 2.2);
    sea(s);
  },
  destroyer: (s) =>
    sea(
      s
        .line('M24 3V18', 2.6)
        .line('M19 7H29', 2.2)
        .fill('M18 15H29V21H33V29H11V22H18Z')
        .line('M37 24L45 19', 3.4)
        .dot(36, 26, 3.6)
        .fill('M1 28H34L48 24L41 40H6Z'),
    ),
  battleship: (s) =>
    sea(
      s
        .fill('M19 8H29V15H33V29H15V15H19Z')
        .line('M24 1V9', 3)
        .cut('M21 11H27V13.500H21Z')
        .fill('M33 20H42V29H33ZM6 20H15V29H6Z')
        .line('M40 20L47 14M8 20L1 14', 3.6)
        .fill('M0 28H48L42 40H6Z'),
    ),
  'missile-cruiser': (s) => {
    s.line('M29 18L38 7', 6)
      .fill('M34 5L45 0L42 12Z')
      .fill('M6 28V17H12V11H20V17H25V28Z')
      .line('M16 11V3M11 5H21', 2.6);
    sea(s.fill('M1 28H34L48 24L41 40H6Z'));
  },
  submarine: (s) =>
    s
      .line('M24 20V6H31', 3.4)
      .fill('M17 13H29V24H17Z')
      .fill('M2 22L10 27Q14 23 20 23H36Q46 24 46 31Q45 40 34 40H20Q14 40 10 36L2 41Z')
      .hole(22, 31, 2.4)
      .hole(30, 31, 2.4)
      .hole(38, 31, 2.4),
  'nuclear-submarine': (s) =>
    atom(
      s
        .fill('M27 10H37L39 22H25Z')
        .fill('M1 17L9 24Q14 20 20 20H36Q47 22 47 31Q46 42 34 42H20Q14 42 9 38L1 45Z'),
      27,
      31.5,
      8.5,
    ),
  carrier: (s) =>
    sea(
      s
        .fill('M29 9H39V24H29Z')
        .line('M34 2V10', 2.8)
        .fill('M0 23H48L43 31L38 40H11L8 31Z')
        .slit('M5 27.500H42', 2)
        .fill('M3 13L6 13L11 17H22Q26 18 26 20Q26 21 22 21H8Z'),
    ),

  // ---- Aircraft, seen from above with the nose up ----
  fighter: (s) =>
    s
      .line('M15 4H33', 3)
      .fill('M20 7Q24 1 28 7V15H45Q48 19 45 24H28L26 37H33V43H15V37H22L20 24H3Q0 19 3 15H20Z')
      .cut('M22 16H26V22H22Z'),
  'jet-fighter': (s) =>
    s
      .fill('M24 0Q28 6 28 15L46 33V38L29 34V39L35 45H13L19 39V34L2 38V33L20 15Q20 6 24 0Z')
      .cut('M22.500 11H25.500V19H22.500Z'),
  'drone-fighter': (s) =>
    s
      .fill(
        'M24 3Q30 4 29 13L27 17L48 20V25L27 25L26 35L35 44H30L24 39L18 44H13L22 35L21 25L0 25V20L21 17L19 13Q18 4 24 3Z',
      )
      .hole(24, 10, 2.4),
  bomber: (s) =>
    s
      .fill('M20 6Q24 -2 28 6V16L47 20V28L28 27L26 38H35V44H13V38H22L20 27L1 28V20L20 16Z')
      .line('M10 15V24M15.500 14V24M32.500 14V24M38 15V24', 4),
  'stealth-bomber': (s) => s.fill('M24 8L48 33L41 38L33 31L24 40L15 31L7 38L0 33Z').cut('M24 14L28 20H20Z'),
  'atomic-bomb': (s) =>
    atom(s.fill('M13 2H35V8L29 14Q38 19 38 28Q37 40 24 46Q11 40 10 28Q10 19 19 14L13 8Z'), 24, 28, 9.5),
  'nuclear-missile': (s) =>
    atom(s.fill('M24 0Q34 8 34 20V34L42 44H29L24 40L19 44H6L14 34V20Q14 8 24 0Z'), 24, 23, 8),

  // ---- Some countries' own units, where the usual symbol would mislead ----
  'mandekalu-cavalry': (s) => {
    horse(s).line('M40 45V14', 3).fill('M40 1L45 14H35Z');
  },
  longbowman: (s) =>
    s
      .line('M10 1Q38 10 38 24Q38 38 10 47', 4.5)
      .line('M10 1V47', 2)
      .line('M4 24H42', 3)
      .fill('M48 24L39 18V30Z')
      .fill('M0 18H6L10 24L6 30H0L4 24Z'),
  samurai: (s) =>
    s
      .fill('M11 24Q11 11 24 11Q37 11 37 24L46 36L36 34L33 27H15L12 34L2 36Z')
      .line('M20 13Q9 11 8 1M28 13Q39 11 40 1', 3.4)
      .fill('M16 30H32L30 41L24 45L18 41Z')
      .slit('M20 36H28', 2.4),
  'war-elephant': elephant,
  'ballista-elephant': (s) => {
    elephant(s).line('M2 5Q10 -1 18 5M10 13V1', 2.6);
  },
  'fire-lancer': (s) =>
    s
      .line('M7 44L25 24', 5)
      .fill('M21 27Q15 14 28 9Q27 14 31 15Q31 6 42 1Q39 9 44 15Q48 27 36 32Q27 35 21 27Z')
      .cut('M28 26Q27 20 33 17Q34 21 38 20Q39 27 33 29Q30 29 28 26Z'),
  hwacha: (s) => {
    s.line('M12 25L20 5M22 27L30 7M32 29L40 9', 2.8).fill(
      'M21 0L25 9L15 6ZM31 2L35 11L25 8ZM41 4L45 13L35 10Z',
    );
    s.fill('M4 21L42 27L40 36H6Z');
    wheel(s, 24, 37, 8, false);
  },
  'atlatl-thrower': (s) =>
    s
      .line('M5 31L36 11', 3)
      .fill('M47 4L40 16L33 6Z')
      .fill('M1 28L10 22L13 27L5 34Z')
      .line('M12 42L32 25', 5)
      .line('M32 25L30 20', 4),
};

/** Units like this one, closest first, for when it has no symbol or model of its own. */
export function standInFor(id: string): string[] {
  const def = UNITS[id as keyof typeof UNITS] as (Omit<UnitDef, 'domain'> & { domain: string }) | undefined;
  const era = def?.tech ? (TECHS[def.tech]?.era ?? 0) : 0;
  const from = (names: string[]) => {
    const best = Math.min(names.length - 1, Math.floor((era / 9) * names.length));
    return [...names].sort((a, b) => Math.abs(names.indexOf(a) - best) - Math.abs(names.indexOf(b) - best));
  };
  if (id === 'migrants') return ['settler', 'worker'];
  if (!def || def.kind === 'civilian') return ['worker', 'settler'];
  if (def.domain === 'air') return from(['fighter', 'jet-fighter']);
  if (def.domain === 'sea')
    return from(['galley', 'cog', 'galleon', 'ironclad', 'destroyer', 'missile-cruiser']);
  if (def.ranged)
    return from(['archer', 'crossbowman', 'cannon', 'artillery', 'rocket-artillery', 'railgun-battery']);
  return from([
    'warrior',
    'swordsman',
    'pikeman',
    'musketeer',
    'infantry',
    'mechanized-infantry',
    'exosuit-infantry',
  ]);
}
export const emblem = (id: string): Draw =>
  EMBLEMS[id] ?? EMBLEMS[UNITS[id as keyof typeof UNITS]?.replaces ?? ''] ?? EMBLEMS[standInFor(id)[0]!]!;

export const isCivilian = (id: string): boolean => UNITS[id as keyof typeof UNITS]?.kind === 'civilian';
