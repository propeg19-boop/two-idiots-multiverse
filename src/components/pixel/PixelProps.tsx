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
    <rect x="10" y="1" width="1" height="4" fill="#CBD5E1" />
    <rect x="3" y="4" width="10" height="2" fill="#F687B3" />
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

export const SortingHatSprite: React.FC<{ size?: number; className?: string }> = ({
  size = 44,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={`pixel-render ${className}`}
    role="img"
    aria-label="Sorting Hat"
  >
    {/* Bent pointed tip */}
    <rect x="8" y="1" width="3" height="2" fill="#6B4423" />
    <rect x="6" y="3" width="4" height="2" fill="#7C512D" />
    <rect x="5" y="5" width="6" height="3" fill="#6B4423" />
    <rect x="4" y="8" width="8" height="3" fill="#7C512D" />
    {/* Folds & Hat band */}
    <rect x="5" y="7" width="2" height="1" fill="#3B2314" />
    <rect x="9" y="7" width="2" height="1" fill="#3B2314" />
    <rect x="6" y="9" width="4" height="1" fill="#3B2314" />
    <rect x="4" y="10" width="8" height="1" fill="#FFD166" />
    {/* Wide Brim */}
    <rect x="1" y="11" width="14" height="2" fill="#54351C" />
    <rect x="2" y="12" width="12" height="1" fill="#3B2314" />
  </svg>
);

export const GoldenSnitchSprite: React.FC<{ size?: number; className?: string }> = ({
  size = 42,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={`pixel-render ${className}`}
    role="img"
    aria-label="Golden Snitch"
  >
    {/* Left & right wings */}
    <rect x="0" y="5" width="5" height="2" fill="#E2E8F0" />
    <rect x="1" y="7" width="4" height="2" fill="#CBD5E1" />
    <rect x="11" y="5" width="5" height="2" fill="#E2E8F0" />
    <rect x="11" y="7" width="4" height="2" fill="#CBD5E1" />
    {/* Golden sphere */}
    <rect x="6" y="5" width="4" height="6" fill="#FFD166" />
    <rect x="5" y="6" width="6" height="4" fill="#FFD166" />
    <rect x="6" y="6" width="2" height="1" fill="#FEF08A" />
    <rect x="7" y="9" width="2" height="1" fill="#D97706" />
  </svg>
);

/**
 * Reality Fragment Coffee Mug sprite modeled after the cosmic kawaii pixel mug:
 * - Heart-shaped steam
 * - Gold rim & rich espresso
 * - Cream body with happy eyes, pink hearts & cosmic starry purple base
 */
export const CoffeeMugFragmentSprite: React.FC<{
  color?: string;
  collected?: boolean;
  size?: number;
  className?: string;
}> = ({ color = '#FFD166', collected = true, size = 24, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={`pixel-render ${className}`}
    role="img"
    aria-label={collected ? 'Collected Coffee Mug Fragment' : 'Locked Coffee Mug Fragment'}
  >
    {collected ? (
      <>
        {/* Heart-shaped steam */}
        <rect x="6" y="1" width="1" height="1" fill="#F687B3" />
        <rect x="8" y="1" width="1" height="1" fill="#F687B3" />
        <rect x="6" y="2" width="3" height="1" fill="#FBCFE8" />
        <rect x="7" y="3" width="1" height="2" fill="#FDE68A" />

        {/* Gold rim & coffee */}
        <rect x="3" y="5" width="8" height="1" fill="#FFD166" />
        <rect x="4" y="6" width="6" height="1" fill="#7C3F23" />

        {/* Rounded cream mug body */}
        <rect x="2" y="6" width="1" height="6" fill="#09091A" />
        <rect x="11" y="6" width="1" height="6" fill="#09091A" />
        <rect x="3" y="7" width="8" height="4" fill="#FFF1E6" />

        {/* Happy eyes & cute open mouth */}
        <rect x="4" y="8" width="1" height="1" fill="#1E1B4B" />
        <rect x="9" y="8" width="1" height="1" fill="#1E1B4B" />
        <rect x="6" y="9" width="2" height="1" fill="#F43F5E" />
        {/* Tiny pink blush hearts */}
        <rect x="3" y="9" width="1" height="1" fill="#F687B3" />
        <rect x="10" y="9" width="1" height="1" fill="#F687B3" />

        {/* Cosmic galaxy starry base */}
        <rect x="3" y="11" width="8" height="2" fill="#6D28D9" />
        <rect x="6" y="11" width="2" height="2" fill={color} />
        <rect x="4" y="12" width="1" height="1" fill="#FDE68A" />
        <rect x="9" y="11" width="1" height="1" fill="#43D9C0" />
        <rect x="3" y="13" width="8" height="1" fill="#FFD166" />

        {/* Right handle with tiny pink pixel */}
        <rect x="12" y="7" width="2" height="1" fill="#FFF1E6" />
        <rect x="13" y="8" width="1" height="2" fill="#F687B3" />
        <rect x="12" y="10" width="2" height="1" fill="#FFF1E6" />
      </>
    ) : (
      <>
        {/* Dim uncollected coffee mug outline */}
        <rect x="3" y="5" width="8" height="1" fill="#475569" opacity="0.65" />
        <rect x="3" y="6" width="8" height="7" fill="#1E293B" opacity="0.7" />
        <rect x="5" y="8" width="4" height="2" fill="#334155" opacity="0.7" />
        <rect x="12" y="7" width="2" height="4" fill="#334155" opacity="0.55" />
      </>
    )}
  </svg>
);

// Keep backwards-compatible alias pointing cleanly to the new Coffee Mug Fragment sprite
export const FragmentCrystalSprite = CoffeeMugFragmentSprite;
