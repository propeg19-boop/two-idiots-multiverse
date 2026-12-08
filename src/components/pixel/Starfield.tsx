import React, { useMemo } from 'react';

interface StarfieldProps {
  calm?: boolean;
  accentColor?: string;
}

export const Starfield: React.FC<StarfieldProps> = ({ calm = false, accentColor = '#9067F5' }) => {
  const stars = useMemo(() => {
    const items: Array<{ x: number; y: number; size: number; opacity: number; delay: number; color: string }> = [];
    let s = 991337;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    const palette = ['#FFFFFF', '#E2E8F0', '#A78BFA', '#43D9C0', '#FFD166'];
    const count = calm ? 52 : 76;
    for (let i = 0; i < count; i++) {
      items.push({
        x: Math.round(rand() * 1000) / 10,
        y: Math.round(rand() * 1000) / 10,
        size: rand() > 0.82 ? 4 : rand() > 0.45 ? 3 : 2,
        opacity: 0.25 + rand() * 0.65,
        delay: Math.round(rand() * 40) / 10,
        color: i % 9 === 0 ? palette[Math.floor(rand() * palette.length)] : '#E2E8F0',
      });
    }
    return items;
  }, [calm]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0"
      style={{
        background: `radial-gradient(ellipse at 50% 18%, ${accentColor}1f 0%, #101022 65%)`,
      }}
    >
      {stars.map((star, idx) => (
        <span
          key={idx}
          className={calm ? 'absolute' : 'absolute animate-pulse'}
          style={{
            left: `${star.x}%`,
            top: `${star.y}%`,
            width: `${star.size}px`,
            height: `${star.size}px`,
            backgroundColor: star.color,
            opacity: star.opacity,
            animationDelay: `${star.delay}s`,
            animationDuration: calm ? '6s' : '3.2s',
          }}
        />
      ))}
    </div>
  );
};
