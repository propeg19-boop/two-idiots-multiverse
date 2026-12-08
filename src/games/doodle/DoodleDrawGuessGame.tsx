import React, { useEffect, useRef, useState } from 'react';
import { DRAW_GUESS_CATEGORIES } from '@shared/doodle/drawGuess';
import type { DoodleBonusStroke, PlayerPrivateState, PublicRoomState, Seat } from '@shared/types';
import { soundEngine } from '@/lib/audio/soundEngine';

interface DoodleDrawGuessGameProps {
  publicState: PublicRoomState;
  playerState: PlayerPrivateState;
  mySeat: Seat;
  onVoteCategory: (categoryId: string) => Promise<void>;
  onSendStroke: (stroke: DoodleBonusStroke) => Promise<void>;
  onUndoStroke: () => Promise<void>;
  onClearCanvas: () => Promise<void>;
  onSubmitGuess: (text: string) => Promise<void>;
  onTimeout: () => Promise<void>;
  onNextRound: () => Promise<void>;
  onExit: () => Promise<void>;
}

const PAPER_BG = '#FAF3E3';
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

function drawStrokeList(
  canvas: HTMLCanvasElement,
  strokes: DoodleBonusStroke[],
  liveStroke: DoodleBonusStroke | null
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = PAPER_BG;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const renderOne = (s: DoodleBonusStroke) => {
    if (s.points.length === 0) return;
    ctx.strokeStyle = s.color;
    ctx.fillStyle = s.color;
    ctx.lineWidth = s.size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (s.points.length === 1) {
      ctx.beginPath();
      ctx.arc(s.points[0][0], s.points[0][1], s.size / 2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.beginPath();
    ctx.moveTo(s.points[0][0], s.points[0][1]);
    for (let i = 1; i < s.points.length; i++) {
      ctx.lineTo(s.points[i][0], s.points[i][1]);
    }
    ctx.stroke();
  };

  for (const s of strokes) renderOne(s);
  if (liveStroke) renderOne(liveStroke);
}

export const DoodleDrawGuessGame: React.FC<DoodleDrawGuessGameProps> = ({
  publicState,
  playerState,
  mySeat,
  onVoteCategory,
  onSendStroke,
  onUndoStroke,
  onClearCanvas,
  onSubmitGuess,
  onTimeout,
  onNextRound,
  onExit,
}) => {
  const bonus = publicState.doodleBonus!;
  const oppSeat: Seat = mySeat === 'host' ? 'guest' : 'host';
  const myName = publicState.players[mySeat]?.displayName ?? mySeat;
  const oppName = publicState.players[oppSeat]?.displayName ?? oppSeat;
  const drawerName = publicState.players[bonus.drawerSeat]?.displayName ?? bonus.drawerSeat;
  const isDrawer = bonus.drawerSeat === mySeat;
  const secretWord = isDrawer ? playerState.doodleBonusSecretWord : null;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const liveStrokeRef = useRef<DoodleBonusStroke | null>(null);
  const isDrawingRef = useRef(false);
  const timeoutTriggeredRef = useRef<number | null>(null);
  const resultJingleRef = useRef<number | null>(null);

  const [color, setColor] = useState(PALETTE[0]);
  const [brushSize, setBrushSize] = useState(8);
  const [eraser, setEraser] = useState(false);
  const [guessText, setGuessText] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(90);
  const [busy, setBusy] = useState(false);

  // Sync rendered canvas on BOTH drawer and guesser whenever strokes arrive from server
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawStrokeList(canvas, bonus.strokes, liveStrokeRef.current);
  }, [bonus.strokes, bonus.round, bonus.status]);

  // Countdown timer
  useEffect(() => {
    if (bonus.status !== 'drawing' || !bonus.roundDeadlineAt) return;
    const deadline = bonus.roundDeadlineAt;
    const tick = () => {
      const rem = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem <= 0 && timeoutTriggeredRef.current !== bonus.round) {
        timeoutTriggeredRef.current = bonus.round;
        void onTimeout();
      }
    };
    tick();
    const id = window.setInterval(tick, 400);
    return () => window.clearInterval(id);
  }, [bonus.round, bonus.roundDeadlineAt, bonus.status, onTimeout]);

  // Victory / Lose SFX when round finishes
  useEffect(() => {
    if (bonus.status !== 'round_result') return;
    if (resultJingleRef.current === bonus.round) return;
    resultJingleRef.current = bonus.round;
    if (bonus.solvedBy) {
      soundEngine.playVictory();
    } else {
      soundEngine.playLose();
    }
  }, [bonus.round, bonus.solvedBy, bonus.status]);

  const toCanvasCoords = (clientX: number, clientY: number): [number, number] | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const x = Math.round(((clientX - rect.left) / rect.width) * canvas.width);
    const y = Math.round(((clientY - rect.top) / rect.height) * canvas.height);
    return [x, y];
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawer || bonus.status !== 'drawing') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toCanvasCoords(e.clientX, e.clientY);
    if (!pt) return;
    isDrawingRef.current = true;
    liveStrokeRef.current = {
      color: eraser ? PAPER_BG : color,
      size: brushSize,
      points: [pt],
    };
    if (canvasRef.current) {
      drawStrokeList(canvasRef.current, bonus.strokes, liveStrokeRef.current);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !liveStrokeRef.current || !isDrawer) return;
    const pt = toCanvasCoords(e.clientX, e.clientY);
    if (!pt) return;
    const pts = liveStrokeRef.current.points;
    const last = pts[pts.length - 1];
    if (last && Math.hypot(pt[0] - last[0], pt[1] - last[1]) < 3) return;
    pts.push(pt);
    if (canvasRef.current) {
      drawStrokeList(canvasRef.current, bonus.strokes, liveStrokeRef.current);
    }
  };

  const finishStroke = async () => {
    if (!isDrawingRef.current || !liveStrokeRef.current) return;
    isDrawingRef.current = false;
    const completed = liveStrokeRef.current;
    liveStrokeRef.current = null;
    if (completed.points.length > 0) {
      await onSendStroke(completed);
    }
  };

  const handleSubmitGuess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isDrawer || bonus.status !== 'drawing' || !guessText.trim() || busy) return;
    setBusy(true);
    const candidate = guessText.trim();
    setGuessText('');
    try {
      await onSubmitGuess(candidate);
    } finally {
      setBusy(false);
    }
  };

  const myVote = bonus.categoryVotes[mySeat];
  const oppVote = bonus.categoryVotes[oppSeat];

  return (
    <main className="relative z-10 max-w-[1060px] mx-auto px-3 sm:px-4 pb-8 space-y-4">
      {/* Header */}
      <div className="arcade-panel p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] uppercase tracking-widest text-[#43D9C0] font-bold">
            DOODLEVERSE BONUS • ROUND 0{bonus.round}
          </span>
          <h1 className="font-pixel text-2xl sm:text-3xl text-[#FFD166]">
            LIVE DRAW &amp; GUESS
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3 py-1.5 rounded-lg bg-[#101022] border-2 border-[#09091A] text-xs font-pixel text-white">
            {myName}: <span className="text-[#43D9C0]">{bonus.scores[mySeat]}</span> • {oppName}:{' '}
            <span className="text-[#F687B3]">{bonus.scores[oppSeat]}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.stopResultClips();
              void onExit();
            }}
            className="arcade-btn btn-slate px-3 py-1.5 min-h-[36px] text-xs"
          >
            Back to Hub
          </button>
        </div>
      </div>

      {/* Phase 1: Mutual Category Agreement */}
      {bonus.status === 'category_pick' && (
        <div className="arcade-panel p-5 sm:p-7 space-y-5 text-center">
          <div className="space-y-1">
            <h2 className="font-pixel text-2xl text-[#43D9C0]">
              MUTUALLY PICK A CATEGORY
            </h2>
            <p className="text-sm text-slate-200">
              {drawerName} will draw this round while{' '}
              {bonus.drawerSeat === 'host'
                ? publicState.players.guest?.displayName ?? 'Partner'
                : publicState.players.host?.displayName ?? 'Partner'}{' '}
              guesses. Select the same category to start!
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl mx-auto">
            {DRAW_GUESS_CATEGORIES.map((cat) => {
              const iPicked = myVote === cat.id;
              const oppPicked = oppVote === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  data-testid={`dg-cat-${cat.id}`}
                  onClick={() => void onVoteCategory(cat.id)}
                  className={`arcade-panel-dark p-4 text-left transition-transform hover:-translate-y-0.5 cursor-pointer flex items-center justify-between gap-2 ${
                    iPicked ? 'ring-2 ring-[#43D9C0]' : oppPicked ? 'ring-2 ring-[#FFD166]' : ''
                  }`}
                >
                  <div>
                    <div className="font-pixel text-lg text-white">{cat.label}</div>
                    <div className="text-[11px] text-slate-300 mt-0.5">
                      {oppPicked && !iPicked
                        ? `${oppName} picked this! Tap to agree →`
                        : iPicked
                          ? 'You voted for this category'
                          : 'Tap to vote'}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {iPicked && (
                      <span className="px-2 py-0.5 rounded bg-[#43D9C0] text-[#09091A] text-[10px] font-bold">
                        YOU
                      </span>
                    )}
                    {oppPicked && (
                      <span className="px-2 py-0.5 rounded bg-[#FFD166] text-[#09091A] text-[10px] font-bold">
                        {oppName.toUpperCase()}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Phase 2 & 3: Shared Live Canvas + Word/Guess Panel */}
      {bonus.status !== 'category_pick' && (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4 items-start">
          {/* Left: Shared Canvas */}
          <div className="arcade-panel p-3 sm:p-4 space-y-3">
            {/* Word Banner — ONLY shows secret word to the drawer! */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#101022] border-2 border-[#09091A]">
              <div className="space-y-0.5">
                <div className="text-[10px] uppercase tracking-widest text-slate-400">
                  Category: {bonus.selectedCategory}
                </div>
                {bonus.status === 'round_result' ? (
                  <div className="font-pixel text-lg text-[#FFD166]">
                    WORD REVEALED: {bonus.revealedWord}
                  </div>
                ) : isDrawer ? (
                  <div
                    data-testid="dg-secret-word"
                    className="font-pixel text-lg sm:text-xl text-[#43D9C0]"
                  >
                    YOUR SECRET WORD: <span className="text-[#FFD166]">{secretWord}</span>
                  </div>
                ) : (
                  <div
                    data-testid="dg-word-hint"
                    className="font-pixel text-lg text-[#F687B3] tracking-widest"
                  >
                    GUESS: {bonus.wordHint}
                  </div>
                )}
              </div>

              <div
                className={`px-3 py-1 rounded-md border-2 border-[#09091A] font-pixel text-xl ${
                  secondsLeft <= 15 && bonus.status === 'drawing'
                    ? 'bg-[#F47785] text-[#09091A]'
                    : 'bg-[#29284F] text-[#FFD166]'
                }`}
              >
                {bonus.status === 'round_result' ? 'DONE' : `${secondsLeft}s`}
              </div>
            </div>

            {/* Drawing Tools (ONLY visible to drawer during drawing) */}
            {isDrawer && bonus.status === 'drawing' && (
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-[#101022] border-2 border-[#09091A]">
                <div className="flex flex-wrap items-center gap-1.5">
                  {PALETTE.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={`Color ${c}`}
                      onClick={() => {
                        setEraser(false);
                        setColor(c);
                      }}
                      className={`w-7 h-7 rounded-md border-2 border-[#09091A] ${
                        !eraser && color === c ? 'ring-2 ring-[#FFD166] scale-110' : ''
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                  <button
                    type="button"
                    onClick={() => setEraser((v) => !v)}
                    className={`arcade-btn px-2.5 py-1 min-h-[30px] text-xs ml-1 ${
                      eraser ? 'btn-gold' : 'btn-slate'
                    }`}
                  >
                    Eraser
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  {BRUSH_SIZES.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setBrushSize(sz)}
                      className={`w-7 h-7 rounded border-2 border-[#09091A] flex items-center justify-center ${
                        brushSize === sz ? 'bg-[#43D9C0] text-[#09091A]' : 'bg-[#1B1A38] text-white'
                      }`}
                    >
                      <span
                        className="rounded-full bg-current"
                        style={{
                          width: Math.max(4, Math.min(16, sz * 0.7)),
                          height: Math.max(4, Math.min(16, sz * 0.7)),
                        }}
                      />
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => void onUndoStroke()}
                    className="arcade-btn btn-slate px-2.5 py-1 min-h-[30px] text-xs"
                  >
                    Undo
                  </button>
                  <button
                    type="button"
                    onClick={() => void onClearCanvas()}
                    className="arcade-btn btn-danger px-2.5 py-1 min-h-[30px] text-xs"
                  >
                    Clear
                  </button>
                </div>
              </div>
            )}

            {/* Shared Live Canvas */}
            <div className="w-full overflow-hidden rounded-xl border-[3px] border-[#09091A] bg-[#FAF3E3]">
              <canvas
                ref={canvasRef}
                width={640}
                height={380}
                data-testid="dg-canvas"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={() => void finishStroke()}
                onPointerCancel={() => void finishStroke()}
                className={`w-full h-auto block touch-none ${
                  isDrawer && bonus.status === 'drawing' ? 'cursor-crosshair' : 'cursor-default'
                }`}
              />
            </div>
          </div>

          {/* Right: Live Guess Feed + Controls */}
          <div className="arcade-panel p-4 space-y-4">
            <h2 className="font-pixel text-lg text-[#FFD166]">
              {isDrawer ? `WATCHING ${oppName.toUpperCase()} GUESS` : 'SUBMIT YOUR GUESS'}
            </h2>

            {/* Guess Log */}
            <div className="arcade-panel-dark p-3 h-56 overflow-y-auto space-y-1.5 text-xs">
              {bonus.guesses.length === 0 ? (
                <p className="text-slate-400 italic">
                  {isDrawer
                    ? 'Start drawing! Every stroke appears live on your partner’s screen.'
                    : `${drawerName} is drawing... type your guesses below!`}
                </p>
              ) : (
                bonus.guesses.map((g) => (
                  <div
                    key={g.id}
                    className={`px-2.5 py-1.5 rounded border ${
                      g.correct
                        ? 'bg-[#43D9C0]/20 border-[#43D9C0] text-[#43D9C0] font-bold'
                        : 'bg-[#101022]/80 border-[#09091A] text-slate-200'
                    }`}
                  >
                    <span className="font-bold">
                      {publicState.players[g.seat]?.displayName ?? g.seat}:
                    </span>{' '}
                    {g.text} {g.correct ? '✓ NAILED IT!' : '✗'}
                  </div>
                ))
              )}
            </div>

            {/* Guesser Input */}
            {bonus.status === 'drawing' && !isDrawer && (
              <form onSubmit={handleSubmitGuess} className="space-y-2">
                <input
                  type="text"
                  data-testid="dg-guess-input"
                  value={guessText}
                  onChange={(e) => setGuessText(e.target.value)}
                  maxLength={60}
                  placeholder="Type your guess..."
                  className="w-full px-3 py-2.5 rounded-lg bg-[#101022] border-2 border-[#09091A] text-sm text-white"
                />
                <button
                  type="submit"
                  data-testid="dg-guess-submit"
                  disabled={!guessText.trim() || busy}
                  className="arcade-btn btn-energy w-full font-pixel text-base py-2.5"
                >
                  Guess Word!
                </button>
              </form>
            )}

            {/* Round Result Actions */}
            {bonus.status === 'round_result' && (
              <div className="space-y-3 pt-2 border-t-2 border-[#09091A]/60 text-center">
                <div className="font-pixel text-xl text-[#43D9C0]">
                  {bonus.solvedBy
                    ? 'NINE-NINE TELEPATHY! (+1 EACH)'
                    : 'TIME UP! CASE UNSOLVED'}
                </div>
                <p className="text-xs text-slate-200">
                  Secret word was <span className="font-bold text-[#FFD166]">{bonus.revealedWord}</span>.
                </p>
                <button
                  type="button"
                  data-testid="dg-next-round-btn"
                  onClick={() => {
                    soundEngine.stopResultClips();
                    void onNextRound();
                  }}
                  className="arcade-btn btn-portal w-full font-pixel text-base py-2.5"
                >
                  Swap Artist &amp; Play Again →
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
};
