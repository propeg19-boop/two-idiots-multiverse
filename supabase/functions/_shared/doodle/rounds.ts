import type { PersonalizationConfig } from '../personalization.ts';
import { DEFAULT_PERSONALIZATION } from '../personalization.ts';
import type {
  DoodleCategoryChoice,
  DoodlePrompt,
  DoodlePublicState,
  DoodleRevealItem,
  DoodleRoundNumber,
  Seat,
} from '../types.ts';
import { nextPrng } from '../uno/deck.ts';

export const DOODLE_CATEGORY_OPTIONS: Array<{
  id: DoodleCategoryChoice;
  label: string;
  desc: string;
}> = [
  { id: 'mix', label: 'Precinct Mix', desc: 'Warm-up → Nine-Nine → The Two of Us' },
  { id: 'everyday', label: 'Everyday Chaos', desc: '3 fast recognizable objects' },
  { id: 'b99', label: 'Nine-Nine Cases', desc: 'Brooklyn Nine-Nine characters & chaos' },
  { id: 'hp', label: 'Wizarding Dept', desc: 'Harry Potter props, spells & creatures' },
  { id: 'us', label: 'One Brain Cell', desc: 'Personal inside jokes & couple scenarios' },
];

export const DOODLE_DURATION_OPTIONS = [30, 45, 60, 90] as const;

export interface DoodleInternalState {
  publicState: DoodlePublicState;
  draftSubmissions: { host: string | null; guest: string | null };
  submittedAt: { host: number | null; guest: number | null };
  rngSeed: number;
}

export function buildPromptForRound(
  round: DoodleRoundNumber,
  seed: number,
  config: PersonalizationConfig = DEFAULT_PERSONALIZATION,
  categoryChoice: DoodleCategoryChoice = 'mix',
  durationOverrideSec?: number
): { prompt: DoodlePrompt; nextSeed: number } {
  const r = nextPrng(seed);
  const pickFrom = (pool: string[], offset = 0) =>
    pool[(Math.floor(r.value * pool.length) + offset) % pool.length];

  const hpPool = config.doodlePrompts.hpPool ?? [
    'Golden Snitch',
    'Sorting Hat',
    'Dobby with a sock',
  ];
  const usPool = config.doodlePrompts.usPool ?? [config.doodlePrompts.round3Prompt];

  let category = 'Everyday Object';
  let promptText = config.doodlePrompts.round3Prompt;
  let defaultSec = round === 1 ? 30 : round === 2 ? 45 : 60;

  if (categoryChoice === 'everyday') {
    category = 'Everyday Chaos';
    promptText = pickFrom(config.doodlePrompts.round1Pool, round - 1);
  } else if (categoryChoice === 'b99') {
    category = 'Nine-Nine Case Files';
    promptText = pickFrom(config.doodlePrompts.round2Pool, round - 1);
  } else if (categoryChoice === 'hp') {
    category = 'Wizarding Dept';
    promptText = pickFrom(hpPool, round - 1);
  } else if (categoryChoice === 'us') {
    category = 'One Shared Brain Cell';
    promptText = round === 3 ? config.doodlePrompts.round3Prompt : pickFrom(usPool, round - 1);
  } else {
    // Classic 3-round progression mix
    if (round === 1) {
      category = 'Everyday Object';
      promptText = pickFrom(config.doodlePrompts.round1Pool);
      defaultSec = 30;
    } else if (round === 2) {
      category = 'Nine-Nine Challenge';
      promptText = pickFrom(config.doodlePrompts.round2Pool);
      defaultSec = 45;
    } else {
      category = 'One Shared Brain Cell';
      promptText = config.doodlePrompts.round3Prompt;
      defaultSec = 60;
    }
  }

  const durationSec = durationOverrideSec && durationOverrideSec >= 20 ? durationOverrideSec : defaultSec;
  return {
    prompt: { round, category, prompt: promptText, durationSec },
    nextSeed: r.nextSeed,
  };
}

export function createInitialDoodleState(
  seed: number,
  now: number = Date.now(),
  config: PersonalizationConfig = DEFAULT_PERSONALIZATION
): DoodleInternalState {
  const { prompt, nextSeed } = buildPromptForRound(1, seed, config, 'mix', 45);
  return {
    publicState: {
      stage: 'playing',
      currentRound: 1,
      roundStatus: 'setup',
      selectedCategoryChoice: 'mix',
      selectedDurationSec: 45,
      setupReady: { host: false, guest: false },
      currentPrompt: prompt,
      roundStartedAt: now,
      roundDeadlineAt: now + 45_000,
      submitted: { host: false, guest: false },
      reveals: [],
      ackedReveal: { host: false, guest: false },
      ackedResult: { host: false, guest: false },
    },
    draftSubmissions: { host: null, guest: null },
    submittedAt: { host: null, guest: null },
    rngSeed: nextSeed,
  };
}

