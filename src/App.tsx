/* DESIGN BRIEF: based on PRD, Spec & game-ui skill
  Game: Two Idiots Across the Multiverse — private 2-player birthday arcade adventure (Basketball, Doodleverse, UNO No Mercy, Universe 99 Finale)
  Technology: React 19 + TypeScript + Vite + Tailwind CSS v4 + Motion + HTML Canvas + Supabase
  Platform: Web   Preferred size: Both mobile (390x844) and desktop (1280x800)
  Style Profile: Mystic Night + Neon Arcade (Pixel-Arcade Hybrid) with Storybook Paper evidence/letter surfaces
  Colors: Void #101022, Panel #29284F, Portal #9067F5, Energy #43D9C0, Gold #FFD166, Love #F687B3, Danger #F47785 (with game-ui -d/-l pairs)
  Sound: Synthesized Web Audio chiptune SFX + toggleable ambient music (silenced during Finale dialogue)
  Characters: Custom 16x16 pixel avatars (detective-leo, detective-her, cheddar-fan, cosmic-nerd) + Cheddar with dynamic moods
  Language: English (Brooklyn Nine-Nine + playful Harry Potter references)
*/
import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useRoomSession } from '@/lib/multiplayer/useRoomSession';
import { Starfield } from '@/components/pixel/Starfield';
import { soundEngine } from '@/lib/audio/soundEngine';
import { ArcadeHUD } from '@/components/ui/ArcadeHUD';
import { FragmentCutsceneOverlay } from '@/components/ui/FragmentCutsceneOverlay';
import { OpeningScreen } from '@/components/screens/OpeningScreen';
import { LobbyScreen } from '@/components/screens/LobbyScreen';
import { IntroStoryScreen } from '@/components/screens/IntroStoryScreen';
import { MultiverseHub } from '@/components/screens/MultiverseHub';
import { JimmyJabBasketball } from '@/games/basketball/JimmyJabBasketball';
import { DoodleverseGame } from '@/games/doodle/DoodleverseGame';
import { DoodleDrawGuessGame } from '@/games/doodle/DoodleDrawGuessGame';
import { UnoNoMercyGame } from '@/games/uno/UnoNoMercyGame';
import { Universe99Finale } from '@/games/finale/Universe99Finale';

