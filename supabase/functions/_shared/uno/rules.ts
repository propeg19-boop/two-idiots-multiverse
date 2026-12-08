import type {
  GameStage,
  Seat,
  SurpriseEventOverlay,
  UnoCard,
  UnoColor,
  UnoPrivatePlayerState,
  UnoPublicState,
} from '../types.ts';
import {
  createOfficialNoMercyDeck,
  getDrawPenaltyValue,
  isNumberCard,
  shuffleCards,
} from './deck.ts';

export const MERCY_LIMIT = 25;
export const UNO_CATCH_WINDOW_MS = 5000;

export interface UnoInternalState {
  stage: GameStage;
  currentTurn: Seat;
  direction: 1 | -1;
  hands: { host: UnoCard[]; guest: UnoCard[] };
  drawPile: UnoCard[];
  discardPile: UnoCard[];
  activeColor: UnoColor;
  pendingDrawCount: number;
  lastPenaltyValue: number;
  pendingColorChoiceBy: Seat | null;
  pendingColorChoiceReason: 'wild_draw' | 'wild_reverse_draw4' | null;
  pendingRouletteBy: Seat | null;
  mustPlayDrawnCardId: string | null;
  rouletteRevealedCards: UnoCard[];
  unoVulnerableSeat: Seat | null;
  unoVulnerableUntil: number | null;
  unoCalled: { host: boolean; guest: boolean };
  eliminatedSeat: Seat | null;
  winner: Seat | null;
  winReason: string | null;
  lastActionText: string;
  lastSurpriseEvent: SurpriseEventOverlay | null;
  turnCount: number;
  rngSeed: number;
  ackedResult: { host: boolean; guest: boolean };
  /** Tracks whether currentTurn already had to draw until playable and can only play if legal */
  surpriseMeta: {
    usedEvents: string[];
    eventsTriggeredCount: number;
    lastEventTurn: number;
    seed: number;
    disabled: boolean;
  };
}

export function otherSeat(seat: Seat): Seat {
  return seat === 'host' ? 'guest' : 'host';
}

export function createInitialUnoState(
  seed: number,
  starter: Seat = 'host',
  options?: { disableSurprises?: boolean }
): UnoInternalState {
  const fullDeck = createOfficialNoMercyDeck();
  const shuffled = shuffleCards(fullDeck, seed);
  let deck = shuffled.cards;
  let rngSeed = shuffled.nextSeed;

  const hostHand = deck.slice(0, 7);
  const guestHand = deck.slice(7, 14);
  deck = deck.slice(14);

  // Exclusive unfair Birthday VIP card given ONLY to the birthday girl (guest) when surprises are enabled
  if (!options?.disableSurprises) {
    guestHand.push({
      id: 'wild-birthday_vip_power-1',
      color: 'wild',
      value: 'birthday_vip_power',
    });
  }

  // Official rule: opening discard must be a numbered card; return skipped action/wild cards and reshuffle
  const skipped: UnoCard[] = [];
  let openingCard: UnoCard | undefined;
  while (deck.length > 0) {
    const candidate = deck[0];
    deck = deck.slice(1);
    if (isNumberCard(candidate)) {
      openingCard = candidate;
      break;
    }
    skipped.push(candidate);
  }

  if (!openingCard) {
    // Fallback shouldn't happen since 80 number cards exist
    openingCard = hostHand[0];
  }

  if (skipped.length > 0) {
    const reshuffled = shuffleCards([...deck, ...skipped], rngSeed);
    deck = reshuffled.cards;
    rngSeed = reshuffled.nextSeed;
  }

  const activeColor: UnoColor = openingCard.color === 'wild' ? 'red' : openingCard.color;

  return {
    stage: 'playing',
    currentTurn: starter,
    direction: 1,
    hands: { host: hostHand, guest: guestHand },
    drawPile: deck,
    discardPile: [openingCard],
    activeColor,
    pendingDrawCount: 0,
    lastPenaltyValue: 0,
    pendingColorChoiceBy: null,
    pendingColorChoiceReason: null,
    pendingRouletteBy: null,
    mustPlayDrawnCardId: null,
    rouletteRevealedCards: [],
    unoVulnerableSeat: null,
    unoVulnerableUntil: null,
    unoCalled: { host: false, guest: false },
    eliminatedSeat: null,
    winner: null,
    winReason: null,
    lastActionText: `Opening card: ${openingCard.color.toUpperCase()} ${openingCard.value}. ${starter === 'host' ? 'Leo' : 'Birthday VIP'} goes first.`,
    lastSurpriseEvent: null,
    turnCount: 0,
    rngSeed,
    ackedResult: { host: false, guest: false },
    surpriseMeta: {
      usedEvents: [],
      eventsTriggeredCount: 0,
      lastEventTurn: -10,
      seed: (seed ^ 0x9e3779b9) >>> 0,
      disabled: options?.disableSurprises ?? false,
    },
  };
}

