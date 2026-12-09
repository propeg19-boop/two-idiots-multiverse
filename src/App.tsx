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
import { computeUnoIntensityScene, type MusicSceneId } from '@shared/soundtrack';
import { musicManager } from '@/lib/audio/musicManager';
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
    session,
    snapshot,
    connectionStatus,
    loading,
    error,
    clearError,
    createRoom,
    joinRoom,
    dispatchAction,
    leaveRoom,
  } = useRoomSession();

  const [reducedMotion, setReducedMotion] = useState(false);
  const [cutsceneFragment, setCutsceneFragment] = useState<number | null>(null);
  const [justCollectedFragment, setJustCollectedFragment] = useState<number | null>(null);
  const cutsceneDoneCbRef = useRef<(() => void) | null>(null);
  const prevRoomIdRef = useRef<string | null>(null);
  const prevFragmentsRef = useRef<number | null>(null);
  const unoSceneRef = useRef<MusicSceneId>('uno_open');
  const postWhiteoutSilenceRef = useRef(false);

  useEffect(() => {
    soundEngine.installGlobalClickSounds();
    soundEngine.preload();
    musicManager.installLifecycleHooks();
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

  // Single global continuous background music director
  useEffect(() => {
    if (cutsceneFragment !== null) {
      musicManager.transitionToScene('mug_awakening', { fadeInMs: 1100 });
      musicManager.preloadUpcoming(cutsceneFragment >= 3 ? ['universe_99'] : ['hub']);
      if (cutsceneFragment >= 3) {
        postWhiteoutSilenceRef.current = true;
      }
      return;
    }

    if (!pub) {
      unoSceneRef.current = 'uno_open';
      musicManager.transitionToScene('opening');
      musicManager.preloadUpcoming(['lobby']);
      return;
    }

    if (pub.phase !== 'uno') {
      unoSceneRef.current = 'uno_open';
    }

    // Pause / Intro story gentle audio ducking (Finale & UNO handle their own finer ducking)
    if (pub.pauseRequest.requestedBy || pub.phase === 'intro') {
      musicManager.setDucking(0.42, 500);
    } else if (pub.phase !== 'finale' && pub.phase !== 'uno') {
      musicManager.setDucking(1.0, 600);
    }

    switch (pub.phase) {
      case 'lobby':
      case 'intro': {
        musicManager.transitionToScene('lobby');
        musicManager.preloadUpcoming(['hub']);
        break;
      }
      case 'hub': {
        musicManager.transitionToScene('hub', { fadeInMs: 2000 });
        if (!pub.completedGames.includes('basketball')) {
          musicManager.preloadUpcoming(['basketball']);
        } else if (!pub.completedGames.includes('doodle')) {
          musicManager.preloadUpcoming(['doodle_play']);
        } else if (!pub.completedGames.includes('uno')) {
          musicManager.preloadUpcoming(['uno_open']);
        } else {
          musicManager.preloadUpcoming(['universe_99']);
        }
        break;
      }
      case 'basketball': {
        musicManager.transitionToScene('basketball', { fadeInMs: 1500 });
        musicManager.preloadUpcoming(['mug_awakening', 'doodle_play']);
        break;
      }
      case 'doodle': {
        const isReveal = pub.doodle?.roundStatus === 'reveal' || pub.doodle?.roundStatus === 'gallery';
        musicManager.transitionToScene(isReveal ? 'doodle_reveal' : 'doodle_play', {
          fadeInMs: isReveal ? 1400 : 1500,
        });
        musicManager.preloadUpcoming(isReveal ? ['mug_awakening'] : ['doodle_reveal']);
        break;
      }
      case 'doodle_bonus': {
        const isResult = pub.doodleBonus?.status === 'round_result';
        musicManager.transitionToScene(isResult ? 'doodle_reveal' : 'doodle_play', {
          fadeInMs: 1400,
        });
        break;
      }
      case 'uno': {
        if (pub.uno) {
          const maxHand = Math.max(pub.uno.handCounts.host, pub.uno.handCounts.guest);
          const minHand = Math.min(pub.uno.handCounts.host, pub.uno.handCounts.guest);
          const nextUnoScene = computeUnoIntensityScene(
            {
              turnCount: pub.uno.turnCount,
              pendingDrawCount: pub.uno.pendingDrawCount,
              maxHandCount: maxHand,
              minHandCount: minHand,
              unoThreatActive: pub.uno.unoVulnerableSeat !== null,
              completed: pub.uno.stage === 'completed',
            },
            unoSceneRef.current
          );
          const isInitial = musicManager.getState().currentScene?.startsWith('uno_') !== true;
          unoSceneRef.current = nextUnoScene;
          musicManager.transitionToScene(nextUnoScene, {
            fadeInMs: isInitial ? 1500 : 1900,
            respectUnoCooldown: !isInitial,
          });
          // Selectively preload next escalation stage or Coffee Mug climax near completion
          if (nextUnoScene === 'uno_open') musicManager.preloadUpcoming(['uno_mid']);
          else if (nextUnoScene === 'uno_mid') musicManager.preloadUpcoming(['uno_chaos']);
          else if (nextUnoScene === 'uno_chaos') musicManager.preloadUpcoming(['uno_final']);
          else musicManager.preloadUpcoming(['mug_awakening']);
        }
        break;
      }
      case 'finale': {
        const useWhiteoutPause = postWhiteoutSilenceRef.current;
        postWhiteoutSilenceRef.current = false;
        // Brief 1s post-whiteout silence then slow 4.2s emotional fade into Nap of a Star
        musicManager.transitionToScene('universe_99', {
          fadeInMs: 4200,
          delayMs: useWhiteoutPause ? 1000 : 0,
        });
        break;
      }
    }
  }, [cutsceneFragment, pub]);

  // Show map Coffee Mug Puzzle toast when returning from completed universes (video cutscene is reserved strictly for Universe 99 finale)
  useEffect(() => {
    if (!pub) {
      prevRoomIdRef.current = null;
      prevFragmentsRef.current = null;
      setCutsceneFragment(null);
      setJustCollectedFragment(null);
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
      setJustCollectedFragment(pub.fragments);
      soundEngine.playSpecialCard();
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
            onComplete={() => {
              setCutsceneFragment(null);
              const cb = cutsceneDoneCbRef.current;
              cutsceneDoneCbRef.current = null;
              cb?.();
            }}
          />
        )}

        {pub && (
          <ArcadeHUD
            publicState={pub}
            mySeat={mySeat}
            connectionStatus={connectionStatus}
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
                  justCollectedFragment={justCollectedFragment}
                  onDismissFragmentBanner={() => setJustCollectedFragment(null)}
                  onEnterGame={(gameId, replay) => {
                    setJustCollectedFragment(null);
                    void dispatchAction('ENTER_GAME', { gameId, replay: Boolean(replay) });
                  }}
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
                  onConfigureSetup={async (categoryChoice, durationSec) => {
                    await dispatchAction('DOODLE_CONFIGURE', { categoryChoice, durationSec });
                  }}
                  onStartRound={async () => {
                    await dispatchAction('DOODLE_START');
                  }}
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
                  onPlayFinalMugVideo={(onDone) => {
                    cutsceneDoneCbRef.current = onDone;
                    setCutsceneFragment(3);
                  }}
                  onReturnToHub={async () => {
                    await dispatchAction('RETURN_TO_HUB');
                  }}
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
