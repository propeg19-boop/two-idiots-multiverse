import React from 'react';

interface PixelIconProps {
  size?: number;
  className?: string;
}

export const GearPixelIcon: React.FC<PixelIconProps> = ({ size = 16, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 12 12" shapeRendering="crispEdges" className={`pixel-render ${className}`} aria-hidden="true">
    <rect x="5" y="1" width="2" height="2" fill="currentColor" />
    <rect x="5" y="9" width="2" height="2" fill="currentColor" />
    <rect x="1" y="5" width="2" height="2" fill="currentColor" />
    <rect x="9" y="5" width="2" height="2" fill="currentColor" />
    <rect x="3" y="3" width="6" height="6" fill="currentColor" />
    <rect x="5" y="5" width="2" height="2" fill="#101022" />
  </svg>
);

export const SoundPixelIcon: React.FC<PixelIconProps & { muted?: boolean }> = ({
  size = 16,
  muted = false,
  className = '',
}) => (
  <svg width={size} height={size} viewBox="0 0 12 12" shapeRendering="crispEdges" className={`pixel-render ${className}`} aria-hidden="true">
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
        <rect x="8" y="4" width="1" height="4" fill="#43D9C0" />
        <rect x="10" y="3" width="1" height="6" fill="#43D9C0" />
      </>
    )}
  </svg>
);

export const UniverseEmblemIcon: React.FC<{
  kind: 'basketball' | 'doodle' | 'uno' | 'finale';
  size?: number;
}> = ({ kind, size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 12 12" shapeRendering="crispEdges" className="pixel-render" aria-hidden="true">
    {kind === 'basketball' && (
      <>
        <rect x="3" y="2" width="6" height="8" fill="#EA580C" />
        <rect x="2" y="3" width="8" height="6" fill="#EA580C" />
        <rect x="5" y="2" width="2" height="8" fill="#431407" />
        <rect x="2" y="5" width="8" height="2" fill="#431407" />
        <rect x="3" y="3" width="2" height="1" fill="#FDBA74" />
      </>
    )}
    {kind === 'doodle' && (
      <>
        <rect x="7" y="2" width="3" height="2" fill="#F687B3" />
        <rect x="5" y="4" width="3" height="2" fill="#FFD166" />
        <rect x="3" y="6" width="3" height="2" fill="#FFD166" />
        <rect x="2" y="8" width="2" height="2" fill="#FAF3E3" />
        <rect x="1" y="9" width="2" height="2" fill="#09091A" />
      </>
    )}
    {kind === 'uno' && (
      <>
        <rect x="2" y="1" width="6" height="9" fill="#D64550" />
        <rect x="4" y="2" width="6" height="9" fill="#3B7DD8" />
        <rect x="5" y="4" width="4" height="5" fill="#FFD166" />
      </>
    )}
    {kind === 'finale' && (
      <>
        <rect x="5" y="1" width="2" height="10" fill="#FFD166" />
        <rect x="1" y="5" width="10" height="2" fill="#FFD166" />
        <rect x="3" y="3" width="6" height="6" fill="#F687B3" />
        <rect x="5" y="5" width="2" height="2" fill="#FFFFFF" />
      </>
    )}
  </svg>
);