export function getTopDiscard(state: UnoInternalState): UnoCard {
  return state.discardPile[state.discardPile.length - 1];
}

export function isCardPlayable(state: UnoInternalState, card: UnoCard, seat?: Seat): boolean {
  if (state.stage !== 'playing' || state.winner) return false;
  if (state.pendingColorChoiceBy || state.pendingRouletteBy) return false;
  if (state.mustPlayDrawnCardId && card.id !== state.mustPlayDrawnCardId) return false;

  // Birthday VIP exclusive power card: ONLY playable by Birthday VIP ('guest') on any turn, even over +10 stacks!
  if (card.value === 'birthday_vip_power') {
    return seat === undefined || seat === 'guest';
  }

  const top = getTopDiscard(state);

  // Under active numeric draw penalty: must stack an equal or higher numeric draw card
  if (state.pendingDrawCount > 0) {
    const cardPenalty = getDrawPenaltyValue(card.value);
    return cardPenalty > 0 && cardPenalty >= state.lastPenaltyValue;
  }

  if (card.color === 'wild') return true;
  if (card.color === state.activeColor) return true;
  if (card.value === top.value) return true;
  return false;
}

export function getPlayableCardIds(state: UnoInternalState, seat: Seat): string[] {
  if (state.currentTurn !== seat || state.stage !== 'playing') return [];
  return state.hands[seat].filter((c) => isCardPlayable(state, c, seat)).map((c) => c.id);
}

/**
 * Draw `count` cards safely from drawPile, replenishing from discardPile (keeping top discard) if empty.
 */
export function drawFromPile(
  state: UnoInternalState,
  count: number
): { state: UnoInternalState; drawn: UnoCard[] } {
  let drawPile = [...state.drawPile];
  let discardPile = [...state.discardPile];
  let rngSeed = state.rngSeed;
  const drawn: UnoCard[] = [];

  for (let i = 0; i < count; i++) {
    if (drawPile.length === 0) {
      if (discardPile.length <= 1) {
        break; // No cards left to replenish
      }
      const top = discardPile[discardPile.length - 1];
      const recyclable = discardPile.slice(0, -1);
      const reshuffled = shuffleCards(recyclable, rngSeed);
      drawPile = reshuffled.cards;
      rngSeed = reshuffled.nextSeed;
      discardPile = [top];
    }
    const nextCard = drawPile[0];
    drawPile = drawPile.slice(1);
    drawn.push(nextCard);
  }

  return {
    state: {
      ...state,
      drawPile,
      discardPile,
      rngSeed,
    },
    drawn,
  };
}

export function applyMercyCheck(state: UnoInternalState, seat: Seat): UnoInternalState {
  if (state.hands[seat].length >= MERCY_LIMIT && !state.winner) {
    const opp = otherSeat(seat);
    return {
      ...state,
      stage: 'completed',
      eliminatedSeat: seat,
      winner: opp,
      winReason: `${seat === 'host' ? 'Leo' : 'Birthday VIP'} hit ${state.hands[seat].length} cards — Mercy Rule elimination!`,
      lastActionText: `MERCY RULE! ${seat === 'host' ? 'Leo' : 'Birthday VIP'} reached ${state.hands[seat].length} cards and is eliminated!`,
    };
  }
  return state;
}

export type UnoActionResult =
  | { ok: true; state: UnoInternalState }
  | { ok: false; errorCode: string; message: string };

function cloneBase(state: UnoInternalState): UnoInternalState {
  return {
    ...state,
    hands: {
      host: [...state.hands.host],
      guest: [...state.hands.guest],
    },
    drawPile: [...state.drawPile],
    discardPile: [...state.discardPile],
    rouletteRevealedCards: [...state.rouletteRevealedCards],
    unoCalled: { ...state.unoCalled },
    ackedResult: { ...state.ackedResult },
    surpriseMeta: {
      ...state.surpriseMeta,
      usedEvents: [...state.surpriseMeta.usedEvents],
    },
  };
}

