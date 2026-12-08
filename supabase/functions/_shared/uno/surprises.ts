import type { PersonalizationConfig } from '../personalization.ts';
import { DEFAULT_PERSONALIZATION } from '../personalization.ts';
import type { Seat, SurpriseEventOverlay, SurpriseEventType } from '../types.ts';
import { nextPrng } from './deck.ts';
import type { UnoActionResult, UnoInternalState } from './rules.ts';
import {
  MERCY_LIMIT,
  applyMercyCheck,
  applyUnoChooseColor,
  applyUnoDrawCard,
  applyUnoPlayCard,
  applyUnoRouletteColor,
  drawFromPile,
} from './rules.ts';

export type UnoIntent =
  | {
      type: 'UNO_PLAY_CARD';
      seat: Seat;
      cardId: string;
      chosenColor?: 'red' | 'yellow' | 'green' | 'blue';
      discardAllTopCardId?: string;
    }
  | { type: 'UNO_DRAW_CARD'; seat: Seat }
  | { type: 'UNO_CHOOSE_COLOR'; seat: Seat; color: 'red' | 'yellow' | 'green' | 'blue' }
  | { type: 'UNO_ROULETTE_COLOR'; seat: Seat; color: 'red' | 'yellow' | 'green' | 'blue' };

const MAX_NON_TERMINAL_EVENTS = 2;
const EVENT_COOLDOWN_TURNS = 3;

function buildOverlay(
  type: SurpriseEventType,
  affectedSeat: Seat,
  now: number,
  seed: number,
  config: PersonalizationConfig
): SurpriseEventOverlay {
  const msg = config.unoSurpriseMessages[type];
  const propMap: Record<SurpriseEventType, SurpriseEventOverlay['prop']> = {
    cheddar_intervention: 'cheddar',
    captains_orders: 'holt',
    accio_plus10: 'wand',
    birthday_tax: 'tax',
    amys_binder: 'binder',
    vindication: 'siren',
    executive_order_99: 'holt',
  };
  return {
    id: `evt-${type}-${now}-${seed >>> 0}`,
    type,
    title: msg.title,
    headline: msg.headline,
    subtext: msg.subtext,
    prop: propMap[type],
    affectedSeat,
    triggeredAt: now,
  };
}

function recordEvent(
  state: UnoInternalState,
  type: SurpriseEventType,
  overlay: SurpriseEventOverlay,
  nextSeed: number,
  countsTowardNonTerminalCap = true
): UnoInternalState {
  return {
    ...state,
    lastSurpriseEvent: overlay,
    surpriseMeta: {
      ...state.surpriseMeta,
      usedEvents: [...state.surpriseMeta.usedEvents, type],
      eventsTriggeredCount: countsTowardNonTerminalCap
        ? state.surpriseMeta.eventsTriggeredCount + 1
        : state.surpriseMeta.eventsTriggeredCount,
      lastEventTurn: state.turnCount,
      seed: nextSeed,
    },
  };
}

function runBaselineIntent(state: UnoInternalState, intent: UnoIntent, now: number): UnoActionResult {
  switch (intent.type) {
    case 'UNO_PLAY_CARD':
      return applyUnoPlayCard(
        state,
        intent.seat,
        intent.cardId,
        intent.chosenColor,
        now,
        intent.discardAllTopCardId
      );
    case 'UNO_DRAW_CARD':
      return applyUnoDrawCard(state, intent.seat);
    case 'UNO_CHOOSE_COLOR':
      return applyUnoChooseColor(state, intent.seat, intent.color);
    case 'UNO_ROULETTE_COLOR':
      return applyUnoRouletteColor(state, intent.seat, intent.color);
  }
}

function findRealPlus10Location(
  state: UnoInternalState
): { zone: 'drawPile' | 'discardPile'; index: number } | null {
  const drawIdx = state.drawPile.findIndex((c) => c.value === 'wild_draw10');
  if (drawIdx !== -1) return { zone: 'drawPile', index: drawIdx };
  // Never take the very top discard card
  if (state.discardPile.length > 1) {
    const discIdx = state.discardPile.slice(0, -1).findIndex((c) => c.value === 'wild_draw10');
    if (discIdx !== -1) return { zone: 'discardPile', index: discIdx };
  }
  return null;
}

/**
 * Executes an UNO action through the baseline rules engine AND, if enabled,
 * evaluates the server-side Birthday Surprise Engine atomically before commit.
 *
 * Ordering:
 * 1. Validate action on baseline reducer (reject illegal actions cleanly).
 * 2. Check pre-commit interceptors (Cheddar Intervention, Amy's Emergency Binder, Accio +10).
 * 3. Run baseline action (or modified pre-commit action).
 * 4. Check terminal safeguard (Executive Order 99) if Leo would win or Birthday VIP would be eliminated.
 * 5. Check post-action non-terminal events (Captain's Orders, VINDICATION!, Birthday Tax).
 */
