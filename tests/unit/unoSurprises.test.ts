import { describe, expect, it } from 'vitest';
import type { UnoInternalState } from '../../shared/uno/rules';
import { createInitialUnoState } from '../../shared/uno/rules';
import { executeUnoActionWithSurprises } from '../../shared/uno/surprises';
import type { UnoCard } from '../../shared/types';

function totalCards(state: UnoInternalState): number {
  return (
    state.hands.host.length +
    state.hands.guest.length +
    state.drawPile.length +
    state.discardPile.length
  );
}

describe('UNO Birthday Surprise Engine', () => {
  it('redirects large >=6 penalty to Leo via Cheddar Intervention while conserving 168 cards', () => {
    const base = createInitialUnoState(101, 'guest', { disableSurprises: false });
    const state: UnoInternalState = {
      ...base,
      currentTurn: 'guest',
      pendingDrawCount: 10,
      lastPenaltyValue: 10,
      turnCount: 5,
      surpriseMeta: {
        ...base.surpriseMeta,
        seed: 7, // deterministic seed where Cheddar fires
        usedEvents: [],
        eventsTriggeredCount: 0,
        lastEventTurn: -10,
      },
    };

    const beforeHost = state.hands.host.length;
    const beforeGuest = state.hands.guest.length;
    const res = executeUnoActionWithSurprises(state, { type: 'UNO_DRAW_CARD', seat: 'guest' }, 1000);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.state.lastSurpriseEvent?.type).toBe('cheddar_intervention');
    expect(res.state.hands.guest.length).toBe(beforeGuest);
    expect(res.state.hands.host.length).toBe(beforeHost + 10);
    expect(res.state.pendingDrawCount).toBe(0);
    // 168 official HWV18 cards + 1 exclusive Birthday VIP power card = 169
    expect(totalCards(res.state)).toBe(169);
  });

  it('moves a real Wild +10 to top of draw pile on Accio +10 with zero phantom cards', () => {
    const base = createInitialUnoState(202, 'guest', { disableSurprises: false });
    // Ensure a real wild_draw10 is in drawPile (not at index 0)
    const plus10Idx = base.drawPile.findIndex((c) => c.value === 'wild_draw10');
    const safeDrawPile = [...base.drawPile];
    if (plus10Idx === 0) {
      const tmp = safeDrawPile[0];
      safeDrawPile[0] = safeDrawPile[5];
      safeDrawPile[5] = tmp;
    }

    // Ensure guest holds no regular playable card so Draw-Until-Playable & Accio +10 engage cleanly
    const offColor = base.activeColor === 'blue' ? 'green' : 'blue';
    const guestStuckCard: UnoCard = { id: 'stuck-guest-card', color: offColor, value: '9' };
    const topVal = base.discardPile[base.discardPile.length - 1]?.value;
    if (topVal === '9') guestStuckCard.value = '8';

    const state: UnoInternalState = {
      ...base,
      currentTurn: 'guest',
      pendingDrawCount: 0,
      hands: {
        ...base.hands,
        guest: [guestStuckCard],
      },
      drawPile: safeDrawPile,
      turnCount: 4,
      surpriseMeta: {
        ...base.surpriseMeta,
        seed: 1,
        usedEvents: [],
        eventsTriggeredCount: 0,
        lastEventTurn: -10,
      },
    };
    const expectedTotal = totalCards(state);

    const res = executeUnoActionWithSurprises(state, { type: 'UNO_DRAW_CARD', seat: 'guest' }, 2000);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.state.lastSurpriseEvent?.type).toBe('accio_plus10');
    expect(res.state.hands.guest.some((c) => c.value === 'wild_draw10')).toBe(true);
    expect(totalCards(res.state)).toBe(expectedTotal);
  });

  it('intercepts Leo winning or Birthday VIP Mercy elimination via Birthday Executive Order 99', () => {
    const base = createInitialUnoState(303, 'host', { disableSurprises: false });
    const winningCard: UnoCard = { id: 'red-5-1', color: 'red', value: '5' };
    // Put winningCard in host hand, removing 1 existing host card back to drawPile to preserve 168
    const extraBack = base.hands.host.filter((c) => c.id !== winningCard.id);
    const drawWithoutWin = base.drawPile.filter((c) => c.id !== winningCard.id);
    const guestClean = base.hands.guest.filter((c) => c.id !== winningCard.id);

    const state: UnoInternalState = {
      ...base,
      currentTurn: 'host',
      activeColor: 'red',
      discardPile: [{ id: 'red-9-1', color: 'red', value: '9' }],
      hands: {
        host: [winningCard],
        guest: guestClean,
      },
      drawPile: [...drawWithoutWin, ...extraBack],
    };
    // Fix discard duplicate if needed
    const allIds = new Set<string>();
    const dedupDraw = state.drawPile.filter((c) => {
      if (c.id === 'red-9-1' || c.id === winningCard.id) return false;
      allIds.add(c.id);
      return true;
    });
    const cleanState: UnoInternalState = { ...state, drawPile: dedupDraw };

    const res = executeUnoActionWithSurprises(
      cleanState,
      { type: 'UNO_PLAY_CARD', seat: 'host', cardId: winningCard.id },
      3000
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.state.lastSurpriseEvent?.type).toBe('executive_order_99');
    expect(res.state.winner).toBe('guest');
    expect(res.state.hands.host.length).toBeGreaterThanOrEqual(25);
  });

  it('triggers Captain Orders when Leo reaches 2 cards and respects event cap & cooldown', () => {
    const base = createInitialUnoState(404, 'host', { disableSurprises: false });
    const playCard = base.hands.host.find((c) => c.color !== 'wild') ?? base.hands.host[0];
    const remainingHost = base.hands.host.slice(0, 3);
    if (!remainingHost.some((c) => c.id === playCard.id)) {
      remainingHost[0] = playCard;
    }
    const returned = base.hands.host.filter((c) => !remainingHost.some((r) => r.id === c.id));

    const state: UnoInternalState = {
      ...base,
      currentTurn: 'host',
      activeColor: playCard.color === 'wild' ? 'red' : playCard.color,
      hands: {
        host: remainingHost,
        guest: base.hands.guest,
      },
      drawPile: [...base.drawPile, ...returned],
      turnCount: 6,
      surpriseMeta: {
        ...base.surpriseMeta,
        eventsTriggeredCount: 0,
        lastEventTurn: 0,
        usedEvents: [],
      },
    };

    const res = executeUnoActionWithSurprises(
      state,
      {
        type: 'UNO_PLAY_CARD',
        seat: 'host',
        cardId: playCard.id,
        chosenColor: playCard.color === 'wild' ? 'red' : undefined,
      },
      4000
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.state.lastSurpriseEvent?.type).toBe('captains_orders');
    expect(res.state.hands.host.length).toBeGreaterThanOrEqual(5);
    expect(res.state.surpriseMeta.eventsTriggeredCount).toBe(1);
    expect(totalCards(res.state)).toBe(169);
  });
});
