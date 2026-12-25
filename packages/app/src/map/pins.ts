/** How marks look and what they are called, on the map and in the panels. */
import type { PinKind } from '@strata/engine';
import type { IconName } from '../ui/Icon.tsx';

export const PIN_LOOKS: Record<PinKind, { name: string; icon: IconName; colour: string }> = {
  note: { name: 'Note', icon: 'note', colour: '#e9dcc0' },
  city: { name: 'City here', icon: 'city', colour: '#ffd45e' },
  build: { name: 'Build here', icon: 'production', colour: '#e5a66b' },
  attack: { name: 'Attack', icon: 'strength', colour: '#ff8a70' },
  defend: { name: 'Defend', icon: 'shield', colour: '#8fc7ff' },
  meet: { name: 'Meet here', icon: 'people', colour: '#9ce29a' },
  danger: { name: 'Danger', icon: 'danger', colour: '#ffb03a' },
};
