import type { RoleId } from '@strata/engine';

/** Strata's own small icons, drawn for this game. Shape always carries the meaning, never colour alone. */
const SHAPES = {
  food: 'M12 22V8M12 12c-4 0-5-2-5-5 3 0 5 1 5 5Zm0 0c4 0 5-2 5-5-3 0-5 1-5 5Zm0 6c-4 0-5-2-5-5 3 0 5 1 5 5Zm0 0c4 0 5-2 5-5-3 0-5 1-5 5ZM12 7c-2-2-2-3 0-5 2 2 2 3 0 5Z',
  production: 'M4 21 13 12M10 5l4-2 7 7-2 4-3-1-5-5-1-3Z',
  gold: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4 3.5 5L12 17l-3.5-5L12 7Z',
  science: 'M9 3h6M10 3v6l-5.5 9.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3M7.5 15h9',
  culture: 'M3 9 12 3l9 6H3Zm2 11h14M6.5 9v11M12 9v11M17.5 9v11',
  people: 'M12 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM5 21c0-5 3-7 7-7s7 2 7 7H5Z',
  strength: 'M20 3 9 14M20 3l-1 5-8 8M20 3l-5 1-8 8M6 11l7 7M8 16l-4 4',
  ranged: 'M5 3c9 1 15 7 16 16M5 3l16 16M3 21 15 9M15 9h-4M15 9v4',
  shield: 'M12 3 4 6v6c0 5 3 8 8 9 5-1 8-4 8-9V6l-8-3Z',
  moves: 'M5 5l7 7-7 7M12 5l7 7-7 7',
  sight: 'M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7Zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  health: 'M12 20C5 15 3 12 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500C21 12 19 15 12 20Z',
  city: 'M4 21V11l4-3 4 3V5l4-2 4 2v16H4Zm4 0v-4M16 21v-4M16 8v3',
  wonder:
    'M12 3l2.700 5.800 6.300.800-4.600 4.400 1.200 6.300L12 17.200 6.400 20.300l1.200-6.300L3 9.600l6.300-.800L12 3Z',
  land: 'M12 2.500 20.500 7v10L12 21.500 3.500 17V7L12 2.500Z',
  rivals: 'M6 21V3M6 4h12l-3 4 3 4H6',
  more: 'M4 6h16M4 12h16M4 18h16',
  country: 'M3 8l4.500 4L12 5l4.500 7L21 8l-2 11H5L3 8Z',
  book: 'M12 6c-2-2-5-2-9-2v14c4 0 7 0 9 2 2-2 5-2 9-2V4c-4 0-7 0-9 2Zm0 0v14',
  news: 'M5 3h14v18l-3-2-4 2-4-2-3 2V3Zm4 5h6M9 12h6',
  settings:
    'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5ZM9 14.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5Z',
  leave: 'M10 4H4v16h6M9 12h11M16 8l4 4-4 4',
  chat: 'M4 4h16v12h-9l-5 5v-5H4V4Zm4 4.500h8M8 12h5',
  smile: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM8 14c2 3 6 3 8 0M9 9v.500M15 9v.500',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 8v6M12 7.200v.1',
  night: 'M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500Z',
  storm: 'M7 14a4 4 0 0 1 0-8 5.500 5.500 0 0 1 10.500 1A3.500 3.500 0 0 1 17 14M13 10l-3 5h4l-3 6',
  sick: 'M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0ZM12 9v8',
  gate: 'M4 21V11a8 8 0 0 1 16 0v10M3 21h18M9.500 21V3.500M14.500 21V3.500M4 13h16',
  advice: 'M9 18h6M10 21h4M9 18c0-3-3.500-4-3.500-8.500a6.500 6.500 0 0 1 13 0C18.500 14 15 15 15 18',
  done: 'M4 13l5 5L20 6',
  add: 'M12 5v14M5 12h14',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  medal: 'M8 3l4 6 4-6M12 9a6 6 0 1 0 0 12 6 6 0 0 0 0-12Zm0 3.500v5M9.500 15h5',
  up: 'M12 20V5M5 12l7-7 7 7',
  remove: 'M6 6l12 12M18 6 6 18',
  layers: 'M12 3 3 8l9 5 9-5-9-5ZM3 12l9 5 9-5M3 16l9 5 9-5',
  note: 'M4 20l1-5L16 4l4 4L9 19l-5 1ZM13.500 6.500l4 4',
  danger: 'M12 3 2.500 20h19L12 3Zm0 6v5M12 17v.100',
  tree: 'M3 9h5v6H3V9Zm13-6h5v6h-5V3Zm0 12h5v6h-5v-6ZM8 12h4M16 6h-4v12h4',
} as const;
export type IconName = keyof typeof SHAPES;

/** What each kind of small town lives from. */
export const ROLE_ICONS: Record<RoleId, IconName> = {
  farming: 'food',
  mining: 'production',
  trade: 'gold',
  fort: 'shield',
  college: 'science',
  holy: 'culture',
};

/** The outline of an icon, 24 across, for drawing it on the map. */
export const outlineOf = (name: IconName): string => SHAPES[name];

export const Icon = ({ name, size = 20 }: { name: IconName; size?: number }) => (
  <svg
    className="i"
    data-icon={name}
    viewBox="0 0 24 24"
    style={{ width: `${size / 16}rem`, height: `${size / 16}rem` }}
    aria-hidden="true"
  >
    <path d={SHAPES[name]} />
  </svg>
);
