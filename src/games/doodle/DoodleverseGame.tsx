import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  DOODLE_CATEGORY_OPTIONS,
  DOODLE_DURATION_OPTIONS,
} from '@shared/doodle/rounds';
import type { DoodleCategoryChoice, PublicRoomState, Seat } from '@shared/types';
import { soundEngine } from '@/lib/audio/soundEngine';

interface DoodleverseGameProps {
  publicState: PublicRoomState;
  mySeat: Seat;
  onConfigureSetup: (categoryChoice?: DoodleCategoryChoice, durationSec?: number) => Promise<void>;
  onStartRound: () => Promise<void>;
  onSubmitDrawing: (imageDataUrl: string | null) => Promise<void>;
  onAdvanceDeadline: () => Promise<void>;
  onAckReveal: () => Promise<void>;
  onAckResult: () => Promise<void>;
}

const PAPER_COLOR = '#FAF3E3';
const PALETTE = [
  '#1B1A38',
  '#D64550',
  '#E07A22',
  '#E3A72F',
  '#2BA87C',
  '#3B7DD8',
  '#9067F5',
  '#F687B3',
];
const BRUSH_SIZES = [4, 8, 14, 22];

export const DoodleverseGame: React.FC<DoodleverseGameProps> = ({
  publicState,
  mySeat,
  onConfigureSetup,
  onStartRound,
  onSubmitDrawing,
  onAdvanceDeadline,
  onAckReveal,
  onAckResult,
}) => {
  const doodle = publicState.doodle!;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const undoStackRef = useRef<string[]>([]);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const autoSubmittedRoundRef = useRef<number | null>(null);
  const galleryJinglePlayedRef = useRef(false);

  useEffect(() => {
    if (doodle.roundStatus === 'gallery' && !galleryJinglePlayedRef.current) {
      galleryJinglePlayedRef.current = true;
      soundEngine.playVictory();
    }
  }, [doodle.roundStatus]);

  const [color, setColor] = useState(PALETTE[0]);
  const [brushSize, setBrushSize] = useState(8);
  const [eraser, setEraser] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const draftStorageKey = `doodle_draft_${publicState.roomId}_r${doodle.currentRound}_${mySeat}`;
  const iSubmitted = doodle.submitted[mySeat];

  const initBlankPaper = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = PAPER_COLOR;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, []);

  useEffect(() => {
    if (doodle.roundStatus !== 'drawing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    undoStackRef.current = [];
    setConfirmClear(false);

    const saved = window.localStorage.getItem(draftStorageKey);
    if (saved) {
      const img = new Image();
      img.onload = () => {
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = PAPER_COLOR;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
      };
      img.src = saved;
    } else {
      initBlankPaper();
    }
  }, [doodle.currentRound, doodle.roundStatus, draftStorageKey, initBlankPaper]);

  const exportCanvasDataUrl = useCallback((): string | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    return canvas.toDataURL('image/png');
  }, []);

  const handleSubmit = useCallback(async () => {
    if (submitting || iSubmitted) return;
    setSubmitting(true);
    try {
      soundEngine.playReady();
      const dataUrl = exportCanvasDataUrl();
      await onSubmitDrawing(dataUrl);
    } finally {
      setSubmitting(false);
    }
  }, [exportCanvasDataUrl, iSubmitted, onSubmitDrawing, submitting]);

  useEffect(() => {
    if (doodle.roundStatus !== 'drawing') return;
    const updateTimer = () => {
      const remainingMs = Math.max(0, doodle.roundDeadlineAt - Date.now());
      const sec = Math.ceil(remainingMs / 1000);
      setSecondsLeft(sec);

      if (remainingMs <= 0 && autoSubmittedRoundRef.current !== doodle.currentRound) {
        autoSubmittedRoundRef.current = doodle.currentRound;
        if (!iSubmitted) {
          void handleSubmit();
        } else {
          void onAdvanceDeadline();
        }
      }
    };
    updateTimer();
    const timer = window.setInterval(updateTimer, 500);
    return () => window.clearInterval(timer);
  }, [
    doodle.currentRound,
    doodle.roundDeadlineAt,
    doodle.roundStatus,
    handleSubmit,
    iSubmitted,
    onAdvanceDeadline,
  ]);

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const pushUndoSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    undoStackRef.current.push(url);
    if (undoStackRef.current.length > 25) {
      undoStackRef.current.shift();
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (iSubmitted || doodle.roundStatus !== 'drawing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    pushUndoSnapshot();
    isDrawingRef.current = true;
    const pt = toCanvasCoords(e.clientX, e.clientY);
    lastPointRef.current = pt;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = eraser ? PAPER_COLOR : color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, brushSize / 2, 0, Math.PI * 2);
    ctx.fill();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || iSubmitted) return;
    const canvas = canvasRef.current;
    const prev = lastPointRef.current;
    if (!canvas || !prev) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pt = toCanvasCoords(e.clientX, e.clientY);
    ctx.strokeStyle = eraser ? PAPER_COLOR : color;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPointRef.current = pt;
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    const dataUrl = exportCanvasDataUrl();
    if (dataUrl) {
      try {
        window.localStorage.setItem(draftStorageKey, dataUrl);
      } catch {
        // ignore
      }
    }
  };

  const handleUndo = () => {
    const prevUrl = undoStackRef.current.pop();
    const canvas = canvasRef.current;
    if (!prevUrl || !canvas) return;
    soundEngine.playClick();
    const img = new Image();
    img.onload = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      try {
        window.localStorage.setItem(draftStorageKey, prevUrl);
      } catch {
        // ignore
      }
    };
    img.src = prevUrl;
  };

  const handleClearConfirmed = () => {
    pushUndoSnapshot();
    initBlankPaper();
    setConfirmClear(false);
    soundEngine.playClick();
    const dataUrl = exportCanvasDataUrl();
    if (dataUrl) {
      try {
        window.localStorage.setItem(draftStorageKey, dataUrl);
      } catch {
        // ignore
      }
    }
  };

  const hostName = publicState.players.host?.displayName ?? 'Leo';
  const guestName = publicState.players.guest?.displayName ?? 'Birthday VIP';
  const latestReveal = doodle.reveals[doodle.reveals.length - 1];
  const timerRatio = doodle.currentPrompt.durationSec > 0 ? secondsLeft / doodle.currentPrompt.durationSec : 1;

  const downloadImage = (dataUrl: string | null, filename: string) => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    a.click();
  };

  return (
    <main className="relative z-10 max-w-[1040px] mx-auto px-3 sm:px-4 pb-8 space-y-4">
      {/* Header Bar */}
      <div className="arcade-panel p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] uppercase tracking-widest text-[#43D9C0] font-bold">
            UNIVERSE 02 • NINE-NINE CRIMINAL SKETCH DEPT
          </span>
          <h1 className="font-pixel text-xl sm:text-2xl text-white">
            {doodle.roundStatus === 'setup'
              ? 'DOODLEVERSE — CASE BRIEFING & SETUP'
              : `DOODLEVERSE — ROUND 0${doodle.currentRound} / 03`}
          </h1>
        </div>

        {doodle.roundStatus === 'drawing' && (
          <div className="flex items-center gap-3">
            {/* Semantic timer meter (>50% green, >20% gold, <=20% red) */}
            <div className="w-24 sm:w-32 h-3.5 rounded-full bg-[#101022] border-2 border-[#09091A] overflow-hidden">
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${Math.max(4, Math.min(100, timerRatio * 100))}%`,
                  backgroundColor:
                    timerRatio > 0.5 ? '#43D9C0' : timerRatio > 0.2 ? '#FFD166' : '#F47785',
                }}
              />
            </div>
            <div
              data-testid="doodle-timer"
              className={`px-3 py-1 rounded-md font-pixel font-bold text-xl border-2 border-[#09091A] ${
                timerRatio <= 0.2
                  ? 'bg-[#F47785] text-[#09091A]'
                  : timerRatio <= 0.5
                    ? 'bg-[#FFD166] text-[#09091A]'
                    : 'bg-[#101022] text-[#43D9C0]'
              }`}
            >
              00:{String(secondsLeft).padStart(2, '0')}
            </div>
          </div>
        )}
      </div>

      {/* MUTUAL CATEGORY & TIMER SETUP SCREEN */}
      {doodle.roundStatus === 'setup' && (
        <section className="arcade-panel p-5 sm:p-7 space-y-6">
          <div className="text-center space-y-1.5">
            <span className="inline-block px-3 py-0.5 rounded bg-[#FFD166] border border-[#09091A] text-[10px] font-pixel font-bold text-[#09091A]">
              SKETCH ROOM SETUP
            </span>
            <h2 className="font-pixel text-2xl sm:text-3xl text-white">
              PICK CATEGORY &amp; TIME LIMIT TOGETHER
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-xl mx-auto">
              Either detective can adjust the category or seconds per round. Round 1 begins once both of you lock in!
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-pixel text-[#43D9C0] tracking-wider">
              1. CHOOSE PROMPT THEME
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {DOODLE_CATEGORY_OPTIONS.map((cat) => {
                const active = doodle.selectedCategoryChoice === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    data-testid={`doodle-cat-${cat.id}`}
                    onClick={() => {
                      soundEngine.playClick();
                      void onConfigureSetup(cat.id, doodle.selectedDurationSec);
                    }}
                    className={`p-3 min-h-[56px] rounded-xl border-2 border-[#09091A] text-left transition-transform cursor-pointer ${
                      active
                        ? 'bg-[#43D9C0] text-[#09091A] shadow-[0_4px_0_#09091A] -translate-y-0.5'
                        : 'bg-[#1B1A38] text-slate-100 hover:bg-[#29284F]'
                    }`}
                  >
                    <div className="font-pixel text-sm font-bold">{cat.label}</div>
                    <div className={`text-[11px] leading-snug mt-0.5 ${active ? 'text-[#09091A]/85' : 'text-slate-300'}`}>
                      {cat.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-pixel text-[#FFD166] tracking-wider">
              2. SECONDS PER ROUND
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {DOODLE_DURATION_OPTIONS.map((sec) => {
                const active = doodle.selectedDurationSec === sec;
                return (
                  <button
                    key={sec}
                    type="button"
                    data-testid={`doodle-time-${sec}`}
                    onClick={() => {
                      soundEngine.playClick();
                      void onConfigureSetup(doodle.selectedCategoryChoice, sec);
                    }}
                    className={`arcade-btn py-3 min-h-[48px] font-pixel text-base ${
                      active ? 'btn-gold' : 'btn-slate'
                    }`}
                  >
                    {sec}s
                  </button>
                );
              })}
            </div>
          </div>

          <div className="arcade-panel-dark p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span
                className={`px-3 py-1 rounded-md border border-[#09091A] font-pixel ${
                  doodle.setupReady.host ? 'bg-[#34D399] text-[#09091A]' : 'bg-[#29284F] text-slate-300'
                }`}
              >
                {hostName}: {doodle.setupReady.host ? 'READY ✓' : 'PICKING...'}
              </span>
              <span
                className={`px-3 py-1 rounded-md border border-[#09091A] font-pixel ${
                  doodle.setupReady.guest ? 'bg-[#34D399] text-[#09091A]' : 'bg-[#29284F] text-slate-300'
                }`}
              >
                {guestName}: {doodle.setupReady.guest ? 'READY ✓' : 'PICKING...'}
              </span>
            </div>

            <button
              type="button"
              data-testid="doodle-start-btn"
              disabled={doodle.setupReady[mySeat]}
              onClick={() => {
                soundEngine.playPortalUnlock();
                void onStartRound();
              }}
              className={`arcade-btn px-6 py-3 min-h-[48px] font-pixel text-lg w-full sm:w-auto ${
                doodle.setupReady[mySeat] ? 'btn-slate' : 'btn-energy'
              }`}
            >
              {doodle.setupReady[mySeat] ? 'Waiting for Partner ✓' : 'Lock In & Start Round 1 →'}
            </button>
          </div>
        </section>
      )}

      {/* DRAWING PHASE */}
      {doodle.roundStatus === 'drawing' && (
        <div className="space-y-4">
          <div className="arcade-panel-dark p-4 text-center space-y-1">
            <span className="text-xs uppercase tracking-widest text-[#FFD166] font-bold">
              {doodle.currentPrompt.category}
            </span>
            <h2 data-testid="doodle-prompt" className="font-pixel text-2xl sm:text-3xl text-white">
              DRAW: {doodle.currentPrompt.prompt.toUpperCase()}
            </h2>
            <p className="text-xs text-slate-300">
              Draw privately — your partner cannot see your masterpiece until both sketches are sealed.
            </p>
          </div>

          {/* Storybook Paper Canvas Frame */}
          <div className="arcade-panel-paper p-2 sm:p-3">
            <canvas
              ref={canvasRef}
              width={640}
              height={400}
              data-testid="doodle-canvas"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className={`w-full aspect-[16/10] rounded-md border-2 border-[#4A3525] touch-none select-none ${
                iSubmitted ? 'opacity-75 cursor-not-allowed' : 'cursor-crosshair'
              }`}
              style={{ backgroundColor: PAPER_COLOR }}
            />
          </div>

          {/* Tactile Toolbar */}
          <div className="arcade-panel-dark p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              {PALETTE.map((c) => {
                const active = !eraser && color === c;
                return (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Color ${c}`}
                    aria-pressed={active}
                    disabled={iSubmitted}
                    onClick={() => {
                      setEraser(false);
                      setColor(c);
                    }}
                    className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg border-2 border-[#09091A] transition-transform touch-manipulation ${
                      active
                        ? 'ring-2 ring-[#FFD166] translate-y-[2px] shadow-[0_1px_0_#09091A]'
                        : 'shadow-[0_3px_0_#09091A] hover:-translate-y-0.5'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                );
              })}
              <button
                type="button"
                aria-pressed={eraser}
                disabled={iSubmitted}
                onClick={() => setEraser(!eraser)}
                className={`arcade-btn px-3.5 py-2 min-h-[44px] text-xs ${
                  eraser ? 'btn-gold' : 'btn-slate'
                }`}
              >
                Eraser
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {BRUSH_SIZES.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  aria-label={`Brush size ${sz}`}
                  aria-pressed={brushSize === sz}
                  disabled={iSubmitted}
                  onClick={() => setBrushSize(sz)}
                  className={`arcade-btn w-11 h-11 min-h-[44px] min-w-[44px] flex items-center justify-center ${
                    brushSize === sz ? 'btn-portal' : 'btn-slate'
                  }`}
                >
                  <span
                    className="rounded-full bg-white border border-[#09091A]"
                    style={{ width: Math.min(20, sz + 2), height: Math.min(20, sz + 2) }}
                  />
                </button>
              ))}

              <button
                type="button"
                disabled={iSubmitted}
                onClick={handleUndo}
                className="arcade-btn btn-slate px-3.5 py-2 min-h-[44px] text-xs"
              >
                Undo
              </button>

              {!confirmClear ? (
                <button
                  type="button"
                  disabled={iSubmitted}
                  onClick={() => setConfirmClear(true)}
                  className="arcade-btn btn-danger px-3 py-1.5 min-h-[40px] text-xs"
                >
                  Clear
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleClearConfirmed}
                    className="arcade-btn btn-danger px-3 py-1.5 min-h-[40px] text-xs"
                  >
                    Confirm Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="arcade-btn btn-slate px-2.5 py-1.5 min-h-[40px] text-xs"
                  >
                    Cancel
                  </button>
                </div>
              )}

              <button
                type="button"
                data-testid="doodle-submit-btn"
                disabled={iSubmitted || submitting}
                onClick={handleSubmit}
                className="arcade-btn btn-energy px-5 py-2 font-pixel text-base"
              >
                {iSubmitted ? 'Submitted ✓ (Waiting...)' : 'Submit Sketch'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REVEAL PHASE — Evidence Folder Cards */}
      {doodle.roundStatus === 'reveal' && latestReveal && (
        <div className="space-y-5">
          <div className="arcade-panel-dark p-4 text-center">
            <span className="text-xs uppercase tracking-widest text-[#FFD166] font-bold">
              CONFIDENTIAL EVIDENCE FOLDER // ROUND 0{latestReveal.round}
            </span>
            <h2 className="font-pixel text-2xl text-white mt-1">
              PROMPT: {latestReveal.prompt.toUpperCase()}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Host Drawing */}
            <div className="arcade-panel-paper p-4 space-y-3">
              <div className="flex items-center justify-between border-b-2 border-dashed border-[#4A3525]/35 pb-2">
                <span className="font-pixel text-lg font-bold text-[#4A3525]">
                  {hostName}&apos;s Evidence
                </span>
                <span className="px-2.5 py-0.5 rounded bg-[#FFD166] border-2 border-[#4A3525] text-[#09091A] text-xs font-bold">
                  {latestReveal.labels.host}
                </span>
              </div>
              {latestReveal.drawings.host ? (
                <img
                  src={latestReveal.drawings.host}
                  alt={`${hostName} drawing`}
                  className="w-full aspect-[16/10] rounded border-2 border-[#4A3525] object-contain bg-[#FAF3E3]"
                />
              ) : (
                <div className="w-full aspect-[16/10] rounded border-2 border-dashed border-[#4A3525]/50 bg-[#E6D9BE]/40 flex items-center justify-center text-xs font-semibold text-[#4A3525]">
                  No sketch submitted before deadline. Suspect fled.
                </div>
              )}
            </div>

            {/* Guest Drawing */}
            <div className="arcade-panel-paper p-4 space-y-3">
              <div className="flex items-center justify-between border-b-2 border-dashed border-[#4A3525]/35 pb-2">
                <span className="font-pixel text-lg font-bold text-[#4A3525]">
                  {guestName}&apos;s Evidence
                </span>
                <span className="px-2.5 py-0.5 rounded bg-[#43D9C0] border-2 border-[#4A3525] text-[#09091A] text-xs font-bold">
                  {latestReveal.labels.guest}
                </span>
              </div>
              {latestReveal.drawings.guest ? (
                <img
                  src={latestReveal.drawings.guest}
                  alt={`${guestName} drawing`}
                  className="w-full aspect-[16/10] rounded border-2 border-[#4A3525] object-contain bg-[#FAF3E3]"
                />
              ) : (
                <div className="w-full aspect-[16/10] rounded border-2 border-dashed border-[#4A3525]/50 bg-[#E6D9BE]/40 flex items-center justify-center text-xs font-semibold text-[#4A3525]">
                  No sketch submitted before deadline. Suspect fled.
                </div>
              )}
            </div>
          </div>

          <div className="text-center space-y-2">
            <button
              type="button"
              data-testid="doodle-ack-reveal-btn"
              disabled={doodle.ackedReveal[mySeat]}
              onClick={() => {
                soundEngine.playClick();
                void onAckReveal();
              }}
              className="arcade-btn btn-portal px-8 py-3 font-pixel text-lg"
            >
              {doodle.ackedReveal[mySeat]
                ? 'Waiting for Partner ✓'
                : doodle.currentRound < 3
                  ? 'Next Sketch Round →'
                  : 'Open Full Evidence Gallery →'}
            </button>
          </div>
        </div>
      )}

      {/* FINAL GALLERY PHASE */}
      {doodle.roundStatus === 'gallery' && (
        <div className="space-y-6">
          <div className="arcade-panel p-5 text-center space-y-2">
            <span className="inline-block px-3 py-1 rounded-md bg-[#43D9C0] text-[#09091A] border-2 border-[#09091A] text-xs uppercase tracking-widest font-bold">
              REALITY FRAGMENT 02 SECURED
            </span>
            <h2 className="font-pixel text-2xl sm:text-3xl text-white">
              PRECINCT 99 SKETCH GALLERY
            </h2>
            <p className="text-sm text-slate-200">
              All six questionable pieces of evidence have been archived. Download any keepsake below! (Completing Doodleverse also unlocks the{' '}
              <span className="text-[#FFD166] font-semibold">Live Draw &amp; Guess Bonus Mode</span> on the Multiverse Hub!)
            </p>
          </div>

          <div className="space-y-6">
            {doodle.reveals.map((item) => (
              <div key={item.round} className="arcade-panel-dark p-4 space-y-3">
                <h3 className="font-pixel text-lg text-[#FFD166]">
                  Round 0{item.round}: {item.prompt}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(['host', 'guest'] as const).map((seat) => {
                    const imgUrl = item.drawings[seat];
                    const author = seat === 'host' ? hostName : guestName;
                    return (
                      <div key={seat} className="arcade-panel-paper p-3 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-[#4A3525]">{author}</span>
                          <span className="font-semibold text-[#5C4033]">{item.labels[seat]}</span>
                        </div>
                        {imgUrl ? (
                          <>
                            <img
                              src={imgUrl}
                              alt={`${author} round ${item.round}`}
                              className="w-full aspect-[16/10] rounded border-2 border-[#4A3525] bg-[#FAF3E3] object-contain"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                downloadImage(imgUrl, `doodleverse-r${item.round}-${seat}.png`)
                              }
                              className="arcade-btn btn-gold px-3 py-1 min-h-[34px] text-xs"
                            >
                              Download Keepsake PNG
                            </button>
                          </>
                        ) : (
                          <div className="w-full aspect-[16/10] rounded border-2 border-dashed border-[#4A3525]/40 flex items-center justify-center text-xs text-[#4A3525]">
                            No drawing submitted
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="text-center">
            <button
              type="button"
              data-testid="doodle-continue-btn"
              disabled={doodle.ackedResult[mySeat]}
              onClick={() => {
                soundEngine.stopResultClips();
                soundEngine.playPortalUnlock();
                void onAckResult();
              }}
              className="arcade-btn btn-energy px-8 py-3 font-pixel text-lg"
            >
              {doodle.ackedResult[mySeat]
                ? 'Waiting for Partner ✓'
                : 'Claim Fragment 02 & Return to Hub →'}
            </button>
          </div>
        </div>
      )}
    </main>
  );
};
