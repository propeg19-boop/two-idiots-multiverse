import type { PublicRoomState } from './types.ts';

export type MapProgressionState = 0 | 1 | 2 | 3;

export function getMapProgressionState(publicState: PublicRoomState): MapProgressionState {
  const completed = new Set(publicState.completedGames);
  if (completed.has('uno') || publicState.fragments >= 3) return 3;
  if (completed.has('doodle') || publicState.fragments >= 2) return 2;
  if (completed.has('basketball') || publicState.fragments >= 1) return 1;
  return 0;
}

export const MAP_MOOD_BY_STATE: Record<
  MapProgressionState,
  { badge: string; title: string; subtitle: string }
> = {
  0: {
    badge: 'STATE 0 • INITIAL ARRIVAL',
    title: 'DORMANT MULTIVERSE',
    subtitle: 'Quiet cosmic ruins, 0/3 coffee mug pieces, and suspicious precinct props waiting to wake up.',
  },
  1: {
    badge: 'STATE 1 • AFTER BASKETBALL',
    title: 'MAGIC AWAKENS',
    subtitle: '1/3 mug shards joined! Candles float, the Golden Snitch darts overhead, and Doug Judy is loose.',
  },
  2: {
    badge: 'STATE 2 • AFTER DOODLEVERSE',
    title: 'BEAUTIFUL CHAOS',
    subtitle: '2/3 mug shards locked! Platform 9¾ hums, Gina’s disco ball glitters, and sketches adorn the void.',
  },
  3: {
    badge: 'STATE 3 • FINAL CELEBRATION',
    title: 'REPARO & ANTICIPATION',
    subtitle: '3/3 mug shards assembled! Explore the transformed world together before entering Universe 99.',
  },
};

export const PONTIAC_SPOTS = [
  { label: 'Near Basketball Court', top: '445px', left: '295px' },
  { label: 'Behind Platform 9¾', top: '48px', left: '495px' },
  { label: 'By Azkaban UNO Ruins', top: '435px', left: '830px' },
] as const;

export const YOGURT_STAGES = [
  { headline: 'Fresh Strawberry-Mango Cup', eatenMsg: 'Spoonful taken.' },
  { headline: 'Halfway Gone...', eatenMsg: 'Another spoonful vanishes.' },
  { headline: 'One Last Bite!', eatenMsg: 'Careful...' },
  {
    headline: 'Terry loves yogurt.',
    eatenMsg: 'You are now wanted for yogurt-related crimes.',
  },
] as const;

export const AMY_BINDER_SECTIONS = [
  {
    id: 'nonsense',
    title: 'Officially Documented Nonsense',
    minState: 0 as MapProgressionState,
  },
  {
    id: 'basketball',
    title: 'Crimes Against Basketball',
    minState: 1 as MapProgressionState,
  },
  {
    id: 'doodle',
    title: 'Evidence of Questionable Talent',
    minState: 2 as MapProgressionState,
  },
  {
    id: 'uno',
    title: 'UNO-Related Emotional Damage',
    minState: 3 as MapProgressionState,
  },
  {
    id: 'mug',
    title: 'Coffee Mug Puzzle Blueprint',
    minState: 0 as MapProgressionState,
  },
] as const;