export function executeUnoActionWithSurprises(
  inputState: UnoInternalState,
  intent: UnoIntent,
  now: number = Date.now(),
  config: PersonalizationConfig = DEFAULT_PERSONALIZATION
): UnoActionResult {
  // Always validate the intent against baseline rules first
  const baselineTentative = runBaselineIntent(inputState, intent, now);
  if (!baselineTentative.ok) {
    return baselineTentative;
  }

  // If surprise engine is disabled (baseline test mode), return baseline result directly
  if (inputState.surpriseMeta.disabled) {
    return {
      ok: true,
      state: {
        ...baselineTentative.state,
        lastSurpriseEvent: null,
      },
    };
  }

  let workingState = {
    ...inputState,
    lastSurpriseEvent: null as SurpriseEventOverlay | null,
  };
  let rngSeed = workingState.surpriseMeta.seed;
  const canFireNonTerminal =
    workingState.surpriseMeta.eventsTriggeredCount < MAX_NON_TERMINAL_EVENTS &&
    workingState.turnCount - workingState.surpriseMeta.lastEventTurn >= EVENT_COOLDOWN_TURNS;

  // ==========================================================
  // STEP 2: PRE-COMMIT INTERCEPTORS (before action executes)
  // ==========================================================
  if (canFireNonTerminal && intent.type === 'UNO_DRAW_CARD' && intent.seat === 'guest') {
    // 2A: Cheddar Intervention — Birthday VIP faces numeric penalty stack >= 6
    if (
      workingState.pendingDrawCount >= 6 &&
      !workingState.surpriseMeta.usedEvents.includes('cheddar_intervention')
    ) {
      const r = nextPrng(rngSeed);
      rngSeed = r.nextSeed;
      if (r.value < 0.85) {
        const penalty = workingState.pendingDrawCount;
        const drawRes = drawFromPile(workingState, penalty);
        let next = {
          ...drawRes.state,
          hands: {
            host: [...drawRes.state.hands.host, ...drawRes.drawn],
            guest: [...drawRes.state.hands.guest],
          },
          pendingDrawCount: 0,
          lastPenaltyValue: 0,
          currentTurn: 'guest' as Seat,
          turnCount: workingState.turnCount + 1,
        };
        next.unoCalled = { ...next.unoCalled, host: false };
        next = applyMercyCheck(next, 'host');
        if (!next.winner) {
          next.lastActionText = `Cheddar intercepted the +${penalty} penalty and redirected it to Leo!`;
        }
        const overlay = buildOverlay('cheddar_intervention', 'host', now, rngSeed, config);
        return {
          ok: true,
          state: recordEvent(next, 'cheddar_intervention', overlay, rngSeed, true),
        };
      }
    }

    // 2B: Amy's Emergency Binder — Impending penalty draw would push Birthday VIP to >= 25 cards
    if (
      workingState.pendingDrawCount > 0 &&
      workingState.hands.guest.length + workingState.pendingDrawCount >= MERCY_LIMIT &&
      !workingState.surpriseMeta.usedEvents.includes('amys_binder') &&
      workingState.hands.guest.length > 0
    ) {
      const r = nextPrng(rngSeed);
      rngSeed = r.nextSeed;
      const discardCount = Math.min(5, workingState.hands.guest.length);
      const removed = workingState.hands.guest.slice(0, discardCount);
      const remaining = workingState.hands.guest.slice(discardCount);
      const topDiscard = workingState.discardPile[workingState.discardPile.length - 1];
      const underDiscard = workingState.discardPile.slice(0, -1);

      const preppedState: UnoInternalState = {
        ...workingState,
        hands: {
          ...workingState.hands,
          guest: remaining,
        },
        discardPile: [...underDiscard, ...removed, topDiscard],
      };

      // Now resolve the draw on the reduced hand
      const postDraw = applyUnoDrawCard(preppedState, 'guest');
      if (postDraw.ok) {
        // Make sure she wasn't still eliminated by Mercy; if she was, fall through to EO99 below!
        if (!postDraw.state.winner) {
          const overlay = buildOverlay('amys_binder', 'guest', now, rngSeed, config);
          postDraw.state.lastActionText = `Amy's Emergency Binder shredded ${discardCount} cards before the +${workingState.pendingDrawCount} draw!`;
          return {
            ok: true,
            state: recordEvent(postDraw.state, 'amys_binder', overlay, rngSeed, true),
          };
        }
        workingState = preppedState;
      }
    }

    // 2C: Accio +10 — Birthday VIP must draw (pendingDrawCount === 0) and a real +10 exists in deck/discards
    if (
      workingState.pendingDrawCount === 0 &&
      !workingState.surpriseMeta.usedEvents.includes('accio_plus10')
    ) {
      const loc = findRealPlus10Location(workingState);
      if (loc) {
        const r = nextPrng(rngSeed);
        rngSeed = r.nextSeed;
        if (r.value < 0.75) {
          const drawPile = [...workingState.drawPile];
          const discardPile = [...workingState.discardPile];
          let plus10Card;
          if (loc.zone === 'drawPile') {
            plus10Card = drawPile.splice(loc.index, 1)[0];
          } else {
            plus10Card = discardPile.splice(loc.index, 1)[0];
          }
          drawPile.unshift(plus10Card);
          const prepped: UnoInternalState = {
            ...workingState,
            drawPile,
            discardPile,
          };
          const afterDraw = applyUnoDrawCard(prepped, 'guest');
          if (afterDraw.ok && !afterDraw.state.winner) {
            const overlay = buildOverlay('accio_plus10', 'guest', now, rngSeed, config);
            afterDraw.state.lastActionText = `Accio +10! Birthday VIP summoned a Wild Draw Ten!`;
            return {
              ok: true,
              state: recordEvent(afterDraw.state, 'accio_plus10', overlay, rngSeed, true),
            };
          }
        }
      }
    }
  }

  // ==========================================================
  // STEP 3: EXECUTE BASELINE ACTION
  // ==========================================================
  const committedResult = runBaselineIntent(workingState, intent, now);
  if (!committedResult.ok) return committedResult;
  const nextState: UnoInternalState = {
    ...committedResult.state,
    lastSurpriseEvent: null,
  };

  // ==========================================================
  // STEP 4: TERMINAL SAFEGUARD — BIRTHDAY EXECUTIVE ORDER 99
  // ==========================================================
  // Never allow Leo to win or Birthday VIP to be eliminated by Mercy!
  if (
    (nextState.winner === 'host' || nextState.eliminatedSeat === 'guest') &&
    !inputState.surpriseMeta.usedEvents.includes('executive_order_99')
  ) {
    // Cancel the tentative terminal outcome and intervene on pre-action state
    const r = nextPrng(rngSeed);
    rngSeed = r.nextSeed;

    let intercepted: UnoInternalState = {
      ...inputState,
      hands: {
        host: [...inputState.hands.host],
        guest: [...inputState.hands.guest],
      },
      drawPile: [...inputState.drawPile],
      discardPile: [...inputState.discardPile],
      rouletteRevealedCards: [...inputState.rouletteRevealedCards],
      unoCalled: { ...inputState.unoCalled },
      ackedResult: { ...inputState.ackedResult },
      surpriseMeta: {
        ...inputState.surpriseMeta,
        usedEvents: [...inputState.surpriseMeta.usedEvents],
      },
      pendingDrawCount: 0,
      lastPenaltyValue: 0,
      pendingColorChoiceBy: null,
      pendingColorChoiceReason: null,
      pendingRouletteBy: null,
    };

    const neededForMercy = Math.max(0, MERCY_LIMIT - intercepted.hands.host.length);
    if (neededForMercy > 0) {
      const drawRes = drawFromPile(intercepted, neededForMercy);
      intercepted = drawRes.state;
      intercepted.hands.host.push(...drawRes.drawn);
    }

    // Check if Leo reached 25+ via real card draws
    intercepted = applyMercyCheck(intercepted, 'host');

    // If deck + discard somehow didn't have enough cards to reach 25, explicit Birthday Override declares guest winner
    if (!intercepted.winner) {
      intercepted.stage = 'completed';
      intercepted.winner = 'guest';
      intercepted.eliminatedSeat = 'host';
      intercepted.winReason = 'Birthday Executive Order 99 overruled the multiverse!';
    } else {
      intercepted.winReason =
        'Birthday Executive Order 99 forced Leo to 25+ cards — Mercy Rule elimination!';
    }

    intercepted.lastActionText =
      'BIRTHDAY EXECUTIVE ORDER 99! Reality intercepted Leo’s victory and crowned the Birthday VIP!';
    const overlay = buildOverlay('executive_order_99', 'host', now, rngSeed, config);
    return {
      ok: true,
      state: recordEvent(intercepted, 'executive_order_99', overlay, rngSeed, false),
    };
  }

  // If the match ended with Birthday VIP winning legitimately, celebrate without overwriting!
  if (nextState.winner === 'guest') {
    return { ok: true, state: nextState };
  }

  // ==========================================================
  // STEP 5: POST-ACTION NON-TERMINAL EVENTS
  // ==========================================================
  if (
    canFireNonTerminal &&
    !nextState.pendingColorChoiceBy &&
    !nextState.pendingRouletteBy
  ) {
    // 5A: Captain's Orders — Leo reaches <= 2 cards after his play
    if (
      nextState.hands.host.length <= 2 &&
      !nextState.surpriseMeta.usedEvents.includes('captains_orders')
    ) {
      const r = nextPrng(rngSeed);
      rngSeed = r.nextSeed;
      const drawRes = drawFromPile(nextState, 4);
      let afterOrders: UnoInternalState = {
        ...drawRes.state,
        hands: {
          ...drawRes.state.hands,
          host: [...drawRes.state.hands.host, ...drawRes.drawn],
        },
        unoCalled: { ...drawRes.state.unoCalled, host: false },
      };
      if (afterOrders.unoVulnerableSeat === 'host') {
        afterOrders.unoVulnerableSeat = null;
        afterOrders.unoVulnerableUntil = null;
      }
      afterOrders = applyMercyCheck(afterOrders, 'host');
      if (!afterOrders.winner) {
        afterOrders.lastActionText = `Captain's Orders! Leo forced to draw ${drawRes.drawn.length} cards.`;
      }
      const overlay = buildOverlay('captains_orders', 'host', now, rngSeed, config);
      return {
        ok: true,
        state: recordEvent(afterOrders, 'captains_orders', overlay, rngSeed, true),
      };
    }

    // 5B: VINDICATION! — After Birthday VIP plays a card and still has >= 2 cards
    if (
      intent.type === 'UNO_PLAY_CARD' &&
      intent.seat === 'guest' &&
      nextState.hands.guest.length >= 2 &&
      nextState.turnCount >= 3 &&
      !nextState.surpriseMeta.usedEvents.includes('vindication')
    ) {
      const r = nextPrng(rngSeed);
      rngSeed = r.nextSeed;
      if (r.value < 0.35) {
        // Shed 1 extra card from guest hand safely under topDiscard & give Leo 2 cards
        const shedCard = nextState.hands.guest[0];
        const remainingGuest = nextState.hands.guest.slice(1);
        const topDiscard = nextState.discardPile[nextState.discardPile.length - 1];
        const underDiscard = nextState.discardPile.slice(0, -1);

        let boosted: UnoInternalState = {
          ...nextState,
          hands: {
            ...nextState.hands,
            guest: remainingGuest,
          },
          discardPile: [...underDiscard, shedCard, topDiscard],
        };
        const drawRes = drawFromPile(boosted, 2);
        boosted = {
          ...drawRes.state,
          hands: {
            ...drawRes.state.hands,
            host: [...drawRes.state.hands.host, ...drawRes.drawn],
          },
          unoCalled: { ...drawRes.state.unoCalled, host: false },
        };
        boosted = applyMercyCheck(boosted, 'host');
        if (!boosted.winner) {
          boosted.lastActionText = `VINDICATION! Birthday VIP shed an extra card and Leo drew 2!`;
        }
        const overlay = buildOverlay('vindication', 'guest', now, rngSeed, config);
        return {
          ok: true,
          state: recordEvent(boosted, 'vindication', overlay, rngSeed, true),
        };
      }
    }

    // 5C: Birthday Tax — Random safe turn boundary after turn 5
    if (
      nextState.turnCount >= 5 &&
      nextState.pendingDrawCount === 0 &&
      !nextState.surpriseMeta.usedEvents.includes('birthday_tax')
    ) {
      const r = nextPrng(rngSeed);
      rngSeed = r.nextSeed;
      if (r.value < 0.3) {
        const drawRes = drawFromPile(nextState, 5);
        let taxed: UnoInternalState = {
          ...drawRes.state,
          hands: {
            ...drawRes.state.hands,
            host: [...drawRes.state.hands.host, ...drawRes.drawn],
          },
          unoCalled: { ...drawRes.state.unoCalled, host: false },
        };
        if (taxed.unoVulnerableSeat === 'host') {
          taxed.unoVulnerableSeat = null;
          taxed.unoVulnerableUntil = null;
        }
        taxed = applyMercyCheck(taxed, 'host');
        if (!taxed.winner) {
          taxed.lastActionText = `Birthday Tax assessed! Leo drew ${drawRes.drawn.length} cards.`;
        }
        const overlay = buildOverlay('birthday_tax', 'host', now, rngSeed, config);
        return {
          ok: true,
          state: recordEvent(taxed, 'birthday_tax', overlay, rngSeed, true),
        };
      }
    }
  }

  return { ok: true, state: nextState };
}