export const App: React.FC = () => {
  const {
    mode,
    testMode,
    session,
    snapshot,
    connectionStatus,
    loading,
    error,
    clearError,
    createRoom,
    joinRoom,
    startTestMode,
    switchTestSeat,
    testJumpPhase,
    dispatchAction,
    leaveRoom,
  } = useRoomSession();

  const [reducedMotion, setReducedMotion] = useState(false);
  const [cutsceneFragment, setCutsceneFragment] = useState<number | null>(null);
  const prevRoomIdRef = useRef<string | null>(null);
  const prevFragmentsRef = useRef<number | null>(null);

  useEffect(() => {
    soundEngine.installGlobalClickSounds();
    soundEngine.preload();
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      document.documentElement.classList.add('reduce-motion');
    } else {
      document.documentElement.classList.remove('reduce-motion');
    }
  }, [reducedMotion]);

  const pub = snapshot?.publicState ?? null;
  const priv = snapshot?.playerState ?? null;
  const mySeat = session?.seat ?? priv?.seat ?? 'host';

  // Trigger unskippable full-screen Coffee Mug cutscene whenever fragments increase cleanly
  useEffect(() => {
    if (!pub) {
      prevRoomIdRef.current = null;
      prevFragmentsRef.current = null;
      setCutsceneFragment(null);
      return;
    }

    if (prevRoomIdRef.current !== pub.roomId) {
      prevRoomIdRef.current = pub.roomId;
      prevFragmentsRef.current = pub.fragments;
      return;
    }

    const prev = prevFragmentsRef.current ?? pub.fragments;
    if (
      pub.phase === 'hub' &&
      pub.fragments > prev &&
      pub.fragments >= 1 &&
      pub.fragments <= 3
    ) {
      const storageKey = `multiverse_cutscene_${pub.roomId}_f${pub.fragments}`;
      const alreadySeen = window.sessionStorage.getItem(storageKey) === '1';
      if (!alreadySeen) {
        window.sessionStorage.setItem(storageKey, '1');
        setCutsceneFragment(pub.fragments);
      }
    }
    prevFragmentsRef.current = pub.fragments;
  }, [pub]);

  const accentByPhase: Record<string, string> = {
    lobby: '#9067F5',
    intro: '#43D9C0',
    hub: '#9067F5',
    basketball: '#FFD166',
    doodle: '#43D9C0',
    doodle_bonus: '#43D9C0',
    uno: '#F47785',
    finale: '#F687B3',
  };

  const phase = pub?.phase ?? 'opening';
  const accent = accentByPhase[phase] ?? '#9067F5';

  return (
    <MotionConfig reducedMotion={reducedMotion ? 'always' : 'user'}>
      <div className="min-h-screen relative text-slate-100">
        <Starfield calm={phase === 'finale'} accentColor={accent} />

        {cutsceneFragment !== null && (
          <FragmentCutsceneOverlay
            fragmentNumber={cutsceneFragment}
            onComplete={() => setCutsceneFragment(null)}
          />
        )}

        {pub && (
          <ArcadeHUD
            publicState={pub}
            mySeat={mySeat}
            connectionStatus={connectionStatus}
            testMode={testMode}
            onSwitchTestSeat={switchTestSeat}
            onTestJump={testJumpPhase}
            reducedMotion={reducedMotion}
            onToggleReducedMotion={() => setReducedMotion((v) => !v)}
            onPauseToggle={() => void dispatchAction('PAUSE_TOGGLE')}
            onRequestSkip={() => void dispatchAction('REQUEST_SKIP_STAGE')}
            onAckSkip={(approve) => void dispatchAction('ACK_SKIP_STAGE', { approve })}
            onLeaveRoom={leaveRoom}
          />
        )}

        <AnimatePresence mode="wait">
          {!pub || !priv ? (
            <motion.div
              key="opening"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
            >
              <OpeningScreen
                loading={loading}
                error={error}
                transportMode={mode}
                onCreateUniverse={createRoom}
                onJoinUniverse={joinRoom}
                onStartTestMode={startTestMode}
                onClearError={clearError}
              />
            </motion.div>
          ) : (
            <motion.div
              key={pub.phase}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.28 }}
            >
              {pub.phase === 'lobby' && (
                <LobbyScreen
                  publicState={pub}
                  mySeat={mySeat}
                  onToggleReady={(ready) => void dispatchAction('SET_READY', { ready })}
                />
              )}

              {pub.phase === 'intro' && (
                <IntroStoryScreen
                  publicState={pub}
                  mySeat={mySeat}
                  onAckIntro={() => void dispatchAction('ACK_INTRO')}
                />
              )}

              {pub.phase === 'hub' && (
                <MultiverseHub
                  publicState={pub}
                  onEnterGame={(gameId) => void dispatchAction('ENTER_GAME', { gameId })}
                  onEnterDoodleBonus={() => void dispatchAction('DOODLE_BONUS_ENTER')}
                />
              )}

              {pub.phase === 'basketball' && pub.basketball && (
                <JimmyJabBasketball
                  publicState={pub}
                  mySeat={mySeat}
                  onShoot={async (angleRad, power) => {
                    await dispatchAction('BASKETBALL_SHOOT', { angleRad, power });
                  }}
                  onAckResult={async () => {
                    await dispatchAction('BASKETBALL_ACK_RESULT');
                  }}
                />
              )}

              {pub.phase === 'doodle' && pub.doodle && (
                <DoodleverseGame
                  publicState={pub}
                  mySeat={mySeat}
                  onSubmitDrawing={async (imageDataUrl) => {
                    await dispatchAction('DOODLE_SUBMIT', { imageDataUrl });
                  }}
                  onAdvanceDeadline={async () => {
                    await dispatchAction('DOODLE_ADVANCE_DEADLINE');
                  }}
                  onAckReveal={async () => {
                    await dispatchAction('DOODLE_ACK_REVEAL');
                  }}
                  onAckResult={async () => {
                    await dispatchAction('DOODLE_ACK_RESULT');
                  }}
                />
              )}

              {pub.phase === 'doodle_bonus' && pub.doodleBonus && (
                <DoodleDrawGuessGame
                  publicState={pub}
                  playerState={priv}
                  mySeat={mySeat}
                  onVoteCategory={async (categoryId) => {
                    await dispatchAction('DOODLE_BONUS_VOTE_CATEGORY', { categoryId });
                  }}
                  onSendStroke={async (stroke) => {
                    await dispatchAction('DOODLE_BONUS_STROKE', { stroke });
                  }}
                  onUndoStroke={async () => {
                    await dispatchAction('DOODLE_BONUS_UNDO');
                  }}
                  onClearCanvas={async () => {
                    await dispatchAction('DOODLE_BONUS_CLEAR');
                  }}
                  onSubmitGuess={async (text) => {
                    await dispatchAction('DOODLE_BONUS_GUESS', { text });
                  }}
                  onTimeout={async () => {
                    await dispatchAction('DOODLE_BONUS_TIMEOUT');
                  }}
                  onNextRound={async () => {
                    await dispatchAction('DOODLE_BONUS_NEXT_ROUND');
                  }}
                  onExit={async () => {
                    await dispatchAction('DOODLE_BONUS_EXIT');
                  }}
                />
              )}

              {pub.phase === 'uno' && pub.uno && (
                <UnoNoMercyGame
                  publicState={pub}
                  playerState={priv}
                  mySeat={mySeat}
                  onPlayCard={async (cardId, chosenColor, discardAllTopCardId) => {
                    await dispatchAction('UNO_PLAY_CARD', {
                      cardId,
                      chosenColor,
                      discardAllTopCardId,
                    });
                  }}
                  onDrawCard={async () => {
                    await dispatchAction('UNO_DRAW_CARD');
                  }}
                  onChooseColor={async (color) => {
                    await dispatchAction('UNO_CHOOSE_COLOR', { color });
                  }}
                  onRouletteColor={async (color) => {
                    await dispatchAction('UNO_ROULETTE_COLOR', { color });
                  }}
                  onCallUno={async () => {
                    await dispatchAction('UNO_CALL_UNO');
                  }}
                  onCatchUno={async () => {
                    await dispatchAction('UNO_CATCH_UNO');
                  }}
                  onAckResult={async () => {
                    await dispatchAction('UNO_ACK_RESULT');
                  }}
                />
              )}

              {pub.phase === 'finale' && pub.finale && (
                <Universe99Finale
                  publicState={pub}
                  mySeat={mySeat}
                  error={error}
                  onAdvanceBeat={async () => {
                    await dispatchAction('FINALE_ADVANCE_BEAT');
                  }}
                  onUnlockLetter={async (code) => {
                    await dispatchAction('FINALE_UNLOCK_LETTER', { code });
                  }}
                  onHostBypassLetter={async () => {
                    await dispatchAction('FINALE_HOST_BYPASS_LETTER');
                  }}
                  onToggleSong={async (playing) => {
                    await dispatchAction('FINALE_TOGGLE_SONG', { playing });
                  }}
                  onCompleteCredits={async () => {
                    await dispatchAction('FINALE_COMPLETE_CREDITS');
                  }}
                />
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
};
export default App;
