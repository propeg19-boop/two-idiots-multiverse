import React from 'react';
import type { UnoCard, UnoCardValue, UnoColor } from '@shared/types';
import { THEME_TOKENS } from '@/theme/theme';

interface UnoCardSpriteProps {
  card: UnoCard;
  playable?: boolean;
  mustPlay?: boolean;
  selected?: boolean;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
}

const NUMBER_FILE_WORDS: Record<string, string> = {
  '0': 'zero',
  '1': 'one',
  '2': 'two',
  '3': 'three',
  '4': 'four',
  '5': 'five',
  '6': 'six',
  '7': 'seven-swap',
  '8': 'eight',
  '9': 'nine',
};

export function getOfficialCardTextureUrl(card: UnoCard): string | null {
  if (card.value === 'birthday_vip_power') return null;

  if (card.color === 'wild') {
    switch (card.value) {
      case 'wild_reverse_draw4':
        return '/uno-cards/wild-reverse-four-draw.webp';
      case 'wild_color_roulette':
        return '/uno-cards/wild-roulette.webp';
      case 'wild_draw6':
        return '/uno-cards/wild-draw-six.webp';
      case 'wild_draw10':
        return '/uno-cards/wild-ten-draw.webp';
      default:
        return '/uno-cards/wild-roulette.webp';
    }
  }

  const c: UnoColor = card.color;
  if (card.value in NUMBER_FILE_WORDS) {
    return `/uno-cards/${NUMBER_FILE_WORDS[card.value]}-${c}.webp`;
  }

  switch (card.value) {
    case 'skip':
      return `/uno-cards/skip-${c}.webp`;
    case 'reverse':
      return `/uno-cards/reverse-${c}.webp`;
    case 'draw2':
      return `/uno-cards/two-draw-${c}.webp`;
    case 'draw4':
      return `/uno-cards/four-draw-${c}.webp`;
    case 'skip_everyone':
      return `/uno-cards/skip-everyone-${c}.webp`;
    case 'discard_all':
      return `/uno-cards/discard-all-${c}.webp`;
    default:
      return null;
  }
}

export function getValueLabel(value: UnoCardValue): string {
  switch (value) {
    case 'skip':
      return 'Skip';
    case 'reverse':
      return 'Reverse';
    case 'draw2':
      return 'Draw +2';
    case 'discard_all':
      return 'Discard All';
    case 'skip_everyone':
      return 'Skip Everyone';
    case 'draw4':
      return 'Draw +4';
    case 'wild_reverse_draw4':
      return 'Wild Reverse +4';
    case 'wild_color_roulette':
      return 'Wild Color Roulette';
    case 'wild_draw6':
      return 'Wild Draw +6';
    case 'wild_draw10':
      return 'Wild Draw +10';
    case 'birthday_vip_power':
      return 'Birthday VIP +8';
    case '7':
      return '7 (Swap Hands)';
    case '0':
      return '0 (Pass Hands)';
    default:
      return value;
  }
}

function isDangerCard(value: UnoCardValue): boolean {
  return (
    value === 'draw4' ||
    value === 'wild_reverse_draw4' ||
    value === 'wild_draw6' ||
    value === 'wild_draw10'
  );
}