export function applyDoodleConfigure(
  state: DoodleInternalState,
  payload: { categoryChoice?: DoodleCategoryChoice; durationSec?: number }
): { ok: true; state: DoodleInternalState } | { ok: false; errorCode: string; message: string } {
  if (state.publicState.roundStatus !== 'setup') {
    return {
      ok: false,
      errorCode: 'NOT_SETUP_PHASE',
      message: 'Category and timer can only be changed before Round 1 starts.',
    };
  }
  const validCategories: DoodleCategoryChoice[] = ['mix', 'everyday', 'b99', 'hp', 'us'];
  const nextCategory =
    payload.categoryChoice && validCategories.includes(payload.categoryChoice)
      ? payload.categoryChoice
      : state.publicState.selectedCategoryChoice;
  const nextDuration =
    typeof payload.durationSec === 'number' && [30, 45, 60, 90].includes(payload.durationSec)
      ? payload.durationSec
      : state.publicState.selectedDurationSec;

  return {
    ok: true,
    state: {
      ...state,
      publicState: {
        ...state.publicState,
        selectedCategoryChoice: nextCategory,
        selectedDurationSec: nextDuration,
        setupReady: { host: false, guest: false },
      },
    },
  };
}

export function applyDoodleStart(
  state: DoodleInternalState,
  seat: Seat,
  now: number = Date.now(),
  config: PersonalizationConfig = DEFAULT_PERSONALIZATION
): { ok: true; state: DoodleInternalState } | { ok: false; errorCode: string; message: string } {
  if (state.publicState.roundStatus !== 'setup') {
    return {
      ok: false,
      errorCode: 'NOT_SETUP_PHASE',
      message: 'Doodleverse round has already started.',
    };
  }
  const setupReady = { ...state.publicState.setupReady, [seat]: true };
  if (!setupReady.host || !setupReady.guest) {
    return {
      ok: true,
      state: {
        ...state,
        publicState: {
          ...state.publicState,
          setupReady,
        },
      },
    };
  }

  const { prompt, nextSeed } = buildPromptForRound(
    1,
    state.rngSeed,
    config,
    state.publicState.selectedCategoryChoice,
    state.publicState.selectedDurationSec
  );
  const deadline = now + prompt.durationSec * 1000 + 1500;
  return {
    ok: true,
    state: {
      ...state,
      rngSeed: nextSeed,
      publicState: {
        ...state.publicState,
        currentRound: 1,
        roundStatus: 'drawing',
        setupReady,
        currentPrompt: prompt,
        roundStartedAt: now,
        roundDeadlineAt: deadline,
        submitted: { host: false, guest: false },
        ackedReveal: { host: false, guest: false },
      },
    },
  };
}

function finalizeCurrentRoundReveal(
  state: DoodleInternalState,
  config: PersonalizationConfig = DEFAULT_PERSONALIZATION
): DoodleInternalState {
  const r1 = nextPrng(state.rngSeed);
  const r2 = nextPrng(r1.nextSeed);
  const labels = config.doodlePrompts.funnyLabels;
  const hostIdx = Math.floor(r1.value * labels.length) % labels.length;
  let guestIdx = Math.floor(r2.value * labels.length) % labels.length;
  if (labels.length > 1 && guestIdx === hostIdx) {
    guestIdx = (hostIdx + 1) % labels.length;
  }

  const revealItem: DoodleRevealItem = {
    round: state.publicState.currentRound,
    category: state.publicState.currentPrompt.category,
    prompt: state.publicState.currentPrompt.prompt,
    drawings: {
      host: state.draftSubmissions.host,
      guest: state.draftSubmissions.guest,
    },
    labels: {
      host: labels[hostIdx],
      guest: labels[guestIdx],
    },
    submittedAt: { ...state.submittedAt },
  };

  return {
    ...state,
    rngSeed: r2.nextSeed,
    publicState: {
      ...state.publicState,
      roundStatus: 'reveal',
      reveals: [...state.publicState.reveals, revealItem],
      ackedReveal: { host: false, guest: false },
    },
  };
}

