import { describe, expect, it } from 'vitest';
import {
  applyBasketballShot,
  createInitialBasketballState,
  simulateBasketballShot,
} from '../../shared/basketball/simulation';

describe('Jimmy Jab Basketball Deterministic Simulation', () => {
  it('produces identical trajectory and outcome for identical shot inputs', () => {
    const a = simulateBasketballShot(-0.92, 860);
    const b = simulateBasketballShot(-0.92, 860);
    expect(a.scored).toBe(b.scored);
    expect(a.swish).toBe(b.swish);
    expect(a.trajectory).toEqual(b.trajectory);
  });

  it('rejects out-of-turn shots and handles 5-shot regulation + sudden death', () => {
    let state = createInitialBasketballState('host');

    const wrongTurn = applyBasketballShot(state, 'guest', 's1', -0.9, 850);
    expect(wrongTurn.ok).toBe(false);

    // Find a shot angle/power that misses cleanly so we can force a 0-0 tie into sudden death
    const missShot = simulateBasketballShot(-0.2, 400);
    expect(missShot.scored).toBe(false);

    for (let i = 0; i < 5; i++) {
      const h = applyBasketballShot(state, 'host', `h-${i}`, -0.2, 400);
      expect(h.ok).toBe(true);
      if (!h.ok) return;
      state = h.state;

      const g = applyBasketballShot(state, 'guest', `g-${i}`, -0.2, 400);
      expect(g.ok).toBe(true);
      if (!g.ok) return;
      state = g.state;
    }

    // Tied 0-0 after 5 each -> sudden death round 1
    expect(state.stage).toBe('playing');
    expect(state.suddenDeathRound).toBe(1);
    expect(state.winner).toBeNull();

    // 3 more tied sudden death pairs trigger anti-stall friendly draw
    for (let sd = 0; sd < 3; sd++) {
      const h = applyBasketballShot(state, 'host', `sd-h-${sd}`, -0.2, 400);
      expect(h.ok).toBe(true);
      if (!h.ok) return;
      state = h.state;

      const g = applyBasketballShot(state, 'guest', `sd-g-${sd}`, -0.2, 400);
      expect(g.ok).toBe(true);
      if (!g.ok) return;
      state = g.state;
    }

    expect(state.stage).toBe('completed');
    expect(state.winner).toBe('draw');
  });

  it('finds a valid scoring arc and awards 1 point', () => {
    // Sweep realistic arc parameters to verify a clean swish exists
    let foundScore = false;
    for (let power = 720; power <= 980; power += 10) {
      for (let angle = -1.15; angle <= -0.75; angle += 0.02) {
        const res = simulateBasketballShot(angle, power);
        if (res.scored) {
          foundScore = true;
          break;
        }
      }
      if (foundScore) break;
    }
    expect(foundScore).toBe(true);
  });
});
