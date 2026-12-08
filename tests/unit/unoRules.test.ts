import { describe, expect, it } from 'vitest';
import { createOfficialNoMercyDeck } from '../../shared/uno/deck';
import type { UnoInternalState } from '../../shared/uno/rules';
import {
  applyUnoCallUno,
  applyUnoCatchUno,
  applyUnoChooseColor,
  applyUnoDrawCard,
  applyUnoPlayCard,
  applyUnoRouletteColor,
  createInitialUnoState,
  getPlayableCardIds,
  sanitizeUnoPlayerState,
} from '../../shared/uno/rules';
import type { UnoCard } from '../../shared/types';

function countAllCards(state: UnoInternalState): number {
  return (
    state.hands.host.length +
    state.hands.guest.length +
    state.drawPile.length +
    state.discardPile.length
  );
}

function uniqueCardIds(state: UnoInternalState): number {
  const ids = new Set([
    ...state.hands.host.map((c) => c.id),
    ...state.hands.guest.map((c) => c.id),
    ...state.drawPile.map((c) => c.id),
    ...state.discardPile.map((c) => c.id),
  ]);
  return ids.size;
}

describe('UNO Show Em No Mercy Official Deck & Baseline Rules', () => {
  it('creates exactly 168 unique cards matching Mattel HWV18 manifest', () => {
    const deck = createOfficialNoMercyDeck();
    expect(deck).toHaveLength(168);
    expect(new Set(deck.map((c) => c.id)).size).toBe(168);

    const byValue = deck.reduce<Record<string, number>>((acc, c) => {
      acc[c.value] = (acc[c.value] ?? 0) + 1;
      return acc;
    }, {});

    for (let n = 0; n <= 9; n++) expect(byValue[String(n)]).toBe(8);
    expect(byValue.skip).toBe(12);
    expect(byValue.reverse).toBe(12);
    expect(byValue.draw2).toBe(12);
    expect(byValue.discard_all).toBe(12);
    expect(byValue.skip_everyone).toBe(8);
    expect(byValue.draw4).toBe(8);
    expect(byValue.wild_reverse_draw4).toBe(8);
    expect(byValue.wild_color_roulette).toBe(8);
    expect(byValue.wild_draw6).toBe(4);
    expect(byValue.wild_draw10).toBe(4);
  });

  it('deals 7 cards each and ensures a numbered opening discard', () => {
    const state = createInitialUnoState(12345, 'host', { disableSurprises: true });
    expect(state.hands.host).toHaveLength(7);
    expect(state.hands.guest).toHaveLength(7);
    expect(state.discardPile).toHaveLength(1);
    expect(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']).toContain(
      state.discardPile[0].value
    );
    expect(countAllCards(state)).toBe(168);
    expect(uniqueCardIds(state)).toBe(168);
  });

  it('enforces equal-or-higher draw penalty stacking and rejects lower or Color Roulette', () => {
    const base = createInitialUnoState(42, 'host', { disableSurprises: true });
    const draw4: UnoCard = { id: 'red-draw4-1', color: 'red', value: 'draw4' };
    const draw2: UnoCard = { id: 'red-draw2-1', color: 'red', value: 'draw2' };
    const draw6: UnoCard = { id: 'wild-wild_draw6-1', color: 'wild', value: 'wild_draw6' };
    const roulette: UnoCard = {
      id: 'wild-wild_color_roulette-1',
      color: 'wild',
      value: 'wild_color_roulette',
    };

    const custom: UnoInternalState = {
      ...base,
      currentTurn: 'host',
      activeColor: 'red',
      discardPile: [{ id: 'red-5-1', color: 'red', value: '5' }],
      hands: {
        host: [draw4, { id: 'blue-3-1', color: 'blue', value: '3' }],
        guest: [draw2, draw6, roulette, { id: 'green-8-1', color: 'green', value: '8' }],
      },
    };

    // Host plays +4
    const afterHost = applyUnoPlayCard(custom, 'host', draw4.id);
    expect(afterHost.ok).toBe(true);
    if (!afterHost.ok) return;
    expect(afterHost.state.pendingDrawCount).toBe(4);
    expect(afterHost.state.lastPenaltyValue).toBe(4);
    expect(afterHost.state.currentTurn).toBe('guest');

    // Guest cannot stack +2 on +4
    const tryLower = applyUnoPlayCard(afterHost.state, 'guest', draw2.id);
    expect(tryLower.ok).toBe(false);

    // Guest cannot stack Color Roulette on +4
    const tryRoulette = applyUnoPlayCard(afterHost.state, 'guest', roulette.id);
    expect(tryRoulette.ok).toBe(false);

    // Guest CAN stack Wild Draw 6
    const trySix = applyUnoPlayCard(afterHost.state, 'guest', draw6.id, 'blue');
    expect(trySix.ok).toBe(true);
    if (!trySix.ok) return;
    expect(trySix.state.pendingDrawCount).toBe(10);
    expect(trySix.state.lastPenaltyValue).toBe(6);
    expect(trySix.state.activeColor).toBe('blue');
    expect(trySix.state.currentTurn).toBe('host');

    // Host accepts penalty and draws 10
    const beforeTotal = countAllCards(trySix.state);
    const afterDraw = applyUnoDrawCard(trySix.state, 'host');
    expect(afterDraw.ok).toBe(true);
    if (!afterDraw.ok) return;
    expect(afterDraw.state.hands.host).toHaveLength(11);
    expect(afterDraw.state.pendingDrawCount).toBe(0);
    expect(afterDraw.state.currentTurn).toBe('guest');
    expect(countAllCards(afterDraw.state)).toBe(beforeTotal);
  });

  it('applies 2-player Reverse, Skip Everyone, and Wild Reverse Draw 4 self-target rules', () => {
    const base = createInitialUnoState(99, 'host', { disableSurprises: true });
    const rev: UnoCard = { id: 'red-reverse-1', color: 'red', value: 'reverse' };
    const skipAll: UnoCard = { id: 'red-skip_everyone-1', color: 'red', value: 'skip_everyone' };
    const wrd4: UnoCard = { id: 'wild-wild_reverse_draw4-1', color: 'wild', value: 'wild_reverse_draw4' };
    const draw6: UnoCard = { id: 'wild-wild_draw6-1', color: 'wild', value: 'wild_draw6' };

    const custom: UnoInternalState = {
      ...base,
      currentTurn: 'host',
      activeColor: 'red',
      discardPile: [{ id: 'red-2-1', color: 'red', value: '2' }],
      hands: {
        host: [rev, skipAll, wrd4, draw6, { id: 'blue-1-1', color: 'blue', value: '1' }],
        guest: [{ id: 'green-4-1', color: 'green', value: '4' }, { id: 'green-5-1', color: 'green', value: '5' }],
      },
    };

    // Ordinary Reverse returns turn to host in 2P
    const r1 = applyUnoPlayCard(custom, 'host', rev.id);
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    expect(r1.state.currentTurn).toBe('host');

    // Skip Everyone returns turn to host
    const r2 = applyUnoPlayCard(r1.state, 'host', skipAll.id);
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    expect(r2.state.currentTurn).toBe('host');

    // Wild Reverse Draw 4 bounces back to actor (host) in 2P!
    const r3 = applyUnoPlayCard(r2.state, 'host', wrd4.id);
    expect(r3.ok).toBe(true);
    if (!r3.ok) return;
    expect(r3.state.pendingColorChoiceBy).toBe('host');

    const r4 = applyUnoChooseColor(r3.state, 'host', 'yellow');
    expect(r4.ok).toBe(true);
    if (!r4.ok) return;
    expect(r4.state.currentTurn).toBe('host'); // Self-target!
    expect(r4.state.pendingDrawCount).toBe(4);
    expect(r4.state.lastPenaltyValue).toBe(4);

    // Host can stack +6 back onto opponent!
    const r5 = applyUnoPlayCard(r4.state, 'host', draw6.id, 'green');
    expect(r5.ok).toBe(true);
    if (!r5.ok) return;
    expect(r5.state.currentTurn).toBe('guest');
    expect(r5.state.pendingDrawCount).toBe(10);
  });

  it('swaps hands on 0 and 7, but last-card win takes precedence over swap', () => {
    const base = createInitialUnoState(77, 'host', { disableSurprises: true });
    const zero: UnoCard = { id: 'red-0-1', color: 'red', value: '0' };
    const seven: UnoCard = { id: 'blue-7-1', color: 'blue', value: '7' };

    const custom: UnoInternalState = {
      ...base,
      currentTurn: 'host',
      activeColor: 'red',
      discardPile: [{ id: 'red-9-1', color: 'red', value: '9' }],
      hands: {
        host: [zero, { id: 'blue-4-1', color: 'blue', value: '4' }],
        guest: [seven, { id: 'green-1-1', color: 'green', value: '1' }, { id: 'green-2-1', color: 'green', value: '2' }],
      },
    };

    const afterZero = applyUnoPlayCard(custom, 'host', zero.id);
    expect(afterZero.ok).toBe(true);
    if (!afterZero.ok) return;
    // Swapped: host now has guest's 3 cards, guest has host's remaining 1 card
    expect(afterZero.state.hands.host).toHaveLength(3);
    expect(afterZero.state.hands.guest).toHaveLength(1);

    // Now test last-card 7 wins without swapping
    const lastCardState: UnoInternalState = {
      ...base,
      currentTurn: 'host',
      activeColor: 'blue',
      discardPile: [{ id: 'blue-3-1', color: 'blue', value: '3' }],
      hands: {
        host: [seven],
        guest: [{ id: 'green-1-1', color: 'green', value: '1' }],
      },
    };
    const winRes = applyUnoPlayCard(lastCardState, 'host', seven.id);
    expect(winRes.ok).toBe(true);
    if (!winRes.ok) return;
    expect(winRes.state.winner).toBe('host');
    expect(winRes.state.hands.host).toHaveLength(0);
  });

  it('handles Discard All, Color Roulette (ignoring wilds), Draw-Until-Playable, UNO catch, and 25-card Mercy', () => {
    const base = createInitialUnoState(55, 'host', { disableSurprises: true });
    const dAll: UnoCard = { id: 'green-discard_all-1', color: 'green', value: 'discard_all' };
    const g1: UnoCard = { id: 'green-1-1', color: 'green', value: '1' };
    const g2: UnoCard = { id: 'green-2-1', color: 'green', value: '2' };
    const roulette: UnoCard = { id: 'wild-wild_color_roulette-1', color: 'wild', value: 'wild_color_roulette' };

    const custom: UnoInternalState = {
      ...base,
      currentTurn: 'host',
      activeColor: 'green',
      discardPile: [{ id: 'green-5-1', color: 'green', value: '5' }],
      hands: {
        host: [dAll, g1, g2, roulette],
        guest: [{ id: 'red-4-1', color: 'red', value: '4' }, { id: 'yellow-9-1', color: 'yellow', value: '9' }],
      },
      drawPile: [
        { id: 'wild-wild_draw6-1', color: 'wild', value: 'wild_draw6' }, // Wild should be ignored by roulette stop condition!
        { id: 'red-8-1', color: 'red', value: '8' },
        { id: 'blue-3-1', color: 'blue', value: '3' }, // Stops here if blue chosen
      ],
    };

    const afterDiscardAll = applyUnoPlayCard(custom, 'host', dAll.id);
    expect(afterDiscardAll.ok).toBe(true);
    if (!afterDiscardAll.ok) return;
    // Host had dAll, g1, g2, roulette -> only roulette remains!
    expect(afterDiscardAll.state.hands.host).toHaveLength(1);
    expect(afterDiscardAll.state.discardPile[afterDiscardAll.state.discardPile.length - 1].id).toBe(dAll.id);
    // Host has 1 card and didn't call UNO -> vulnerable!
    expect(afterDiscardAll.state.unoVulnerableSeat).toBe('host');

    // Guest catches host before taking another action -> host gets +2 cards!
    const caught = applyUnoCatchUno(afterDiscardAll.state, 'guest');
    expect(caught.ok).toBe(true);
    if (!caught.ok) return;
    expect(caught.state.hands.host).toHaveLength(3);

    // Test Color Roulette from guest back or host
    const rState: UnoInternalState = {
      ...custom,
      hands: {
        host: [roulette, g1],
        guest: [{ id: 'red-4-1', color: 'red', value: '4' }],
      },
    };
    const rPlay = applyUnoPlayCard(rState, 'host', roulette.id);
    expect(rPlay.ok).toBe(true);
    if (!rPlay.ok) return;
    expect(rPlay.state.pendingRouletteBy).toBe('guest');

    const rResolve = applyUnoRouletteColor(rPlay.state, 'guest', 'blue');
    expect(rResolve.ok).toBe(true);
    if (!rResolve.ok) return;
    // Should have drawn wild_draw6 + red-8 + blue-3 = 3 cards, skipped guest, turn back to host!
    expect(rResolve.state.rouletteRevealedCards).toHaveLength(3);
    expect(rResolve.state.hands.guest).toHaveLength(4);
    expect(rResolve.state.currentTurn).toBe('host');
    expect(rResolve.state.activeColor).toBe('blue');

    // Test UNO Call protection
    const preUnoState: UnoInternalState = {
      ...base,
      currentTurn: 'host',
      activeColor: 'red',
      discardPile: [{ id: 'red-1-1', color: 'red', value: '1' }],
      hands: {
        host: [{ id: 'red-2-1', color: 'red', value: '2' }, { id: 'blue-9-1', color: 'blue', value: '9' }],
        guest: [{ id: 'yellow-5-1', color: 'yellow', value: '5' }],
      },
    };
    const called = applyUnoCallUno(preUnoState, 'host');
    expect(called.ok).toBe(true);
    if (!called.ok) return;
    const playedToOne = applyUnoPlayCard(called.state, 'host', 'red-2-1');
    expect(playedToOne.ok).toBe(true);
    if (!playedToOne.ok) return;
    expect(playedToOne.state.unoVulnerableSeat).toBeNull();

    // Test 25-card Mercy elimination
    const nearMercy: UnoInternalState = {
      ...base,
      currentTurn: 'guest',
      pendingDrawCount: 4,
      lastPenaltyValue: 4,
      hands: {
        host: [{ id: 'red-1-1', color: 'red', value: '1' }],
        guest: Array.from({ length: 22 }, (_, i) => ({
          id: `dummy-${i}`,
          color: 'red' as const,
          value: '1' as const,
        })),
      },
    };
    const mercyRes = applyUnoDrawCard(nearMercy, 'guest');
    expect(mercyRes.ok).toBe(true);
    if (!mercyRes.ok) return;
    expect(mercyRes.state.eliminatedSeat).toBe('guest');
    expect(mercyRes.state.winner).toBe('host');

    // Test sanitize never leaks opponent cards
    const pState = sanitizeUnoPlayerState(nearMercy, 'host');
    expect(pState.hand).toHaveLength(1);
    expect(getPlayableCardIds(nearMercy, 'host')).toHaveLength(0);
  });

  it('enforces Draw-Until-Playable lock, Discard All cascade top card, and exclusive Birthday VIP card', () => {
    // 1. Draw blocked when holding regular playable card
    const base = createInitialUnoState(777, 'host', { disableSurprises: true });
    const withPlayable: UnoInternalState = {
      ...base,
      currentTurn: 'host',
      activeColor: 'red',
      discardPile: [{ id: 'red-4-1', color: 'red', value: '4' }],
      hands: {
        host: [{ id: 'red-7-1', color: 'red', value: '7' }],
        guest: [{ id: 'blue-2-1', color: 'blue', value: '2' }],
      },
      drawPile: [{ id: 'yellow-1-1', color: 'yellow', value: '1' }],
    };
    const blockedDraw = applyUnoDrawCard(withPlayable, 'host');
    expect(blockedDraw.ok).toBe(false);

    // 2. Draw-Until-Playable sets mustPlayDrawnCardId and restricts playableCardIds to drawn card
    const stuck: UnoInternalState = {
      ...withPlayable,
      hands: {
        host: [{ id: 'green-9-1', color: 'green', value: '9' }],
        guest: [{ id: 'blue-2-1', color: 'blue', value: '2' }],
      },
      drawPile: [
        { id: 'yellow-1-1', color: 'yellow', value: '1' },
        { id: 'red-8-1', color: 'red', value: '8' },
      ],
    };
    const drawnRes = applyUnoDrawCard(stuck, 'host');
    expect(drawnRes.ok).toBe(true);
    if (!drawnRes.ok) return;
    expect(drawnRes.state.mustPlayDrawnCardId).toBe('red-8-1');
    expect(getPlayableCardIds(drawnRes.state, 'host')).toEqual(['red-8-1']);

    // 3. Discard All cascade top card triggers action effect of picked top card
    const cascade: UnoInternalState = {
      ...base,
      currentTurn: 'host',
      activeColor: 'blue',
      discardPile: [{ id: 'blue-1-1', color: 'blue', value: '1' }],
      hands: {
        host: [
          { id: 'blue-discard_all-1', color: 'blue', value: 'discard_all' },
          { id: 'blue-draw2-1', color: 'blue', value: 'draw2' },
          { id: 'yellow-9-1', color: 'yellow', value: '9' },
        ],
        guest: [{ id: 'red-3-1', color: 'red', value: '3' }],
      },
    };
    const cascaded = applyUnoPlayCard(cascade, 'host', 'blue-discard_all-1', undefined, 1000, 'blue-draw2-1');
    expect(cascaded.ok).toBe(true);
    if (!cascaded.ok) return;
    expect(cascaded.state.pendingDrawCount).toBe(2);
    expect(cascaded.state.discardPile[cascaded.state.discardPile.length - 1].id).toBe('blue-draw2-1');

    // 4. Birthday VIP power card dealt ONLY to guest when surprises enabled & soulbound across swaps
    const vipGame = createInitialUnoState(123, 'guest', { disableSurprises: false });
    expect(vipGame.hands.guest.some((c) => c.value === 'birthday_vip_power')).toBe(true);
    expect(vipGame.hands.host.some((c) => c.value === 'birthday_vip_power')).toBe(false);

    const vipCard = vipGame.hands.guest.find((c) => c.value === 'birthday_vip_power')!;
    const vipRes = applyUnoPlayCard(vipGame, 'guest', vipCard.id, 'green');
    expect(vipRes.ok).toBe(true);
    if (!vipRes.ok) return;
    expect(vipRes.state.activeColor).toBe('green');
    expect(vipRes.state.currentTurn).toBe('guest');
    expect(vipRes.state.hands.host.length).toBeGreaterThanOrEqual(15);
  });
});
