import type {
  DoodleBonusPublicState,
  DoodleBonusStroke,
  Seat,
} from '../types.ts';
import { nextPrng } from '../uno/deck.ts';

export interface DrawGuessCategory {
  id: string;
  label: string;
  words: string[];
}

export const DRAW_GUESS_CATEGORIES: DrawGuessCategory[] = [
  {
    id: 'animals',
    label: 'Animals & Cute Stuff',
    words: [
      'Corgi',
      'Capybara',
      'Penguin',
      'Flamingo',
      'Red Panda',
      'Octopus',
      'Hedgehog',
      'Sloth',
    ],
  },
  {
    id: 'food',
    label: 'Food & Late-Night Snacks',
    words: [
      'Pizza Slice',
      'Sushi Roll',
      'Boba Tea',
      'Croissant',
      'Taco',
      'Ice Cream Cone',
      'Pancakes',
      'Ramen Bowl',
    ],
  },
  {
    id: 'fandom',
    label: 'Nine-Nine & Magic',
    words: [
      'Cheddar',
      'Balloon Arch',
      'Police Badge',
      'Magic Wand',
      'Golden Snitch',
      'Sorting Hat',
      'Donut Box',
      'Pineapple',
    ],
  },
  {
    id: 'chaos',
    label: 'Chaos & Adventures',
    words: [
      'Spaceship',
      'Rollercoaster',
      'Rubber Duck',
      'Skateboard',
      'Cactus',
      'Umbrella',
      'Vampire',
      'Campfire',
    ],
  },
];

export interface DoodleBonusInternalState {
  publicState: DoodleBonusPublicState;
  secretWord: string | null;
  rngSeed: number;
}

const ROUND_DURATION_MS = 90_000;
const MAX_STROKES = 220;
const MAX_POINTS_PER_STROKE = 260;

function otherSeat(seat: Seat): Seat {
  return seat === 'host' ? 'guest' : 'host';
}

function makeWordHint(word: string): string {
  const lettersOnly = word.replace(/\s+/g, '');
  const blanks = word
    .split('')
    .map((ch) => (ch === ' ' ? '   ' : '_'))
    .join(' ');
  return `${blanks} (${lettersOnly.length})`;
}

function normalizeGuess(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ');
}

export function createInitialDoodleBonusState(
  seed: number,
  drawerSeat: Seat = 'host'
): DoodleBonusInternalState {
  return {
    publicState: {
      round: 1,
      status: 'category_pick',
      drawerSeat,
      categoryVotes: { host: null, guest: null },
      selectedCategory: null,
      wordHint: '',
      revealedWord: null,
      roundStartedAt: null,
      roundDeadlineAt: null,
      strokes: [],
      guesses: [],
      solvedBy: null,
      scores: { host: 0, guest: 0 },
    },
    secretWord: null,
    rngSeed: seed,
  };
}

export function applyDoodleBonusVoteCategory(
  state: DoodleBonusInternalState,
  seat: Seat,
  categoryId: string,
  now: number = Date.now()
): { ok: true; state: DoodleBonusInternalState } | { ok: false; errorCode: string; message: string } {
  if (state.publicState.status !== 'category_pick') {
    return { ok: false, errorCode: 'INVALID_STATUS', message: 'Round already started.' };
  }
  const cat = DRAW_GUESS_CATEGORIES.find((c) => c.id === categoryId);
  if (!cat) {
    return { ok: false, errorCode: 'UNKNOWN_CATEGORY', message: 'Select a valid category.' };
  }

  const votes = {
    ...state.publicState.categoryVotes,
    [seat]: categoryId,
  };

  // Start round automatically once both players mutually select the SAME category
  if (votes.host && votes.guest && votes.host === votes.guest) {
    const r = nextPrng(state.rngSeed);
    const word = cat.words[Math.floor(r.value * cat.words.length) % cat.words.length];
    return {
      ok: true,
      state: {
        rngSeed: r.nextSeed,
        secretWord: word,
        publicState: {
          ...state.publicState,
          status: 'drawing',
          categoryVotes: votes,
          selectedCategory: cat.label,
          wordHint: makeWordHint(word),
          revealedWord: null,
          roundStartedAt: now,
          roundDeadlineAt: now + ROUND_DURATION_MS,
          strokes: [],
          guesses: [],
          solvedBy: null,
        },
      },
    };
  }

  return {
    ok: true,
    state: {
      ...state,
      publicState: {
        ...state.publicState,
        categoryVotes: votes,
      },
    },
  };
}

export function applyDoodleBonusAddStroke(
  state: DoodleBonusInternalState,
  seat: Seat,
  rawStroke: unknown
): { ok: true; state: DoodleBonusInternalState } | { ok: false; errorCode: string; message: string } {
  if (state.publicState.status !== 'drawing') {
    return { ok: false, errorCode: 'NOT_DRAWING', message: 'Canvas is not active.' };
  }
  if (state.publicState.drawerSeat !== seat) {
    return { ok: false, errorCode: 'NOT_DRAWER', message: 'Only the current artist can draw.' };
  }

  const obj = rawStroke as Partial<DoodleBonusStroke> | null;
  if (!obj || typeof obj.color !== 'string' || !Array.isArray(obj.points) || obj.points.length === 0) {
    return { ok: false, errorCode: 'BAD_STROKE', message: 'Invalid stroke payload.' };
  }

  const sanitizedPoints: Array<[number, number]> = obj.points
    .slice(0, MAX_POINTS_PER_STROKE)
    .filter((pt) => Array.isArray(pt) && pt.length >= 2 && Number.isFinite(pt[0]) && Number.isFinite(pt[1]))
    .map((pt) => [Math.round(pt[0]), Math.round(pt[1])]);

  if (sanitizedPoints.length === 0) {
    return { ok: false, errorCode: 'BAD_STROKE', message: 'Stroke had no valid points.' };
  }

  const stroke: DoodleBonusStroke = {
    color: obj.color.slice(0, 24),
    size: Math.max(2, Math.min(32, Number(obj.size) || 6)),
    points: sanitizedPoints,
  };

  const nextStrokes = [...state.publicState.strokes, stroke].slice(-MAX_STROKES);

  return {
    ok: true,
    state: {
      ...state,
      publicState: {
        ...state.publicState,
        strokes: nextStrokes,
      },
    },
  };
}

