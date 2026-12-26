import type { FaceShapeId, FrameShapeId } from '@/types/styling';

interface FaceShapeDiagramProps {
  shape: FaceShapeId;
  className?: string;
  showAxes?: boolean;
  strokeColor?: string;
  variant?: 'light' | 'dark';
  animated?: boolean;
}

const SHAPE_PATHS: Record<
  FaceShapeId,
  {
    outline: string;
    fhY: number;
    fhX: [number, number];
    cbY: number;
    cbX: [number, number];
    jwY: number;
    jwX: [number, number];
  }
> = {
  oval: {
    outline:
      'M60 16 C86 16, 102 42, 101 72 C100 106, 82 134, 60 134 C38 134, 20 106, 19 72 C18 42, 34 16, 60 16 Z',
    fhY: 42,
    fhX: [27, 93],
    cbY: 70,
    cbX: [19, 101],
    jwY: 106,
    jwX: [29, 91],
  },
  round: {
    outline:
      'M60 22 C92 22, 107 48, 107 75 C107 104, 88 128, 60 128 C32 128, 13 104, 13 75 C13 48, 28 22, 60 22 Z',
    fhY: 44,
    fhX: [22, 98],
    cbY: 75,
    cbX: [13, 107],
    jwY: 105,
    jwX: [23, 97],
  },
  square: {
    outline:
      'M60 22 C86 22, 101 26, 102 44 L102 96 C102 114, 92 122, 76 126 L60 129 L44 126 C28 122, 18 114, 18 96 L18 44 C19 26, 34 22, 60 22 Z',
    fhY: 40,
    fhX: [18, 102],
    cbY: 72,
    cbX: [18, 102],
    jwY: 106,
    jwX: [19, 101],
  },
  heart: {
    outline:
      'M60 18 C89 18, 105 34, 103 58 C100 88, 79 120, 60 132 C41 120, 20 88, 17 58 C15 34, 31 18, 60 18 Z',
    fhY: 40,
    fhX: [19, 101],
    cbY: 66,
    cbX: [19, 101],
    jwY: 106,
    jwX: [38, 82],
  },
  diamond: {
    outline:
      'M60 16 C79 16, 89 30, 93 48 L106 74 L90 104 C81 120, 70 132, 60 134 C50 132, 39 120, 30 104 L14 74 L27 48 C31 30, 41 16, 60 16 Z',
    fhY: 38,
    fhX: [31, 89],
    cbY: 74,
    cbX: [14, 106],
    jwY: 106,
    jwX: [32, 88],
  },
  oblong: {
    outline:
      'M60 10 C83 10, 96 24, 96 48 L96 98 C96 120, 82 138, 60 138 C38 138, 24 120, 24 98 L24 48 C24 24, 37 10, 60 10 Z',
    fhY: 36,
    fhX: [24, 96],
    cbY: 74,
    cbX: [24, 96],
    jwY: 112,
    jwX: [26, 94],
  },
};

export function FaceShapeDiagram({
  shape,
  className = 'w-24 h-28',
  showAxes = true,
  strokeColor,
  variant = 'light',
  animated = false,
}: FaceShapeDiagramProps) {
  const geom = SHAPE_PATHS[shape];
  const isDark = variant === 'dark';
  const mainStroke = strokeColor ?? (isDark ? 'var(--accent)' : 'var(--text)');
  const axisStroke = isDark ? 'rgba(185, 154, 114, 0.36)' : 'rgba(185, 154, 114, 0.52)';
  const nodeColor = isDark ? 'var(--background)' : 'var(--accent)';
  const fillColor = isDark ? 'rgba(185, 154, 114, 0.09)' : 'rgba(185, 154, 114, 0.08)';

  return (
    <svg
      key={animated ? shape : undefined}
      viewBox="0 0 120 148"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {showAxes && (
        <g stroke={axisStroke} strokeWidth="0.95" strokeDasharray="3 3">
          <line x1="60" y1="6" x2="60" y2="142" />
          <line x1={geom.fhX[0]} y1={geom.fhY} x2={geom.fhX[1]} y2={geom.fhY} />
          <line x1={geom.cbX[0]} y1={geom.cbY} x2={geom.cbX[1]} y2={geom.cbY} />
          <line x1={geom.jwX[0]} y1={geom.jwY} x2={geom.jwX[1]} y2={geom.jwY} />
        </g>
      )}
      <path
        d={geom.outline}
        stroke={mainStroke}
        strokeWidth="1.6"
        strokeLinejoin="round"
        fill={fillColor}
        className={animated ? 'contour-draw' : undefined}
      />
      {showAxes && (
        <g fill={nodeColor} stroke={mainStroke} strokeWidth="0.9">
          <circle cx={geom.cbX[0]} cy={geom.cbY} r="2.6" />
          <circle cx={geom.cbX[1]} cy={geom.cbY} r="2.6" />
          <circle cx={geom.fhX[0]} cy={geom.fhY} r="1.8" />
          <circle cx={geom.fhX[1]} cy={geom.fhY} r="1.8" />
          <circle cx={geom.jwX[0]} cy={geom.jwY} r="2" />
          <circle cx={geom.jwX[1]} cy={geom.jwY} r="2" />
        </g>
      )}
    </svg>
  );
}

