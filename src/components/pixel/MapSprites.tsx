import React from 'react';
import type { MapProgressionState } from '@shared/mapObjects';

export const CheddarEvolvedSprite: React.FC<{
  state: MapProgressionState;
  impostor?: boolean;
  dancing?: boolean;
  size?: number;
}> = ({ state, impostor = false, dancing = false, size = 46 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 18 18"
    shapeRendering="crispEdges"
    className={`pixel-render transition-transform ${dancing ? 'animate-bounce' : ''}`}
    role="img"
    aria-label={impostor ? 'Impostor Corgi' : 'Cheddar the Corgi'}
  >
    {/* Crown in State 3 */}
    {state >= 3 && !impostor && (
      <>
        <rect x="6" y="0" width="6" height="2" fill="#FFD166" />
        <rect x="6" y="0" width="1" height="1" fill="#F47785" />
        <rect x="9" y="0" width="1" height="1" fill="#43D9C0" />
      </>
    )}
    {/* Ears */}
    <rect x="4" y="2" width="2" height="3" fill={impostor ? '#94A3B8' : '#D9822B'} />
    <rect x="12" y="2" width="2" height="3" fill={impostor ? '#94A3B8' : '#D9822B'} />
    <rect x="5" y="3" width="1" height="2" fill={impostor ? '#CBD5E1' : '#FDE68A'} />
    <rect x="12" y="3" width="1" height="2" fill={impostor ? '#CBD5E1' : '#FDE68A'} />
    {/* Head */}
    <rect x="4" y="5" width="10" height="5" fill={impostor ? '#64748B' : '#E89A3C'} />
    <rect x="7" y="7" width="4" height="3" fill="#FFF7ED" />
    {/* Eyes & Nose */}
    <rect x="6" y="6" width="1" height="1" fill="#09091A" />
    <rect x="11" y="6" width="1" height="1" fill="#09091A" />
    <rect x="8" y="8" width="2" height="1" fill="#09091A" />
    {/* Collar */}
    <rect x="5" y="10" width="8" height="1" fill={impostor ? '#F47785' : '#43D9C0'} />
    <rect x="8" y="10" width="2" height="1" fill="#FFD166" />
    {/* Body */}
    <rect x="5" y="11" width="8" height="3" fill="#FFF7ED" />
    <rect x="4" y="11" width="2" height="2" fill={impostor ? '#64748B' : '#E89A3C'} />
    <rect x="12" y="11" width="2" height="2" fill={impostor ? '#64748B' : '#E89A3C'} />
    <rect x="5" y="14" width="2" height="1" fill="#FDBA74" />
    <rect x="11" y="14" width="2" height="1" fill="#FDBA74" />
    {/* Held prop by progression state */}
    {state === 1 && !impostor && (
      <>
        <rect x="13" y="12" width="4" height="4" fill="#EA580C" />
        <rect x="14" y="12" width="2" height="4" fill="#09091A" opacity="0.35" />
      </>
    )}
    {state === 2 && !impostor && (
      <>
        <rect x="13" y="9" width="2" height="6" fill="#FFD166" />
        <rect x="13" y="8" width="2" height="1" fill="#F687B3" />
      </>
    )}
  </svg>
);

export const EvolvingBalloonArchSprite: React.FC<{
  balloonsCount: number;
  size?: number;
}> = ({ balloonsCount, size = 62 }) => {
  const palette = ['#9067F5', '#43D9C0', '#FFD166', '#F687B3', '#6FA8FF', '#34D399'];
  return (
    <svg
      width={size}
      height={size * 0.78}
      viewBox="0 0 28 22"
      shapeRendering="crispEdges"
      className="pixel-render"
      role="img"
      aria-label="Captain Holt's Balloon Arch"
    >
      {/* Post anchor */}
      <rect x="2" y="16" width="2" height="6" fill="#7C4D3A" />
      <rect x="24" y="16" width="2" height="6" fill={balloonsCount >= 6 ? '#7C4D3A' : 'transparent'} />
      {/* Individual balloons progressively forming an arch */}
      {balloonsCount >= 1 && <rect x="1" y="11" width="4" height="5" fill={palette[0]} />}
      {balloonsCount >= 2 && <rect x="3" y="6" width="4" height="5" fill={palette[3]} />}
      {balloonsCount >= 3 && <rect x="7" y="2" width="4" height="4" fill={palette[1]} />}
      {balloonsCount >= 4 && <rect x="12" y="1" width="4" height="4" fill={palette[2]} />}
      {balloonsCount >= 5 && <rect x="17" y="2" width="4" height="4" fill={palette[4]} />}
      {balloonsCount >= 6 && <rect x="21" y="6" width="4" height="5" fill={palette[5]} />}
      {balloonsCount >= 7 && <rect x="23" y="11" width="4" height="5" fill={palette[0]} />}
    </svg>
  );
};

export const YogurtStationSprite: React.FC<{
  state: MapProgressionState;
  spoonsLeft: number;
  size?: number;
}> = ({ state, spoonsLeft, size = 44 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 18 18"
    shapeRendering="crispEdges"
    className="pixel-render"
    role="img"
    aria-label="Terry's Yogurt Station"
  >
    {/* Background extra cups in State 1+ */}
    {state >= 1 && (
      <>
        <rect x="1" y="8" width="5" height="6" fill="#CBD5E1" opacity="0.65" />
        <rect x="1" y="7" width="5" height="1" fill="#F47785" opacity="0.65" />
      </>
    )}
    {state >= 2 && (
      <>
        <rect x="12" y="7" width="5" height="7" fill="#E2E8F0" opacity="0.85" />
        <rect x="12" y="6" width="5" height="1" fill="#43D9C0" />
      </>
    )}
    {/* Main Interactive Yogurt Cup */}
    <rect x="11" y="2" width="1" height="4" fill="#E2E8F0" />
    <rect x="5" y="6" width="8" height="2" fill={spoonsLeft > 0 ? '#F687B3' : '#94A3B8'} />
    <rect x="6" y="8" width="6" height="7" fill="#F8FAFC" />
    {spoonsLeft >= 2 && <rect x="6" y="10" width="6" height="2" fill="#F687B3" />}
    {spoonsLeft >= 1 && <rect x="6" y="12" width="6" height="2" fill="#FFD166" />}
    <rect x="7" y="15" width="4" height="1" fill="#94A3B8" />
    {/* State 3 Emergency Supply sign badge */}
    {state >= 3 && <rect x="2" y="1" width="8" height="3" fill="#FFD166" />}
  </svg>
);

export const PontiacCarSprite: React.FC<{
  state: MapProgressionState;
  facingLeft?: boolean;
  size?: number;
}> = ({ state, facingLeft = false, size = 56 }) => (
  <svg
    width={size}
    height={size * 0.65}
    viewBox="0 0 24 16"
    shapeRendering="crispEdges"
    className={`pixel-render ${facingLeft ? '-scale-x-100' : ''}`}
    role="img"
    aria-label="The Pontiac Bandit's Car"
  >
    {/* Roof & Windows */}
    <rect x="6" y="3" width="11" height="4" fill="#3B7DD8" />
    <rect x="7" y="4" width="4" height="3" fill="#BAE6FD" />
    <rect x="12" y="4" width="4" height="3" fill="#BAE6FD" />
    {/* Absurd disguise in State 2+ */}
    {state === 2 && (
      <>
        <rect x="8" y="4" width="3" height="2" fill="#09091A" />
        <rect x="13" y="4" width="3" height="2" fill="#09091A" />
        <rect x="9" y="7" width="6" height="1" fill="#4A3525" />
      </>
    )}
    {/* Body */}
    <rect x="2" y="7" width="20" height="5" fill="#25559E" />
    <rect x="2" y="9" width="20" height="1" fill="#FFD166" />
    {/* Wheels */}
    <rect x="4" y="11" width="4" height="4" fill="#09091A" />
    <rect x="5" y="12" width="2" height="2" fill="#CBD5E1" />
    <rect x="16" y="11" width="4" height="4" fill="#09091A" />
    <rect x="17" y="12" width="2" height="2" fill="#CBD5E1" />
    {/* Tiny Birthday Present on trunk in State 3 */}
    {state >= 3 && (
      <>
        <rect x="1" y="4" width="4" height="3" fill="#F687B3" />
        <rect x="2" y="3" width="2" height="4" fill="#FFD166" />
      </>
    )}
  </svg>
);

export const AmyBinderSprite: React.FC<{ size?: number }> = ({ size = 40 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" className="pixel-render" role="img" aria-label="Amy's Evidence Binder">
    <rect x="3" y="2" width="9" height="12" fill="#3B7DD8" />
    <rect x="2" y="2" width="2" height="12" fill="#1E3A8A" />
    <rect x="5" y="4" width="5" height="3" fill="#FAF3E3" />
    {/* Color-coded tabs */}
    <rect x="12" y="3" width="2" height="2" fill="#FFD166" />
    <rect x="12" y="6" width="2" height="2" fill="#43D9C0" />
    <rect x="12" y="9" width="2" height="2" fill="#F687B3" />
  </svg>
);

export const GinaDiscoBallSprite: React.FC<{ active?: boolean; size?: number }> = ({
  active = false,
  size = 42,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={`pixel-render ${active ? 'animate-spin' : ''}`}
    role="img"
    aria-label="Gina's Disco Ball"
  >
    <rect x="7" y="0" width="2" height="3" fill="#94A3B8" />
    <rect x="5" y="3" width="6" height="10" fill={active ? '#F687B3' : '#CBD5E1'} />
    <rect x="4" y="4" width="8" height="8" fill={active ? '#9067F5' : '#94A3B8'} />
    <rect x="3" y="5" width="10" height="6" fill="#E2E8F0" />
    <rect x="5" y="6" width="2" height="2" fill="#FFFFFF" />
    <rect x="9" y="6" width="2" height="2" fill={active ? '#43D9C0' : '#CBD5E1'} />
    <rect x="7" y="8" width="2" height="2" fill={active ? '#FFD166' : '#CBD5E1'} />
  </svg>
);

export const HeistBeltCaseSprite: React.FC<{ unlocked: boolean; size?: number }> = ({
  unlocked,
  size = 46,
}) => (
  <svg width={size} height={size} viewBox="0 0 18 18" shapeRendering="crispEdges" className="pixel-render" role="img" aria-label="Halloween Heist Championship Belt Case">
    {/* Pedestal */}
    <rect x="3" y="13" width="12" height="4" fill="#3B396E" />
    {/* Glass enclosure if locked */}
    {!unlocked && <rect x="4" y="5" width="10" height="8" fill="#BAE6FD" opacity="0.35" />}
    {/* Golden Belt */}
    <rect x="4" y={unlocked ? 4 : 8} width="10" height="3" fill="#9067F5" />
    <rect x="7" y={unlocked ? 3 : 7} width="4" height="5" fill="#FFD166" />
    <rect x="8" y={unlocked ? 4 : 8} width="2" height="2" fill="#F47785" />
  </svg>
);

export const WandSprite: React.FC<{ lit: boolean; size?: number }> = ({ lit, size = 40 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" className="pixel-render" role="img" aria-label="Lumos and Nox Wand">
    <rect x="2" y="12" width="3" height="2" fill="#4A3525" />
    <rect x="4" y="10" width="3" height="2" fill="#6B4423" />
    <rect x="6" y="8" width="3" height="2" fill="#7C512D" />
    <rect x="8" y="6" width="3" height="2" fill="#8B5A2B" />
    <rect x="11" y="4" width="2" height="2" fill={lit ? '#FEF08A' : '#A78BFA'} />
    {lit && (
      <>
        <rect x="10" y="1" width="1" height="2" fill="#FFD166" />
        <rect x="14" y="4" width="2" height="1" fill="#FFD166" />
        <rect x="12" y="7" width="1" height="2" fill="#FFD166" />
      </>
    )}
  </svg>
);

export const DobbySockSprite: React.FC<{ elfVisible?: boolean; size?: number }> = ({
  elfVisible = false,
  size = 40,
}) => (
  <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" className="pixel-render" role="img" aria-label="Dobby's Sock">
    {elfVisible ? (
      <>
        {/* Friendly pixel house elf silhouette holding sock */}
        <rect x="2" y="5" width="3" height="2" fill="#D9B99B" />
        <rect x="11" y="5" width="3" height="2" fill="#D9B99B" />
        <rect x="5" y="4" width="6" height="5" fill="#E8C9A9" />
        <rect x="6" y="6" width="1" height="1" fill="#2BA87C" />
        <rect x="9" y="6" width="1" height="1" fill="#2BA87C" />
        <rect x="5" y="9" width="6" height="5" fill="#B8A99A" />
        <rect x="12" y="9" width="3" height="4" fill="#FFD166" />
      </>
    ) : (
      <>
        {/* Cozy striped sock */}
        <rect x="6" y="3" width="4" height="7" fill="#FAF3E3" />
        <rect x="6" y="5" width="4" height="1" fill="#F47785" />
        <rect x="6" y="7" width="4" height="1" fill="#43D9C0" />
        <rect x="6" y="10" width="6" height="3" fill="#FAF3E3" />
        <rect x="11" y="10" width="2" height="3" fill="#FFD166" />
      </>
    )}
  </svg>
);

export const MaraudersParchmentSprite: React.FC<{ size?: number }> = ({ size = 42 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" className="pixel-render" role="img" aria-label="Marauder's Map">
    <rect x="2" y="3" width="12" height="10" fill="#E6D9BE" />
    <rect x="3" y="4" width="10" height="8" fill="#FAF3E3" />
    <rect x="4" y="6" width="3" height="1" fill="#7C2D12" />
    <rect x="8" y="8" width="4" height="1" fill="#7C2D12" />
    <rect x="5" y="9" width="2" height="2" fill="#D64550" />
  </svg>
);

export const PlatformArchSprite: React.FC<{
  state: MapProgressionState;
  trainPassing?: boolean;
  size?: number;
}> = ({ state, trainPassing = false, size = 56 }) => (
  <svg width={size} height={size * 0.8} viewBox="0 0 22 18" shapeRendering="crispEdges" className="pixel-render" role="img" aria-label="Platform Nine and Three Quarters">
    {/* Brickwork */}
    <rect x="2" y="3" width="18" height="14" fill="#9A3412" />
    <rect x="3" y="4" width="5" height="2" fill="#B45309" />
    <rect x="10" y="4" width="6" height="2" fill="#B45309" />
    <rect x="4" y="8" width="14" height="9" fill={trainPassing ? '#9067F5' : state >= 2 ? '#1E1B4B' : '#7C2D12'} />
    {/* State 1+ Platform 9 3/4 Sign */}
    {state >= 1 && <rect x="6" y="1" width="10" height="4" fill="#FAF3E3" />}
    {state >= 1 && <rect x="8" y="2" width="6" height="2" fill="#991B1B" />}
    {/* Tiny passing Express Train */}
    {trainPassing && (
      <>
        <rect x="5" y="10" width="12" height="5" fill="#DC2626" />
        <rect x="7" y="11" width="3" height="2" fill="#FFD166" />
        <rect x="12" y="11" width="3" height="2" fill="#FFD166" />
      </>
    )}
  </svg>
);

export const FloatingCandleSprite: React.FC<{ lit: boolean; floating: boolean; size?: number }> = ({
  lit,
  floating,
  size = 28,
}) => (
  <svg
    width={size}
    height={size * 1.2}
    viewBox="0 0 12 16"
    shapeRendering="crispEdges"
    className={`pixel-render transition-transform duration-500 ${floating ? '-translate-y-2 animate-pulse' : ''}`}
    role="img"
    aria-label="Floating Candle"
  >
    {lit && (
      <>
        <rect x="5" y="1" width="2" height="3" fill="#FFD166" />
        <rect x="5" y="2" width="2" height="2" fill="#FEF08A" />
      </>
    )}
    <rect x="5" y="4" width="2" height="1" fill="#09091A" />
    <rect x="4" y="5" width="4" height="9" fill="#FAF3E3" />
    <rect x="4" y="13" width="4" height="1" fill="#CBD5E1" />
  </svg>
);

export const MirrorErisedSprite: React.FC<{
  revealed: boolean;
  cleared: boolean;
  size?: number;
}> = ({ revealed, cleared, size = 50 }) => (
  <svg width={size} height={size * 1.2} viewBox="0 0 18 22" shapeRendering="crispEdges" className="pixel-render" role="img" aria-label="The Mirror of Erised">
    {/* Ornate gold frame */}
    <rect x="2" y="2" width="14" height="19" fill="#D97706" />
    <rect x="3" y="1" width="12" height="19" fill="#FFD166" />
    {/* Mirror glass */}
    <rect x="4" y="4" width="10" height="14" fill={cleared ? '#29284F' : '#1E293B'} />
    {!revealed || !cleared ? (
      <>
        <rect x="6" y="7" width="2" height="6" fill="#43D9C0" opacity="0.45" />
        <rect x="10" y="9" width="2" height="5" fill="#9067F5" opacity="0.45" />
      </>
    ) : (
      <>
        {/* Two tiny avatars together + heart */}
        <rect x="6" y="9" width="2" height="6" fill="#6FA8FF" />
        <rect x="10" y="9" width="2" height="6" fill="#F687B3" />
        <rect x="8" y="6" width="2" height="2" fill="#F687B3" />
      </>
    )}
  </svg>
);

export const OwlPostSprite: React.FC<{
  state: MapProgressionState;
  size?: number;
}> = ({ state, size = 40 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" className="pixel-render" role="img" aria-label="Owl Post">
    {/* Head & Body */}
    <rect x="5" y="3" width="6" height="4" fill="#F8FAFC" />
    <rect x="4" y="7" width="8" height="6" fill="#E2E8F0" />
    <rect x="6" y="8" width="4" height="4" fill="#CBD5E1" />
    {/* Eyes */}
    <rect x="6" y="4" width="1" height="1" fill={state === 0 ? '#64748B' : '#09091A'} />
    <rect x="9" y="4" width="1" height="1" fill={state === 0 ? '#64748B' : '#09091A'} />
    {/* Beak */}
    <rect x="7" y="5" width="2" height="1" fill="#FFD166" />
    {/* Sealed envelope carried in State 3 */}
    {state >= 3 && (
      <>
        <rect x="5" y="6" width="6" height="4" fill="#FAF3E3" />
        <rect x="7" y="7" width="2" height="2" fill="#D64550" />
      </>
    )}
  </svg>
);

export const CoffeeMugPuzzleSprite: React.FC<{
  fragments: number;
  reparoActive?: boolean;
  size?: number;
}> = ({ fragments, reparoActive = false, size = 76 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    shapeRendering="crispEdges"
    className={`pixel-render transition-transform duration-500 ${reparoActive ? 'scale-110' : ''}`}
    role="img"
    aria-label={`Reality Coffee Mug (${fragments} of 3 fragments assembled)`}
  >
    {/* Pedestal glow */}
    <rect x="4" y="20" width="16" height="2" fill={fragments >= 3 ? '#FFD166' : '#43D9C0'} opacity="0.7" />
    {/* Blueprint outline when < 3 */}
    <rect x="5" y="8" width="12" height="11" fill="#1B1A38" opacity={fragments >= 3 ? 0 : 0.45} />
    {/* Fragment 1 (Left half + Kawaii Left Eye + Galaxy base) */}
    {fragments >= 1 && (
      <>
        <rect x="5" y="9" width="6" height="9" fill="#FAF3E3" />
        <rect x="5" y="14" width="6" height="4" fill="#5B21B6" />
        <rect x="7" y="11" width="2" height="1" fill="#09091A" />
        <rect x="6" y="10" width="1" height="1" fill="#F687B3" />
      </>
    )}
    {/* Fragment 2 (Handle + Right half + Heart Steam) */}
    {fragments >= 2 && (
      <>
        <rect x="11" y="9" width="6" height="9" fill="#FAF3E3" />
        <rect x="11" y="14" width="6" height="4" fill="#5B21B6" />
        <rect x="17" y="10" width="3" height="6" fill="#FDE68A" />
        <rect x="17" y="11" width="2" height="4" fill="#101022" />
        <rect x="13" y="11" width="2" height="1" fill="#09091A" />
        <rect x="9" y="3" width="2" height="2" fill="#F687B3" />
        <rect x="12" y="3" width="2" height="2" fill="#F687B3" />
        <rect x="10" y="5" width="3" height="2" fill="#FCD4E4" />
      </>
    )}
    {/* Fragment 3 (Rim, smile, gold star, joined complete mug!) */}
    {fragments >= 3 && (
      <>
        <rect x="5" y="8" width="12" height="2" fill="#FFD166" />
        <rect x="6" y="8" width="10" height="1" fill="#7C2D12" />
        <rect x="10" y="12" width="2" height="2" fill="#09091A" />
        <rect x="10" y="15" width="2" height="3" fill="#FFD166" />
        <rect x="3" y="5" width="2" height="2" fill="#FFD166" />
        <rect x="19" y="6" width="2" height="2" fill="#43D9C0" />
      </>
    )}
  </svg>
);
