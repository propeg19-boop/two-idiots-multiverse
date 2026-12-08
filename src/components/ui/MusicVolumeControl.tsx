import React, { useEffect, useState } from 'react';
import { musicManager } from '@/lib/audio/musicManager';

interface MusicVolumeControlProps {
  floating?: boolean;
}

export const MusicVolumeControl: React.FC<MusicVolumeControlProps> = ({ floating = false }) => {
  const [state, setState] = useState(() => musicManager.getState());
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    return musicManager.subscribe((next) => setState(next));
  }, []);

  const pct = state.muted ? 0 : Math.round(state.volume * 100);

  return (
    <div
      data-testid="music-volume-control"
      className={
        floating
          ? 'fixed top-3 right-3 z-40 flex items-center gap-2'
          : 'relative flex items-center gap-1.5'
      }
    >
      {/* Desktop: Always-visible compact upper-right speaker + horizontal slider + % */}
      <div className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 min-h-[38px] rounded-lg bg-[#1B1A38] border-2 border-[#09091A] shadow-[0_3px_0_#09091A]">
        <button
          type="button"
          data-testid="music-mute-btn"
          onClick={() => musicManager.toggleMute()}
          aria-pressed={state.muted}
          aria-label={state.muted ? 'Unmute background music' : 'Mute background music'}
          title={state.muted ? 'Unmute Music' : 'Mute Music'}
          className="text-slate-100 hover:text-[#FFD166] transition-colors flex items-center justify-center shrink-0"
        >
          <MusicSpeakerIcon muted={state.muted || state.volume === 0} size={15} />
        </button>

        <input
          type="range"
          data-testid="music-volume-slider"
          min={0}
          max={100}
          step={1}
          value={pct}
          onChange={(e) => musicManager.setVolume(Number(e.target.value) / 100)}
          aria-label="Background music volume"
          className="w-20 h-1.5 accent-[#43D9C0] cursor-pointer"
        />

        <span
          data-testid="music-volume-pct"
          className="text-[10px] font-pixel font-bold text-[#FFD166] w-8 text-right tabular-nums"
        >
          {pct}%
        </span>
      </div>

      {/* Mobile (<640px): Compact toggle button expanding into horizontal volume bar */}
      <div className="sm:hidden relative">
        <button
          type="button"
          data-testid="music-mobile-toggle"
          onClick={() => setMobileOpen((v) => !v)}
          aria-expanded={mobileOpen}
          aria-label={`Music volume ${pct}%`}
          className="arcade-btn btn-slate px-2 py-1.5 min-h-[38px] text-[10px] inline-flex items-center gap-1"
        >
          <MusicSpeakerIcon muted={state.muted || state.volume === 0} size={13} />
          <span className="font-pixel text-[#FFD166]">{pct}%</span>
        </button>

        {mobileOpen && (
          <div className="absolute right-0 top-11 z-50 p-2.5 rounded-lg bg-[#1B1A38] border-2 border-[#09091A] shadow-[0_4px_0_#09091A] flex items-center gap-2 min-w-[180px]">
            <button
              type="button"
              onClick={() => musicManager.toggleMute()}
              aria-label={state.muted ? 'Unmute music' : 'Mute music'}
              className="text-slate-100 hover:text-[#FFD166]"
            >
              <MusicSpeakerIcon muted={state.muted || state.volume === 0} size={15} />
            </button>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={pct}
              onChange={(e) => musicManager.setVolume(Number(e.target.value) / 100)}
              aria-label="Mobile background music volume"
              className="flex-1 h-2 accent-[#43D9C0]"
            />
            <span className="text-[10px] font-pixel text-[#FFD166] w-8 text-right">{pct}%</span>
          </div>
        )}
      </div>
    </div>
  );
};

const MusicSpeakerIcon: React.FC<{ muted: boolean; size?: number }> = ({ muted, size = 15 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 12 12"
    shapeRendering="crispEdges"
    className="pixel-render shrink-0"
    aria-hidden="true"
  >
    {/* Pixel eighth-note + speaker */}
    <rect x="2" y="4" width="2" height="4" fill="currentColor" />
    <rect x="4" y="3" width="2" height="6" fill="currentColor" />
    <rect x="6" y="2" width="1" height="8" fill="currentColor" />
    {muted ? (
      <>
        <rect x="8" y="4" width="1" height="1" fill="#F47785" />
        <rect x="10" y="4" width="1" height="1" fill="#F47785" />
        <rect x="9" y="5" width="1" height="2" fill="#F47785" />
        <rect x="8" y="7" width="1" height="1" fill="#F47785" />
        <rect x="10" y="7" width="1" height="1" fill="#F47785" />
      </>
    ) : (
      <>
        <rect x="8" y="4" width="1" height="4" fill="#FFD166" />
        <rect x="10" y="3" width="1" height="6" fill="#43D9C0" />
      </>
    )}
  </svg>
);
