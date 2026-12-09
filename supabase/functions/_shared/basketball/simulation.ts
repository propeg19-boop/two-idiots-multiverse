import type { PersonalizationConfig } from '../personalization.ts';
import { DEFAULT_PERSONALIZATION } from '../personalization.ts';
import type {
  BasketballPublicState,
  BasketballShot,
  GameStage,
  Seat,
  TrajectoryPoint,
} from '../types.ts';

export const COURT_WIDTH = 960;
export const COURT_HEIGHT = 540;
export const COURT_FLOOR_Y = COURT_HEIGHT - 96; // 444px playable court floor plane
export const BALL_START_X = 240;
export const BALL_START_Y = 415;
export const BALL_RADIUS = 16;

export const RIM_CENTER_X = 660;
export const RIM_Y = 185;
export const RIM_HALF_WIDTH = 34;
export const BACKBOARD_X = 712;
export const BACKBOARD_WIDTH = 14;
export const BACKBOARD_TOP_Y = 95;
export const BACKBOARD_BOTTOM_Y = 205;

export const GRAVITY = 980; // px/s^2
export const FIXED_DT = 1 / 60; // 60Hz deterministic frame sample
export const SUB_STEPS = 3; // Prevent fast-ball tunneling through backboard/rim/floor
export const MIN_POWER = 320;
export const MAX_POWER = 1120;
export const MAX_SIM_STEPS = 240; // 4 seconds max

export function clampShotInput(angleRad: number, power: number): { angleRad: number; power: number } {
  // Valid shooting angles: upward/rightward arc (-PI*0.92 to -0.08 rad)
  const clampedAngle = Math.max(-Math.PI * 0.92, Math.min(-0.08, Number.isFinite(angleRad) ? angleRad : -Math.PI / 4));
  const clampedPower = Math.max(MIN_POWER, Math.min(MAX_POWER, Number.isFinite(power) ? power : 700));
  return { angleRad: clampedAngle, power: clampedPower };
}

