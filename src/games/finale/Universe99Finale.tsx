import React, { useEffect, useRef, useState } from 'react';
import type { PublicRoomState, Seat } from '@shared/types';
import { PERSONALIZATION } from '@/config/personalization';
import { musicManager } from '@/lib/audio/musicManager';
import { soundEngine } from '@/lib/audio/soundEngine';
import { CoffeeMugPuzzleSprite } from '@/components/pixel/MapSprites';
import { PixelAvatar } from '@/components/pixel/PixelAvatars';

interface Universe99FinaleProps {
  publicState: PublicRoomState;
  mySeat: Seat;
  error: string | null;
  onPlayFinalMugVideo: (onDone: () => void) => void;
  onReturnToHub: () => Promise<void>;
  onAdvanceBeat: () => Promise<void>;
  onUnlockLetter: (code: string) => Promise<void>;
  onHostBypassLetter: () => Promise<void>;
  onCompleteCredits: () => Promise<void>;
}

export const Universe99Finale: React.FC<Universe99FinaleProps> = ({
  publicState,
  mySeat,
  error,
  onPlayFinalMugVideo,
  onReturnToHub,
  onAdvanceBeat,
  onUnlockLetter,
  onHostBypassLetter,
  onCompleteCredits,
}) => {
  const finale = publicState.finale!;
  const [finalPieceCollected, setFinalPieceCollected] = useState<boolean>(finale.letterUnlocked);
  const [codeInput, setCodeInput] = useState('');
  const [personalVideoPlaying, setPersonalVideoPlaying] = useState(false);
  const [selectedVideoIdx, setSelectedVideoIdx] = useState(0);
  const [videoMissing, setVideoMissing] = useState(false);
  const unlockedCelebrateRef = useRef(finale.letterUnlocked);

  const editVideos: string[] = React.useMemo(() => {
    try {
      const raw = import.meta.env.VITE_PERSONAL_VIDEOS_JSON;
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.filter((x): x is string => typeof x === 'string' && x.length > 0);
        }
      }
    } catch {
      // ignore parse fallback
    }
    const single =
      PERSONALIZATION.finale.videoUrl ||
      PERSONALIZATION.finale.weirdEditVideoUrl ||
      PERSONALIZATION.finale.cuteEditVideoUrl;
    return single ? [single] : [];
  }, []);

  useEffect(() => {
    if (finale.letterUnlocked && !unlockedCelebrateRef.current) {
      unlockedCelebrateRef.current = true;
      soundEngine.playVictory();
    }
  }, [finale.letterUnlocked]);

  const beats = PERSONALIZATION.finale.dialogueBeats;
  const isAtFinalBeat = finale.beatIndex >= beats.length - 1;
  const host = publicState.players.host;
  const guest = publicState.players.guest;

  // Duck Nap of a Star temporarily whenever her birthday video plays or dialogue is active
  useEffect(() => {
    if (personalVideoPlaying) {
      musicManager.setDucking(0.08, 450);
    } else if (!isAtFinalBeat) {
      musicManager.setDucking(0.65, 600);
    } else {
      musicManager.setDucking(1.0, 900);
    }
    return () => {
      musicManager.setDucking(1.0, 700);
    };
  }, [isAtFinalBeat, personalVideoPlaying]);

  const handleLetterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    await onUnlockLetter(codeInput.trim());
  };

  return (
    <main className="relative z-10 max-w-4xl mx-auto px-4 pb-16 pt-4 space-y-8">
      {/* Mystic Night Quiet Pixel Rooftop Scene */}
      <section className="arcade-panel overflow-hidden bg-[#14132C]">
        <div className="relative h-64 sm:h-72 w-full bg-gradient-to-b from-[#0E0E21] via-[#1B193B] to-[#27224C] overflow-hidden flex flex-col justify-end">
          {/* Pixel Moon */}
          <div
            aria-hidden="true"
            className="absolute top-8 right-10 sm:right-16 w-14 h-14 rounded-full bg-[#FFE8A3] border-2 border-[#09091A] shadow-[0_0_24px_rgba(255,232,163,0.45)]"
          />

          {/* Subtle Title in Sky */}
          <div className="absolute top-6 left-1/2 -translate-x-1/2 text-center w-full px-4">
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#F687B3] font-bold">
              UNIVERSE 99
            </span>
            <h1 className="font-pixel text-3xl sm:text-4xl text-white mt-1 drop-shadow-[0_3px_0_#09091A]">
              HOME
            </h1>
            <p className="text-xs text-slate-200">Every universe. Still you.</p>
          </div>

          {/* Distant Brooklyn Rooftop Silhouettes */}
          <div aria-hidden="true" className="relative w-full h-24 flex items-end justify-between px-2 opacity-65">
            <div className="w-16 h-14 bg-[#101022]" />
            <div className="w-24 h-20 bg-[#101022]" />
            <div className="w-20 h-12 bg-[#101022]" />
            <div className="w-28 h-24 bg-[#101022]" />
            <div className="w-16 h-16 bg-[#101022]" />
          </div>

          {/* Foreground Rooftop Ledge & Bench with Both Avatars */}
          <div className="relative z-10 w-full bg-[#101022] border-t-4 border-[#3D3566] py-4 flex flex-col items-center">
            <div className="flex items-end justify-center gap-3 -mt-14 mb-1">
              {host && <PixelAvatar avatarId={host.avatarId} mood="happy" size={60} />}
              {guest && <PixelAvatar avatarId={guest.avatarId} mood="happy" size={60} />}
            </div>
            <div className="w-40 h-3.5 bg-[#7C4D3A] border-2 border-[#09091A] rounded-sm shadow-[0_2px_0_#4A2C20]" />
          </div>
        </div>

        {/* Story Beats */}
        <div className="p-6 sm:p-8 text-center space-y-5">
          <div className="min-h-[4.5rem] flex items-center justify-center">
            <p
              data-testid="finale-dialogue-text"
              className={`text-lg sm:text-xl leading-relaxed max-w-2xl ${
                isAtFinalBeat ? 'text-[#F687B3] font-semibold' : 'text-slate-100'
              }`}
            >
              &ldquo;{beats[finale.beatIndex]}&rdquo;
            </p>
          </div>

          {!isAtFinalBeat && (
            <button
              type="button"
              data-testid="finale-next-beat-btn"
              onClick={() => void onAdvanceBeat()}
              className="arcade-btn btn-portal px-6 py-2.5 font-pixel text-base"
            >
              Continue ({finale.beatIndex + 1}/{beats.length}) →
            </button>
          )}
        </div>
      </section>

      {/* Last Piece of the Puzzle Button -> triggers Magic Cup Video before Letter Code Popup */}
      {isAtFinalBeat && !finalPieceCollected && !finale.letterUnlocked && (
        <section
          data-testid="finale-last-piece-card"
          className="arcade-panel p-6 sm:p-8 max-w-xl mx-auto text-center space-y-5 border-2 border-[#FFD166] shadow-[0_6px_0_#E0B34A,0_0_32px_rgba(255,209,102,0.28)]"
        >
          <div className="flex justify-center">
            <CoffeeMugPuzzleSprite fragments={3} reparoActive size={84} />
          </div>
          <div className="space-y-2">
            <span className="inline-block px-3 py-0.5 rounded bg-[#F687B3] border-2 border-[#09091A] text-[10px] font-pixel font-bold tracking-widest text-[#09091A]">
              THE FINAL COFFEE MUG PIECE
            </span>
            <h2 className="font-pixel text-2xl sm:text-3xl text-[#FFD166] leading-snug">
              Because the final piece of my puzzle called life... it&apos;s always you.
            </h2>
          </div>
          <button
            type="button"
            data-testid="finale-collect-last-piece-btn"
            onClick={() => {
              soundEngine.playPortalUnlock();
              onPlayFinalMugVideo(() => setFinalPieceCollected(true));
            }}
            className="arcade-btn btn-gold px-7 py-3.5 min-h-[50px] font-pixel text-lg w-full sm:w-auto"
          >
            Click to collect last piece ☕✨
          </button>
        </section>
      )}

      {/* Storybook Paper Physical Letter Secret Gate */}
      {isAtFinalBeat && finalPieceCollected && !finale.letterUnlocked && (
        <section className="arcade-panel-paper p-6 sm:p-8 max-w-xl mx-auto space-y-5">
          <div className="text-center space-y-2 border-b-2 border-dashed border-[#4A3525]/30 pb-4">
            <span className="inline-block px-3 py-0.5 rounded bg-[#D64550] border-2 border-[#4A3525] text-[11px] uppercase tracking-[0.2em] text-white font-bold">
              WAX SEALED CROSSOVER
            </span>
            <h2 className="font-pixel text-2xl text-[#4A3525] pt-1">
              {PERSONALIZATION.finale.letterPromptTitle}
            </h2>
            <p className="text-sm text-[#5C4033]">
              {PERSONALIZATION.finale.letterPromptBody}
            </p>
          </div>

          <form onSubmit={handleLetterSubmit} className="space-y-3">
            <input
              type="text"
              data-testid="finale-letter-input"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="Enter secret code from letter..."
              className="w-full px-4 py-3 rounded-lg bg-[#FFFDF7] border-2 border-[#4A3525] text-center font-pixel text-xl tracking-widest text-[#4A3525] uppercase"
            />
            {error && (
              <p
                role="alert"
                className="text-xs font-bold text-[#9E2A34] bg-[#FCD5D9] border border-[#9E2A34] rounded px-3 py-2 text-center"
              >
                {error}
              </p>
            )}
            <button
              type="submit"
              data-testid="finale-unlock-btn"
              className="arcade-btn btn-gold w-full font-pixel text-lg"
            >
              Break Wax Seal & Unlock
            </button>
          </form>

          {mySeat === 'host' && (
            <div className="pt-3 border-t border-[#4A3525]/25 text-center">
              <button
                type="button"
                data-testid="finale-host-bypass-btn"
                onClick={() => void onHostBypassLetter()}
                className="text-xs font-semibold text-[#5C4033] hover:text-[#09091A] underline underline-offset-4"
              >
                Host Recovery: Letter unavailable? Unlock Digital Keepsakes
              </button>
            </div>
          )}
        </section>
      )}

      {/* Unlocked Birthday Letter (if HELP backup code used), Video Edits, Message & Credits */}
      {isAtFinalBeat && finale.letterUnlocked && (
        <div className="space-y-6">
          {finale.letterBackupOpened && (
            <section
              data-testid="finale-backup-letter"
              className="arcade-panel-paper p-5 sm:p-8 space-y-4 text-[#4A3525] shadow-[0_6px_0_#4A3525]"
            >
              <div className="border-b-2 border-dashed border-[#4A3525]/35 pb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="px-2.5 py-0.5 rounded bg-[#D64550] border-2 border-[#4A3525] text-[10px] font-pixel font-bold uppercase tracking-widest text-white">
                  BACKUP HANDWRITTEN LETTER • UNSEALED
                </span>
                <span className="text-xs font-pixel font-bold text-[#5C4033]">FROM LEO</span>
              </div>
              <div className="whitespace-pre-line text-sm sm:text-base font-medium leading-relaxed text-[#3A271A]">
                {PERSONALIZATION.finale.backupLetterText}
              </div>
            </section>
          )}

          {/* Dedicated Birthday Edit Screening Room (supports 1 or 2+ uploaded edits seamlessly) */}
          <section data-testid="finale-video-section" className="arcade-panel p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-xs uppercase tracking-widest text-[#F687B3] font-bold">
                  CLASSIFIED SCREENING ROOM
                </span>
                <h2 className="font-pixel text-2xl text-[#FFD166]">
                  {editVideos.length > 1 ? 'HER BIRTHDAY EDITS' : 'HER BIRTHDAY EDIT'}
                </h2>
              </div>

              {editVideos.length > 1 && (
                <div className="flex flex-wrap items-center gap-2">
                  {editVideos.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      data-testid={`finale-video-tab-${idx}`}
                      onClick={() => {
                        soundEngine.playClick();
                        setVideoMissing(false);
                        setPersonalVideoPlaying(false);
                        setSelectedVideoIdx(idx);
                      }}
                      className={`arcade-btn px-4 py-2 min-h-[40px] text-xs font-pixel ${
                        selectedVideoIdx === idx ? 'btn-gold' : 'btn-slate'
                      }`}
                    >
                      Edit #{idx + 1}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {(() => {
              const editUrl = editVideos[selectedVideoIdx] ?? editVideos[0] ?? '';

              if (editUrl && !videoMissing) {
                return (
                  <video
                    key={editUrl}
                    src={editUrl}
                    controls
                    playsInline
                    preload="metadata"
                    onPlay={() => setPersonalVideoPlaying(true)}
                    onPause={() => setPersonalVideoPlaying(false)}
                    onEnded={() => setPersonalVideoPlaying(false)}
                    onError={() => {
                      setPersonalVideoPlaying(false);
                      setVideoMissing(true);
                    }}
                    className="mx-auto block w-auto max-w-full max-h-[520px] rounded-lg border-2 border-[#09091A] bg-black"
                  />
                );
              }

              return (
                <div className="arcade-panel-dark p-6 text-center space-y-2">
                  <div className="font-pixel text-base text-[#FFD166]">READY FOR HER VIDEO EDIT</div>
                  <p className="text-xs text-slate-300 max-w-md mx-auto">
                    Import your video file into{' '}
                    <code className="text-[#43D9C0]">public/personal/birthday-edit.mp4</code>{' '}
                    (it will automatically appear right here).
                  </p>
                </div>
              );
            })()}
          </section>

          {/* Sincere Final Birthday Message */}
          <section
            data-testid="finale-birthday-message"
            className="arcade-panel p-6 sm:p-8 text-center space-y-4"
          >
            <h2 className="font-pixel text-2xl sm:text-3xl text-[#F687B3]">
              HAPPY BIRTHDAY
            </h2>
            <p className="text-base sm:text-lg text-slate-100 leading-relaxed max-w-2xl mx-auto">
              {PERSONALIZATION.finale.finalBirthdayMessage}
            </p>
          </section>

          {/* Optional Memories */}
          {PERSONALIZATION.finale.memories.length > 0 && (
            <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {PERSONALIZATION.finale.memories.map((mem) => (
                <div key={mem.id} className="arcade-panel-paper p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs text-[#4A3525]">
                    <span className="font-pixel font-bold">{mem.title}</span>
                    <span className="font-semibold">{mem.dateLabel}</span>
                  </div>
                  {mem.imageUrl ? (
                    <img
                      src={mem.imageUrl}
                      alt={mem.title}
                      className="w-full h-48 object-cover rounded border-2 border-[#4A3525]"
                    />
                  ) : (
                    <div className="w-full h-36 rounded border-2 border-dashed border-[#4A3525]/45 bg-[#E6D9BE]/40 flex items-center justify-center text-xs text-[#5C4033] px-4 text-center">
                      Replaceable photo slot ({mem.id})
                    </div>
                  )}
                  <p className="text-xs text-[#4A3525]">{mem.caption}</p>
                </div>
              ))}
            </section>
          )}

          {/* Sitcom Credits */}
          <section className="arcade-panel p-6 sm:p-8 space-y-4 text-center">
            <h3 className="font-pixel text-xl text-[#FFD166] tracking-widest">
              NINE-NINE MULTIVERSE CREDITS
            </h3>
            <div className="max-w-md mx-auto space-y-2 text-sm">
              {PERSONALIZATION.finale.credits.map((c, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-4 border-b border-slate-700/60 pb-1.5"
                >
                  <span className="text-slate-300 text-left">{c.role}</span>
                  <span className="font-pixel text-white text-right">{c.name}</span>
                </div>
              ))}
            </div>
            {!finale.creditsCompleted && (
              <button
                type="button"
                onClick={() => void onCompleteCredits()}
                className="arcade-btn btn-portal px-6 py-2 font-pixel text-base mt-2"
              >
                Seal Memory Archive ✓
              </button>
            )}
            {finale.creditsCompleted && (
              <p className="text-xs text-[#43D9C0] font-pixel pt-2">
                CASE CLOSED • HAPPY BIRTHDAY!
              </p>
            )}
            <div className="pt-3 border-t border-slate-700/60">
              <button
                type="button"
                data-testid="finale-replay-hub-btn"
                onClick={() => {
                  soundEngine.playPortalUnlock();
                  void onReturnToHub();
                }}
                className="arcade-btn btn-energy px-6 py-2.5 min-h-[44px] font-pixel text-base"
              >
                Return to Living Map &amp; Replay Any Level ↻
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
};
