import React, { useEffect, useRef, useState } from 'react';
import type {
  PlayerPrivateState,
  PublicRoomState,
  Seat,
  SurpriseEventOverlay,
  UnoCard,
  UnoColor,
} from '@shared/types';
import { THEME_TOKENS } from '@/theme/theme';
import { musicManager } from '@/lib/audio/musicManager';
import { soundEngine } from '@/lib/audio/soundEngine';
import { PixelAvatar } from '@/components/pixel/PixelAvatars';
import { BalloonArchSprite, CheddarSprite } from '@/components/pixel/PixelProps';
import { getValueLabel, UnoCardBack, UnoCardSprite } from '@/components/pixel/UnoCardSprite';

interface UnoNoMercyGameProps {
  publicState: PublicRoomState;
  playerState: PlayerPrivateState;
  mySeat: Seat;
  onPlayCard: (
    cardId: string,
    chosenColor?: UnoColor,
    discardAllTopCardId?: string
  ) => Promise<void>;
  onDrawCard: () => Promise<void>;
  onChooseColor: (color: UnoColor) => Promise<void>;
  onRouletteColor: (color: UnoColor) => Promise<void>;
  onCallUno: () => Promise<void>;
  onCatchUno: () => Promise<void>;
  onAckResult: () => Promise<void>;
}

const COLOR_BUTTONS: Array<{
  color: UnoColor;
  label: string;
  bg: string;
  lip: string;
  darkText?: boolean;
}> = [
  { color: 'red', label: 'RED', bg: '#D64550', lip: '#9E2A34' },
  { color: 'yellow', label: 'YELLOW', bg: '#E3A72F', lip: '#AD7914', darkText: true },
  { color: 'green', label: 'GREEN', bg: '#2BA87C', lip: '#1B7856' },
  { color: 'blue', label: 'BLUE', bg: '#3B7DD8', lip: '#25559E' },
];