export function simulateBasketballShot(
  rawAngleRad: number,
  rawPower: number,
  maxSteps: number = MAX_SIM_STEPS
): {
  angleRad: number;
  power: number;
  scored: boolean;
  swish: boolean;
  trajectory: TrajectoryPoint[];
} {
  const { angleRad, power } = clampShotInput(rawAngleRad, rawPower);

  let x = BALL_START_X;
  let y = BALL_START_Y;
  let vx = Math.cos(angleRad) * power;
  let vy = Math.sin(angleRad) * power;

  const trajectory: TrajectoryPoint[] = [{ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }];
  let scored = false;
  let touchedMetal = false;
  let floorBounces = 0;

  const leftRimX = RIM_CENTER_X - RIM_HALF_WIDTH;
  const rightRimX = RIM_CENTER_X + RIM_HALF_WIDTH;
  const subDt = FIXED_DT / SUB_STEPS;

  const resolveCircleRect = (rx: number, ry: number, rw: number, rh: number, restitution: number, metal: boolean) => {
    const closestX = Math.max(rx, Math.min(x, rx + rw));
    const closestY = Math.max(ry, Math.min(y, ry + rh));
    const dx = x - closestX;
    const dy = y - closestY;
    const dist = Math.hypot(dx, dy);
    if (dist < BALL_RADIUS) {
      if (metal) touchedMetal = true;
      let nx = 0;
      let ny = -1;
      if (dist > 0.0001) {
        nx = dx / dist;
        ny = dy / dist;
      } else {
        // Fallback push-out along shortest axis if center is inside rect
        const overlapL = Math.abs(x - rx);
        const overlapR = Math.abs(rx + rw - x);
        const overlapT = Math.abs(y - ry);
        const overlapB = Math.abs(ry + rh - y);
        const minOverlap = Math.min(overlapL, overlapR, overlapT, overlapB);
        if (minOverlap === overlapL) {
          nx = -1;
          ny = 0;
        } else if (minOverlap === overlapR) {
          nx = 1;
          ny = 0;
        } else if (minOverlap === overlapT) {
          nx = 0;
          ny = -1;
        } else {
          nx = 0;
          ny = 1;
        }
      }
      x = closestX + nx * BALL_RADIUS;
      y = closestY + ny * BALL_RADIUS;
      const dot = vx * nx + vy * ny;
      if (dot < 0) {
        vx = (vx - 2 * dot * nx) * restitution;
        vy = (vy - 2 * dot * ny) * restitution;
      }
    }
  };

  for (let step = 0; step < maxSteps; step++) {
    for (let sub = 0; sub < SUB_STEPS; sub++) {
      const prevX = x;
      const prevY = y;

      vy += GRAVITY * subDt;
      x += vx * subDt;
      y += vy * subDt;

      // Full Backboard AABB (prevents clipping from front, top, bottom, or rear)
      resolveCircleRect(
        BACKBOARD_X,
        BACKBOARD_TOP_Y,
        BACKBOARD_WIDTH,
        BACKBOARD_BOTTOM_Y - BACKBOARD_TOP_Y,
        0.68,
        true
      );

      // Hoop Support Pole AABB (prevents ball passing through pole)
      resolveCircleRect(
        BACKBOARD_X + 12,
        BACKBOARD_BOTTOM_Y - 12,
        12,
        COURT_FLOOR_Y - (BACKBOARD_BOTTOM_Y - 12),
        0.58,
        true
      );

      // Left and right rim peg circle collisions (peg radius = 5)
      const pegRadius = 5;
      for (const pegX of [leftRimX, rightRimX]) {
        const dx = x - pegX;
        const dy = y - RIM_Y;
        const dist = Math.hypot(dx, dy);
        const minDist = BALL_RADIUS + pegRadius;
        if (dist > 0.0001 && dist < minDist) {
          touchedMetal = true;
          const nx = dx / dist;
          const ny = dy / dist;
          x = pegX + nx * minDist;
          y = RIM_Y + ny * minDist;
          const dot = vx * nx + vy * ny;
          if (dot < 0) {
            vx = (vx - 2 * dot * nx) * 0.65;
            vy = (vy - 2 * dot * ny) * 0.65;
          }
        }
      }

      // Score check: downward crossing of the rim plane inside the rim opening
      if (!scored && prevY < RIM_Y && y >= RIM_Y && vy > 0) {
        const t = (RIM_Y - prevY) / (y - prevY);
        const crossX = prevX + (x - prevX) * t;
        if (Math.abs(crossX - RIM_CENTER_X) <= RIM_HALF_WIDTH - BALL_RADIUS * 0.35) {
          scored = true;
          // Subtle net drag for satisfying visual settle
          vx *= 0.35;
          vy *= 0.65;
        }
      }

      // Rooftop Court Floor Bounce
      if (y + BALL_RADIUS >= COURT_FLOOR_Y) {
        y = COURT_FLOOR_Y - BALL_RADIUS;
        if (Math.abs(vy) > 45) {
          vy = -Math.abs(vy) * 0.58;
          vx *= 0.84;
          floorBounces += 1;
        } else {
          vy = 0;
          vx *= 0.9;
        }
      }
    }

    trajectory.push({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });

    // End cleanly after settling / bouncing enough times or leaving horizontal bounds
    const speed = Math.hypot(vx, vy);
    if (
      x > COURT_WIDTH + 48 ||
      x < -48 ||
      floorBounces >= 3 ||
      (y + BALL_RADIUS >= COURT_FLOOR_Y - 1 && speed < 35 && step > 15)
    ) {
      break;
    }
  }

  return {
    angleRad,
    power,
    scored,
    swish: scored && !touchedMetal,
    trajectory,
  };
}

export function previewTrajectory(angleRad: number, power: number): TrajectoryPoint[] {
  const { angleRad: a, power: p } = clampShotInput(angleRad, power);
  let x = BALL_START_X;
  let y = BALL_START_Y;
  const vx = Math.cos(a) * p;
  let vy = Math.sin(a) * p;
  const points: TrajectoryPoint[] = [];

  for (let i = 1; i <= 32; i++) {
    vy += GRAVITY * FIXED_DT;
    x += vx * FIXED_DT;
    y += vy * FIXED_DT;
    if (i % 2 === 0) {
      points.push({ x, y });
    }
  }
  return points;
}

