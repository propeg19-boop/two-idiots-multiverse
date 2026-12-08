import React, { useEffect, useRef, useState } from 'react';
import { musicManager } from '@/lib/audio/musicManager';
import { soundEngine } from '@/lib/audio/soundEngine';
import { MusicVolumeControl } from '@/components/ui/MusicVolumeControl';

interface FragmentCutsceneOverlayProps {
  fragmentNumber: number;
  onComplete: () => void;
}

/**
 * Unskippable full-screen Coffee Mug Awakening cutscene triggered whenever a fragment (1/3..3/3)
 * is collected. Synchronized with Sugar Rush Ride (build-up -> 4.8s laser pillar drop -> whiteout fade).
 */
export const FragmentCutsceneOverlay: React.FC<FragmentCutsceneOverlayProps> = ({
  fragmentNumber,
  onComplete,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const completedRef = useRef(false);
  const fadeStartedRef = useRef(false);
  const [fallbackMode, setFallbackMode] = useState(false);

  const finish = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    soundEngine.playPortalUnlock();
    onComplete();
  };

  useEffect(() => {
    soundEngine.stopResultClips();
    fadeStartedRef.current = false;

    const v = videoRef.current;
    if (v) {
      // Muted so embedded video audio never conflicts with Sugar Rush Ride
      v.muted = true;
      v.currentTime = 0;
      const playPromise = v.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          setFallbackMode(true);
        });
      }
    }

    const safetyTimer = window.setTimeout(() => {
      finish();
    }, 16_000);

    return () => window.clearTimeout(safetyTimer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fragmentNumber]);

  useEffect(() => {
    if (!fallbackMode) return;
    const whiteoutFadeTimer = window.setTimeout(() => {
      musicManager.fadeToSilence(1000);
    }, 1800);
    const timer = window.setTimeout(() => {
      finish();
    }, 2800);
    return () => {
      window.clearTimeout(whiteoutFadeTimer);
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fallbackMode]);

  const handleTimeUpdate = () => {
    const v = videoRef.current;
    if (!v || fadeStartedRef.current) return;
    const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 7.93;
    // Fade Sugar Rush Ride cleanly into silence during final 1.4s pure-white transition
    if (v.currentTime >= Math.max(4.8, dur - 1.45)) {
      fadeStartedRef.current = true;
      musicManager.fadeToSilence(1300);
    }
  };

  return (
    <div
      data-testid="fragment-cutscene-overlay"
      className="fixed inset-0 z-[100] bg-[#070714] flex flex-col items-center justify-center overflow-hidden select-none"
      role="dialog"
      aria-modal="true"
      aria-label={`Reality Fragment ${fragmentNumber} Coffee Mug Cutscene`}
    >
      <MusicVolumeControl floating />

      {/* Top Cinematic Header */}
      <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-full bg-[#101022]/90 border-2 border-[#FFD166] shadow-[0_4px_0_#09091A] text-center max-w-[85vw]">
        <span className="font-pixel text-xs sm:text-sm tracking-widest text-[#FFD166]">
          ☕ REALITY FRAGMENT 0{fragmentNumber} / 03 COLLECTED • COFFEE MUG AWAKENING
        </span>
      </div>

      {!fallbackMode ? (
        <video
          ref={videoRef}
          src="/cutscenes/coffee-mug-cutscene.mp4"
          autoPlay
          muted
          playsInline
          disablePictureInPicture
          controls={false}
          controlsList="nodownload noplaybackrate nofullscreen"
          onTimeUpdate={handleTimeUpdate}
          onEnded={finish}
          onError={() => setFallbackMode(true)}
          className="w-full h-full object-contain bg-[#070714]"
        />
      ) : (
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
    </div>
  );
};