export const UnoNoMercyGame: React.FC<UnoNoMercyGameProps> = ({
  publicState,
  playerState,
  mySeat,
  onPlayCard,
  onDrawCard,
  onChooseColor,
  onRouletteColor,
  onCallUno,
  onCatchUno,
  onAckResult,
}) => {
  const uno = publicState.uno!;
  const myUno = playerState.uno ?? { hand: [], playableCardIds: [] };
  const oppSeat: Seat = mySeat === 'host' ? 'guest' : 'host';
  const mePlayer = publicState.players[mySeat];
  const oppPlayer = publicState.players[oppSeat];

  const [pendingWildCard, setPendingWildCard] = useState<UnoCard | null>(null);
  const [pendingDiscardAll, setPendingDiscardAll] = useState<{
    card: UnoCard;
    matchingCards: UnoCard[];
  } | null>(null);
  const [activeOverlay, setActiveOverlay] = useState<SurpriseEventOverlay | null>(null);
  const lastEventIdRef = useRef<string | null>(uno.lastSurpriseEvent?.id ?? null);
  const resultJinglePlayedRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [optimisticPlay, setOptimisticPlay] = useState<{
    hiddenCardId: string;
    topCard: UnoCard;
    activeColor?: UnoColor;
  } | null>(null);
  const [optimisticDrawing, setOptimisticDrawing] = useState(false);

  // Clear optimistic UI states as soon as authoritative state version advances
  useEffect(() => {
    setOptimisticPlay(null);
    setOptimisticDrawing(false);
  }, [publicState.version]);

  const displayedHand = optimisticPlay
    ? myUno.hand.filter((c) => c.id !== optimisticPlay.hiddenCardId)
    : myUno.hand;
  const displayedTopDiscard = optimisticPlay?.topCard ?? uno.topDiscard;
  const displayedActiveColor = optimisticPlay?.activeColor ?? uno.activeColor;

  const isMyTurn = uno.stage === 'playing' && uno.currentTurn === mySeat && !optimisticPlay && !optimisticDrawing;
  const playableSet = new Set(myUno.playableCardIds);
  const myCardCount = displayedHand.length;
  const oppCardCount = uno.handCounts[oppSeat];

  // Check if player has regular (non-VIP) playable cards so Draw stays disabled appropriately
  const hasRegularPlayable = myUno.hand.some(
    (c) => c.value !== 'birthday_vip_power' && playableSet.has(c.id)
  );
  const canClickDraw =
    isMyTurn &&
    !busy &&
    pendingWildCard === null &&
    pendingDiscardAll === null &&
    uno.pendingColorChoiceBy === null &&
    uno.pendingRouletteBy === null &&
    (uno.pendingDrawCount > 0 || !hasRegularPlayable);

  useEffect(() => {
    setPendingWildCard(null);
    setPendingDiscardAll(null);
  }, [mySeat]);

  useEffect(() => {
    const evt = uno.lastSurpriseEvent;
    if (!evt || evt.id === lastEventIdRef.current) return;
    lastEventIdRef.current = evt.id;
    setActiveOverlay(evt);
    soundEngine.playSpecialCard();

    const t = window.setTimeout(() => {
      setActiveOverlay((cur) => (cur?.id === evt.id ? null : cur));
    }, 3800);
    return () => window.clearTimeout(t);
  }, [uno.lastSurpriseEvent]);

  // Smoothly duck background music while surprise banner or modal dialogue demands attention
  useEffect(() => {
    if (activeOverlay) {
      musicManager.setDucking(0.42, 350);
    } else {
      musicManager.setDucking(1.0, 650);
    }
    return () => {
      musicManager.setDucking(1.0, 500);
    };
  }, [activeOverlay]);

  // Victory / Lose audio jingle when hand finishes
  useEffect(() => {
    if (uno.stage !== 'completed') {
      resultJinglePlayedRef.current = false;
      return;
    }
    if (resultJinglePlayedRef.current) return;
    resultJinglePlayedRef.current = true;
    const t = window.setTimeout(() => {
      if (uno.winner === mySeat) {
        soundEngine.playVictory();
      } else {
        soundEngine.playLose();
      }
    }, 250);
    return () => window.clearTimeout(t);
  }, [uno.stage, uno.winner, mySeat]);

  const handleCardClick = async (card: UnoCard) => {
    if (!isMyTurn || busy || !playableSet.has(card.id)) return;

    // Wild cards (except Roulette which asks victim) prompt for active color first
    if (card.color === 'wild' && card.value !== 'wild_color_roulette') {
      soundEngine.playCardPick();
      setPendingWildCard(card);
      return;
    }

    // Discard All with 1+ matching same-color cards lets player pick which dumped card sits on top (open-mercy cascade)
    if (card.value === 'discard_all' && card.color !== 'wild') {
      const matchingCards = myUno.hand.filter(
        (c) => c.id !== card.id && c.color === card.color
      );
      if (matchingCards.length > 0) {
        soundEngine.playCardPick();
        setPendingDiscardAll({ card, matchingCards });
        return;
      }
    }

    setBusy(true);
    setOptimisticPlay({
      hiddenCardId: card.id,
      topCard: card,
      activeColor: card.color === 'wild' ? undefined : card.color,
    });
    try {
      if (
        card.value === 'wild_color_roulette' ||
        card.value === 'draw4' ||
        card.value === 'skip_everyone'
      ) {
        soundEngine.playSpecialCard();
      } else {
        soundEngine.playCardThrow();
      }
      await onPlayCard(card.id);
    } finally {
      setBusy(false);
      setOptimisticPlay(null);
    }
  };

  const handlePickWildColor = async (color: UnoColor) => {
    if (busy) return;
    setBusy(true);
    try {
      soundEngine.playSpecialCard();
      if (pendingWildCard) {
        const chosen = pendingWildCard;
        setPendingWildCard(null);
        setOptimisticPlay({
          hiddenCardId: chosen.id,
          topCard: chosen,
          activeColor: color,
        });
        await onPlayCard(chosen.id, color);
      } else if (uno.pendingColorChoiceBy === mySeat) {
        await onChooseColor(color);
      } else if (uno.pendingRouletteBy === mySeat) {
        await onRouletteColor(color);
      }
    } finally {
      setBusy(false);
      setOptimisticPlay(null);
    }
  };

  const handlePickDiscardAllTop = async (topCardId?: string) => {
    if (busy || !pendingDiscardAll) return;
    const baseCard = pendingDiscardAll.card;
    const topChosen =
      topCardId
        ? pendingDiscardAll.matchingCards.find((c) => c.id === topCardId) ?? baseCard
        : baseCard;
    setPendingDiscardAll(null);
    setBusy(true);
    setOptimisticPlay({
      hiddenCardId: baseCard.id,
      topCard: topChosen,
      activeColor: baseCard.color === 'wild' ? undefined : baseCard.color,
    });
    try {
      soundEngine.playSpecialCard();
      await onPlayCard(baseCard.id, undefined, topCardId);
    } finally {
      setBusy(false);
      setOptimisticPlay(null);
    }
  };

  const handleDraw = async () => {
    if (!canClickDraw) return;
    setBusy(true);
    setOptimisticDrawing(true);
    try {
      if (uno.pendingDrawCount > 0) {
        soundEngine.playPenalty();
      } else {
        soundEngine.playCardPick();
      }
      await onDrawCard();
    } finally {
      setBusy(false);
      setOptimisticDrawing(false);
    }
  };

  const showColorPicker =
    pendingWildCard !== null ||
    uno.pendingColorChoiceBy === mySeat ||
    uno.pendingRouletteBy === mySeat;

  const canCallUno =
    uno.stage === 'playing' &&
    !uno.unoCalled[mySeat] &&
    ((myCardCount === 2 && isMyTurn) ||
      (myCardCount === 1 && uno.unoVulnerableSeat === mySeat));

  const canCatchUno =
    uno.stage === 'playing' &&
    uno.unoVulnerableSeat === oppSeat &&
    !uno.unoCalled[oppSeat];

  const activeColorStyle = THEME_TOKENS.unoCardColors[displayedActiveColor];
  const myAck = uno.ackedResult[mySeat];

  const oppMood =
    uno.winner === oppSeat
      ? 'cheer'
      : oppCardCount >= 20
        ? 'shock'
        : uno.currentTurn === oppSeat
          ? 'think'
          : 'idle';

  const myMood =
    uno.winner === mySeat
      ? 'cheer'
      : myCardCount >= 20
        ? 'shock'
        : isMyTurn
          ? 'happy'
          : 'idle';

  return (
    <main className="relative z-10 max-w-[1120px] mx-auto px-3 sm:px-4 pb-8 space-y-4">
      {/* Opponent Zone */}
      <div className="arcade-panel p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {oppPlayer && <PixelAvatar avatarId={oppPlayer.avatarId} mood={oppMood} size={46} />}
          <div>
            <div className="font-pixel text-base sm:text-lg text-white flex items-center gap-2">
              <span>{oppPlayer?.displayName ?? 'Opponent'}</span>
              {uno.currentTurn === oppSeat && uno.stage === 'playing' && (
                <span className="text-[11px] px-2 py-0.5 rounded bg-[#FFD166] text-[#09091A] border border-[#09091A] font-bold">
                  THINKING...
                </span>
              )}
            </div>
            <div
              data-testid="uno-opp-count"
              className={`text-xs font-bold ${
                oppCardCount >= 20 ? 'text-[#F47785]' : 'text-slate-300'
              }`}
            >
              {oppCardCount} / 25 CARDS {oppCardCount >= 20 ? '• MERCY DANGER' : ''}
            </div>
          </div>
        </div>

        {/* Opponent Fanned Card Backs */}
        <div className="flex items-center -space-x-3 overflow-x-auto max-w-full py-1 px-2">
          {Array.from({ length: Math.min(oppCardCount, 12) }).map((_, i) => (
            <UnoCardBack key={i} small />
          ))}
          {oppCardCount > 12 && (
            <span className="text-xs font-pixel text-[#FFD166] pl-5">
              +{oppCardCount - 12}
            </span>
          )}
        </div>
      </div>

      {/* Center Felt / Cosmic Table */}
      <div
        className="arcade-panel p-4 sm:p-6 flex flex-col items-center gap-5"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 45%, rgba(144, 103, 245, 0.16), rgba(16, 16, 34, 0.4) 70%)',
        }}
      >
        <div className="w-full flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-slate-300 uppercase tracking-wider font-semibold">
              Active Color:
            </span>
            <span
              data-testid="uno-active-color"
              className="px-3 py-1 rounded-md font-pixel font-bold border-2 border-[#09091A] shadow-[0_2px_0_#09091A]"
              style={{ backgroundColor: activeColorStyle.bg, color: activeColorStyle.text }}
            >
              {activeColorStyle.label}
            </span>
            <span className="text-[11px] text-slate-300 font-pixel">
              {uno.direction === 1 ? '↻ CW' : '↺ CCW'}
            </span>
          </div>

          <div
            data-testid="uno-turn-indicator"
            className={`px-3 py-1 rounded-md font-pixel font-bold text-sm border-2 border-[#09091A] ${
              uno.stage === 'completed'
                ? 'bg-[#FFD166] text-[#09091A]'
                : isMyTurn
                  ? 'bg-[#43D9C0] text-[#09091A]'
                  : 'bg-[#1B1A38] text-slate-200'
            }`}
          >
            {uno.stage === 'completed'
              ? 'HAND COMPLETE'
              : isMyTurn
                ? uno.mustPlayDrawnCardId
                  ? 'PLAY DRAWN CARD'
                  : 'YOUR TURN'
                : `${oppPlayer?.displayName ?? 'Partner'}'S TURN`}
          </div>

          {uno.pendingDrawCount > 0 && (
            <div
              data-testid="uno-pending-penalty"
              className="px-3 py-1 rounded-md bg-[#F47785] border-2 border-[#09091A] font-pixel font-bold text-sm text-[#09091A] shadow-[0_2px_0_#DC5564] animate-pulse"
            >
              PENDING +{uno.pendingDrawCount} (STACK &ge; +{uno.lastPenaltyValue})
            </div>
          )}
        </div>

        {/* Draw Pile + Top Discard */}
        <div className="flex items-center justify-center gap-6 sm:gap-12 py-2">
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              data-testid="uno-draw-btn"
              disabled={!canClickDraw}
              onClick={handleDraw}
              className={`relative rounded-xl transition-transform touch-manipulation ${
                canClickDraw
                  ? 'hover:-translate-y-1.5 active:translate-y-1 ring-2 ring-[#43D9C0] cursor-pointer shadow-[0_0_16px_rgba(67,217,192,0.4)]'
                  : 'opacity-65 cursor-not-allowed'
              }`}
            >
              <UnoCardBack />
              <span
                className={`absolute -bottom-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap px-2.5 py-0.5 rounded-md border-2 border-[#09091A] text-[10px] font-pixel font-bold shadow-[0_2px_0_#09091A] ${
                  uno.pendingDrawCount > 0
                    ? 'bg-[#F47785] text-[#09091A]'
                    : canClickDraw
                      ? 'bg-[#43D9C0] text-[#09091A]'
                      : 'bg-[#29284F] text-slate-300'
                }`}
              >
                {uno.pendingDrawCount > 0
                  ? `TAKE +${uno.pendingDrawCount}`
                  : canClickDraw
                    ? 'DRAW TO MATCH'
                    : 'PLAY CARD'}
              </span>
            </button>
            <span className="text-[11px] text-slate-300 font-medium mt-1">
              Deck: {uno.drawPileCount}
            </span>
          </div>

          <div className="flex flex-col items-center gap-2">
            <div className="relative transition-transform duration-150">
              <UnoCardSprite card={displayedTopDiscard} size="lg" />
            </div>
            <span className="text-[11px] text-slate-300 font-medium">
              Discard ({uno.discardPileCount + (optimisticPlay ? 1 : 0)})
            </span>
          </div>
        </div>

        {/* Color Roulette Reveal Strip */}
        {uno.rouletteRevealedCards.length > 0 && (
          <div className="w-full arcade-panel-dark p-3 space-y-2">
            <div className="text-xs font-pixel text-[#FFD166]">
              COLOR ROULETTE REVEALED ({uno.rouletteRevealedCards.length} CARDS):
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {uno.rouletteRevealedCards.map((c) => (
                <UnoCardSprite key={c.id} card={c} size="sm" />
              ))}
            </div>
          </div>
        )}

        {/* Action Log + UNO / Catch Buttons */}
        <div className="w-full flex flex-wrap items-center justify-between gap-3 pt-2 border-t-2 border-[#09091A]/60">
          <p data-testid="uno-action-log" className="text-xs sm:text-sm text-slate-100 flex-1">
            {uno.lastActionText}
          </p>

          <div className="flex items-center gap-2">
            {canCallUno && (
              <button
                type="button"
                data-testid="uno-call-btn"
                onClick={() => {
                  soundEngine.playReady();
                  void onCallUno();
                }}
                className="arcade-btn btn-gold px-4 py-2 font-pixel text-base"
              >
                YELL UNO!
              </button>
            )}
            {canCatchUno && (
              <button
                type="button"
                data-testid="uno-catch-btn"
                onClick={() => {
                  soundEngine.playSurprise();
                  void onCatchUno();
                }}
                className="arcade-btn btn-danger px-4 py-2 font-pixel text-base"
              >
                CATCH UNO (+2)!
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Player Hand */}
      {uno.stage === 'playing' && (
        <div className="arcade-panel p-3 sm:p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {mePlayer && <PixelAvatar avatarId={mePlayer.avatarId} mood={myMood} size={34} />}
              <span className="font-pixel text-base text-white">
                YOUR HAND ({myCardCount} / 25)
              </span>
              {mySeat === 'guest' &&
                myUno.hand.some((c) => c.value === 'birthday_vip_power') && (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-[#F687B3] border border-[#09091A] text-[#09091A] font-bold">
                    👑 B-DAY VIP CARD READY
                  </span>
                )}
              {myCardCount >= 20 && (
                <span className="text-xs px-2 py-0.5 rounded bg-[#F47785] border border-[#09091A] text-[#09091A] font-bold">
                  MERCY RISK
                </span>
              )}
            </div>
            <span className="text-xs text-slate-300">
              {isMyTurn
                ? uno.mustPlayDrawnCardId
                  ? 'Play the newly drawn card!'
                  : myUno.playableCardIds.length > 0
                    ? `${myUno.playableCardIds.length} playable card(s) highlighted`
                    : 'No legal match — click DRAW TO MATCH'
                : 'Waiting for partner...'}
            </span>
          </div>

          <div
            data-testid="uno-my-hand"
            className={`uno-hand-scroll touch-pan-x flex items-end overflow-x-auto pt-4 pb-3 px-2 ${
              myCardCount > 7 ? '-space-x-2.5 sm:-space-x-1.5' : 'gap-2.5'
            }`}
          >
            {displayedHand.map((card) => {
              const playable = isMyTurn && playableSet.has(card.id);
              const mustPlay = isMyTurn && uno.mustPlayDrawnCardId === card.id;
              return (
                <UnoCardSprite
                  key={card.id}
                  card={card}
                  playable={playable}
                  mustPlay={mustPlay}
                  selected={pendingWildCard?.id === card.id}
                  disabled={!playable || busy}
                  onClick={() => handleCardClick(card)}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Wild / Roulette Color Picker Modal */}
      {showColorPicker && (
        <div className="fixed inset-0 z-40 bg-[#101022]/85 flex items-center justify-center p-4">
          <div className="arcade-panel max-w-sm w-full p-6 text-center space-y-4">
            <h2 className="font-pixel text-2xl text-[#FFD166]">
              {uno.pendingRouletteBy === mySeat
                ? 'COLOR ROULETTE: PICK A COLOR'
                : pendingWildCard?.value === 'birthday_vip_power'
                  ? 'BIRTHDAY VIP POWER: PICK COLOR'
                  : 'CHOOSE ACTIVE COLOR'}
            </h2>
            <p className="text-xs text-slate-200">
              {uno.pendingRouletteBy === mySeat
                ? 'You will draw cards until a non-wild card of this color appears!'
                : pendingWildCard?.value === 'birthday_vip_power'
                  ? 'Choose the next active color! Leo will draw +8+ and lose his turn.'
                  : 'Select the active color for the next turn.'}
            </p>
            <div className="grid grid-cols-2 gap-3">
              {COLOR_BUTTONS.map((btn) => (
                <button
                  key={btn.color}
                  type="button"
                  data-testid={`uno-pick-${btn.color}`}
                  onClick={() => handlePickWildColor(btn.color)}
                  className={`arcade-btn py-3 font-pixel text-lg ${btn.darkText ? 'text-[#09091A]' : 'ink-text'}`}
                  style={{
                    backgroundColor: btn.bg,
                    ['--btn-lip' as string]: btn.lip,
                  }}
                >
                  {btn.label}
                </button>
              ))}
            </div>
            {pendingWildCard && (
              <button
                type="button"
                onClick={() => setPendingWildCard(null)}
                className="arcade-btn btn-slate px-4 py-1.5 min-h-[36px] text-xs"
              >
                Cancel card selection
              </button>
            )}
          </div>
        </div>
      )}

      {/* Discard All Top Card Picker Modal (open-mercy cascade rule) */}
      {pendingDiscardAll && (
        <div className="fixed inset-0 z-40 bg-[#101022]/85 flex items-center justify-center p-4">
          <div className="arcade-panel max-w-md w-full p-6 text-center space-y-4">
            <h2 className="font-pixel text-2xl text-[#FFD166]">
              DISCARD ALL: PICK TOP CARD
            </h2>
            <p className="text-xs text-slate-200">
              You are dumping {pendingDiscardAll.matchingCards.length + 1}{' '}
              {pendingDiscardAll.card.color.toUpperCase()} cards! Pick which card lands on
              TOP (action cards will trigger their effect).
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 py-2">
              {pendingDiscardAll.matchingCards.map((c) => (
                <div key={c.id} className="flex flex-col items-center gap-1">
                  <UnoCardSprite
                    card={c}
                    playable
                    size="sm"
                    onClick={() => void handlePickDiscardAllTop(c.id)}
                  />
                  <span className="text-[10px] text-slate-200 font-semibold">
                    {getValueLabel(c.value)}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => void handlePickDiscardAllTop(undefined)}
                className="arcade-btn btn-energy px-4 py-2 text-xs font-pixel"
              >
                Keep Discard All On Top
              </button>
              <button
                type="button"
                onClick={() => setPendingDiscardAll(null)}
                className="arcade-btn btn-slate px-4 py-2 text-xs"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Surprise Event Overlay */}
      {activeOverlay && (
        <div
          data-testid="uno-surprise-overlay"
          className="fixed inset-0 z-50 bg-[#101022]/85 flex items-center justify-center p-4"
        >
          <div className="arcade-panel max-w-md w-full p-6 text-center space-y-4 shadow-[0_6px_0_#E0B34A,0_0_40px_rgba(255,209,102,0.35)]">
            <span className="inline-block px-3 py-1 rounded-md bg-[#F47785] border-2 border-[#09091A] text-[11px] font-pixel font-bold tracking-widest text-[#09091A]">
              UNEXPECTED MULTIVERSE EVENT
            </span>
            <div className="flex justify-center">
              {activeOverlay.prop === 'cheddar' ? (
                <CheddarSprite size={68} />
              ) : (
                <BalloonArchSprite size={88} />
              )}
            </div>
            <div className="space-y-1">
              <div className="text-xs uppercase tracking-widest text-[#43D9C0] font-bold">
                {activeOverlay.title}
              </div>
              <h2 className="font-pixel text-2xl sm:text-3xl text-[#FFD166]">
                {activeOverlay.headline}
              </h2>
              <p className="text-sm text-slate-100 pt-1">{activeOverlay.subtext}</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveOverlay(null)}
              className="arcade-btn btn-portal px-6 py-2 font-pixel text-base"
            >
              Back to Table
            </button>
          </div>
        </div>
      )}

      {/* Hand Complete Result Screen */}
      {uno.stage === 'completed' && !activeOverlay && (
        <div className="arcade-panel p-6 text-center space-y-4">
          <span className="inline-block px-3 py-1 rounded-md bg-[#43D9C0] text-[#09091A] border-2 border-[#09091A] text-xs uppercase tracking-widest font-bold">
            REALITY FRAGMENT 03 SECURED
          </span>
          <h2
            data-testid="uno-winner-heading"
            className="font-pixel text-2xl sm:text-3xl text-[#FFD166]"
          >
            {uno.winner
              ? `${publicState.players[uno.winner]?.displayName ?? uno.winner} WINS UNO: NO MERCY!`
              : 'MATCH COMPLETE'}
          </h2>
          <p className="text-sm text-slate-200">{uno.winReason}</p>
          <p className="text-xs text-[#F687B3] font-semibold">
            All 3 Reality Fragments recovered! Return to the Hub to unlock Universe 99.
          </p>
          <button
            type="button"
            data-testid="uno-continue-btn"
            disabled={myAck}
            onClick={() => {
              soundEngine.stopResultClips();
              soundEngine.playPortalUnlock();
              void onAckResult();
            }}
            className="arcade-btn btn-love px-8 py-3 font-pixel text-lg"
          >
            {myAck ? 'Waiting for Partner ✓' : 'Claim Fragment 03 & Return to Hub →'}
          </button>
        </div>
      )}
    </main>
  );
};