export function applyUnoPlayCard(
  inputState: UnoInternalState,
  seat: Seat,
  cardId: string,
  chosenColor?: UnoColor,
  now: number = Date.now(),
  discardAllTopCardId?: string
): UnoActionResult {
  if (inputState.stage !== 'playing' || inputState.winner) {
    return { ok: false, errorCode: 'GAME_NOT_ACTIVE', message: 'UNO match is already over.' };
  }
  if (inputState.currentTurn !== seat) {
    return { ok: false, errorCode: 'NOT_YOUR_TURN', message: 'Wait for your turn.' };
  }
  if (inputState.pendingColorChoiceBy || inputState.pendingRouletteBy) {
    return { ok: false, errorCode: 'PENDING_COLOR_CHOICE', message: 'Select a color first.' };
  }

  const hand = inputState.hands[seat];
  const cardIndex = hand.findIndex((c) => c.id === cardId);
  if (cardIndex === -1) {
    return { ok: false, errorCode: 'CARD_NOT_IN_HAND', message: 'Card not found in your hand.' };
  }

  const card = hand[cardIndex];
  if (!isCardPlayable(inputState, card, seat)) {
    return { ok: false, errorCode: 'ILLEGAL_CARD', message: 'That card cannot be played right now.' };
  }

  let next = cloneBase(inputState);
  // Playing any card clears draw-until-playable lock and closes previous opponent UNO catch window
  next.mustPlayDrawnCardId = null;
  if (next.unoVulnerableSeat && next.unoVulnerableSeat !== seat) {
    next.unoVulnerableSeat = null;
    next.unoVulnerableUntil = null;
  }

  // Remove played card from actor hand
  next.hands[seat].splice(cardIndex, 1);

  // Place card on discard pile
  next.discardPile.push(card);

  // Clear previous roulette preview on new play
  next.rouletteRevealedCards = [];

  // Handle Discard All: remove all remaining cards of the same color from hand.
  // If discardAllTopCardId specifies one of those matching cards, place it on TOP and trigger its effect (open-mercy cascade).
  let extraDiscarded = 0;
  let effectiveCard = card;
  if (card.value === 'discard_all' && card.color !== 'wild') {
    const matching = next.hands[seat].filter((c) => c.color === card.color);
    extraDiscarded = matching.length;
    if (matching.length > 0) {
      next.hands[seat] = next.hands[seat].filter((c) => c.color !== card.color);
      const pickedTop = discardAllTopCardId
        ? matching.find((c) => c.id === discardAllTopCardId)
        : undefined;
      if (pickedTop) {
        const restMatching = matching.filter((c) => c.id !== pickedTop.id);
        next.discardPile.push(...restMatching, pickedTop);
        effectiveCard = pickedTop;
      } else {
        const topDiscard = next.discardPile.pop()!;
        next.discardPile.push(...matching, topDiscard);
      }
    }
  }

  // Update activeColor for colored cards immediately
  if (effectiveCard.color !== 'wild') {
    next.activeColor = effectiveCard.color;
  }

  const actorLabel = seat === 'host' ? 'Leo' : 'Birthday VIP';
  const opp = otherSeat(seat);

  // Check immediate empty-hand win!
  // House ambiguity policy (documented in spec): Last-card win takes precedence over 0/7 hand swap.
  if (next.hands[seat].length === 0) {
    if (effectiveCard.color === 'wild' && chosenColor) {
      next.activeColor = chosenColor;
    }
    next.stage = 'completed';
    next.winner = seat;
    next.unoVulnerableSeat = null;
    next.unoVulnerableUntil = null;
    next.winReason = `${actorLabel} played their final card (${effectiveCard.value}) and emptied their hand!`;
    next.lastActionText = `${actorLabel} played ${effectiveCard.value} and WON THE HAND!`;
    next.turnCount += 1;
    return { ok: true, state: next };
  }

  // Check UNO status if actor now has 1 card
  if (next.hands[seat].length === 1) {
    if (next.unoCalled[seat]) {
      // Pre-called UNO! Safe.
      next.unoVulnerableSeat = null;
      next.unoVulnerableUntil = null;
    } else {
      next.unoVulnerableSeat = seat;
      next.unoVulnerableUntil = now + UNO_CATCH_WINDOW_MS;
    }
  } else {
    next.unoCalled[seat] = false;
    if (next.unoVulnerableSeat === seat) {
      next.unoVulnerableSeat = null;
      next.unoVulnerableUntil = null;
    }
  }

  // Resolve card effects (using effectiveCard so Discard All cascade top-card effects fire!)
  switch (effectiveCard.value) {
    case '0':
    case '7': {
      // Official 2-player rule: both 0 (pass) and 7 (swap) exchange the two hands.
      // Soulbound safeguard: Birthday VIP Power card never transfers to Leo!
      const vipFromGuest = next.hands.guest.filter((c) => c.value === 'birthday_vip_power');
      const swappableGuest = next.hands.guest.filter((c) => c.value !== 'birthday_vip_power');
      const swappableHost = next.hands.host;
      next.hands.host = swappableGuest;
      next.hands.guest = [...swappableHost, ...vipFromGuest];
      // After a forced swap, any player who now holds 1 card via swap isn't treated as failing to call UNO on play
      next.unoCalled.host = next.hands.host.length === 1;
      next.unoCalled.guest = next.hands.guest.length === 1;
      next.unoVulnerableSeat = null;
      next.unoVulnerableUntil = null;
      next.currentTurn = opp;
      next.turnCount += 1;
      next.lastActionText = `${actorLabel} played ${effectiveCard.color.toUpperCase()} ${effectiveCard.value} — HANDS SWAPPED!`;
      break;
    }

    case 'skip':
    case 'skip_everyone': {
      // In 2-player mode, Skip and Skip Everyone return the turn directly to the actor
      next.currentTurn = seat;
      next.turnCount += 1;
      next.lastActionText = `${actorLabel} played ${effectiveCard.color.toUpperCase()} ${effectiveCard.value === 'skip_everyone' ? 'SKIP EVERYONE' : 'SKIP'} — plays again!`;
      break;
    }

    case 'reverse': {
      // Official 2-player rule: Reverse acts like Skip and returns turn to actor
      next.direction = next.direction === 1 ? -1 : 1;
      next.currentTurn = seat;
      next.turnCount += 1;
      next.lastActionText = `${actorLabel} played ${effectiveCard.color.toUpperCase()} REVERSE (2P Skip) — plays again!`;
      break;
    }

    case 'discard_all': {
      next.currentTurn = opp;
      next.turnCount += 1;
      next.lastActionText = `${actorLabel} played ${card.color.toUpperCase()} DISCARD ALL (${extraDiscarded + 1} cards shed)!`;
      break;
    }

    case 'draw2':
    case 'draw4': {
      const pen = getDrawPenaltyValue(effectiveCard.value);
      next.pendingDrawCount += pen;
      next.lastPenaltyValue = pen;
      next.currentTurn = opp;
      next.turnCount += 1;
      next.lastActionText = `${actorLabel} played ${effectiveCard.color.toUpperCase()} +${pen}! Stack is now +${next.pendingDrawCount}.`;
      break;
    }

    case 'birthday_vip_power': {
      // Unfair Birthday-Girl-Only Power Card: neutralizes any incoming stack, forces Leo to draw 8 (or stack+4), and grants Birthday VIP another turn!
      const blastCount = Math.max(8, next.pendingDrawCount + 4);
      next.pendingDrawCount = 0;
      next.lastPenaltyValue = 0;
      if (chosenColor) {
        next.activeColor = chosenColor;
      }
      const res = drawFromPile(next, blastCount);
      next = res.state;
      next.hands[opp].push(...res.drawn);
      next.unoCalled[opp] = false;
      next = applyMercyCheck(next, opp);
      if (!next.winner) {
        next.currentTurn = seat;
        next.turnCount += 1;
        next.lastActionText = `👑 BIRTHDAY VIP POWER! ${actorLabel} blasted Leo with +${res.drawn.length} cards, picked ${next.activeColor.toUpperCase()}, and plays again!`;
      }
      break;
    }

    case 'wild_draw6':
    case 'wild_draw10': {
      const pen = getDrawPenaltyValue(effectiveCard.value);
      next.pendingDrawCount += pen;
      next.lastPenaltyValue = pen;
      if (chosenColor) {
        next.activeColor = chosenColor;
        next.currentTurn = opp;
        next.turnCount += 1;
        next.lastActionText = `${actorLabel} played WILD +${pen} (${chosenColor.toUpperCase()})! Stack is +${next.pendingDrawCount}.`;
      } else {
        next.pendingColorChoiceBy = seat;
        next.pendingColorChoiceReason = 'wild_draw';
        next.lastActionText = `${actorLabel} played WILD +${pen} — choosing color...`;
      }
      break;
    }

    case 'wild_reverse_draw4': {
      // Official 2-player HWV18 rule: Reverse sends +4 penalty back to the actor who played it!
      // Actor can stack back on their turn if they hold a >=4 draw card, or draw the penalty.
      next.direction = next.direction === 1 ? -1 : 1;
      next.pendingDrawCount += 4;
      next.lastPenaltyValue = 4;
      if (chosenColor) {
        next.activeColor = chosenColor;
        next.currentTurn = seat; // Targets own player in 2P!
        next.turnCount += 1;
        next.lastActionText = `${actorLabel} played WILD REVERSE +4 (${chosenColor.toUpperCase()}) — bounces back to ${actorLabel} in 2P! Stack is +${next.pendingDrawCount}.`;
      } else {
        next.pendingColorChoiceBy = seat;
        next.pendingColorChoiceReason = 'wild_reverse_draw4';
        next.lastActionText = `${actorLabel} played WILD REVERSE +4 — choosing color...`;
      }
      break;
    }

    case 'wild_color_roulette': {
      // Target (opponent) chooses a color and draws until a non-wild card of that color appears!
      next.pendingRouletteBy = opp;
      next.currentTurn = opp;
      next.lastActionText = `${actorLabel} played WILD COLOR ROULETTE! ${opp === 'host' ? 'Leo' : 'Birthday VIP'} must choose a color.`;
      break;
    }

    default: {
      // Standard number card (1-6, 8-9)
      next.currentTurn = opp;
      next.turnCount += 1;
      next.lastActionText =
        card.value === 'discard_all'
          ? `${actorLabel} dumped ${extraDiscarded + 1} ${card.color.toUpperCase()} cards ending on ${effectiveCard.value}!`
          : `${actorLabel} played ${effectiveCard.color.toUpperCase()} ${effectiveCard.value}.`;
      break;
    }
  }

  return { ok: true, state: next };
}

