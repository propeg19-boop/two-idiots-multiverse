import type { UnoCard, UnoCardValue, UnoColor } from '../types.ts';

export const UNO_COLORS: readonly UnoColor[] = ['red', 'yellow', 'green', 'blue'] as const;

export const UNO_NUMBER_VALUES: readonly UnoCardValue[] = [
  '0',
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
] as const;

/**
 * Official Mattel UNO Show 'Em No Mercy (HVW18) 168-card deck manifest:
 * - Numbers 0-9: 2 each per color = 80
 * - Skip, Reverse, Draw 2: 3 each per color = 36
 * - Discard All: 3 per color = 12
 * - Skip Everyone, Draw 4: 2 each per color = 16
 * - Wild Reverse Draw 4, Wild Color Roulette: 8 each globally = 16
 * - Wild Draw 6, Wild Draw 10: 4 each globally = 8
 * Total = 168 unique cards.
 */
export function createOfficialNoMercyDeck(): UnoCard[] {
  const deck: UnoCard[] = [];

  for (const color of UNO_COLORS) {
    // Numbers 0-9 (2 each per color)
    for (const num of UNO_NUMBER_VALUES) {
      for (let copy = 1; copy <= 2; copy++) {
        deck.push({ id: `${color}-${num}-${copy}`, color, value: num });
      }
    }

    // Skip, Reverse, Draw 2 (3 each per color)
    for (const action of ['skip', 'reverse', 'draw2'] as const) {
      for (let copy = 1; copy <= 3; copy++) {
        deck.push({ id: `${color}-${action}-${copy}`, color, value: action });
      }
    }

    // Discard All (3 per color)
    for (let copy = 1; copy <= 3; copy++) {
      deck.push({ id: `${color}-discard_all-${copy}`, color, value: 'discard_all' });
    }

    // Skip Everyone, Draw 4 (2 each per color)
    for (const action of ['skip_everyone', 'draw4'] as const) {
      for (let copy = 1; copy <= 2; copy++) {
        deck.push({ id: `${color}-${action}-${copy}`, color, value: action });
      }
    }
  }

  // Global Wilds
  for (let copy = 1; copy <= 8; copy++) {
    deck.push({ id: `wild-wild_reverse_draw4-${copy}`, color: 'wild', value: 'wild_reverse_draw4' });
    deck.push({ id: `wild-wild_color_roulette-${copy}`, color: 'wild', value: 'wild_color_roulette' });
  }
  for (let copy = 1; copy <= 4; copy++) {
    deck.push({ id: `wild-wild_draw6-${copy}`, color: 'wild', value: 'wild_draw6' });
    deck.push({ id: `wild-wild_draw10-${copy}`, color: 'wild', value: 'wild_draw10' });
  }

  return deck;
}

export function getDrawPenaltyValue(value: UnoCardValue): number {
  switch (value) {
    case 'draw2':
      return 2;
    case 'draw4':
    case 'wild_reverse_draw4':
      return 4;
    case 'wild_draw6':
      return 6;
    case 'wild_draw10':
    case 'birthday_vip_power':
      return 10;
    default:
      return 0;
  }
}

export function isNumberCard(card: UnoCard): boolean {
  return card.color !== 'wild' && UNO_NUMBER_VALUES.includes(card.value);
}

export function nextPrng(seed: number): { value: number; nextSeed: number } {
  let t = (seed + 0x6d2b79f5) | 0;
  const nextSeed = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextSeed };
}

export function shuffleCards(cards: readonly UnoCard[], seed: number): { cards: UnoCard[]; nextSeed: number } {
  const arr = [...cards];
  let currentSeed = seed;
  for (let i = arr.length - 1; i > 0; i--) {
    const r = nextPrng(currentSeed);
    currentSeed = r.nextSeed;
    const j = Math.floor(r.value * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return { cards: arr, nextSeed: currentSeed };
}
