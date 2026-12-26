/**
 * Signature Mirelle facial geometry artwork, caliper rules, and pillar emblems.
 * Adapted to the porcelain (var(--background)), forest charcoal (var(--text)), and champagne bronze (var(--accent)) palette.
 */

export function ViewportBrackets({
  color = 'rgba(185, 154, 114, 0.65)',
  size = 16,
  className = '',
}: {
  color?: string;
  size?: number;
  className?: string;
}) {
  const s = `${size}px`;
  return (
    <div className={`pointer-events-none absolute inset-0 ${className}`} aria-hidden="true">
      <span
        className="absolute top-4 left-4 border-t border-l rounded-tl-md"
        style={{ width: s, height: s, borderColor: color }}
      />
      <span
        className="absolute top-4 right-4 border-t border-r rounded-tr-md"
        style={{ width: s, height: s, borderColor: color }}
      />
      <span
        className="absolute bottom-4 left-4 border-b border-l rounded-bl-md"
        style={{ width: s, height: s, borderColor: color }}
      />
      <span
        className="absolute bottom-4 right-4 border-b border-r rounded-br-md"
        style={{ width: s, height: s, borderColor: color }}
      />
    </div>
  );
}

export function ContourProfileMark({
  className = 'w-28 h-36',
  stroke = 'var(--accent)',
}: {
  className?: string;
  stroke?: string;
}) {
  return (
    <svg viewBox="0 0 140 180" fill="none" className={className} aria-hidden="true">
      <line x1="70" y1="8" x2="70" y2="172" stroke={stroke} strokeWidth="0.7" strokeDasharray="3 4" opacity="0.55" />
      <line x1="18" y1="62" x2="122" y2="62" stroke={stroke} strokeWidth="0.7" opacity="0.38" />
      <line x1="22" y1="96" x2="118" y2="96" stroke={stroke} strokeWidth="0.7" opacity="0.38" />
      <line x1="34" y1="132" x2="106" y2="132" stroke={stroke} strokeWidth="0.7" opacity="0.38" />

      <path
        d="M70 22 C102 22, 118 52, 116 88 C114 128, 92 158, 70 158 C48 158, 26 128, 24 88 C22 52, 38 22, 70 22 Z"
        stroke={stroke}
        strokeWidth="1.35"
        className="contour-draw"
      />
      <path
        d="M42 74 Q54 66 64 72 M76 72 Q86 66 98 74"
        stroke={stroke}
        strokeWidth="1.05"
        strokeLinecap="round"
        opacity="0.88"
      />
      <path
        d="M70 72 L67 104 Q70 107 74 104"
        stroke={stroke}
        strokeWidth="0.95"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.88"
      />
      <path
        d="M55 125 Q70 131 85 125"
        stroke={stroke}
        strokeWidth="1.05"
        strokeLinecap="round"
        opacity="0.88"
      />
      <circle cx="24" cy="88" r="2.4" fill={stroke} />
      <circle cx="116" cy="88" r="2.4" fill={stroke} />
      <circle cx="70" cy="22" r="2.4" fill={stroke} />
      <circle cx="70" cy="158" r="2.4" fill={stroke} />
    </svg>
  );
}

export function CaliperRule({
  className = 'w-full h-4',
  color = 'var(--accent)',
}: {
  className?: string;
  color?: string;
}) {
  return (
    <svg viewBox="0 0 240 16" fill="none" className={className} aria-hidden="true">
      <line x1="0" y1="8" x2="240" y2="8" stroke={color} strokeWidth="0.85" opacity="0.6" />
      {[0, 30, 60, 90, 120, 150, 180, 210, 240].map((x) => (
        <line
          key={x}
          x1={x}
          y1={x % 60 === 0 ? 2 : 5}
          x2={x}
          y2={x % 60 === 0 ? 14 : 11}
          stroke={color}
          strokeWidth={x % 60 === 0 ? '1.1' : '0.7'}
          opacity={x % 60 === 0 ? '0.95' : '0.45'}
        />
      ))}
    </svg>
  );
}

export type PillarIconId = 'balance' | 'proportion' | 'harmony' | 'confidence';

export function PillarEmblemIcon({
  id,
  className = 'w-6 h-6',
}: {
  id: PillarIconId;
  className?: string;
}) {
  if (id === 'balance') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <path
          d="M18 5 C24.5 5, 28 10.5, 27.6 18 C27.2 25.5, 22.8 31, 18 31 C13.2 31, 8.8 25.5, 8.4 18 C8 10.5, 11.5 5, 18 5 Z"
          stroke="currentColor"
          strokeWidth="1.25"
        />
        <line x1="18" y1="3" x2="18" y2="33" stroke="currentColor" strokeWidth="1" />
        <line x1="11.5" y1="15.5" x2="15.5" y2="15.5" stroke="currentColor" strokeWidth="1.05" strokeLinecap="round" />
        <line x1="20.5" y1="15.5" x2="24.5" y2="15.5" stroke="currentColor" strokeWidth="1.05" strokeLinecap="round" />
        <path d="M14.5 23.5 Q18 25.5 21.5 23.5" stroke="currentColor" strokeWidth="1.05" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'proportion') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <path d="M6 12 V7 H11 M25 7 H30 V12 M30 24 V29 H25 M11 29 H6 V24" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M9.5 18 Q18 11 26.5 18 Q18 25 9.5 18 Z" stroke="currentColor" strokeWidth="1.25" />
        <circle cx="18" cy="18" r="2.8" stroke="currentColor" strokeWidth="1.2" />
        <circle cx="18" cy="18" r="1" fill="currentColor" />
      </svg>
    );
  }
  if (id === 'harmony') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <polygon points="18,6 28,12 28,24 18,30 8,24 8,12" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
        <line x1="18" y1="6" x2="18" y2="30" stroke="currentColor" strokeWidth="0.95" opacity="0.8" />
        <line x1="8" y1="12" x2="28" y2="24" stroke="currentColor" strokeWidth="0.95" opacity="0.8" />
        <line x1="28" y1="12" x2="8" y2="24" stroke="currentColor" strokeWidth="0.95" opacity="0.8" />
        <circle cx="18" cy="18" r="1.9" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <path
        d="M18 6 C24 6, 27.5 11, 27.2 18.2 C26.8 25, 22.8 30, 18 30 C13.2 30, 9.2 25, 8.8 18.2 C8.5 11, 12 6, 18 6 Z"
        stroke="currentColor"
        strokeWidth="1.25"
      />
      <path d="M12.5 16.5 Q14.5 15 16.2 16.5 M19.8 16.5 Q21.5 15 23.5 16.5" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M14.2 22.8 Q18 25.5 21.8 22.8" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" />
    </svg>
  );
}