export function applyUnoChooseColor(
  inputState: UnoInternalState,
  seat: Seat,
  color: UnoColor
): UnoActionResult {
  if (inputState.stage !== 'playing' || inputState.winner) {
    return { ok: false, errorCode: 'GAME_NOT_ACTIVE', message: 'UNO match is over.' };
  }
  if (inputState.pendingColorChoiceBy !== seat) {
    return { ok: false, errorCode: 'NOT_CHOOSING_COLOR', message: 'You do not have a pending color choice.' };
  }

  const next = cloneBase(inputState);
  const actorLabel = seat === 'host' ? 'Leo' : 'Birthday VIP';
  const opp = otherSeat(seat);
  const reason = next.pendingColorChoiceReason;

  next.activeColor = color;
  next.pendingColorChoiceBy = null;
  next.pendingColorChoiceReason = null;
  next.turnCount += 1;

  if (reason === 'wild_reverse_draw4') {
    next.currentTurn = seat;
    next.lastActionText = `${actorLabel} chose ${color.toUpperCase()} for WILD REVERSE +4 (targets ${actorLabel} in 2P, stack +${next.pendingDrawCount}).`;
  } else {
    next.currentTurn = opp;
    next.lastActionText = `${actorLabel} chose ${color.toUpperCase()} — stack is +${next.pendingDrawCount}.`;
  }

  return { ok: true, state: next };
}