export function applyDoodleBonusUndoStroke(
  state: DoodleBonusInternalState,
  seat: Seat
): { ok: true; state: DoodleBonusInternalState } | { ok: false; errorCode: string; message: string } {
  if (state.publicState.status !== 'drawing' || state.publicState.drawerSeat !== seat) {
    return { ok: false, errorCode: 'NOT_DRAWER', message: 'Only the active artist can undo.' };
  }
  return {
    ok: true,
    state: {
      ...state,
      publicState: {
        ...state.publicState,
        strokes: state.publicState.strokes.slice(0, -1),
      },
    },
  };
}

export function applyDoodleBonusClearCanvas(
  state: DoodleBonusInternalState,
  seat: Seat
): { ok: true; state: DoodleBonusInternalState } | { ok: false; errorCode: string; message: string } {
  if (state.publicState.status !== 'drawing' || state.publicState.drawerSeat !== seat) {
    return { ok: false, errorCode: 'NOT_DRAWER', message: 'Only the active artist can clear.' };
  }
  return {
    ok: true,
    state: {
      ...state,
      publicState: {
        ...state.publicState,
        strokes: [],
      },
    },
  };
}

export function applyDoodleBonusSubmitGuess(
  state: DoodleBonusInternalState,
  seat: Seat,
  rawText: string,
  guessId: string,
  now: number = Date.now()
): { ok: true; state: DoodleBonusInternalState } | { ok: false; errorCode: string; message: string } {
  if (state.publicState.status !== 'drawing') {
    return { ok: false, errorCode: 'NOT_DRAWING', message: 'Round is not accepting guesses.' };
  }
  if (state.publicState.drawerSeat === seat) {
    return { ok: false, errorCode: 'DRAWER_CANNOT_GUESS', message: 'Artists cannot guess their own word!' };
  }
  const text = rawText.trim().slice(0, 60);
  if (!text) {
    return { ok: false, errorCode: 'EMPTY_GUESS', message: 'Type a guess first.' };
  }

  const secret = state.secretWord ?? '';
  const correct = normalizeGuess(text) === normalizeGuess(secret);

  const entry = {
    id: guessId,
    seat,
    text,
    correct,
    timestamp: now,
  };

  if (correct) {
    return {
      ok: true,
      state: {
        ...state,
        publicState: {
          ...state.publicState,
          status: 'round_result',
          guesses: [...state.publicState.guesses, entry],
          solvedBy: seat,
          revealedWord: secret,
          scores: {
            host: state.publicState.scores.host + 1,
            guest: state.publicState.scores.guest + 1,
          },
        },
      },
    };
  }

  return {
    ok: true,
    state: {
      ...state,
      publicState: {
        ...state.publicState,
        guesses: [...state.publicState.guesses, entry].slice(-30),
      },
    },
  };
}

export function applyDoodleBonusTimeout(
  state: DoodleBonusInternalState,
  now: number = Date.now()
): { ok: true; state: DoodleBonusInternalState } | { ok: false; errorCode: string; message: string } {
  if (state.publicState.status !== 'drawing') {
    return { ok: false, errorCode: 'NOT_DRAWING', message: 'Round is not active.' };
  }
  if (state.publicState.roundDeadlineAt && now < state.publicState.roundDeadlineAt) {
    return { ok: false, errorCode: 'DEADLINE_NOT_REACHED', message: 'Timer still running.' };
  }
  return {
    ok: true,
    state: {
      ...state,
      publicState: {
        ...state.publicState,
        status: 'round_result',
        solvedBy: null,
        revealedWord: state.secretWord,
      },
    },
  };
}

export function applyDoodleBonusNextRound(
  state: DoodleBonusInternalState
): { ok: true; state: DoodleBonusInternalState } | { ok: false; errorCode: string; message: string } {
  if (state.publicState.status !== 'round_result') {
    return { ok: false, errorCode: 'NOT_FINISHED', message: 'Finish this round first.' };
  }
  const nextDrawer = otherSeat(state.publicState.drawerSeat);
  return {
    ok: true,
    state: {
      rngSeed: state.rngSeed,
      secretWord: null,
      publicState: {
        ...state.publicState,
        round: state.publicState.round + 1,
        status: 'category_pick',
        drawerSeat: nextDrawer,
        categoryVotes: { host: null, guest: null },
        selectedCategory: null,
        wordHint: '',
        revealedWord: null,
        roundStartedAt: null,
        roundDeadlineAt: null,
        strokes: [],
        guesses: [],
        solvedBy: null,
      },
    },
  };
}