interface FrameSilhouetteProps {
  shape: FrameShapeId;
  className?: string;
  color?: string;
}

export function FrameSilhouette({
  shape,
  className = 'w-full max-w-[164px] h-12',
  color = 'var(--text)',
}: FrameSilhouetteProps) {
  return (
    <svg viewBox="0 0 180 56" fill="none" className={className} aria-hidden="true">
      {shape === 'rectangular' && (
        <g stroke={color} strokeWidth="2.2" strokeLinejoin="round">
          <rect x="14" y="12" width="60" height="32" rx="5" />
          <rect x="106" y="12" width="60" height="32" rx="5" />
          <path d="M74 22 C84 18, 96 18, 106 22" />
          <line x1="6" y1="18" x2="14" y2="18" />
          <line x1="166" y1="18" x2="174" y2="18" />
        </g>
      )}
      {shape === 'round' && (
        <g stroke={color} strokeWidth="1.75">
          <circle cx="46" cy="29" r="21" />
          <circle cx="134" cy="29" r="21" />
          <path d="M67 24 C78 19, 102 19, 113 24" />
          <line x1="10" y1="24" x2="25" y2="24" />
          <line x1="155" y1="24" x2="170" y2="24" />
        </g>
      )}
      {shape === 'cat-eye' && (
        <g stroke={color} strokeWidth="2.2" strokeLinejoin="round">
          <path d="M10 14 L58 14 C72 14, 77 23, 74 33 C70 43, 56 46, 40 44 C22 42, 16 32, 10 14 Z" />
          <path d="M170 14 L122 14 C108 14, 103 23, 106 33 C110 43, 124 46, 140 44 C158 42, 164 32, 170 14 Z" />
          <path d="M74 22 C84 18, 96 18, 106 22" />
        </g>
      )}
      {shape === 'browline' && (
        <g stroke={color} strokeLinejoin="round">
          <path d="M12 18 C16 11, 64 11, 74 18 L73 22 C63 17, 20 17, 13 22 Z" fill={color} />
          <path d="M168 18 C164 11, 116 11, 106 18 L107 22 C117 17, 160 17, 167 22 Z" fill={color} />
          <path d="M15 21 C15 39, 28 45, 45 45 C62 45, 72 39, 73 21" strokeWidth="1.35" />
          <path d="M165 21 C165 39, 152 45, 135 45 C118 45, 108 39, 107 21" strokeWidth="1.35" />
          <path d="M74 20 C84 17, 96 17, 106 20" strokeWidth="1.9" />
        </g>
      )}
      {shape === 'aviator' && (
        <g stroke={color} strokeWidth="1.75" strokeLinejoin="round">
          <path d="M14 16 C28 11, 62 11, 74 17 C76 34, 66 47, 46 47 C24 47, 12 34, 14 16 Z" />
          <path d="M166 16 C152 11, 118 11, 106 17 C104 34, 114 47, 134 47 C156 47, 168 34, 166 16 Z" />
          <line x1="72" y1="14" x2="108" y2="14" />
          <path d="M74 21 C84 18, 96 18, 106 21" />
        </g>
      )}
      {shape === 'geometric' && (
        <g stroke={color} strokeWidth="1.75" strokeLinejoin="round">
          <polygon points="24,11 62,11 75,26 65,44 26,44 14,27" />
          <polygon points="156,11 118,11 105,26 115,44 154,44 166,27" />
          <path d="M75 23 C84 20, 96 20, 105 23" />
          <line x1="8" y1="24" x2="14" y2="24" />
          <line x1="166" y1="24" x2="172" y2="24" />
        </g>
      )}
      {shape === 'square' && (
        <g stroke={color} strokeWidth="2.4" strokeLinejoin="round">
          <rect x="16" y="10" width="58" height="39" rx="6" />
          <rect x="106" y="10" width="58" height="39" rx="6" />
          <path d="M74 22 C84 18, 96 18, 106 22" />
          <line x1="6" y1="18" x2="16" y2="18" />
          <line x1="164" y1="18" x2="174" y2="18" />
        </g>
      )}
      {shape === 'oval' && (
        <g stroke={color} strokeWidth="1.9">
          <ellipse cx="46" cy="29" rx="28" ry="17" />
          <ellipse cx="134" cy="29" rx="28" ry="17" />
          <path d="M74 25 C84 20, 96 20, 106 25" />
          <line x1="10" y1="24" x2="18" y2="24" />
          <line x1="162" y1="24" x2="170" y2="24" />
        </g>
      )}
      {shape === 'butterfly' && (
        <g stroke={color} strokeWidth="2.1" strokeLinejoin="round">
          <path d="M8 12 C28 9, 60 12, 74 21 C76 34, 68 48, 48 48 C28 48, 16 36, 8 12 Z" />
          <path d="M172 12 C152 9, 120 12, 106 21 C104 34, 112 48, 132 48 C152 48, 164 36, 172 12 Z" />
          <path d="M74 22 C84 18, 96 18, 106 22" />
        </g>
      )}
      {shape === 'oversized' && (
        <g stroke={color} strokeWidth="2.5" strokeLinejoin="round">
          <rect x="10" y="6" width="66" height="46" rx="12" />
          <rect x="104" y="6" width="66" height="46" rx="12" />
          <path d="M76 20 C85 16, 95 16, 104 20" />
          <line x1="4" y1="16" x2="10" y2="16" />
          <line x1="170" y1="16" x2="176" y2="16" />
        </g>
      )}
      {shape === 'transparent' && (
        <g>
          <path
            d="M16 18 C20 10, 68 10, 74 18 C77 32, 68 46, 46 46 C24 46, 14 34, 16 18 Z"
            fill={color}
            fillOpacity="0.1"
            stroke={color}
            strokeWidth="2.1"
            strokeOpacity="0.58"
            strokeLinejoin="round"
          />
          <path
            d="M164 18 C160 10, 112 10, 106 18 C103 32, 112 46, 134 46 C156 46, 166 34, 164 18 Z"
            fill={color}
            fillOpacity="0.1"
            stroke={color}
            strokeWidth="2.1"
            strokeOpacity="0.58"
            strokeLinejoin="round"
          />
          <path d="M74 22 C84 17, 96 17, 106 22" stroke={color} strokeWidth="2" strokeOpacity="0.58" />
          <line x1="8" y1="20" x2="16" y2="20" stroke={color} strokeWidth="1.8" strokeOpacity="0.58" />
          <line x1="164" y1="20" x2="172" y2="20" stroke={color} strokeWidth="1.8" strokeOpacity="0.58" />
        </g>
      )}
      {shape === 'minimalist' && (
        <g stroke={color} strokeLinecap="round">
          <rect x="18" y="14" width="56" height="30" rx="8" strokeWidth="0.9" strokeDasharray="3 2.5" opacity="0.55" />
          <rect x="106" y="14" width="56" height="30" rx="8" strokeWidth="0.9" strokeDasharray="3 2.5" opacity="0.55" />
          <path d="M74 24 C84 19, 96 19, 106 24" strokeWidth="1.6" />
          <circle cx="74" cy="24" r="1.6" fill={color} />
          <circle cx="106" cy="24" r="1.6" fill={color} />
          <line x1="6" y1="22" x2="18" y2="22" strokeWidth="1.5" />
          <line x1="162" y1="22" x2="174" y2="22" strokeWidth="1.5" />
          <circle cx="18" cy="22" r="1.6" fill={color} />
          <circle cx="162" cy="22" r="1.6" fill={color} />
        </g>
      )}
    </svg>
  );
}