export function applyUnoRouletteColor(
  inputState: UnoInternalState,
  seat: Seat,
  color: UnoColor
): UnoActionResult {
  if (inputState.stage !== 'playing' || inputState.winner) {
    return { ok: false, errorCode: 'GAME_NOT_ACTIVE', message: 'UNO match is over.' };
  }
  if (inputState.pendingRouletteBy !== seat) {
    return { ok: false, errorCode: 'NOT_ROULETTE_TARGET', message: 'You are not the Color Roulette target.' };
  }

  let next = cloneBase(inputState);
  const targetLabel = seat === 'host' ? 'Leo' : 'Birthday VIP';
  const opp = otherSeat(seat);

  const revealed: UnoCard[] = [];
  // Draw one card at a time until a NON-WILD card of the chosen color appears (or deck+discard exhausted)
  while (true) {
    const res = drawFromPile(next, 1);
    next = res.state;
    if (res.drawn.length === 0) break;
    const card = res.drawn[0];
    revealed.push(card);
    if (card.color === color) {
      break;
    }
  }

  next.hands[seat].push(...revealed);
  next.rouletteRevealedCards = revealed;
  next.activeColor = color;
  next.pendingRouletteBy = null;
  next.unoCalled[seat] = false;
  if (next.unoVulnerableSeat === seat) {
    next.unoVulnerableSeat = null;
    next.unoVulnerableUntil = null;
  }

  next = applyMercyCheck(next, seat);
  if (!next.winner) {
    // Target loses their turn after Color Roulette
    next.currentTurn = opp;
    next.turnCount += 1;
    next.lastActionText = `COLOR ROULETTE (${color.toUpperCase()}): ${targetLabel} revealed ${revealed.length} card${revealed.length === 1 ? '' : 's'} and skipped!`;
  }

  return { ok: true, state: next };
}

