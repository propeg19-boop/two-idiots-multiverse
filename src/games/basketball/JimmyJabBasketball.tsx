import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BACKBOARD_BOTTOM_Y,
  BACKBOARD_TOP_Y,
  BACKBOARD_WIDTH,
  BACKBOARD_X,
  BALL_RADIUS,
  BALL_START_X,
  BALL_START_Y,
  COURT_FLOOR_Y,
  COURT_HEIGHT,
  COURT_WIDTH,
  MAX_POWER,
  MIN_POWER,
  RIM_CENTER_X,
  RIM_HALF_WIDTH,
  RIM_Y,
  clampShotInput,
  previewTrajectory,
  simulateBasketballShot,
} from '@shared/basketball/simulation';
import type { BasketballShot, PublicRoomState, Seat } from '@shared/types';
import { PERSONALIZATION } from '@/config/personalization';
import { soundEngine } from '@/lib/audio/soundEngine';
import { CheddarSprite, YogurtCupSprite } from '@/components/pixel/PixelProps';

interface JimmyJabBasketballProps {
  publicState: PublicRoomState;
  mySeat: Seat;
  onShoot: (angleRad: number, power: number) => Promise<void>;
  onAckResult: () => Promise<void>;
}

export const JimmyJabBasketball: React.FC<JimmyJabBasketballProps> = ({
  publicState,
  mySeat,
  onShoot,
  onAckResult,
}) => {
  const bball = publicState.basketball!;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dragState, setDragState] = useState<{
    active: boolean;
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  } | null>(null);

  const [kbAngleDeg, setKbAngleDeg] = useState(-52);
  const [kbPowerPct, setKbPowerPct] = useState(72);
  const [submitting, setSubmitting] = useState(false);

  const [animatingShot, setAnimatingShot] = useState<{
    shot: BasketballShot;
    frameIdx: number;
  } | null>(null);
  const lastSeenShotIdRef = useRef<string | null>(bball.lastShot?.id ?? null);
  const optimisticShotRef = useRef<{ shooter: Seat; angleRad: number; power: number } | null>(null);
  const resultJinglePlayedRef = useRef(false);

  const isMyTurn = bball.stage === 'playing' && bball.currentTurn === mySeat && !animatingShot;

  useEffect(() => {
    if (bball.stage !== 'completed') {
      resultJinglePlayedRef.current = false;
      return;
    }
    if (animatingShot || resultJinglePlayedRef.current) return;
    resultJinglePlayedRef.current = true;
    const t = window.setTimeout(() => {
      if (bball.winner === mySeat || bball.winner === 'draw') {
        soundEngine.playVictory();
      } else {
        soundEngine.playLose();
      }
    }, 280);
    return () => window.clearTimeout(t);
  }, [bball.stage, bball.winner, mySeat, animatingShot]);

  useEffect(() => {
    const shot = bball.lastShot;
    if (!shot) return;
    if (shot.id === lastSeenShotIdRef.current) return;
    lastSeenShotIdRef.current = shot.id;

    // If we already began animating this exact optimistic shot locally on release, seamlessly adopt server shot ID without restarting
    const pending = optimisticShotRef.current;
    if (
      pending &&
      pending.shooter === shot.shooter &&
      Math.abs(pending.angleRad - shot.angleRad) < 0.01 &&
      Math.abs(pending.power - shot.power) < 1.5
    ) {
      optimisticShotRef.current = null;
      return;
    }
    optimisticShotRef.current = null;
    setAnimatingShot({ shot, frameIdx: 0 });
  }, [bball.lastShot]);

  const isAnimating = animatingShot !== null;
  useEffect(() => {
    if (!isAnimating) return;
    let raf = 0;
    const tick = () => {
      setAnimatingShot((prev) => {
        if (!prev) return null;
        const nextIdx = prev.frameIdx + 1;
        if (nextIdx >= prev.shot.trajectory.length) {
          if (prev.shot.scored) {
            soundEngine.playSwish();
          } else {
            soundEngine.playMiss();
          }
          return null;
        }
        return { ...prev, frameIdx: nextIdx };
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isAnimating]);

  const computeAimFromDrag = useCallback((d: NonNullable<typeof dragState>) => {
    const dx = d.startX - d.curX;
    const dy = d.startY - d.curY;
    const dist = Math.hypot(dx, dy);
    if (dist < 8) return null;
    // Shorter 150px full-power pull makes mobile thumb aiming comfortable on narrow screens
    const power = MIN_POWER + Math.min(1, dist / 150) * (MAX_POWER - MIN_POWER);
    const rawAngle = Math.atan2(dy, dx);
    return clampShotInput(rawAngle, power);
  }, []);

  const fireImmediateShot = useCallback(
    async (angleRad: number, power: number) => {
      if (!isMyTurn || submitting) return;
      const aim = clampShotInput(angleRad, power);
      const localSim = simulateBasketballShot(aim.angleRad, aim.power);
      soundEngine.playCardThrow();
      optimisticShotRef.current = {
        shooter: mySeat,
        angleRad: localSim.angleRad,
        power: localSim.power,
      };
      setAnimatingShot({
        shot: {
          id: `local-${Date.now()}`,
          shooter: mySeat,
          angleRad: localSim.angleRad,
          power: localSim.power,
          scored: localSim.scored,
          swish: localSim.swish,
          trajectory: localSim.trajectory,
          reaction: localSim.swish ? 'TOIT!' : localSim.scored ? 'NOICE!' : 'IN FLIGHT...',
          timestamp: Date.now(),
        },
        frameIdx: 0,
      });

      setSubmitting(true);
      try {
        await onShoot(aim.angleRad, aim.power);
      } catch {
        optimisticShotRef.current = null;
      } finally {
        setSubmitting(false);
      }
    },
    [isMyTurn, mySeat, onShoot, submitting]
  );

  const handleKeyboardShoot = useCallback(async () => {
    await fireImmediateShot(
      (kbAngleDeg * Math.PI) / 180,
      MIN_POWER + (kbPowerPct / 100) * (MAX_POWER - MIN_POWER)
    );
  }, [fireImmediateShot, kbAngleDeg, kbPowerPct]);

  // Desktop Space shortcut to shoot
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' &&
        isMyTurn &&
        !submitting &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'BUTTON'
      ) {
        e.preventDefault();
        void handleKeyboardShoot();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleKeyboardShoot, isMyTurn, submitting]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;

    // 1. Night Sky
    const skyGrad = ctx.createLinearGradient(0, 0, 0, COURT_HEIGHT);
    skyGrad.addColorStop(0, '#101022');
    skyGrad.addColorStop(0.75, '#1F1D42');
    skyGrad.addColorStop(1, '#29284F');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, COURT_WIDTH, COURT_HEIGHT);

    ctx.fillStyle = '#E2E8F0';
    const starCoords = [
      [80, 50],
      [190, 85],
      [310, 40],
      [440, 72],
      [570, 48],
      [820, 65],
      [890, 110],
    ];
    for (const [sx, sy] of starCoords) {
      ctx.fillRect(sx, sy, 3, 3);
    }

    // 2. Pixel Brooklyn Skyline
    const buildings = [
      { x: 20, w: 68, h: 170 },
      { x: 96, w: 54, h: 215 },
      { x: 160, w: 80, h: 150 },
      { x: 255, w: 60, h: 195 },
      { x: 330, w: 90, h: 140 },
      { x: 435, w: 65, h: 185 },
      { x: 520, w: 75, h: 160 },
      { x: 760, w: 85, h: 210 },
      { x: 860, w: 78, h: 175 },
    ];
    for (const b of buildings) {
      const topY = COURT_HEIGHT - 115 - b.h;
      ctx.fillStyle = '#171633';
      ctx.fillRect(b.x, topY, b.w, b.h);
      ctx.fillStyle = '#FFD16655';
      for (let wy = topY + 14; wy < COURT_HEIGHT - 135; wy += 24) {
        for (let wx = b.x + 10; wx < b.x + b.w - 14; wx += 18) {
          if ((wx + wy) % 3 !== 0) {
            ctx.fillRect(wx, wy, 6, 8);
          }
        }
      }
    }

    // 3. Rooftop Court Floor
    ctx.fillStyle = '#2B2440';
    ctx.fillRect(0, COURT_HEIGHT - 115, COURT_WIDTH, 115);
    ctx.fillStyle = '#4A3854';
    ctx.fillRect(0, COURT_HEIGHT - 115, COURT_WIDTH, 6);
    ctx.fillStyle = '#9067F544';
    ctx.fillRect(140, COURT_HEIGHT - 78, 680, 4);

    // 4. Hoop Pole & Backboard
    ctx.fillStyle = '#475569';
    ctx.fillRect(
      BACKBOARD_X + 12,
      BACKBOARD_BOTTOM_Y - 12,
      12,
      COURT_FLOOR_Y - (BACKBOARD_BOTTOM_Y - 12)
    );
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(BACKBOARD_X, BACKBOARD_TOP_Y, BACKBOARD_WIDTH, BACKBOARD_BOTTOM_Y - BACKBOARD_TOP_Y);
    ctx.strokeStyle = '#09091A';
    ctx.lineWidth = 3;
    ctx.strokeRect(BACKBOARD_X, BACKBOARD_TOP_Y, BACKBOARD_WIDTH, BACKBOARD_BOTTOM_Y - BACKBOARD_TOP_Y);

    const leftRim = RIM_CENTER_X - RIM_HALF_WIDTH;
    const rightRim = RIM_CENTER_X + RIM_HALF_WIDTH;
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    for (let nx = leftRim + 6; nx <= rightRim - 6; nx += 11) {
      ctx.beginPath();
      ctx.moveTo(nx, RIM_Y + 2);
      ctx.lineTo(RIM_CENTER_X + (nx - RIM_CENTER_X) * 0.55, RIM_Y + 42);
      ctx.stroke();
    }
    ctx.fillStyle = '#F97316';
    ctx.fillRect(leftRim, RIM_Y - 3, RIM_HALF_WIDTH * 2 + 12, 6);
    ctx.fillStyle = '#FFD166';
    ctx.fillRect(leftRim - 2, RIM_Y - 4, 8, 8);
    ctx.fillRect(rightRim - 4, RIM_Y - 4, 8, 8);

    // 5. Dotted Trajectory Preview
    if (isMyTurn) {
      const dragAim = dragState?.active ? computeAimFromDrag(dragState) : null;
      const aim =
        dragAim ??
        clampShotInput(
          (kbAngleDeg * Math.PI) / 180,
          MIN_POWER + (kbPowerPct / 100) * (MAX_POWER - MIN_POWER)
        );
      if (dragAim || dragState === null) {
        const pts = previewTrajectory(aim.angleRad, aim.power);
        pts.forEach((pt, idx) => {
          ctx.fillStyle = dragAim ? '#FFD166' : '#43D9C088';
          const sz = Math.max(3, 7 - Math.floor(idx / 3));
          ctx.fillRect(pt.x - sz / 2, pt.y - sz / 2, sz, sz);
        });
      }
    }

    // 6. Basketball
    const ballPos = animatingShot
      ? animatingShot.shot.trajectory[
          Math.min(animatingShot.frameIdx, animatingShot.shot.trajectory.length - 1)
        ]
      : { x: BALL_START_X, y: BALL_START_Y };

    ctx.fillStyle = '#09091AAA';
    const heightAboveFloor = Math.max(0, COURT_FLOOR_Y - BALL_RADIUS - ballPos.y);
    const shadowScale = Math.max(0.45, 1 - heightAboveFloor / 360);
    ctx.beginPath();
    ctx.ellipse(ballPos.x, COURT_FLOOR_Y + 2, 16 * shadowScale, 5 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#EA580C';
    ctx.beginPath();
    ctx.arc(ballPos.x, ballPos.y, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#09091A';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ballPos.x - BALL_RADIUS + 2, ballPos.y);
    ctx.lineTo(ballPos.x + BALL_RADIUS - 2, ballPos.y);
    ctx.moveTo(ballPos.x, ballPos.y - BALL_RADIUS + 2);
    ctx.lineTo(ballPos.x, ballPos.y + BALL_RADIUS - 2);
    ctx.stroke();

    if (dragState?.active && isMyTurn) {
      ctx.strokeStyle = '#43D9C0';
      ctx.lineWidth = 3;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(dragState.startX, dragState.startY);
      ctx.lineTo(dragState.curX, dragState.curY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw mobile-friendly power pill above drag start so finger never hides power meter
      const aimNow = computeAimFromDrag(dragState);
      if (aimNow) {
        const pct = Math.round(((aimNow.power - MIN_POWER) / (MAX_POWER - MIN_POWER)) * 100);
        const deg = Math.round((aimNow.angleRad * 180) / Math.PI);
        ctx.fillStyle = '#101022EE';
        ctx.strokeStyle = '#FFD166';
        ctx.lineWidth = 2;
        const bx = Math.min(COURT_WIDTH - 135, Math.max(12, dragState.startX - 60));
        const by = Math.max(16, dragState.startY - 62);
        ctx.fillRect(bx, by, 120, 26);
        ctx.strokeRect(bx, by, 120, 26);
        ctx.fillStyle = '#FFD166';
        ctx.font = 'bold 13px monospace';
        ctx.fillText(`${pct}% • ${deg}°`, bx + 12, by + 17);
      }
    }
  }, [animatingShot, computeAimFromDrag, dragState, isMyTurn, kbAngleDeg, kbPowerPct]);

  const toLogicalCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * COURT_WIDTH,
      y: ((clientY - rect.top) / rect.height) * COURT_HEIGHT,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isMyTurn || submitting) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toLogicalCoords(e.clientX, e.clientY);
    setDragState({ active: true, startX: pt.x, startY: pt.y, curX: pt.x, curY: pt.y });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragState?.active) return;
    const pt = toLogicalCoords(e.clientX, e.clientY);
    setDragState((prev) => (prev ? { ...prev, curX: pt.x, curY: pt.y } : null));
  };

  const handlePointerUp = async () => {
    if (!dragState?.active) return;
    const aim = computeAimFromDrag(dragState);
    setDragState(null);
    if (!aim || !isMyTurn || submitting) return;
    await fireImmediateShot(aim.angleRad, aim.power);
  };

  const hostName = publicState.players.host?.displayName ?? 'Leo';
  const guestName = publicState.players.guest?.displayName ?? 'Birthday VIP';
  const myAck = bball.ackedResult[mySeat];
  const partnerAck = bball.ackedResult[mySeat === 'host' ? 'guest' : 'host'];

  return (
    <main className="relative z-10 max-w-[1040px] mx-auto px-3 sm:px-4 pb-8 space-y-4">
      {/* Scoreboard */}
      <div className="arcade-panel p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] uppercase tracking-widest text-[#FFD166] font-bold">
            UNIVERSE 01 • JIMMY JAB GAMES
          </span>
          <h1 className="font-pixel text-xl sm:text-2xl text-white">
            JIMMY JAB BASKETBALL
          </h1>
        </div>

        <div className="flex items-center gap-4 sm:gap-6 mx-auto sm:mx-0">
          <div className="text-center arcade-panel-dark px-3 py-1.5">
            <div className="text-[11px] text-slate-300 font-semibold">{hostName}</div>
            <div data-testid="bball-score-host" className="font-pixel text-2xl sm:text-3xl text-[#A78BFA]">
              {String(bball.scores.host).padStart(2, '0')}
            </div>
            <div className="text-[10px] text-slate-400">
              Shots: {bball.shotsTaken.host}/{bball.maxShotsPerPlayer}
            </div>
          </div>

          <div className="text-center">
            {bball.suddenDeathRound > 0 ? (
              <span className="px-2.5 py-1 rounded-md bg-[#F47785] border-2 border-[#09091A] text-[11px] font-pixel font-bold text-[#09091A]">
                SUDDEN DEATH #{bball.suddenDeathRound}
              </span>
            ) : (
              <span className="font-pixel text-sm text-[#FFD166]">VS</span>
            )}
          </div>

          <div className="text-center arcade-panel-dark px-3 py-1.5">
            <div className="text-[11px] text-slate-300 font-semibold">{guestName}</div>
            <div data-testid="bball-score-guest" className="font-pixel text-2xl sm:text-3xl text-[#F687B3]">
              {String(bball.scores.guest).padStart(2, '0')}
            </div>
            <div className="text-[10px] text-slate-400">
              Shots: {bball.shotsTaken.guest}/{bball.maxShotsPerPlayer}
            </div>
          </div>
        </div>

        <span
          className={`text-xs font-pixel font-bold px-3 py-1.5 rounded-md border-2 border-[#09091A] ${
            bball.stage === 'completed'
              ? 'bg-[#FFD166] text-[#09091A]'
              : isMyTurn
                ? 'bg-[#43D9C0] text-[#09091A]'
                : 'bg-[#1B1A38] text-slate-200'
          }`}
        >
          {bball.stage === 'completed'
            ? 'MATCH COMPLETE'
            : animatingShot
              ? 'SHOT IN AIR...'
              : isMyTurn
                ? 'YOUR TURN — DRAG BACK'
                : `${bball.currentTurn === 'host' ? hostName : guestName}'S TURN`}
        </span>
      </div>

      {/* Court Canvas */}
      <div className="relative arcade-panel overflow-hidden">
        <canvas
          ref={canvasRef}
          width={COURT_WIDTH}
          height={COURT_HEIGHT}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => setDragState(null)}
          className={`w-full aspect-video block touch-none select-none ${
            isMyTurn ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
          }`}
        />

        {bball.lastShot && !animatingShot && (
          <div className="pointer-events-none absolute top-2 left-2 sm:top-3 sm:left-1/2 sm:-translate-x-1/2 px-3 py-1 sm:px-4 sm:py-1.5 rounded-lg bg-[#101022] border-2 border-[#FFD166] shadow-[0_3px_0_#09091A] max-w-[68%] sm:max-w-none">
            <span className="font-pixel text-xs sm:text-base text-[#FFD166]">
              {bball.lastShot.reaction}
            </span>
          </div>
        )}

        {animatingShot && (
          <button
            type="button"
            onClick={() => setAnimatingShot(null)}
            className="arcade-btn btn-slate absolute bottom-3 right-3 px-3 py-1 min-h-[34px] text-xs"
          >
            Skip Animation
          </button>
        )}
      </div>

      {/* Controls + Sideline Mascots Bar */}
      {bball.stage === 'playing' && (
        <div className="arcade-panel-dark p-3 sm:p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex items-end gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#101022] border-2 border-[#09091A]">
              <CheddarSprite size={30} />
              <YogurtCupSprite size={24} />
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <label className="flex items-center gap-2 font-semibold text-slate-200">
                <span>Angle ({kbAngleDeg}°)</span>
                <input
                  type="range"
                  min={-80}
                  max={-20}
                  value={kbAngleDeg}
                  onChange={(e) => setKbAngleDeg(Number(e.target.value))}
                  disabled={!isMyTurn}
                />
              </label>
              <label className="flex items-center gap-2 font-semibold text-slate-200">
                <span>Power ({kbPowerPct}%)</span>
                <input
                  type="range"
                  min={25}
                  max={100}
                  value={kbPowerPct}
                  onChange={(e) => setKbPowerPct(Number(e.target.value))}
                  disabled={!isMyTurn}
                />
              </label>
            </div>
          </div>
          <button
            type="button"
            data-testid="bball-keyboard-shoot"
            disabled={!isMyTurn || submitting}
            onClick={handleKeyboardShoot}
            className={`arcade-btn px-5 py-2 font-pixel text-base inline-flex items-center gap-2 ${
              isMyTurn ? 'btn-gold' : 'btn-slate'
            }`}
          >
            <span>{isMyTurn ? 'Take Shot!' : 'Waiting for Partner...'}</span>
            {isMyTurn && <kbd className="kbd-hint hidden sm:inline-flex">Space</kbd>}
          </button>
        </div>
      )}

      {/* Match Result Overlay */}
      {bball.stage === 'completed' && !animatingShot && (
        <div className="arcade-panel p-6 text-center space-y-4">
          <span className="inline-block px-3 py-1 rounded-md bg-[#43D9C0] text-[#09091A] border-2 border-[#09091A] text-xs uppercase tracking-widest font-bold">
            REALITY FRAGMENT 01 SECURED
          </span>
          <h2 className="font-pixel text-2xl sm:text-3xl text-[#FFD166]">
            {bball.winner === 'draw'
              ? PERSONALIZATION.basketballCommentary.draw
              : bball.winner === 'host'
                ? PERSONALIZATION.basketballCommentary.winHost
                : PERSONALIZATION.basketballCommentary.winGuest}
          </h2>
          <p className="text-sm text-slate-200">
            Final Score: {hostName} {bball.scores.host} — {bball.scores.guest} {guestName}. Both detectives earn Reality Fragment 01!
          </p>
          <div className="text-xs text-slate-300">
            {myAck && !partnerAck
              ? 'Confirmed! Waiting for partner to continue...'
              : !myAck && partnerAck
                ? 'Partner confirmed! Click Continue to return to Hub.'
                : 'Both players press Continue to unlock Doodleverse.'}
          </div>
          <button
            type="button"
            data-testid="bball-continue-btn"
            disabled={myAck}
            onClick={() => {
              soundEngine.stopResultClips();
              soundEngine.playPortalUnlock();
              void onAckResult();
            }}
            className="arcade-btn btn-energy px-8 py-3 font-pixel text-lg"
          >
            {myAck ? 'Waiting for Partner ✓' : 'Continue to Hub →'}
          </button>
        </div>
      )}
    </main>
  );
};
