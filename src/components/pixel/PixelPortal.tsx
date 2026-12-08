import React from 'react';

interface PixelPortalProps {
  color: string;
  innerColor?: string;
  status: 'locked' | 'available' | 'completed';
  size?: number;
}

export const PixelPortal: React.FC<PixelPortalProps> = ({
  color,
  innerColor = '#101022',
  status,
  size = 104,
}) => {
  const dimmed = status === 'locked';
  return (
    <div
      className={`relative inline-flex items-center justify-center ${
        status === 'available' ? 'animate-pulse' : ''
      }`}
      style={{
        width: size,
        height: size,
        filter: dimmed ? 'grayscale(0.75) opacity(0.55)' : `drop-shadow(0 0 12px ${color}66)`,
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        shapeRendering="crispEdges"
        className="pixel-render"
      >
        {/* Outer pixel ring */}
        <rect x="7" y="1" width="10" height="2" fill={color} />
        <rect x="7" y="21" width="10" height="2" fill={color} />
        <rect x="4" y="3" width="3" height="2" fill={color} />
        <rect x="17" y="3" width="3" height="2" fill={color} />
        <rect x="4" y="19" width="3" height="2" fill={color} />
        <rect x="17" y="19" width="3" height="2" fill={color} />
        <rect x="2" y="5" width="2" height="14" fill={color} />
        <rect x="20" y="5" width="2" height="14" fill={color} />

        {/* Secondary glowing inner border */}
        <rect x="7" y="3" width="10" height="1" fill="#FFFFFF" opacity="0.6" />
        <rect x="7" y="20" width="10" height="1" fill="#FFFFFF" opacity="0.4" />
        <rect x="4" y="6" width="1" height="12" fill="#FFFFFF" opacity="0.5" />
        <rect x="19" y="6" width="1" height="12" fill="#FFFFFF" opacity="0.4" />

        {/* Portal core */}
        <rect x="5" y="4" width="14" height="16" fill={innerColor} />
        <rect x="7" y="6" width="10" height="12" fill={color} opacity="0.22" />
        <rect x="9" y="8" width="6" height="8" fill={color} opacity="0.35" />

        {status === 'locked' && (
          <>
            {/* Pixel padlock */}
            <rect x="10" y="8" width="4" height="3" fill="none" stroke="#94A3B8" strokeWidth="1" />
            <rect x="9" y="11" width="6" height="5" fill="#64748B" />
            <rect x="11" y="13" width="2" height="2" fill="#1E293B" />
          </>
        )}

        {status === 'completed' && (
          <>
            {/* Pixel check / star */}
            <rect x="11" y="7" width="2" height="10" fill="#FFD166" />
            <rect x="7" y="11" width="10" height="2" fill="#FFD166" />
            <rect x="9" y="9" width="6" height="6" fill="#FFD166" opacity="0.55" />
          </>
        )}
      </svg>
    </div>
  );
};