export function applyUnoDrawCard(
  inputState: UnoInternalState,
  seat: Seat
): UnoActionResult {
  if (inputState.stage !== 'playing' || inputState.winner) {
    return { ok: false, errorCode: 'GAME_NOT_ACTIVE', message: 'UNO match is over.' };
  }
  if (inputState.currentTurn !== seat) {
    return { ok: false, errorCode: 'NOT_YOUR_TURN', message: 'Wait for your turn.' };
  }
  if (inputState.pendingColorChoiceBy || inputState.pendingRouletteBy) {
    return { ok: false, errorCode: 'PENDING_COLOR_CHOICE', message: 'Finish color selection first.' };
  }

  let next = cloneBase(inputState);
  const actorLabel = seat === 'host' ? 'Leo' : 'Birthday VIP';
  const opp = otherSeat(seat);

  // Close any previous UNO vulnerability window
  if (next.unoVulnerableSeat && next.unoVulnerableSeat !== seat) {
    next.unoVulnerableSeat = null;
    next.unoVulnerableUntil = null;
  }

  // Case 1: Taking an active penalty stack
  if (next.pendingDrawCount > 0) {
    const countToDraw = next.pendingDrawCount;
    const res = drawFromPile(next, countToDraw);
    next = res.state;
    next.hands[seat].push(...res.drawn);
    next.pendingDrawCount = 0;
    next.lastPenaltyValue = 0;
    next.unoCalled[seat] = false;
    if (next.unoVulnerableSeat === seat) {
      next.unoVulnerableSeat = null;
      next.unoVulnerableUntil = null;
    }

    next = applyMercyCheck(next, seat);
    if (!next.winner) {
      next.currentTurn = opp;
      next.turnCount += 1;
      next.lastActionText = `${actorLabel} drew ${res.drawn.length} penalty cards and lost their turn.`;
    }
    return { ok: true, state: next };
  }

  // Case 2: Draw until a playable card is obtained (official open-mercy / HWV18 rule)
  // Allow Birthday VIP to keep holding her saved Birthday Power card if she has no normal playable card
  const regularPlayable = inputState.hands[seat].filter(
    (c) => c.value !== 'birthday_vip_power' && isCardPlayable(inputState, c, seat)
  );
  if (regularPlayable.length > 0) {
    return {
      ok: false,
      errorCode: 'HAS_PLAYABLE_CARD',
      message: 'You already have a playable card in hand — play a highlighted card!',
    };
  }

  let drawnCount = 0;
  let foundPlayableCard: UnoCard | null = null;
  while (true) {
    const res = drawFromPile(next, 1);
    next = res.state;
    if (res.drawn.length === 0) break;
    const card = res.drawn[0];
    next.hands[seat].push(card);
    drawnCount += 1;
    next.unoCalled[seat] = false;
    if (next.unoVulnerableSeat === seat) {
      next.unoVulnerableSeat = null;
      next.unoVulnerableUntil = null;
    }

    // Check Mercy on each draw
    next = applyMercyCheck(next, seat);
    if (next.winner) {
      return { ok: true, state: next };
    }

    if (isCardPlayable(next, card, seat)) {
      foundPlayableCard = card;
      break;
    }
  }

  if (foundPlayableCard) {
    next.mustPlayDrawnCardId = foundPlayableCard.id;
    next.lastActionText = `${actorLabel} drew ${drawnCount} card${drawnCount === 1 ? '' : 's'} until finding a playable card — must play it!`;
  } else {
    next.mustPlayDrawnCardId = null;
    next.currentTurn = opp;
    next.turnCount += 1;
    next.lastActionText = `${actorLabel} drew ${drawnCount} card${drawnCount === 1 ? '' : 's'} (deck exhausted) — turn passes.`;
  }

  return { ok: true, state: next };
}