export const UnoCardSprite: React.FC<UnoCardSpriteProps> = ({
  card,
  playable = false,
  mustPlay = false,
  selected = false,
  disabled = false,
  size = 'md',
  onClick,
}) => {
  const palette = THEME_TOKENS.unoCardColors[card.color];
  const textureUrl = getOfficialCardTextureUrl(card);
  const isVip = card.value === 'birthday_vip_power';
  const danger = isDangerCard(card.value);

  const dims =
    size === 'sm'
      ? 'w-14 h-[84px]'
      : size === 'lg'
        ? 'w-28 h-[168px] sm:w-32 sm:h-[192px]'
        : 'w-20 h-[120px] sm:w-24 sm:h-[144px]';

  const haloClass = mustPlay
    ? 'ring-4 ring-[#43D9C0] shadow-[0_0_20px_rgba(67,217,192,0.7)] -translate-y-2'
    : playable
      ? danger
        ? 'ring-[3px] ring-[#F47785] shadow-[0_0_16px_rgba(244,119,133,0.55)] hover:-translate-y-3 hover:z-20 cursor-pointer'
        : 'ring-[3px] ring-[#FFD166] shadow-[0_0_14px_rgba(255,209,102,0.45)] hover:-translate-y-3 hover:z-20 cursor-pointer'
      : onClick
        ? 'opacity-50 saturate-75 cursor-not-allowed'
        : '';

  return (
    <button
      type="button"
      disabled={disabled || !onClick}
      onClick={onClick}
      title={`${card.color.toUpperCase()} ${getValueLabel(card.value)}`}
      aria-label={`${card.color} ${card.value}${playable ? ' playable' : ''}`}
      className={`relative shrink-0 rounded-xl border-[2.5px] border-[#09091A] overflow-hidden select-none transition-all duration-150 touch-manipulation ${dims} ${haloClass} ${
        selected ? '-translate-y-4 ring-4 ring-[#43D9C0] z-30' : ''
      }`}
      style={{
        backgroundColor: isVip ? '#1C1035' : palette.bg,
        boxShadow: isVip
          ? '0 5px 0 #8A3063, 0 0 22px rgba(246,135,179,0.55)'
          : `0 4px 0 ${palette.lip}`,
      }}
    >
      {textureUrl ? (
        <div className="relative w-full h-full bg-[#F8FAFC]">
          <img
            src={textureUrl}
            alt={`${card.color} ${getValueLabel(card.value)}`}
            draggable={false}
            className="w-full h-full object-contain select-none pointer-events-none"
          />
          {/* Subtle holographic sheen on Wild cards */}
          {card.color === 'wild' && (
            <div
              className="pointer-events-none absolute inset-0 opacity-20 mix-blend-screen"
              style={{
                background:
                  'linear-gradient(125deg, rgba(255,0,128,0.45), rgba(67,217,192,0.45), rgba(255,209,102,0.45))',
              }}
            />
          )}
          {/* Accessible colorblind indicator badge in top-right */}
          {card.color !== 'wild' && (
            <span
              className="pointer-events-none absolute top-1 right-1 px-1 py-0.2 rounded bg-[#09091A]/80 border border-white/25 text-[8px] font-bold text-white tracking-wider leading-tight"
            >
              {palette.label}
            </span>
          )}
        </div>
      ) : (
        /* Exclusive Birthday VIP Power Card texture */
        <div
          className="relative w-full h-full flex flex-col justify-between p-1.5 text-white"
          style={{
            background:
              'linear-gradient(145deg, #2B124C 0%, #522B5B 45%, #854F6C 100%)',
          }}
        >
          <div className="flex items-center justify-between text-[10px] font-pixel font-bold text-[#FFD166]">
            <span>VIP</span>
            <span>+8</span>
          </div>
          <div className="my-auto mx-auto w-[86%] rounded-lg border-2 border-[#FFD166] bg-[#101022]/85 px-1 py-1.5 text-center shadow-inner">
            <div className="font-pixel text-sm sm:text-base font-bold text-[#F687B3] leading-none">
              B-DAY
            </div>
            <div className="font-pixel text-base sm:text-lg font-bold text-[#FFD166] leading-tight">
              POWER
            </div>
            <div className="text-[8px] uppercase tracking-wider text-[#43D9C0] font-bold mt-0.5">
              VIP ONLY
            </div>
          </div>
          <div className="flex items-center justify-between text-[10px] font-pixel font-bold text-[#F687B3]">
            <span>99</span>
            <span>UNO</span>
          </div>
        </div>
      )}

      {mustPlay && (
        <span className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#43D9C0] border border-[#09091A] text-[8px] font-pixel font-bold text-[#09091A] whitespace-nowrap">
          MUST PLAY
        </span>
      )}
    </button>
  );
};

export const UnoCardBack: React.FC<{ small?: boolean }> = ({ small = false }) => (
  <div
    className={`relative rounded-xl border-[2.5px] border-[#09091A] bg-[#14132B] overflow-hidden flex items-center justify-center select-none ${
      small ? 'w-8 h-12 text-[9px]' : 'w-20 h-[116px] sm:w-24 sm:h-[138px] text-base'
    }`}
    style={{
      boxShadow: '0 4px 0 #09091A, inset 0 0 0 2px rgba(255,255,255,0.14)',
      backgroundImage:
        'radial-gradient(circle at 50% 50%, #31255A 0%, #171634 70%, #0E0D22 100%)',
    }}
    aria-hidden="true"
  >
    <div
      className={`-rotate-12 rounded-[50%] border-2 border-[#FFD166] bg-[#D64550] flex flex-col items-center justify-center shadow-[0_2px_0_#09091A] ${
        small ? 'px-1 py-0.5' : 'px-2.5 py-2'
      }`}
    >
      <span className="font-pixel font-bold text-[#FFD166] leading-none drop-shadow-[0_1px_0_#09091A]">
        UNO
      </span>
      {!small && (
        <span className="text-[8px] font-bold tracking-widest text-white uppercase leading-none mt-0.5">
          NO MERCY
        </span>
      )}
    </div>
  </div>
);
