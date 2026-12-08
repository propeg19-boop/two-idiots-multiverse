import React from 'react';
import type { AvatarId } from '@shared/types';

export type AvatarMood = 'idle' | 'happy' | 'cheer' | 'think' | 'shock' | 'sad' | 'sleep';

interface PixelAvatarProps {
  avatarId: AvatarId;
  mood?: AvatarMood;
  size?: number;
  className?: string;
}

export const AVATAR_OPTIONS: Array<{ id: AvatarId; label: string; tagline: string }> = [
  { id: 'jake', label: 'Jake Peralta', tagline: 'Blue shirt & dark jacket' },
  { id: 'amy', label: 'Amy Santiago', tagline: 'Olive blazer & color binders' },
  { id: 'terry', label: 'Terry Jeffords', tagline: 'Suspenders & tie strength' },
  { id: 'boyle', label: 'Charles Boyle', tagline: 'Crisp blue shirt & khakis' },
  { id: 'rosa', label: 'Rosa Diaz', tagline: 'Leather jacket & kick stance' },
  { id: 'holt', label: 'Captain Holt', tagline: 'Navy uniform & stoic aura' },
  { id: 'gina', label: 'Gina Linetti', tagline: 'Jacket, purple dress & vibes' },
];

const PixelFaceExpression: React.FC<{
  mood: AvatarMood;
  hasGlasses?: boolean;
  mouthDefaultColor: string;
}> = ({ mood, hasGlasses = false, mouthDefaultColor }) => {
  if (mood === 'sleep') {
    return (
      <>
        <rect x="6" y="5" width="1" height="1" fill="#1A1829" />
        <rect x="9" y="5" width="1" height="1" fill="#1A1829" />
        <rect x="7" y="6" width="2" height="1" fill={mouthDefaultColor} />
      </>
    );
  }

  if (mood === 'cheer' || mood === 'happy') {
    return (
      <>
        {/* Happy curved / sparkling eyes */}
        {!hasGlasses ? (
          <>
            <rect x="6" y="4" width="1" height="1" fill="#1A1829" />
            <rect x="9" y="4" width="1" height="1" fill="#1A1829" />
          </>
        ) : (
          <>
            <rect x="5" y="4" width="2" height="2" fill="#0F172A" />
            <rect x="9" y="4" width="2" height="2" fill="#0F172A" />
            <rect x="7" y="4" width="2" height="1" fill="#475569" />
            <rect x="6" y="4" width="1" height="1" fill="#93C5FD" />
            <rect x="10" y="4" width="1" height="1" fill="#93C5FD" />
          </>
        )}
        {/* Rosy cheeks + wide happy grin */}
        <rect x="5" y="5" width="1" height="1" fill="#F47785" opacity="0.65" />
        <rect x="10" y="5" width="1" height="1" fill="#F47785" opacity="0.65" />
        <rect x="7" y="6" width="2" height="1" fill={mood === 'cheer' ? '#FFFFFF' : mouthDefaultColor} />
        {mood === 'cheer' && <rect x="12" y="1" width="1" height="1" fill="#FFD166" />}
      </>
    );
  }

  if (mood === 'shock') {
    return (
      <>
        <rect x="6" y="4" width="1" height="2" fill="#FFFFFF" />
        <rect x="6" y="4" width="1" height="1" fill="#1A1829" />
        <rect x="9" y="4" width="1" height="2" fill="#FFFFFF" />
        <rect x="9" y="4" width="1" height="1" fill="#1A1829" />
        {/* Round O mouth */}
        <rect x="7" y="6" width="2" height="2" fill="#1A1829" />
      </>
    );
  }

  if (mood === 'sad') {
    return (
      <>
        <rect x="6" y="4" width="1" height="1" fill="#1A1829" />
        <rect x="9" y="4" width="1" height="1" fill="#1A1829" />
        <rect x="6" y="5" width="1" height="1" fill="#6FA8FF" />
        <rect x="7" y="7" width="2" height="1" fill="#94475B" />
      </>
    );
  }

  if (mood === 'think') {
    return (
      <>
        {!hasGlasses ? (
          <>
            <rect x="7" y="4" width="1" height="1" fill="#1A1829" />
            <rect x="10" y="4" width="1" height="1" fill="#1A1829" />
          </>
        ) : (
          <>
            <rect x="5" y="4" width="2" height="2" fill="#0F172A" />
            <rect x="9" y="4" width="2" height="2" fill="#0F172A" />
            <rect x="7" y="4" width="2" height="1" fill="#475569" />
          </>
        )}
        <rect x="8" y="6" width="2" height="1" fill={mouthDefaultColor} />
      </>
    );
  }

  // Default idle
  return (
    <>
      {!hasGlasses ? (
        <>
          <rect x="6" y="4" width="1" height="1" fill="#1A1829" />
          <rect x="9" y="4" width="1" height="1" fill="#1A1829" />
        </>
      ) : (
        <>
          <rect x="5" y="4" width="2" height="2" fill="#0F172A" />
          <rect x="9" y="4" width="2" height="2" fill="#0F172A" />
          <rect x="7" y="4" width="2" height="1" fill="#475569" />
          <rect x="6" y="4" width="1" height="1" fill="#93C5FD" />
          <rect x="10" y="4" width="1" height="1" fill="#93C5FD" />
        </>
      )}
      <rect x="7" y="6" width="2" height="1" fill={mouthDefaultColor} />
    </>
  );
};