export function applyDoodleSubmit(
  state: DoodleInternalState,
  seat: Seat,
  imageDataUrl: string | null,
  now: number = Date.now(),
  config: PersonalizationConfig = DEFAULT_PERSONALIZATION
): { ok: true; state: DoodleInternalState } | { ok: false; errorCode: string; message: string } {
  if (state.publicState.stage !== 'playing' || state.publicState.roundStatus !== 'drawing') {
    return { ok: false, errorCode: 'NOT_DRAWING_PHASE', message: 'Round is not accepting submissions.' };
  }
  if (state.publicState.submitted[seat]) {
    return { ok: false, errorCode: 'ALREADY_SUBMITTED', message: 'You already submitted this round.' };
  }

  const sanitizedImage =
    typeof imageDataUrl === 'string' && imageDataUrl.startsWith('data:image/')
      ? imageDataUrl.slice(0, 350_000)
      : null;

  const updated: DoodleInternalState = {
    ...state,
    draftSubmissions: {
      ...state.draftSubmissions,
      [seat]: sanitizedImage,
    },
    submittedAt: {
      ...state.submittedAt,
      [seat]: now,
    },
    publicState: {
      ...state.publicState,
      submitted: {
        ...state.publicState.submitted,
        [seat]: true,
      },
    },
  };

  // Reveal simultaneously once both players submit
  if (updated.publicState.submitted.host && updated.publicState.submitted.guest) {
    return { ok: true, state: finalizeCurrentRoundReveal(updated, config) };
  }

  return { ok: true, state: updated };
}

export function applyDoodleAdvanceDeadline(
  state: DoodleInternalState,
  now: number = Date.now(),
  config: PersonalizationConfig = DEFAULT_PERSONALIZATION
): { ok: true; state: DoodleInternalState } | { ok: false; errorCode: string; message: string } {
  if (state.publicState.stage !== 'playing' || state.publicState.roundStatus !== 'drawing') {
    return { ok: false, errorCode: 'NOT_DRAWING_PHASE', message: 'Round is not in drawing phase.' };
  }
  if (now < state.publicState.roundDeadlineAt) {
    return { ok: false, errorCode: 'DEADLINE_NOT_REACHED', message: 'Timer has not expired yet.' };
  }
  return { ok: true, state: finalizeCurrentRoundReveal(state, config) };
}

export function applyDoodleAckReveal(
  state: DoodleInternalState,
  seat: Seat,
  now: number = Date.now(),
  config: PersonalizationConfig = DEFAULT_PERSONALIZATION
): { ok: true; state: DoodleInternalState } | { ok: false; errorCode: string; message: string } {
  if (state.publicState.roundStatus !== 'reveal') {
    return { ok: false, errorCode: 'NOT_REVEAL_PHASE', message: 'Round is not in reveal phase.' };
  }

  const acked = {
    ...state.publicState.ackedReveal,
    [seat]: true,
  };

  if (!acked.host || !acked.guest) {
    return {
      ok: true,
      state: {
        ...state,
        publicState: {
          ...state.publicState,
          ackedReveal: acked,
        },
      },
    };
  }

  // Both acknowledged! Either advance to next round or open final gallery
  if (state.publicState.currentRound < 3) {
    const nextRound = (state.publicState.currentRound + 1) as DoodleRoundNumber;
    const { prompt, nextSeed } = buildPromptForRound(
      nextRound,
      state.rngSeed,
      config,
      state.publicState.selectedCategoryChoice,
      state.publicState.selectedDurationSec
    );
    const deadline = now + prompt.durationSec * 1000 + 1500;
    return {
      ok: true,
      state: {
        publicState: {
          ...state.publicState,
          currentRound: nextRound,
          roundStatus: 'drawing',
          currentPrompt: prompt,
          roundStartedAt: now,
          roundDeadlineAt: deadline,
          submitted: { host: false, guest: false },
          ackedReveal: { host: false, guest: false },
        },
        draftSubmissions: { host: null, guest: null },
        submittedAt: { host: null, guest: null },
        rngSeed: nextSeed,
      },
    };
  }

  // Round 3 reveal acknowledged -> Gallery & completed!
  return {
    ok: true,
    state: {
      ...state,
      publicState: {
        ...state.publicState,
        stage: 'completed',
        roundStatus: 'gallery',
        ackedReveal: acked,
      },
    },
  };
}
