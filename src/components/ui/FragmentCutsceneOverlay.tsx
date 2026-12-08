import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '@/lib/audio/soundEngine';

interface FragmentCutsceneOverlayProps {
  fragmentNumber: number;
  onComplete: () => void;
}

/**
 * Unskippable full-screen Coffee Mug Reality Fragment cutscene triggered
 * every time players recover a new fragment (1/3, 2/3, 3/3).
 */
export const FragmentCutsceneOverlay: React.FC<FragmentCutsceneOverlayProps> = ({
  fragmentNumber,
  onComplete,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const completedRef = useRef(false);
  const [muted, setMuted] = useState(false);
  const [fallbackMode, setFallbackMode] = useState(false);

  const finish = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    soundEngine.playPortalUnlock();
    onComplete();
  };

  useEffect(() => {
    soundEngine.stopAmbient();
    soundEngine.stopResultClips();

    const v = videoRef.current;
    if (v) {
      v.currentTime = 0;
      const playPromise = v.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // If browser blocks unmuted autoplay, auto-mute and start immediately (cutscene cannot freeze)
          v.muted = true;
          setMuted(true);
          v.play().catch(() => {
            setFallbackMode(true);
          });
        });
      }
    }

    // Safety cap in case browser stalls video ended event
    const safetyTimer = window.setTimeout(() => {
      finish();
    }, 22_000);

    return () => window.clearTimeout(safetyTimer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fragmentNumber]);

  useEffect(() => {
    if (!fallbackMode) return;
    const timer = window.setTimeout(() => {
      finish();
    }, 2800);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fallbackMode]);

  const toggleSound = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  };

  return (
    <div
      data-testid="fragment-cutscene-overlay"
      className="fixed inset-0 z-[100] bg-[#070714] flex flex-col items-center justify-center overflow-hidden select-none"
      role="dialog"
      aria-modal="true"
      aria-label={`Reality Fragment ${fragmentNumber} Coffee Mug Cutscene`}
    >
      {/* Top Cinematic Header */}
      <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-full bg-[#101022]/90 border-2 border-[#FFD166] shadow-[0_4px_0_#09091A] text-center">
        <span className="font-pixel text-xs sm:text-sm tracking-widest text-[#FFD166]">
          ☕ REALITY FRAGMENT 0{fragmentNumber} / 03 COLLECTED • UNLOCKING CUTSCENE
        </span>
      </div>

      {!fallbackMode ? (
        <video
          ref={videoRef}
          src="/cutscenes/coffee-mug-cutscene.mp4"
          autoPlay
          playsInline
          disablePictureInPicture
          controls={false}
          controlsList="nodownload noplaybackrate nofullscreen"
          onEnded={finish}
          onError={() => setFallbackMode(true)}
          className="w-full h-full object-contain bg-[#070714]"
        />
      ) : (
        /* Graceful fallback (e.g. headless browsers lacking MP4 codecs) */
        <div className="relative flex flex-col items-center justify-center p-6 text-center space-y-5 animate-pulse">
          <img
            src="/cutscenes/coffee-mug-fragment.jpg"
            alt="Reality Fragment Coffee Mug Assembling"
            className="max-w-md w-[88vw] rounded-2xl border-4 border-[#FFD166] shadow-[0_0_50px_rgba(144,103,245,0.6)]"
          />
          <div className="font-pixel text-xl sm:text-2xl text-[#FFD166]">
            {fragmentNumber === 3
              ? 'COFFEE MUG COMPLETE — UNIVERSE 99 UNSEALED!'
              : `COFFEE MUG SHARD 0${fragmentNumber} RECOVERED!`}
          </div>
        </div>
      )}

      {/* Optional Unmute button if browser muted autoplay — NO Skip button */}
      {muted && !fallbackMode && (
        <button
          type="button"
          onClick={toggleSound}
          className="arcade-btn btn-gold absolute bottom-6 right-6 z-30 px-4 py-2 text-xs font-pixel"
        >
          🔊 Unmute Cutscene Audio
        </button>
      )}
    </div>
  );
};
