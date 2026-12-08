import React from 'react';

export const CheddarSprite: React.FC<{ size?: number; className?: string }> = ({
  size = 48,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={`pixel-render ${className}`}
    role="img"
    aria-label="Cheddar the Corgi"
  >
    {/* Ears */}
    <rect x="3" y="2" width="2" height="3" fill="#D9822B" />
    <rect x="11" y="2" width="2" height="3" fill="#D9822B" />
    <rect x="4" y="3" width="1" height="2" fill="#FDE68A" />
    <rect x="11" y="3" width="1" height="2" fill="#FDE68A" />
    {/* Head */}
    <rect x="3" y="5" width="10" height="5" fill="#E89A3C" />
    <rect x="6" y="7" width="4" height="3" fill="#FFF7ED" />
    {/* Eyes & Nose */}
    <rect x="5" y="6" width="1" height="1" fill="#1E1B4B" />
    <rect x="10" y="6" width="1" height="1" fill="#1E1B4B" />
    <rect x="7" y="8" width="2" height="1" fill="#1E1B4B" />
    {/* Body + Tiny Nine-Nine Collar */}
    <rect x="4" y="10" width="8" height="1" fill="#43D9C0" />
    <rect x="7" y="10" width="2" height="1" fill="#FFD166" />
    <rect x="4" y="11" width="8" height="3" fill="#FFF7ED" />
    <rect x="3" y="11" width="2" height="2" fill="#E89A3C" />
    <rect x="11" y="11" width="2" height="2" fill="#E89A3C" />
    {/* Paws */}
    <rect x="4" y="14" width="2" height="1" fill="#FDBA74" />
    <rect x="10" y="14" width="2" height="1" fill="#FDBA74" />
  </svg>
);

export const YogurtCupSprite: React.FC<{ size?: number; className?: string }> = ({
  size = 40,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={`pixel-render ${className}`}
    role="img"
    aria-label="Terry's Yogurt Cup"
  >
    {/* Spoon */}
    <rect x="10" y="1" width="1" height="4" fill="#CBD5E1" />
    {/* Lid */}
    <rect x="3" y="4" width="10" height="2" fill="#F687B3" />
    {/* Cup */}
    <rect x="4" y="6" width="8" height="7" fill="#F8FAFC" />
    <rect x="4" y="8" width="8" height="3" fill="#F687B3" />
    <rect x="5" y="13" width="6" height="1" fill="#CBD5E1" />
  </svg>
);

export const BalloonArchSprite: React.FC<{ size?: number; className?: string }> = ({
  size = 64,
  className = '',
}) => (
  <svg
    width={size}
    height={size * 0.75}
    viewBox="0 0 24 18"
    shapeRendering="crispEdges"
    className={`pixel-render ${className}`}
    role="img"
    aria-label="Captain Holt's Balloon Arch"
  >
    <rect x="2" y="12" width="3" height="5" fill="#9067F5" />
    <rect x="19" y="12" width="3" height="5" fill="#43D9C0" />
    <rect x="3" y="7" width="3" height="5" fill="#F687B3" />
    <rect x="18" y="7" width="3" height="5" fill="#FFD166" />
    <rect x="6" y="3" width="4" height="4" fill="#43D9C0" />
    <rect x="14" y="3" width="4" height="4" fill="#9067F5" />
    <rect x="10" y="1" width="4" height="4" fill="#FFD166" />
  </svg>
);

export const FragmentCrystalSprite: React.FC<{
  color?: string;
  collected?: boolean;
  size?: number;
}> = ({ color = '#FFD166', collected = true, size = 24 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 12 12"
    shapeRendering="crispEdges"
    className="pixel-render"
  >
    <rect x="5" y="1" width="2" height="10" fill={collected ? color : '#334155'} />
    <rect x="3" y="3" width="6" height="6" fill={collected ? color : '#334155'} opacity={collected ? 0.85 : 0.45} />
    <rect x="2" y="5" width="8" height="2" fill={collected ? '#FFFFFF' : '#475569'} opacity={collected ? 0.65 : 0.4} />
  </svg>
);