export const PixelAvatar: React.FC<PixelAvatarProps> = ({
  avatarId,
  mood = 'idle',
  size = 64,
  className = '',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={`pixel-render select-none shrink-0 ${mood === 'sleep' ? 'opacity-65' : ''} ${className}`}
      role="img"
      aria-label={`Pixel avatar ${avatarId} (${mood})`}
    >
      {/* Crisp pixel ground shadow */}
      <rect x="4" y="15" width="8" height="1" fill="#070714" opacity="0.8" />

      {(avatarId === 'jake' || avatarId === 'detective-leo') && (
        <>
          {/* Swept brown hair */}
          <rect x="5" y="1" width="6" height="2" fill="#5A3A21" />
          <rect x="4" y="2" width="1" height="2" fill="#5A3A21" />
          <rect x="11" y="2" width="1" height="2" fill="#5A3A21" />
          <rect x="6" y="1" width="4" height="1" fill="#7A5230" />
          {/* Head & confident brow */}
          <rect x="5" y="3" width="6" height="5" fill="#F4C7A1" />
          <rect x="5" y="3" width="2" height="1" fill="#4A2E1A" opacity="0.65" />
          <rect x="9" y="3" width="2" height="1" fill="#4A2E1A" opacity="0.65" />
          <PixelFaceExpression mood={mood} mouthDefaultColor="#D98A6C" />
          {/* Dark leather jacket + bright blue Peralta shirt */}
          <rect x="4" y="8" width="8" height="5" fill="#1F2430" />
          <rect x="6" y="8" width="4" height="5" fill="#3B82F6" />
          <rect x="7" y="8" width="2" height="4" fill="#60A5FA" />
          <rect x="10" y="9" width="1" height="2" fill="#FFD166" />
          {/* Blue jeans & boots */}
          <rect x="5" y="13" width="2" height="2" fill="#1D4ED8" />
          <rect x="9" y="13" width="2" height="2" fill="#1D4ED8" />
          <rect x="5" y="14" width="2" height="1" fill="#0F172A" />
          <rect x="9" y="14" width="2" height="1" fill="#0F172A" />
        </>
      )}

      {(avatarId === 'amy' || avatarId === 'detective-her') && (
        <>
          {/* Long dark brown hair */}
          <rect x="4" y="1" width="8" height="3" fill="#2A1911" />
          <rect x="4" y="4" width="1" height="4" fill="#2A1911" />
          <rect x="11" y="4" width="1" height="4" fill="#2A1911" />
          <rect x="12" y="5" width="1" height="2" fill="#2A1911" />
          {/* Warm skin face */}
          <rect x="5" y="3" width="6" height="5" fill="#D99B72" />
          <PixelFaceExpression mood={mood} mouthDefaultColor="#B4535A" />
          {/* Olive blazer + iconic stacked colorful binders in arms */}
          <rect x="4" y="8" width="8" height="5" fill="#6B705C" />
          <rect x="4" y="9" width="5" height="1" fill="#DC2626" />
          <rect x="4" y="10" width="5" height="1" fill="#16A34A" />
          <rect x="4" y="11" width="5" height="1" fill="#2563EB" />
          <rect x="8" y="9" width="1" height="3" fill="#E2E8F0" />
          <rect x="5" y="13" width="2" height="2" fill="#3F4238" />
          <rect x="9" y="13" width="2" height="2" fill="#3F4238" />
        </>
      )}

      {avatarId === 'terry' && (
        <>
          {/* Muscular bald head + brow ridge + goatee */}
          <rect x="4" y="1" width="8" height="7" fill="#5A3926" />
          <rect x="6" y="2" width="4" height="1" fill="#704932" />
          <rect x="5" y="3" width="2" height="1" fill="#2C1B12" />
          <rect x="9" y="3" width="2" height="1" fill="#2C1B12" />
          <PixelFaceExpression mood={mood} mouthDefaultColor="#3B2316" />
          <rect x="6" y="7" width="4" height="1" fill="#2C1B12" />
          {/* Broad white shirt + black suspenders & tie */}
          <rect x="3" y="8" width="10" height="5" fill="#F8FAFC" />
          <rect x="5" y="8" width="1" height="5" fill="#1E293B" />
          <rect x="10" y="8" width="1" height="5" fill="#1E293B" />
          <rect x="7" y="8" width="2" height="4" fill="#1E293B" />
          <rect x="4" y="12" width="8" height="1" fill="#0F172A" />
          <rect x="5" y="13" width="2" height="2" fill="#1E293B" />
          <rect x="9" y="13" width="2" height="2" fill="#1E293B" />
        </>
      )}

      {(avatarId === 'boyle' || avatarId === 'cheddar-fan') && (
        <>
          {/* Reddish-brown side-parted hair */}
          <rect x="5" y="1" width="6" height="2" fill="#6D3324" />
          <rect x="4" y="2" width="1" height="2" fill="#6D3324" />
          <rect x="11" y="2" width="1" height="2" fill="#6D3324" />
          <rect x="6" y="1" width="2" height="1" fill="#8B4532" />
          {/* Square friendly face */}
          <rect x="5" y="3" width="6" height="5" fill="#F5CFB0" />
          <PixelFaceExpression mood={mood} mouthDefaultColor="#C97B63" />
          {/* Light powder-blue shirt + dark tie + tan khakis */}
          <rect x="4" y="8" width="8" height="5" fill="#BAE6FD" />
          <rect x="7" y="8" width="2" height="4" fill="#1E3A8A" />
          <rect x="4" y="12" width="8" height="1" fill="#78350F" />
          <rect x="5" y="13" width="2" height="2" fill="#A16207" />
          <rect x="9" y="13" width="2" height="2" fill="#A16207" />
        </>
      )}

      {avatarId === 'rosa' && (
        <>
          {/* Long flowing jet-black hair */}
          <rect x="4" y="1" width="8" height="3" fill="#181214" />
          <rect x="4" y="4" width="1" height="4" fill="#181214" />
          <rect x="11" y="3" width="3" height="2" fill="#181214" />
          <rect x="12" y="5" width="2" height="2" fill="#181214" />
          {/* Sharp cheekbones & determined eyes */}
          <rect x="5" y="3" width="6" height="5" fill="#EBBF99" />
          <PixelFaceExpression mood={mood} mouthDefaultColor="#9F4E54" />
          {/* Black/brown leather biker jacket */}
          <rect x="4" y="8" width="8" height="5" fill="#2F1D19" />
          <rect x="6" y="8" width="4" height="4" fill="#181214" />
          <rect x="10" y="9" width="1" height="1" fill="#CBD5E1" />
          {/* Action stance boots */}
          <rect x="4" y="13" width="3" height="2" fill="#181214" />
          <rect x="10" y="13" width="3" height="2" fill="#181214" />
        </>
      )}

      {avatarId === 'holt' && (
        <>
          {/* Neat dark skin tone & cropped hair */}
          <rect x="5" y="1" width="6" height="2" fill="#2A1D17" />
          <rect x="5" y="3" width="6" height="5" fill="#462E22" />
          <rect x="5" y="3" width="6" height="1" fill="#322017" />
          <PixelFaceExpression mood={mood} mouthDefaultColor="#2D1B14" />
          {/* Crisp NYPD dress uniform + sky blue shirt + tie + gold shield */}
          <rect x="4" y="8" width="8" height="5" fill="#1E3A8A" />
          <rect x="6" y="8" width="4" height="3" fill="#93C5FD" />
          <rect x="7" y="8" width="2" height="4" fill="#0F172A" />
          <rect x="10" y="9" width="1" height="2" fill="#FFD166" />
          <rect x="5" y="13" width="2" height="2" fill="#172554" />
          <rect x="9" y="13" width="2" height="2" fill="#172554" />
        </>
      )}

      {avatarId === 'gina' && (
        <>
          {/* Long caramel hair */}
          <rect x="4" y="1" width="8" height="3" fill="#9C6B3B" />
          <rect x="3" y="3" width="2" height="5" fill="#9C6B3B" />
          <rect x="11" y="3" width="2" height="5" fill="#9C6B3B" />
          {/* Face */}
          <rect x="5" y="3" width="6" height="5" fill="#F4C7A1" />
          <PixelFaceExpression mood={mood} mouthDefaultColor="#D9777F" />
          {/* Cropped black cardigan over purple Gina dress */}
          <rect x="4" y="8" width="8" height="5" fill="#1E1B2E" />
          <rect x="6" y="8" width="4" height="5" fill="#A855F7" />
          <rect x="7" y="9" width="2" height="2" fill="#C084FC" />
          {/* Purple heels */}
          <rect x="5" y="13" width="2" height="2" fill="#9333EA" />
          <rect x="9" y="13" width="2" height="2" fill="#9333EA" />
        </>
      )}

      {avatarId === 'cosmic-nerd' && (
        <>
          <rect x="5" y="1" width="6" height="2" fill="#1E1B4B" />
          <rect x="4" y="2" width="1" height="3" fill="#312E81" />
          <rect x="11" y="2" width="1" height="3" fill="#312E81" />
          <rect x="5" y="3" width="6" height="5" fill="#F4C7A1" />
          <PixelFaceExpression mood={mood} hasGlasses mouthDefaultColor="#D98A6C" />
          <rect x="4" y="8" width="8" height="5" fill="#312357" />
          <rect x="6" y="8" width="4" height="2" fill="#9E2A2B" />
          <rect x="7" y="9" width="2" height="3" fill="#FFD166" />
          <rect x="5" y="13" width="2" height="2" fill="#0F172A" />
          <rect x="9" y="13" width="2" height="2" fill="#0F172A" />
        </>
      )}
    </svg>
  );
};