export function createInitialBasketballState(starter: Seat = 'host'): BasketballPublicState {
  return {
    stage: 'playing',
    starter,
    currentTurn: starter,
    shotsTaken: { host: 0, guest: 0 },
    scores: { host: 0, guest: 0 },
    streaks: { host: 0, guest: 0 },
    suddenDeathRound: 0,
    maxShotsPerPlayer: 5,
    lastShot: null,
    shotHistory: [],
    winner: null,
    ackedResult: { host: false, guest: false },
  };
}

function pickReaction(
  scored: boolean,
  swish: boolean,
  streak: number,
  shotIndex: number,
  config: PersonalizationConfig
): string {
  const c = config.basketballCommentary;
  if (!scored) {
    return c.miss[shotIndex % c.miss.length];
  }
  if (streak >= 3) {
    return c.streak3[shotIndex % c.streak3.length];
  }
  if (swish) {
    return c.swish[shotIndex % c.swish.length];
  }
  return c.make[shotIndex % c.make.length];
}

export function applyBasketballShot(
  state: BasketballPublicState,
  seat: Seat,
  shotId: string,
  angleRad: number,
  power: number,
  now: number = Date.now(),
  config: PersonalizationConfig = DEFAULT_PERSONALIZATION
): { ok: true; state: BasketballPublicState } | { ok: false; errorCode: string; message: string } {
  if (state.stage !== 'playing' || state.winner) {
    return { ok: false, errorCode: 'GAME_NOT_ACTIVE', message: 'Basketball match has already finished.' };
  }
  if (state.currentTurn !== seat) {
    return { ok: false, errorCode: 'NOT_YOUR_TURN', message: 'It is not your turn to shoot.' };
  }

  const sim = simulateBasketballShot(angleRad, power);
  const newScores = { ...state.scores };
  const newShots = { ...state.shotsTaken };
  const newStreaks = { ...state.streaks };

  newShots[seat] += 1;
  if (sim.scored) {
    newScores[seat] += 1;
    newStreaks[seat] += 1;
  } else {
    newStreaks[seat] = 0;
  }

  const reaction = pickReaction(
    sim.scored,
    sim.swish,
    newStreaks[seat],
    state.shotHistory.length,
    config
  );

  const shot: BasketballShot = {
    id: shotId,
    shooter: seat,
    angleRad: sim.angleRad,
    power: sim.power,
    scored: sim.scored,
    swish: sim.swish,
    trajectory: sim.trajectory,
    reaction,
    timestamp: now,
  };

  const other: Seat = seat === 'host' ? 'guest' : 'host';
  let nextStage: GameStage = state.stage;
  let winner: Seat | 'draw' | null = null;
  let suddenDeathRound = state.suddenDeathRound;

  const bothReachedReg =
    newShots.host >= state.maxShotsPerPlayer &&
    newShots.guest >= state.maxShotsPerPlayer;
  const equalAttempts = newShots.host === newShots.guest;

  if (bothReachedReg && equalAttempts) {
    if (newScores.host !== newScores.guest) {
      nextStage = 'completed';
      winner = newScores.host > newScores.guest ? 'host' : 'guest';
    } else {
      // Tied after equal attempts!
      if (newShots.host > state.maxShotsPerPlayer) {
        suddenDeathRound += 1;
      } else {
        suddenDeathRound = 1;
      }
      // Anti-stall cap: after 3 sudden death pairs (total 8 shots each), declare a friendly draw
      if (newShots.host >= state.maxShotsPerPlayer + 3) {
        nextStage = 'completed';
        winner = 'draw';
      }
    }
  }

  return {
    ok: true,
    state: {
      ...state,
      stage: nextStage,
      currentTurn: winner ? state.currentTurn : other,
      shotsTaken: newShots,
      scores: newScores,
      streaks: newStreaks,
      suddenDeathRound,
      lastShot: shot,
      shotHistory: [...state.shotHistory, shot],
      winner,
    },
  };
}