export function applyUnoCallUno(inputState: UnoInternalState, seat: Seat): UnoActionResult {
  if (inputState.stage !== 'playing' || inputState.winner) {
    return { ok: false, errorCode: 'GAME_NOT_ACTIVE', message: 'UNO match is over.' };
  }

  const handLen = inputState.hands[seat].length;
  const isEligible =
    (handLen === 2 && inputState.currentTurn === seat) ||
    (handLen === 1 && inputState.unoVulnerableSeat === seat);

  if (!isEligible) {
    return {
      ok: false,
      errorCode: 'UNO_NOT_ELIGIBLE',
      message: 'You can only call UNO when playing down to 1 card or right after reaching 1 card.',
    };
  }

  const next = cloneBase(inputState);
  next.unoCalled[seat] = true;
  if (next.unoVulnerableSeat === seat) {
    next.unoVulnerableSeat = null;
    next.unoVulnerableUntil = null;
  }
  next.lastActionText = `${seat === 'host' ? 'Leo' : 'Birthday VIP'} yelled UNO!`;
  return { ok: true, state: next };
}

export function applyUnoCatchUno(
  inputState: UnoInternalState,
  catcher: Seat,
  now: number = Date.now()
): UnoActionResult {
  if (inputState.stage !== 'playing' || inputState.winner) {
    return { ok: false, errorCode: 'GAME_NOT_ACTIVE', message: 'UNO match is over.' };
  }

  const target = otherSeat(catcher);
  if (inputState.unoVulnerableSeat !== target || inputState.unoCalled[target]) {
    return { ok: false, errorCode: 'NOTHING_TO_CATCH', message: 'Opponent cannot be caught for UNO right now.' };
  }
  if (inputState.unoVulnerableUntil && now > inputState.unoVulnerableUntil) {
    return { ok: false, errorCode: 'CATCH_WINDOW_EXPIRED', message: 'The UNO catch window closed.' };
  }

  let next = cloneBase(inputState);
  const res = drawFromPile(next, 2);
  next = res.state;
  next.hands[target].push(...res.drawn);
  next.unoVulnerableSeat = null;
  next.unoVulnerableUntil = null;
  next.unoCalled[target] = false;

  next = applyMercyCheck(next, target);
  if (!next.winner) {
    next.lastActionText = `${catcher === 'host' ? 'Leo' : 'Birthday VIP'} CAUGHT ${target === 'host' ? 'Leo' : 'Birthday VIP'} not saying UNO! +2 cards!`;
  }

  return { ok: true, state: next };
}

export function sanitizeUnoPublicState(state: UnoInternalState): UnoPublicState {
  return {
    stage: state.stage,
    currentTurn: state.currentTurn,
    direction: state.direction,
    topDiscard: getTopDiscard(state),
    activeColor: state.activeColor,
    pendingDrawCount: state.pendingDrawCount,
    lastPenaltyValue: state.lastPenaltyValue,
    pendingColorChoiceBy: state.pendingColorChoiceBy,
    pendingRouletteBy: state.pendingRouletteBy,
    mustPlayDrawnCardId: state.mustPlayDrawnCardId,
    rouletteRevealedCards: state.rouletteRevealedCards,
    handCounts: {
      host: state.hands.host.length,
      guest: state.hands.guest.length,
    },
    unoVulnerableSeat: state.unoVulnerableSeat,
    unoVulnerableUntil: state.unoVulnerableUntil,
    unoCalled: { ...state.unoCalled },
    eliminatedSeat: state.eliminatedSeat,
    winner: state.winner,
    winReason: state.winReason,
    drawPileCount: state.drawPile.length,
    discardPileCount: state.discardPile.length,
    lastActionText: state.lastActionText,
    lastSurpriseEvent: state.lastSurpriseEvent,
    turnCount: state.turnCount,
    ackedResult: { ...state.ackedResult },
  };
}

export function sanitizeUnoPlayerState(
  state: UnoInternalState,
  seat: Seat
): UnoPrivatePlayerState {
  return {
    hand: state.hands[seat],
    playableCardIds: getPlayableCardIds(state, seat),
  };
}
